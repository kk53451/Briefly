package kr.briefly.app

import android.net.Uri
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.animate
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.awaitHorizontalTouchSlopOrCancellation
import androidx.compose.foundation.gestures.horizontalDrag
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChange
import androidx.compose.ui.input.pointer.util.VelocityTracker
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.*
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import org.json.JSONObject

/** Only the last settled article survives a feed switch or recreation. */
private class FeedAnchor(var id: String? = null, var index: Int = 0) {
    companion object {
        val Saver = listSaver<FeedAnchor, Any>(
            save = { listOf(it.id.orEmpty(), it.index) },
            restore = { FeedAnchor((it[0] as String).ifEmpty { null }, it[1] as Int) },
        )
    }
}

private class FeedDeck(
    val ids: List<String>,
    private val anchor: FeedAnchor,
    private val scope: CoroutineScope,
) {
    var targetIndex by mutableIntStateOf(
        ids.indexOf(anchor.id).takeIf { it >= 0 } ?: anchor.index.coerceIn(ids.indices)
    )
        private set
    var position by mutableFloatStateOf(targetIndex.toFloat())
        private set
    var dragging by mutableStateOf(false)
        private set
    val frontIndex get() = floor(position).toInt().coerceIn(ids.indices)
    val lastVisibleIndex get() = ceil(position).toInt().coerceIn(ids.indices)
    val accessibilityIndex get() = position.roundToInt().coerceIn(ids.indices)
    private var dragDistancePx = 0f
    private var animation: Job? = null

    init { selectVisible(targetIndex) }

    fun stop(): Boolean {
        val interrupted = animation?.isActive == true
        animation?.cancel()
        animation = null
        return interrupted
    }

    fun selectVisible(index: Int) {
        stop()
        targetIndex = index
        position = index.toFloat()
        anchor.id = ids[index]
        anchor.index = index
    }

    fun beginDrag() {
        stop()
        dragging = true
        dragDistancePx = 0f
    }

    fun drag(delta: Float, travel: Float) {
        if (!dragging) return
        dragDistancePx += delta
        val atEdge = (delta > 0 && position <= 0) || (delta < 0 && position >= ids.lastIndex)
        val resistance = if (atEdge) .2f else 1f
        position = (position - delta * resistance / travel).coerceIn(-.25f, ids.lastIndex + .25f)
    }

    fun release(velocity: Float, travel: Float, distanceThreshold: Float, speedThreshold: Float) {
        if (!dragging) return
        val direction = when {
            abs(velocity) > speedThreshold -> if (velocity < 0) 1 else -1
            abs(dragDistancePx) >= distanceThreshold -> if (dragDistancePx < 0) 1 else -1
            else -> 0
        }
        settle(direction, abs(velocity) / travel)
    }

    fun settle(step: Int = 0, cardsPerSecond: Float = 0f) {
        stop()
        dragging = false
        val next = (targetIndex + step).coerceIn(ids.indices)
        targetIndex = next
        if (position == next.toFloat()) {
            selectVisible(next)
            return
        }
        val duration = (1000f * abs(next - position) / cardsPerSecond.coerceAtLeast(3.125f))
            .toInt().coerceIn(80, 320)
        animation = scope.launch {
            animate(position, next.toFloat(), animationSpec = tween(duration, easing = FeedEasing)) {
                value, _ -> position = value
            }
            anchor.id = ids[next]
            anchor.index = next
        }
    }
}

private val FeedEasing = CubicBezierEasing(.215f, .61f, .355f, 1f)

@Composable
internal fun NewsFeed(uri: Uri, catalog: BrieflyCatalog, navigate: (String) -> Unit) {
    var following by rememberSaveable { mutableStateOf(uri.getQueryParameter("tab") == "following") }
    val feedState = rememberSaveableStateHolder()
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            NewsAction("팔로잉") { following = true }
            NewsAction("추천") { following = false }
            IconButton(onClick = { navigate("/notifications") }) {
                Icon(Icons.Filled.Notifications, "알림 확인")
            }
        }
        feedState.SaveableStateProvider(following) {
            val rows = if (following) catalog.followingIds else catalog.recommendedIds
            FeedCards(rows, catalog.stories, navigate)
        }
    }
}

@Composable
internal fun ColumnScope.FeedCards(
    rows: List<String>,
    stories: Map<String, JSONObject>,
    navigate: (String) -> Unit,
) {
    val anchor = rememberSaveable(saver = FeedAnchor.Saver) { FeedAnchor() }
    if (rows.isEmpty()) {
        Box(Modifier.fillMaxWidth().weight(1f), contentAlignment = Alignment.Center) {
            Text("표시할 기사가 없어요.")
        }
        return
    }
    val deck = key(rows) {
        val scope = rememberCoroutineScope()
        remember { FeedDeck(rows, anchor, scope) }
    }
    val frontIndex by remember(deck) { derivedStateOf { deck.frontIndex } }
    val lastVisibleIndex by remember(deck) { derivedStateOf { deck.lastVisibleIndex } }
    val accessibilityIndex by remember(deck) { derivedStateOf { deck.accessibilityIndex } }
    BoxWithConstraints(
        Modifier.fillMaxWidth().weight(1f),
        contentAlignment = Alignment.Center,
    ) {
        val cardWidth = minOf(360.dp, maxWidth * (324f / 375))
        val cardHeight =
            minOf(
                559.dp,
                (maxHeight - (if (maxHeight < 300.dp) 16.dp else 52.dp)).coerceAtLeast(0.dp),
            )
        val angle = 7.7206f
        val radians = Math.toRadians(angle.toDouble()).toFloat()
        val travel =
            with(LocalDensity.current) {
                (maxWidth.toPx() +
                    cardWidth.toPx() * cos(radians) +
                    cardHeight.toPx() * sin(radians)) / 2f + 1f
            }
        val currentTravel by rememberUpdatedState(travel)
        Box(
            Modifier.fillMaxSize()
                .pointerInput(deck) {
                    awaitEachGesture {
                        val down = awaitFirstDown(requireUnconsumed = false)
                        // A resizing viewport must not cancel or rescale a gesture already in flight.
                        val dragTravel = currentTravel
                        val distanceThreshold = 60.dp.toPx()
                        val speedThreshold = 500.dp.toPx()
                        // Freeze the visible card for a tap as well as for a second swipe.
                        var resume = deck.stop()
                        try {
                            var overSlop = 0f
                            val start = awaitHorizontalTouchSlopOrCancellation(down.id) { change, delta ->
                                overSlop = delta
                                change.consume()
                            } ?: return@awaitEachGesture
                            resume = false
                            deck.beginDrag()
                            deck.drag(overSlop, dragTravel)
                            val tracker = VelocityTracker()
                            tracker.addPosition(down.uptimeMillis, down.position)
                            tracker.addPosition(start.uptimeMillis, start.position)
                            val released = horizontalDrag(start.id) { change ->
                                tracker.addPosition(change.uptimeMillis, change.position)
                                deck.drag(change.positionChange().x, dragTravel)
                                change.consume()
                            }
                            if (released) {
                                val up = currentEvent.changes.firstOrNull { !it.pressed }
                                if (up != null) tracker.addPosition(up.uptimeMillis, up.position)
                                deck.release(tracker.calculateVelocity().x, dragTravel, distanceThreshold, speedThreshold)
                            }
                        } finally {
                            if (resume || deck.dragging) deck.settle()
                        }
                    }
                },
            contentAlignment = Alignment.Center,
        ) {
            for (i in
                minOf(frontIndex + 1, rows.lastIndex) downTo maxOf(frontIndex - 1, 0)) key(
                rows[i]
            ) {
                val story = stories.getValue(rows[i])
                val visible = i in frontIndex..lastVisibleIndex
                Column(
                    Modifier.size(cardWidth, cardHeight)
                        .then(if (i == accessibilityIndex) Modifier else Modifier.clearAndSetSemantics {})
                        .graphicsLayer {
                            // Rasterize each card once while its translation and rotation
                            // change.
                            compositingStrategy = CompositingStrategy.Offscreen
                            // Derive both cards from the same continuous coordinate, even
                            // when a second gesture changes the pending destination.
                            val front = deck.frontIndex
                            val offset = deck.position - front
                            val turning = i == front
                            val turn =
                                (abs(offset) * travel / (size.width / 2f).coerceAtLeast(1f))
                                    .coerceAtMost(1f)
                            val promotion = (offset * 2f).coerceIn(0f, 1f)
                            alpha =
                                if (turning || (i == front + 1 && offset > 0f)) 1f else 0f
                            translationX =
                                when {
                                    turning -> -offset * travel
                                    i < front ->
                                        -travel // Keep the previous card outside the touch
                                                // area.
                                    else -> 0f
                                }
                            translationY =
                                if (turning) -8.dp.toPx() * turn
                                else 8.dp.toPx() * (1 - promotion)
                            rotationZ =
                                if (turning) (if (offset < 0f) angle else -angle) * turn
                                else 0f
                            scaleX = if (turning) 1f else .9f + .1f * promotion
                            scaleY = scaleX
                        }
                        .clip(RoundedCornerShape(20.dp))
                        // Include the whole transformed card in hit testing. A covered button
                        // on the card below cannot receive taps through this card's surface.
                        .pointerInput(Unit) { awaitPointerEventScope { while (true) awaitPointerEvent() } }
                        .background(MaterialTheme.colorScheme.surfaceVariant)
                        .padding(16.dp)
                ) {
                    Column(
                        Modifier.weight(1f).verticalScroll(rememberScrollState(), enabled = visible),
                        verticalArrangement = Arrangement.spacedBy(16.dp),
                    ) {
                        Text(
                            story.getString("title"),
                            Modifier.fillMaxWidth(),
                            fontFamily = FontFamily(Font(R.font.editorial)),
                            fontSize = 18.sp,
                            lineHeight = 24.sp,
                            textAlign = TextAlign.Center,
                        )
                        NewsPhoto(
                            story.getString("image"),
                            Modifier.fillMaxWidth().aspectRatio(319f / 195),
                        )
                        Text(story.getString("summary"))
                        Text(story.optString("fadedText"))
                    }
                    OutlinedButton(
                        enabled = visible && !deck.dragging,
                        onClick = {
                            if (i in deck.frontIndex..deck.lastVisibleIndex && !deck.dragging) {
                                deck.selectVisible(i)
                                navigate(story.getString("href"))
                            }
                        },
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text("읽기")
                    }
                }
            }
        }
    }
    Row(
        horizontalArrangement = Arrangement.spacedBy(24.dp),
        modifier = Modifier.padding(vertical = 6.dp),
    ) {
        OutlinedIconButton(
            modifier = Modifier.size(52.dp),
            enabled = deck.targetIndex > 0,
            onClick = { deck.settle(-1) },
        ) {
            Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, "이전 카드")
        }
        OutlinedIconButton(
            modifier = Modifier.size(52.dp),
            enabled = deck.targetIndex < rows.lastIndex,
            onClick = { deck.settle(1) },
        ) {
            Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, "다음 카드")
        }
    }
}
