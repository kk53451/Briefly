package kr.briefly.app

import android.content.Context
import androidx.compose.animation.core.animate
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusGroup
import androidx.compose.foundation.gestures.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.util.VelocityTracker
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.dp
import kotlin.math.abs
import kotlin.math.sign
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

@Composable
fun AudioFrame(
    route: String,
    navigate: (String) -> Unit,
    back: () -> Unit,
    preview: Boolean = false,
    content: @Composable () -> Unit,
) {
    val path = route.substringBefore("?")
    val expanded = path == "/player"
    val eligible = expanded || path == "/edition" || path.startsWith("/issues/")
    val context = LocalContext.current
    val showEdition = eligible && (expanded || preview ||
        context.getSharedPreferences("audio", Context.MODE_PRIVATE).getBoolean("opened", false))
    val player = if (showEdition) audioController(back) else null
    var radioActive by remember(player) {
        mutableStateOf(player?.currentMediaItem?.mediaId?.startsWith("radio:") == true)
    }
    DisposableEffect(player) {
        val listener = object : androidx.media3.common.Player.Listener {
            override fun onMediaItemTransition(item: androidx.media3.common.MediaItem?, reason: Int) {
                radioActive = item?.mediaId?.startsWith("radio:") == true
            }
        }
        player?.addListener(listener)
        onDispose { player?.removeListener(listener) }
    }
    val visible = showEdition && (expanded || !radioActive)
    Box(Modifier.fillMaxSize().clipToBounds()) {
        Box(
            Modifier.fillMaxSize()
                .padding(bottom = if (visible) 96.dp else 0.dp)
                .then(if (expanded) Modifier.clearAndSetSemantics {}
                    .focusProperties { onEnter = { cancelFocusChange() } }.focusGroup() else Modifier)
        ) {
            content()
        }
        if (visible) AudioSheet(route, expanded, player, navigate, back)
    }
}

@Composable
private fun AudioSheet(
    route: String,
    expanded: Boolean,
    player: androidx.media3.session.MediaController?,
    navigate: (String) -> Unit,
    back: () -> Unit,
) {
    BoxWithConstraints(Modifier.fillMaxSize()) {
        val mini = 96.dp.coerceAtMost(maxHeight)
        if (expanded) {
            // The background can be exposed while the sheet moves. It must not receive touches.
            Box(Modifier.matchParentSize().pointerInput(Unit) {
                awaitPointerEventScope { while (true) awaitPointerEvent().changes.forEach { it.consume() } }
            })
        }
        val distance = with(LocalDensity.current) { (maxHeight - mini).toPx() }.coerceAtLeast(1f)
        val scope = rememberCoroutineScope()
        val focus = LocalFocusManager.current
        var progress by remember { mutableFloatStateOf(if (expanded) 1f else 0f) }
        var settling by remember { mutableStateOf<Job?>(null) }
        var navigationSent by remember(route) { mutableStateOf(false) }
        fun settle(target: Float) {
            settling?.cancel()
            settling =
                scope.launch {
                    animate(progress, target, animationSpec = spring(stiffness = 550f)) { v, _ ->
                        progress = v.coerceIn(0f, 1f)
                    }
                }
        }
        fun request(open: Boolean) {
            if (open == expanded) settle(if (open) 1f else 0f)
            else if (!navigationSent) {
                navigationSent = true
                if (open) navigate("/player") else back()
            }
        }
        LaunchedEffect(expanded) { if (expanded) focus.clearFocus() }
        LaunchedEffect(route, distance) { settle(if (expanded) 1f else 0f) }
        val frameWidth = with(LocalDensity.current) { maxWidth.toPx() }
        Box(
            Modifier.fillMaxSize()
                .graphicsLayer { translationY = (1 - progress) * distance }
                .pointerInput(Unit) { awaitPointerEventScope { while (true) awaitPointerEvent() } }
                .clip(RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp))
                .background(MaterialTheme.colorScheme.surface)
        ) {
            Column(Modifier.fillMaxSize()) {
                Box(
                    Modifier.fillMaxWidth()
                        .height(36.dp)
                        .testTag("audio-sheet-handle")
                        .clickable(
                            onClickLabel = if (expanded) "플레이어 접기" else "플레이어 펼치기",
                            onClick = { request(!expanded) },
                        )
                        .pointerInput(route, distance) {
                            awaitEachGesture {
                                val down = awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
                                settling?.cancel()
                                var travel = Offset.Zero
                                var dragging = false
                                val velocity = VelocityTracker()
                                velocity.addPosition(down.uptimeMillis, travel)
                                while (true) {
                                    val change = awaitPointerEvent().changes.first { it.id == down.id }
                                    if (!change.previousPressed && change.pressed) continue
                                    if (change.isConsumed) {
                                        settle(if (expanded) 1f else 0f)
                                        break
                                    }
                                    if (!change.pressed) {
                                        if (dragging) {
                                            change.consume()
                                            velocity.addPosition(change.uptimeMillis, travel)
                                            val speed = velocity.calculateVelocity().y
                                            request(if (abs(speed) > 500f) speed < 0f else progress > .5f)
                                        } else {
                                            // clickable owns the tap; a release outside the handle can cancel it.
                                            settle(if (expanded) 1f else 0f)
                                        }
                                        break
                                    }
                                    val delta = change.position - change.previousPosition
                                    travel += delta
                                    velocity.addPosition(change.uptimeMillis, travel)
                                    val displacement = if (dragging) delta.y else {
                                        if (abs(travel.y) <= viewConfiguration.touchSlop) continue
                                        dragging = true
                                        travel.y - sign(travel.y) * viewConfiguration.touchSlop
                                    }
                                    change.consume()
                                    progress = (progress - displacement / distance).coerceIn(0f, 1f)
                                }
                            }
                        },
                    contentAlignment = Alignment.Center,
                ) {
                    Box(
                        Modifier.size(32.dp, 3.dp)
                            .background(MaterialTheme.colorScheme.outline, RoundedCornerShape(2.dp))
                    )
                }
                val showDetails by remember { derivedStateOf { progress > .12f } }
                if (expanded || showDetails)
                    EditionPlayer(
                        if (expanded) route else "/player",
                        navigate,
                        player,
                        sharedArtwork = true,
                    )
                else
                    Row(
                        Modifier.fillMaxWidth()
                            .height(60.dp)
                            .testTag("audio-mini")
                            .clickable { request(true) }
                            .padding(horizontal = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Spacer(Modifier.size(44.dp))
                        Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                            var title by
                                remember(player) {
                                    mutableStateOf(
                                        player?.mediaMetadata?.title?.toString() ?: "오늘을 다시 읽다"
                                    )
                                }
                            DisposableEffect(player) {
                                val listener =
                                    object : androidx.media3.common.Player.Listener {
                                        override fun onMediaMetadataChanged(
                                            metadata: androidx.media3.common.MediaMetadata
                                        ) {
                                            title = metadata.title?.toString() ?: "오늘을 다시 읽다"
                                        }
                                    }
                                player?.addListener(listener)
                                onDispose { player?.removeListener(listener) }
                            }
                            Text(title, maxLines = 1)
                            Text("BRIEFLY · 024", style = MaterialTheme.typography.labelSmall)
                        }
                        AudioToggle(player)
                    }
            }
            // Reuse the same decoded cover and transform its layer throughout the drag.
            AudioArt(
                "cover.webp",
                null,
                Modifier.size(150.dp).graphicsLayer {
                    transformOrigin = androidx.compose.ui.graphics.TransformOrigin(0f, 0f)
                    val t = progress
                    val scale = (44f + (150f - 44f) * t) / 150f
                    scaleX = scale
                    scaleY = scale
                    translationX = 12.dp.toPx() * (1 - t) + (frameWidth - 150.dp.toPx()) * .5f * t
                    translationY = (44.dp.toPx() * (1 - t) + 52.dp.toPx() * t)
                },
                4,
            )
        }
    }
}
