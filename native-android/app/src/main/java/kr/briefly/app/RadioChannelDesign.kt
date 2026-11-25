package kr.briefly.app

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private enum class StationArtwork(val photo: String, val backdrop: String, val tint: Color) {
    Culture("record-player.webp", "radio-culture", Color(0xFF454F32)),
    Society("seat.webp", "radio-society", Color(0xFF784438)),
    General("silhouette-portrait.webp", "radio-general", Color(0xFF243E57))
}

private fun RadioChannel.art() = when (id) {
    "culture" -> StationArtwork.Culture
    "society" -> StationArtwork.Society
    else -> StationArtwork.General
}

internal fun radioStationTint(channel: RadioChannel): Color = channel.art().tint

@Composable
internal fun RadioStationCover(channel: RadioChannel, modifier: Modifier = Modifier) {
    val art = channel.art()
    BoxWithConstraints(modifier.clearAndSetSemantics {}) {
        val coverWidth = maxWidth
        val large = coverWidth >= 96.dp
        Box(Modifier.fillMaxSize().clip(RoundedCornerShape(if (large) 12.dp else 4.dp)).background(art.tint)) {
            NewsPhoto(art.photo, Modifier.matchParentSize(), thumbnailEdge = coverWidth)
            if (large) {
                Box(Modifier.matchParentSize().background(Brush.verticalGradient(
                    0f to Color.Black.copy(alpha = .25f), .43f to Color.Transparent,
                    1f to Color.Black.copy(alpha = .76f),
                )))
                Text("Briefly", Modifier.align(Alignment.TopStart).padding(12.dp), color = Color.White,
                    fontSize = 15.sp, lineHeight = 18.sp, fontWeight = FontWeight.Bold)
                Text(channel.title, Modifier.align(Alignment.BottomStart).padding(12.dp), color = Color.White,
                    fontSize = 30.sp, lineHeight = 32.sp, fontWeight = FontWeight.Bold,
                    maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
        }
    }
}

@Composable
internal fun RadioChannelHero(
    channel: RadioChannel, currentTitle: String, active: Boolean, playing: Boolean, enabled: Boolean,
    onPlay: () -> Unit, onLeave: () -> Unit, onChannels: () -> Unit, onBack: () -> Unit,
    onCredit: (() -> Unit)?,
) {
    Box(Modifier.fillMaxWidth()) {
        AudioBackdrop(channel.art().backdrop, Modifier.matchParentSize())
        Box(Modifier.matchParentSize().background(Brush.verticalGradient(
            0f to Color.Black.copy(alpha = .17f), .37f to Color.Transparent,
            1f to Color.Black.copy(alpha = .55f),
        )))
        Column(Modifier.fillMaxWidth().padding(bottom = 20.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Row(Modifier.fillMaxWidth().padding(start = 2.dp, end = 8.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                IconButton(onClick = onBack) {
                    Icon(painterResource(R.drawable.audio_back), "뒤로", tint = Color.White)
                }
                TextButton(onClick = onChannels) { Text("채널 선택", color = Color.White, fontWeight = FontWeight.SemiBold) }
            }
            RadioStationCover(channel, Modifier.size(180.dp))
            Spacer(Modifier.height(18.dp))
            val status = when {
                !active -> "현재 방송"
                playing -> "듣는 중"
                else -> "일시정지 중"
            }
            Text("${channel.title} 라디오 · $status", color = Color.White.copy(alpha = .92f),
                fontSize = 12.sp, lineHeight = 16.sp, fontWeight = FontWeight.Medium)
            Text(currentTitle, Modifier.padding(horizontal = 18.dp, vertical = 4.dp), color = Color.White,
                fontSize = 24.sp, lineHeight = 30.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
            Button(onClick = onPlay, enabled = enabled,
                modifier = Modifier.padding(horizontal = 24.dp, vertical = 10.dp)
                    .widthIn(max = 295.dp).fillMaxWidth().heightIn(min = 48.dp),
                shape = RoundedCornerShape(16.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Color.Black, contentColor = Color.White,
                    disabledContainerColor = Color.Black.copy(alpha = .65f), disabledContentColor = Color.LightGray),
            ) {
                if (active && playing) {
                    Row(horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                        repeat(2) { Spacer(Modifier.size(width = 3.dp, height = 14.dp).background(Color.White)) }
                    }
                } else Icon(Icons.Filled.PlayArrow, null, Modifier.size(20.dp))
                Spacer(Modifier.width(8.dp))
                Text(if (!active) "지금 방송 듣기" else if (playing) "일시정지" else "계속 듣기",
                    fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
            }
            if (active || onCredit != null) {
                Row(horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
                    if (onCredit != null) TextButton(onClick = onCredit) { Text("음원 정보", color = Color.White) }
                    if (active) TextButton(onClick = onLeave) { Text("채널 나가기", color = Color.White) }
                }
            }
        }
    }
}

@Composable
internal fun RadioChannelChooser(
    channels: List<RadioChannel>, selectedId: String, onSelect: (RadioChannel) -> Unit, onBack: () -> Unit,
) {
    Column(Modifier.fillMaxSize()) {
        AudioHeader("채널 선택", onBack)
        LazyVerticalGrid(columns = GridCells.Fixed(2),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 24.dp),
            horizontalArrangement = Arrangement.spacedBy(15.dp), verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            items(channels, key = { it.id }) { station ->
                val selected = station.id == selectedId
                Column(Modifier.fillMaxWidth().selectable(selected, role = Role.RadioButton) { onSelect(station) }) {
                    Box {
                        RadioStationCover(station, Modifier.fillMaxWidth().aspectRatio(1f))
                        if (selected) Icon(Icons.Filled.Check, null,
                            Modifier.align(Alignment.TopEnd).padding(8.dp)
                                .background(Color.Black.copy(alpha = .7f), RoundedCornerShape(50))
                                .padding(4.dp).size(16.dp), tint = Color.White)
                    }
                    Text(station.title, Modifier.padding(top = 4.dp), fontSize = 16.sp, lineHeight = 24.sp,
                        fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}
