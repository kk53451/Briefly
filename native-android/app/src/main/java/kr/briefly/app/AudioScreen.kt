package kr.briefly.app

import android.net.Uri
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

internal data class Show(
    val id: String,
    val title: String,
    val cover: String,
    val publisher: String,
)

internal data class Episode(val id: String, val title: String, val show: Show, val summary: String)

internal val defaultPlaylist =
    listOf("mccartney", "katherine", "ladyhawke", "chelsea", "susan", "sweetheart")

@Composable
fun AudioScreen(route: String, navigate: (String) -> Unit, back: () -> Unit) {
    val uri = Uri.parse(route)
    val path = uri.path
    if (path == "/radio") {
        RadioScreen(uri, navigate, back)
        return
    }
    if (path == "/player") {
        EditionPlayer(route, navigate, audioController(back))
        return
    }
    if (path == "/motion-preview") {
        AudioMotionPreview(navigate, back)
        return
    }
    val shows = LocalCatalog.current.shows
    val episodes = LocalCatalog.current.episodes
    val id = uri.getQueryParameter("id")
    val showId =
        id ?: uri.getQueryParameter("show") ?: if (path == "/episodes") "curiosity" else "loudest"
    val show = shows.find { it.id == showId } ?: shows[2]
    val episode = episodes.find { it.id == id } ?: episodes[2]
    var error by rememberSaveable(route) { mutableStateOf(false) }
    val unavailable = { error = true }
    if (error && !LocalTabInteractive.current) SideEffect { error = false }
    else if (error)
        AlertDialog(
            onDismissRequest = { error = false },
            title = { Text("재생할 수 없습니다") },
            text = { Text("이 콘텐츠의 오디오가 아직 연결되어 있지 않습니다.") },
            confirmButton = { TextButton(onClick = { error = false }) { Text("확인") } },
        )
    if (path in setOf("/article-player", "/podcast-player", "/playlist")) {
        AudioDesignPlayer(path!!, episode, episodes, shows, navigate, back, unavailable)
        return
    }
    val mini = uri.getQueryParameter("mini") == "1"
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        when (path) {
            "/shows" -> {
                AudioHeader("새 프로그램과 시즌", back)
                AudioHeading("추천")
                for (pair in shows.take(6).chunked(2)) Row(
                    Modifier.padding(horizontal = 16.dp, vertical = 6.dp),
                    horizontalArrangement = Arrangement.spacedBy(15.dp),
                ) {
                    for (item in pair) Column(
                        Modifier.weight(1f).clickable { navigate("/show?id=" + item.id) }
                    ) {
                        AudioArt(item.cover, null, Modifier.fillMaxWidth().aspectRatio(1f))
                        Text(
                            item.title,
                            Modifier.padding(top = 4.dp),
                            fontSize = 16.sp,
                            lineHeight = 24.sp,
                            maxLines = 1,
                        )
                    }
                }
            }
            "/show",
            "/episodes" -> {
                if (path == "/show") {
                    Box(Modifier.fillMaxWidth().height(436.dp)) {
                        AudioBackdrop(show.cover, Modifier.matchParentSize())
                        Column(
                            Modifier.fillMaxSize().padding(top = 32.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            AudioArt(show.cover, null, Modifier.size(180.dp))
                            Text(
                                show.publisher,
                                Modifier.padding(top = 24.dp),
                                color = Color.White,
                                fontSize = 12.sp,
                            )
                            Text(
                                show.title,
                                Modifier.padding(top = 4.dp),
                                color = Color.White,
                                fontSize = 24.sp,
                                lineHeight = 32.sp,
                                fontWeight = FontWeight.SemiBold,
                            )
                            Button(
                                onClick = unavailable,
                                modifier =
                                    Modifier.padding(top = 18.dp)
                                        .widthIn(max = 295.dp)
                                        .fillMaxWidth(.9f)
                                        .height(48.dp),
                                shape = RoundedCornerShape(16.dp),
                                colors =
                                    ButtonDefaults.buttonColors(
                                        containerColor = Color.Black,
                                        contentColor = Color.White,
                                    ),
                            ) {
                                Text("▶  최신 에피소드")
                            }
                            Text(
                                "샴페인, 사탄주의, 스톤월 항쟁, 혼돈 이론이 궁금했던 적이 있다면",
                                Modifier.padding(horizontal = 24.dp, vertical = 18.dp),
                                color = Color.White,
                                textAlign = TextAlign.Center,
                                fontSize = 14.sp,
                            )
                        }
                        IconButton(onClick = back) {
                            Icon(painterResource(R.drawable.audio_back), "뒤로", tint = Color.Black)
                        }
                    }
                } else AudioHeader(show.title, back, earth = true)
                AudioHeading(
                    "에피소드",
                    if (path == "/show") {
                        { navigate("/episodes?show=" + show.id) }
                    } else null,
                )
                for (item in episodes.take(3)) EpisodeRow(item, navigate, unavailable)
            }
            else -> {
                var query by rememberSaveable { mutableStateOf("") }
                Row(
                    Modifier.fillMaxWidth()
                        .height(60.dp)
                        .padding(start = 16.dp, end = 6.dp, bottom = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(
                        Modifier.weight(1f)
                            .height(44.dp)
                            .clip(CircleShape)
                            .background(MaterialTheme.colorScheme.surface)
                            .border(1.dp, Color.Gray.copy(alpha = .25f), CircleShape)
                            .padding(horizontal = 12.dp),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(
                            painterResource(R.drawable.audio_search),
                            null,
                            Modifier.size(20.dp),
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        Spacer(Modifier.width(8.dp))
                        BasicTextField(
                            query,
                            { query = it },
                            Modifier.widthIn(max = 190.dp).semantics {
                                contentDescription = "프로그램·에피소드 검색"
                            },
                            singleLine = true,
                            textStyle =
                                LocalTextStyle.current.copy(
                                    fontSize = 16.sp,
                                    color = MaterialTheme.colorScheme.onSurface,
                                ),
                            decorationBox = { field ->
                                Box {
                                    if (query.isEmpty())
                                        Text(
                                            "프로그램, 에피소드 등",
                                            fontSize = 16.sp,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    field()
                                }
                            },
                        )
                    }
                    IconButton(onClick = { navigate("/notifications") }) {
                        Icon(painterResource(R.drawable.audio_bell), "알림", Modifier.size(22.dp))
                    }
                }
                if (query.isBlank()) {
                    Row(
                        Modifier.padding(horizontal = 16.dp, vertical = 4.dp).fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(MaterialTheme.colorScheme.surface)
                            .clickable { navigate("/radio") }
                            .padding(horizontal = 16.dp, vertical = 14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text("24시간 라디오", style = MaterialTheme.typography.titleSmall)
                            Text("채널 듣기 · 오늘의 편성표", style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Text("›", color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                AudioHeading(if (query.isBlank()) "추천 프로그램" else "프로그램 검색 결과") {
                    navigate("/shows")
                }
                val result =
                    listOf(6, 7, 8, 1, 0)
                        .map { shows[it] }
                        .filter { it.title.contains(query.trim()) }
                LazyRow(
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    items(result, key = { it.id }) { item ->
                        AudioArt(
                            item.cover,
                            item.title,
                            Modifier.size(72.dp).clickable { navigate("/show?id=" + item.id) },
                        )
                    }
                }
                if (result.isEmpty()) Text("일치하는 프로그램이 없어요.", Modifier.padding(16.dp))
                if (query.isBlank()) {
                    AudioHeading("계속 듣기")
                    EpisodeRow(episodes[if (mini) 7 else 0], navigate, unavailable, featured = true)
                }
                AudioHeading(if (query.isBlank()) "새 에피소드" else "에피소드 검색 결과")
                val list =
                    if (query.isBlank()) listOf(episodes[3])
                    else episodes.filter { (it.title + it.summary).contains(query.trim()) }
                for (item in list) EpisodeRow(item, navigate, unavailable)
                if (list.isEmpty()) Text("검색 결과가 없어요.", Modifier.padding(16.dp))
            }
        }
    }
}

@Composable
internal fun AudioHeader(title: String, back: () -> Unit, earth: Boolean = false) {
    Box(Modifier.fillMaxWidth().height(60.dp)) {
        Row(
            Modifier.align(Alignment.Center),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (earth) AudioArt("earth.png", null, Modifier.size(18.dp))
            Text(title, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
        }
        IconButton(onClick = back, modifier = Modifier.align(Alignment.CenterStart)) {
            Icon(painterResource(R.drawable.audio_back), "뒤로")
        }
    }
}

@Composable
private fun AudioHeading(label: String, click: (() -> Unit)? = null) {
    Row(
        Modifier.fillMaxWidth()
            .then(if (click != null) Modifier.clickable(onClick = click) else Modifier)
            .padding(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(
            label,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            fontSize = 14.sp,
            lineHeight = 20.sp,
            fontWeight = FontWeight.SemiBold,
        )
        if (click != null) Text("›", color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun EpisodeRow(
    item: Episode,
    navigate: (String) -> Unit,
    unavailable: () -> Unit,
    featured: Boolean = false,
) {
    Box(
        Modifier.fillMaxWidth()
            .then(
                if (featured) Modifier.padding(horizontal = 16.dp).clip(RoundedCornerShape(16.dp))
                else Modifier
            )
            .height(if (featured) 204.dp else 212.dp)
    ) {
        if (featured) AudioBackdrop(item.show.cover, Modifier.matchParentSize())
        val color = if (featured) Color.White else MaterialTheme.colorScheme.onSurface
        Column(
            Modifier.fillMaxSize()
                .padding(horizontal = 16.dp, vertical = if (featured) 12.dp else 16.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                AudioArt("wall-street-journal.png", null, Modifier.size(20.dp), 10)
                Text(
                    "월스트리트저널",
                    Modifier.weight(1f).padding(start = 8.dp),
                    color = color,
                    fontSize = 12.sp,
                )
                Text(
                    (when (item.id) {
                        "shakespeare" -> "2024.02.10"
                        "susan" -> "2024.05.03"
                        else -> "2024.05.06"
                    }) + " 22:00",
                    color = color,
                    fontSize = 12.sp,
                )
            }
            Row(
                Modifier.fillMaxWidth().padding(top = 8.dp).weight(1f).clickable {
                    navigate("/podcast-player?id=" + item.id)
                },
                horizontalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                Column(Modifier.weight(1f)) {
                    Text(
                        item.title,
                        color = color,
                        fontSize = 16.sp,
                        lineHeight = 24.sp,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        item.summary,
                        Modifier.padding(top = 4.dp),
                        color =
                            if (featured) color.copy(alpha = .5f)
                            else MaterialTheme.colorScheme.onSurfaceVariant,
                        fontSize = 14.sp,
                        lineHeight = 20.sp,
                        maxLines = 3,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                AudioArt(item.show.cover, null, Modifier.size(72.dp), 8)
            }
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(
                    Modifier.height(28.dp)
                        .clip(CircleShape)
                        .border(1.dp, color.copy(alpha = .2f), CircleShape)
                        .clickable(onClick = unavailable)
                        .padding(horizontal = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(
                        painterResource(R.drawable.audio_play),
                        "재생",
                        Modifier.size(16.dp),
                        tint = color,
                    )
                    Text(" 21분", color = color, fontSize = 12.sp)
                }
                Row(
                    Modifier.height(28.dp).clickable {
                        navigate("/comments?issue=podcast-" + item.id)
                    },
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(
                        painterResource(R.drawable.audio_comments),
                        null,
                        Modifier.size(20.dp),
                        tint = color,
                    )
                    Text(
                        "  댓글 (" + (if (item.id == "susan") 52 else 24) + ")",
                        color = color,
                        fontSize = 12.sp,
                    )
                }
            }
        }
    }
    if (!featured) HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = .25f))
}

@Composable
fun AudioPodcastMini(navigate: (String) -> Unit) {
    var error by rememberSaveable { mutableStateOf(false) }
    if (error)
        AlertDialog(
            onDismissRequest = { error = false },
            title = { Text("재생할 수 없습니다") },
            text = { Text("이 콘텐츠의 오디오가 아직 연결되어 있지 않습니다.") },
            confirmButton = { TextButton(onClick = { error = false }) { Text("확인") } },
        )
    val cover = "loudest-girl-in-the-world.webp"
    Box(
        Modifier.fillMaxWidth()
            .height(60.dp)
            .clip(RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp))
    ) {
        AudioBackdrop(cover, Modifier.matchParentSize())
        Row(
            Modifier.fillMaxSize().padding(horizontal = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Row(
                Modifier.weight(1f).clickable { navigate("/podcast-player?id=shakespeare") },
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                AudioArt(cover, null, Modifier.size(44.dp), 4)
                Text(
                    "윌이 있는 곳에서: 셰익스피어를 찾아서",
                    color = Color.White,
                    fontSize = 14.sp,
                    lineHeight = 20.sp,
                    maxLines = 2,
                )
            }
            AudioIcon(R.drawable.audio_rewind, "팟캐스트 10초 뒤로", 24) { error = true }
            AudioIcon(R.drawable.audio_play, "팟캐스트 재생", 40) { error = true }
        }
    }
}
