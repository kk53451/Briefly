package kr.briefly.app

import android.content.SharedPreferences
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.media3.session.MediaController
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
internal fun RadioRequestScreen(
    catalog: RadioCatalog,
    channel: RadioChannel,
    controller: MediaController?,
    sharedText: String,
    currentTitle: String?,
    onBack: () -> Unit,
    onChannels: () -> Unit,
    onCredit: (RadioTrack) -> Unit,
) {
    val context = LocalContext.current.applicationContext
    val prefs = remember(context) { context.radioRequestPreferences() }
    val queueIds by produceState<List<String>>(emptyList(), prefs, channel.id) {
        val listener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
            if (key == null || key == channel.id) value = prefs.radioRequestIds(channel.id)
        }
        prefs.registerOnSharedPreferenceChangeListener(listener)
        value = prefs.radioRequestIds(channel.id)
        awaitDispose { prefs.unregisterOnSharedPreferenceChangeListener(listener) }
    }
    val queue = remember(catalog, queueIds) {
        val eligible = catalog.tracks.filter { it.requestAllowed }.associateBy { it.id }
        queueIds.mapNotNull(eligible::get)
    }
    val scheduled by produceState(channel.slots[channel.at(System.currentTimeMillis()).index], channel, currentTitle) {
        if (currentTitle != null) return@produceState
        while (true) {
            val position = channel.at(System.currentTimeMillis())
            val clip = channel.slots[position.index]
            value = clip
            delay((clip.durationMs - position.offsetMs).coerceAtLeast(1))
        }
    }
    val currentId = if (currentTitle != null) controller?.currentMediaItem?.mediaId?.substringAfterLast(':') else scheduled.id
    val currentTrack = catalog.tracks.find { it.id == currentId }
    val scope = rememberCoroutineScope()
    val focus = LocalFocusManager.current
    var input by rememberSaveable(sharedText) { mutableStateOf(sharedText) }
    var submitted by key(channel.id) { rememberSaveable(sharedText) { mutableStateOf(false) } }
    var feedback by key(channel.id) { rememberSaveable(sharedText) { mutableStateOf("") } }
    var adding by remember { mutableStateOf(false) }
    val matches = remember(catalog, input) { catalog.match(input) }
    fun add(track: RadioTrack) {
        val player = controller ?: return
        if (adding) return
        adding = true
        focus.clearFocus()
        scope.launch {
            try {
                if (queueRadioTrack(player, channel.id, track.id)) {
                    feedback = "${channel.title} 신청 목록에 ‘${track.title}’(${track.version})을 넣었어요."
                    input = ""
                    submitted = false
                } else feedback = "지금 이 버전을 추가할 수 없어요."
            } finally { adding = false }
        }
    }
    fun submit() {
        if (input.isBlank() || controller == null || adding) return
        focus.clearFocus()
        submitted = true
        feedback = ""
        val text = input.trim()
        val exact = if (isRadioLink(text)) matches.singleOrNull() else matches.singleOrNull { it.title.equals(text, true) }
        if (exact != null) add(exact)
    }

    val secondary = Color.White.copy(alpha = .76f)
    val tint = radioStationTint(channel)
    val backdrop = Brush.verticalGradient(listOf(tint, Color(0xFF181819)))
    CompositionLocalProvider(LocalContentColor provides Color.White) {
        Column(Modifier.fillMaxSize().background(backdrop).imePadding()) {
            Box(Modifier.fillMaxWidth().heightIn(min = 56.dp)) {
                IconButton(onClick = onBack, modifier = Modifier.align(Alignment.CenterStart)) {
                    Icon(painterResource(R.drawable.audio_back), "뒤로")
                }
                Text("내 신청곡", Modifier.align(Alignment.Center), fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                TextButton(onClick = onChannels, modifier = Modifier.align(Alignment.CenterEnd).semantics {
                    contentDescription = "채널 선택"
                }) { Text(channel.title, color = Color.White, fontSize = 14.sp) }
            }
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 24.dp),
            ) {
                item {
                    Row(
                        Modifier.fillMaxWidth().testTag("radio-now-playing")
                            .clip(RoundedCornerShape(16.dp)).background(Color.White.copy(alpha = .10f))
                            .border(1.dp, Color.White.copy(alpha = .20f), RoundedCornerShape(16.dp))
                            .padding(12.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        RadioStationCover(channel, Modifier.size(44.dp))
                        Column(Modifier.weight(1f)) {
                            Text(if (currentTitle != null) "내 재생" else "현재 편성", fontSize = 12.sp, color = secondary)
                            Text(currentTitle ?: scheduled.title, fontSize = 16.sp, lineHeight = 22.sp,
                                fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis)
                        }
                        if (currentTrack != null && currentTrack.credit.isNotBlank()) {
                            TextButton(onClick = { onCredit(currentTrack) }) { Text("음원 정보", color = Color.White) }
                        }
                    }
                }
                item {
                    Spacer(Modifier.height(18.dp))
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically) {
                        BasicTextField(
                            value = input,
                            onValueChange = { input = it; feedback = ""; submitted = false },
                            modifier = Modifier.weight(1f).testTag("radio-request-search").semantics {
                                contentDescription = "곡명, 가수 또는 유튜브 링크"
                            },
                            textStyle = TextStyle(color = Color.White, fontSize = 14.sp),
                            singleLine = true,
                            cursorBrush = SolidColor(Color.White),
                            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Go),
                            keyboardActions = KeyboardActions(onGo = { submit() }),
                            decorationBox = { inner ->
                                Row(
                                    Modifier.fillMaxWidth().heightIn(min = 48.dp).background(
                                        Color.Black.copy(alpha = .23f), RoundedCornerShape(24.dp))
                                        .border(1.dp, Color.White.copy(alpha = .2f), RoundedCornerShape(24.dp))
                                        .padding(horizontal = 12.dp, vertical = 8.dp),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Icon(painterResource(R.drawable.audio_search), null, Modifier.size(18.dp), tint = secondary)
                                    Box(Modifier.weight(1f)) {
                                        if (input.isEmpty()) Text("곡명, 가수 또는 유튜브 링크", fontSize = 14.sp,
                                            color = secondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                        inner()
                                    }
                                }
                            },
                        )
                        TextButton(onClick = { submit() }, enabled = input.isNotBlank() && controller != null && !adding) {
                            Text("신청하기", color = if (input.isNotBlank() && controller != null && !adding)
                                Color.White else Color.White.copy(alpha = .55f))
                        }
                    }
                    if (feedback.isNotBlank()) Text(feedback,
                        Modifier.padding(top = 8.dp).semantics { liveRegion = LiveRegionMode.Polite }, color = secondary)
                    if (input.isNotBlank() && matches.isEmpty() && (submitted || isRadioLink(input.trim()))) {
                        Text("이 버전은 아직 재생할 수 없어요.",
                            Modifier.padding(top = 8.dp).semantics { liveRegion = LiveRegionMode.Polite }, color = secondary)
                    }
                }
                if (input.isNotBlank() && matches.isNotEmpty()) {
                    items(matches.take(20), key = { "match-" + it.id }) { track ->
                        Row(Modifier.fillMaxWidth().padding(vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f).clickable { onCredit(track) }.padding(vertical = 4.dp)) {
                                Text(track.title, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                                Text("${track.artist} · ${track.version}", fontSize = 12.sp, color = secondary)
                            }
                            TextButton(onClick = { add(track) }, enabled = controller != null && !adding) {
                                Text("추가", color = Color.White)
                            }
                        }
                        HorizontalDivider(color = Color.White.copy(alpha = .14f))
                    }
                    if (matches.size > 20) item { Text("더 정확한 곡명이나 버전을 입력해 주세요.", color = secondary) }
                }
                item {
                    Text("신청 대기열", Modifier.padding(top = 22.dp, bottom = 6.dp),
                        fontSize = 14.sp, color = secondary, fontWeight = FontWeight.SemiBold)
                    if (queue.isEmpty()) Text("다음 음악 순서에는 기본 플레이리스트가 재생돼요.",
                        Modifier.padding(vertical = 12.dp), fontSize = 14.sp, lineHeight = 20.sp, color = secondary)
                }
                itemsIndexed(queue) { index, track ->
                    Row(Modifier.fillMaxWidth().testTag("radio-queue-$index").heightIn(min = 64.dp)
                        .clickable(onClickLabel = "음원 정보") { onCredit(track) }.padding(vertical = 8.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                        RadioStationCover(channel, Modifier.size(44.dp))
                        Column(Modifier.weight(1f)) {
                            Text(track.title, fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.SemiBold)
                            Text("${track.artist} · ${track.version}", fontSize = 12.sp, color = secondary)
                        }
                        Text("${track.clip.durationMs / 60000}:%02d".format(track.clip.durationMs / 1000 % 60),
                            fontSize = 12.sp, color = secondary)
                    }
                    HorizontalDivider(color = Color.White.copy(alpha = .14f))
                }
            }
        }
    }
}
