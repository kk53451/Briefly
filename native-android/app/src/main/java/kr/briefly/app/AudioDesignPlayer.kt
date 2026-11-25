package kr.briefly.app

import android.content.Context
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.*
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.*
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.*
import kotlin.math.roundToInt

private const val sourceText =
    "로스앤젤레스 동쪽, 캘리포니아의 외딴 사막에 자리한 조슈아트리는 팬데믹 기간 주에서 가장 뜨거운 부동산 시장이었습니다. 이제 높아진 금리와 과잉 공급된 단기 임대 시장, 코로나 이전 일상으로의 복귀가 시장을 다시 현실로 끌어내렸습니다."

@Composable
internal fun AudioDesignPlayer(
    path: String,
    episode: Episode,
    episodes: List<Episode>,
    shows: List<Show>,
    navigate: (String) -> Unit,
    back: () -> Unit,
    unavailable: () -> Unit,
) {
    val playlist = path == "/playlist"
    val article = path == "/article-player"
    val context = LocalContext.current
    val audio = remember { context.getSharedPreferences("audio", Context.MODE_PRIVATE) }
    val prefs = remember { context.getSharedPreferences("briefly", Context.MODE_PRIVATE) }
    var ids by remember {
        mutableStateOf(
            audio
                .getString("playlist", defaultPlaylist.joinToString(","))
                .orEmpty()
                .split(",")
                .filter { key -> episodes.any { it.id == key } }
        )
    }
    var selected by rememberSaveable { mutableStateOf("shakespeare") }
    val current = if (playlist) episodes.first { it.id == selected } else episode
    val key =
        if (article) "chatgpt"
        else if (playlist) "podcast:" + current.id else "podcast-" + current.id
    var saved by
        remember(key) { mutableStateOf(key in prefs.getStringSet("saved", emptySet()).orEmpty()) }
    val cover =
        when {
            article -> "chatgpt.webp"
            playlist -> shows.first().cover
            else -> current.show.cover
        }
    val title = if (article) "오픈AI, GPT-4 공개… 인간 90%보다 높은 수능 성적" else current.title
    val source = article || current.id == "shakespeare"
    val max = if (playlist || source) 625f else 1260f
    var position by
        rememberSaveable(path, current.id) { mutableFloatStateOf(if (playlist) 0f else 25f) }
    var repeat by rememberSaveable { mutableStateOf(false) }
    var menu by rememberSaveable { mutableStateOf<String?>(null) }
    fun update(next: List<String>) {
        ids = next
        audio.edit().putString("playlist", next.joinToString(",")).apply()
    }
    fun move(id: String, by: Int) {
        val old = ids.indexOf(id)
        if (old < 0) return
        val to = (old + by).coerceIn(0, ids.lastIndex)
        if (old != to)
            update(
                ids.toMutableList().apply {
                    removeAt(old)
                    add(to, id)
                }
            )
    }
    val white = Color.White
    Box(Modifier.fillMaxSize()) {
        AudioBackdrop(cover, Modifier.matchParentSize())
        CompositionLocalProvider(LocalContentColor provides white) {
            Column(Modifier.fillMaxSize()) {
                Row(
                    Modifier.fillMaxWidth().height(52.dp),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (!playlist) {
                        AudioArt(
                            if (article) "cnn.png" else cover,
                            null,
                            Modifier.size(if (article) 20.dp else 16.dp),
                            if (article) 10 else 0,
                        )
                        Spacer(Modifier.width(8.dp))
                    }
                    Text(
                        if (playlist) "재생목록" else if (article) "CNN" else current.show.title,
                        fontSize = 16.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
                if (playlist) {
                    Row(
                        Modifier.padding(horizontal = 16.dp, vertical = 8.dp)
                            .fillMaxWidth()
                            .height(68.dp)
                            .clip(RoundedCornerShape(16.dp))
                            .background(white.copy(alpha = .10f))
                            .border(1.dp, white.copy(alpha = .2f), RoundedCornerShape(16.dp))
                            .clickable { navigate("/podcast-player?id=" + selected) }
                            .padding(12.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        AudioArt(cover, null, Modifier.size(44.dp), 4)
                        Text(current.title, fontSize = 14.sp, lineHeight = 20.sp)
                    }
                    Column(
                        Modifier.weight(1f)
                            .fillMaxWidth()
                            .verticalScroll(rememberScrollState())
                            .padding(horizontal = 16.dp)
                    ) {
                        val rowHeight = with(LocalDensity.current) { 68.dp.toPx() }
                        for (id in ids) {
                            val item = episodes.first { it.id == id }
                            Row(
                                Modifier.fillMaxWidth().height(67.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Row(
                                    Modifier.weight(1f).clickable { selected = id },
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    AudioArt(cover, null, Modifier.size(44.dp), 4)
                                    Text(
                                        item.title,
                                        fontSize = 14.sp,
                                        lineHeight = 20.sp,
                                        maxLines = 2,
                                    )
                                }
                                AudioLabel("×", item.title + " 목록에서 삭제") { update(ids - id) }
                                var dy by remember(id) { mutableFloatStateOf(0f) }
                                Box(
                                    Modifier.draggable(
                                        rememberDraggableState { dy += it },
                                        Orientation.Vertical,
                                        onDragStopped = {
                                            move(id, (dy / rowHeight).roundToInt())
                                            dy = 0f
                                        },
                                    )
                                ) {
                                    AudioLabel("⠿", item.title + " 순서 변경") { menu = id }
                                }
                            }
                            HorizontalDivider(color = white.copy(alpha = .1f))
                        }
                        if (ids.isEmpty()) Text("재생목록이 비어 있어요.", Modifier.padding(24.dp))
                    }
                } else {
                    Row(
                        Modifier.fillMaxWidth()
                            .height(92.dp)
                            .padding(horizontal = 16.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        AudioArt(
                            cover,
                            null,
                            Modifier.width(72.dp).height(if (article) 54.dp else 72.dp),
                            4,
                        )
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(
                                if (source) "2023년 1월 · 10분 33초" else "2024.05.06 22:00 · 21분",
                                fontSize = 12.sp,
                            )
                            Text(
                                title,
                                fontSize = 18.sp,
                                lineHeight = 28.sp,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                    val shape = RoundedCornerShape(16.dp)
                    Box(
                        Modifier.weight(1f)
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 8.dp)
                            .clip(shape)
                            .background(white.copy(alpha = .10f))
                            .border(1.5.dp, white.copy(alpha = .20f), shape)
                    ) {
                        Text(
                            buildAnnotatedString {
                                if (source) {
                                    val split = sourceText.indexOf(" 임대")
                                    append(sourceText.take(split))
                                    withStyle(SpanStyle(color = white.copy(alpha = .2f))) {
                                        append(sourceText.drop(split) + "\n\n" + sourceText)
                                    }
                                } else append(current.summary)
                            },
                            Modifier.verticalScroll(rememberScrollState()).padding(15.dp),
                            fontSize = 18.sp,
                            lineHeight = 28.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                }
                Column(Modifier.padding(horizontal = 20.dp)) {
                    Slider(
                        value = position,
                        onValueChange = { if (playlist) unavailable() else position = it },
                        valueRange = 0f..max,
                        modifier =
                            Modifier.height(28.dp).semantics { contentDescription = "재생 위치 조절" },
                        colors =
                            SliderDefaults.colors(
                                thumbColor = white,
                                activeTrackColor = white,
                                inactiveTrackColor = white.copy(alpha = .3f),
                            ),
                    )
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(audioTime((position * 1000).toLong()), fontSize = 12.sp)
                        Text(audioTime((max * 1000).toLong()), fontSize = 12.sp)
                    }
                }
                Row(
                    Modifier.height(84.dp).fillMaxWidth().padding(horizontal = 16.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    AudioIcon(R.drawable.audio_repeat, "한 곡 반복", 28, if (repeat) 1f else .75f) {
                        if (playlist) unavailable() else repeat = !repeat
                    }
                    AudioIcon(R.drawable.audio_rewind, "10초 뒤로", 36) {
                        if (playlist) unavailable()
                        else position = (position - 10).coerceAtLeast(0f)
                    }
                    AudioIcon(R.drawable.audio_play, "재생", 64, click = unavailable)
                    AudioIcon(R.drawable.audio_forward, "10초 앞으로", 36) {
                        if (playlist) unavailable()
                        else position = (position + 10).coerceAtMost(max)
                    }
                    AudioIcon(R.drawable.audio_library, if (playlist) "재생목록 관리" else "재생목록", 28) {
                        if (playlist) menu = "restore" else navigate("/playlist")
                    }
                }
                Row(
                    Modifier.height(56.dp)
                        .fillMaxWidth()
                        .background(Color.Black)
                        .padding(horizontal = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    AudioIcon(R.drawable.audio_back, "뒤로", 24, click = back)
                    Spacer(Modifier.weight(1f))
                    Row(
                        Modifier.clip(CircleShape)
                            .background(Color.DarkGray)
                            .clickable {
                                navigate(
                                    "/comments?issue=" +
                                        if (article) "chatgpt" else "podcast-" + current.id
                                )
                            }
                            .padding(horizontal = 12.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(painterResource(R.drawable.audio_comments), "댓글", Modifier.size(20.dp))
                        Text(" 125", fontSize = 14.sp)
                    }
                    AudioIcon(R.drawable.audio_listen, "기사 듣기", 24) {
                        if (playlist) navigate("/podcast-player?id=" + selected) else unavailable()
                    }
                    AudioLabel("Aa", "읽기 설정 열기") { navigate("/reading-settings") }
                    AudioIcon(
                        R.drawable.audio_bookmark,
                        if (saved) "기사 저장 해제" else "기사 저장",
                        24,
                        if (saved) 1f else .75f,
                    ) {
                        val next = prefs.getStringSet("saved", emptySet()).orEmpty().toMutableSet()
                        if (saved) next.remove(key) else next.add(key)
                        prefs.edit().putStringSet("saved", next).apply()
                        saved = !saved
                    }
                }
            }
        }
    }
    menu?.let { id ->
        AlertDialog(
            onDismissRequest = { menu = null },
            title = { Text(if (id == "restore") "재생목록 관리" else "순서 변경") },
            text = {
                Column {
                    if (id == "restore")
                        TextButton(
                            onClick = {
                                update(defaultPlaylist)
                                menu = null
                            }
                        ) {
                            Text("에피소드 모두 담기")
                        }
                    else
                        for ((label, by) in listOf("위로 이동" to -1, "아래로 이동" to 1)) TextButton(
                            enabled = ids.indexOf(id) + by in ids.indices,
                            onClick = {
                                move(id, by)
                                menu = null
                            },
                        ) {
                            Text(label)
                        }
                }
            },
            confirmButton = { TextButton(onClick = { menu = null }) { Text("닫기") } },
        )
    }
}

@Composable
private fun AudioLabel(glyph: String, label: String, click: () -> Unit) {
    Box(
        Modifier.size(42.dp)
            .semantics { contentDescription = label }
            .clickable(role = Role.Button, onClick = click),
        contentAlignment = Alignment.Center,
    ) {
        Text(glyph, fontSize = 21.sp)
    }
}

@Composable
internal fun AudioIcon(
    icon: Int,
    label: String,
    size: Int,
    opacity: Float = 1f,
    click: () -> Unit,
) {
    Box(
        Modifier.size(size.coerceAtLeast(44).dp).clickable(role = Role.Button, onClick = click),
        contentAlignment = Alignment.Center,
    ) {
        Image(painterResource(icon), label, Modifier.size(size.dp).alpha(opacity))
    }
}
