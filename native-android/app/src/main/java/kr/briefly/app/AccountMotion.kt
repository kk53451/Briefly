package kr.briefly.app

import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.*

@Composable
internal fun AccountCompletion(diameter: Dp) {
    val stroke = MaterialTheme.colorScheme.onSurface
    val reveal = remember { Animatable(0f) }
    LaunchedEffect(Unit) { reveal.animateTo(1f, tween(480, delayMillis = 180)) }
    Canvas(
        Modifier.size(diameter)
            .graphicsLayer {
                alpha = reveal.value
                scaleX = .82f + .18f * reveal.value
                scaleY = scaleX
            }
            .background(stroke.copy(alpha = .05f), CircleShape)
            .border(1.dp, stroke.copy(alpha = .15f), CircleShape)
    ) {
        val a = Offset(size.width * .325f, size.height * .5f)
        val b = Offset(size.width * .45f, size.height * .625f)
        val c = Offset(size.width * .69f, size.height * .375f)
        val progress = reveal.value
        drawLine(
            stroke,
            a,
            a + (b - a) * (progress * 3f).coerceAtMost(1f),
            size.width * .05f,
            StrokeCap.Round,
        )
        if (progress > 1f / 3f)
            drawLine(
                stroke,
                b,
                b + (c - b) * ((progress * 3f - 1f) / 2f),
                size.width * .05f,
                StrokeCap.Round,
            )
    }
}

@Composable
internal fun AccountLoadingCards() {
    val transition = rememberInfiniteTransition(label = "피드 준비")
    val travel =
        transition.animateFloat(
            0f,
            1f,
            infiniteRepeatable(tween(1200, easing = LinearEasing)),
            label = "반사광",
        )
    val ink = MaterialTheme.colorScheme.onSurface
    Column(verticalArrangement = Arrangement.spacedBy(20.dp)) {
        listOf("cnn", "cnbc", "cbs").forEachIndexed { i, id ->
            Row(
                horizontalArrangement = Arrangement.spacedBy(24.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                AccountImage(
                    accountPublishers.first { it.id == id }.file,
                    Modifier.size(48.dp).clip(RoundedCornerShape(8.dp)),
                )
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    listOf(156, 109).forEach { width ->
                        Spacer(
                            Modifier.size(width.dp, 12.dp)
                                .clip(CircleShape)
                                .background(ink.copy(alpha = .12f))
                                .drawWithContent {
                                    drawContent()
                                    val w = 64.dp.toPx()
                                    val x =
                                        ((travel.value + 1f - i * .15f) % 1f) * (size.width + w) - w
                                    drawRect(
                                        Brush.horizontalGradient(
                                            listOf(
                                                Color.Transparent,
                                                ink.copy(alpha = .24f),
                                                Color.Transparent,
                                            ),
                                            x,
                                            x + w,
                                        )
                                    )
                                }
                        )
                    }
                }
            }
        }
    }
}
