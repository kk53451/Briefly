package kr.briefly.app

import android.content.Context
import androidx.compose.animation.core.animate
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.dp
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
    val prefs = LocalContext.current.getSharedPreferences("audio", Context.MODE_PRIVATE)
    val showEdition = eligible && (expanded || preview || prefs.getBoolean("opened", false))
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
    BoxWithConstraints(Modifier.fillMaxSize().clipToBounds()) {
        val mini = 96.dp.coerceAtMost(maxHeight)
        Box(
            Modifier.fillMaxSize()
                .padding(bottom = if (visible) mini else 0.dp)
                .then(if (expanded) Modifier.clearAndSetSemantics {} else Modifier)
        ) {
            content()
        }
        if (!visible) return@BoxWithConstraints
        val distance = with(LocalDensity.current) { (maxHeight - mini).toPx() }.coerceAtLeast(1f)
        val scope = rememberCoroutineScope()
        var progress by remember { mutableFloatStateOf(if (expanded) 1f else 0f) }
        var settling by remember { mutableStateOf<Job?>(null) }
        fun settle(target: Float) {
            settling?.cancel()
            settling =
                scope.launch {
                    animate(progress, target, animationSpec = spring(stiffness = 550f)) { v, _ ->
                        progress = v.coerceIn(0f, 1f)
                    }
                }
        }
        LaunchedEffect(expanded) { settle(if (expanded) 1f else 0f) }
        val frameWidth = with(LocalDensity.current) { maxWidth.toPx() }
        Box(
            Modifier.fillMaxSize()
                .graphicsLayer { translationY = (1 - progress) * distance }
                .pointerInput(Unit) { awaitPointerEventScope { while (true) awaitPointerEvent() } }
                .clip(RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp))
                .background(MaterialTheme.colorScheme.surface)
        ) {
            Column(Modifier.fillMaxSize()) {
                val switch = { if (expanded) back() else navigate("/player") }
                Box(
                    Modifier.fillMaxWidth()
                        .height(36.dp)
                        .testTag("audio-sheet-handle")
                        .draggable(
                            rememberDraggableState { delta ->
                                settling?.cancel()
                                progress = (progress - delta / distance).coerceIn(0f, 1f)
                            },
                            Orientation.Vertical,
                            onDragStopped = { v ->
                                val open =
                                    when {
                                        v < -500 -> true
                                        v > 500 -> false
                                        else -> progress > .5f
                                    }
                                if (open != expanded) switch() else settle(if (open) 1f else 0f)
                            },
                        )
                        .clickable(
                            onClickLabel = if (expanded) "플레이어 접기" else "플레이어 펼치기",
                            onClick = switch,
                        ),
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
                            .clickable { navigate("/player") }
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
