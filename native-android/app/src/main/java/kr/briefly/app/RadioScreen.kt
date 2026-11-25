package kr.briefly.app

import android.net.Uri
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private val seoulZone = ZoneId.of("Asia/Seoul")
private val scheduleTime = DateTimeFormatter.ofPattern("HH:mm:ss").withZone(seoulZone)

@Composable
internal fun RadioScreen(uri: Uri, back: () -> Unit) {
    val context = LocalContext.current.applicationContext
    val controller = audioController(back)
    val catalog by RadioCatalog.updates.collectAsState()
    LaunchedEffect(context) {
        withContext(Dispatchers.IO) { RadioCatalog.load(context) }
        refreshRadioCatalog(context)
    }
    var playingId by remember(controller) { mutableStateOf(controller?.currentMediaItem?.mediaId) }
    var playingTitle by remember(controller) { mutableStateOf(controller?.mediaMetadata?.title?.toString()) }
    DisposableEffect(controller) {
        val listener = object : Player.Listener {
            override fun onEvents(player: Player, events: Player.Events) {
                playingId = player.currentMediaItem?.mediaId
                playingTitle = player.mediaMetadata.title?.toString()
            }
        }
        controller?.addListener(listener)
        onDispose { controller?.removeListener(listener) }
    }
    val listeningId = playingId?.takeIf { it.startsWith("radio:") }?.split(':')?.getOrNull(1)
    var chosenId by rememberSaveable { mutableStateOf(uri.getQueryParameter("channel")) }
    val stationData = catalog
    val channel = stationData?.channels?.run {
        find { it.id == chosenId } ?: find { it.id == listeningId } ?: firstOrNull()
    }
    LaunchedEffect(stationData) {
        if (stationData != null && stationData.channels.none { it.id == chosenId }) chosenId = null
    }
    val scope = rememberCoroutineScope()
    Column(Modifier.fillMaxSize()) {
        AudioHeader("24시간 라디오", back)
        if (stationData != null && listeningId != null && stationData.channels.none { it.id == listeningId }) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("듣던 채널의 편성이 종료됐어요.", Modifier.weight(1f))
                TextButton(onClick = { controller?.let { scope.launch { leaveRadio(it) } } }) { Text("청취 종료") }
            }
        }
        if (stationData == null || channel == null) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                if (stationData == null) CircularProgressIndicator() else Text("현재 편성된 채널이 없어요.")
            }
            return@Column
        }
        LazyRow(
            contentPadding = PaddingValues(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            items(stationData.channels, key = { it.id }) { station ->
                FilterChip(
                    selected = station.id == channel.id,
                    onClick = { chosenId = station.id },
                    label = { Text(station.title) },
                )
            }
        }
        RadioChannelPanel(channel, stationData, controller, listeningId, playingId, playingTitle,
            uri.getQueryParameter("request").orEmpty())
    }
}

@Composable
private fun RadioChannelPanel(
    channel: RadioChannel,
    catalog: RadioCatalog,
    controller: MediaController?,
    listeningId: String?,
    playingId: String?,
    playingTitle: String?,
    sharedText: String,
) {
    val now by produceState(System.currentTimeMillis(), channel) {
        while (true) {
            val instant = System.currentTimeMillis()
            value = instant
            val position = channel.at(instant)
            val untilNext = channel.slots[position.index].durationMs - position.offsetMs
            delay(minOf(untilNext, 60_000L - instant % 60_000L).coerceAtLeast(100L))
        }
    }
    val live = channel.slots[channel.at(now).index]
    val active = listeningId == channel.id
    val playingClipId = if (active) playingId?.substringAfterLast(':') else live.id
    val musicInfo = catalog.tracks.find { it.id == playingClipId || it.clip.id == playingClipId }
    var credit by remember(channel.id) { mutableStateOf<RadioTrack?>(null) }
    val scope = rememberCoroutineScope()
    var notice by remember(channel.id) { mutableStateOf("") }
    var showRequest by rememberSaveable { mutableStateOf(sharedText.isNotBlank()) }
    val dateTime = Instant.ofEpochMilli(now).atZone(seoulZone)
    val day = dateTime.toLocalDate()
    var chosenHour by rememberSaveable(day.toString()) { mutableIntStateOf(-1) }
    val hour = if (chosenHour < 0) dateTime.hour else chosenHour
    val schedule = remember(channel, day) { channel.schedule(day) }
    val hourStart = remember(day, hour) { day.atTime(hour, 0).atZone(seoulZone).toInstant().toEpochMilli() }
    val airings = remember(schedule, hourStart) {
        schedule.filter { it.startMs < hourStart + 3_600_000L && it.endMs > hourStart }
    }
    val listState = rememberLazyListState()
    LaunchedEffect(channel.id, showRequest, hour) { listState.scrollToItem(0) }
    LazyColumn(
        state = listState,
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        item {
            Surface(shape = RoundedCornerShape(16.dp), color = MaterialTheme.colorScheme.surface) {
                Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("${channel.title} · 현재 편성", style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(live.title, style = MaterialTheme.typography.titleMedium)
                    if (active) {
                        if (playingTitle != null) Text("내 재생 · $playingTitle", style = MaterialTheme.typography.bodyMedium)
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            AudioToggle(controller)
                            TextButton(onClick = {
                                controller?.let { scope.launch {
                                    if (!leaveRadio(it)) notice = "채널에서 나올 수 없어요. 다시 시도해 주세요."
                                } }
                            }) { Text("채널 나가기") }
                        }
                    } else {
                        Button(enabled = controller != null, onClick = {
                            controller?.let { scope.launch {
                                if (!tuneRadio(it, channel.id)) notice = "방송을 시작할 수 없어요. 다시 시도해 주세요."
                            } }
                        }) { Text("지금 방송 듣기") }
                    }
                    if (musicInfo != null && musicInfo.credit.isNotBlank()) {
                        TextButton(onClick = { credit = musicInfo }) { Text("${musicInfo.title} · 음원 정보") }
                    }
                }
            }
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(!showRequest, { showRequest = false; notice = "" }, { Text("하루 편성표") })
                FilterChip(showRequest, { showRequest = true; notice = "" }, { Text("신청곡") })
            }
        }
        if (notice.isNotBlank()) item {
            Text(notice, Modifier.semantics { liveRegion = LiveRegionMode.Polite },
                style = MaterialTheme.typography.bodyMedium)
        }
        if (showRequest) {
            item { RadioRequests(catalog, channel, controller, sharedText, onCredit = { credit = it }) }
        } else {
            item {
                Text("${day.monthValue}월 ${day.dayOfMonth}일 · 한국 시간", style = MaterialTheme.typography.titleSmall)
                val hours = rememberLazyListState(initialFirstVisibleItemIndex = (hour - 1).coerceAtLeast(0))
                LazyRow(state = hours, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    items(24) { h -> FilterChip(hour == h, { chosenHour = h }, { Text("${h}시") }) }
                }
            }
            items(airings, key = { it.startMs }) { airing ->
                val onAir = now >= airing.startMs && now < airing.endMs
                Row(
                    Modifier.fillMaxWidth().padding(vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.width(80.dp)) {
                        Text(scheduleTime.format(Instant.ofEpochMilli(airing.startMs)),
                            style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        if (airing.startMs < hourStart) Text(
                            if (hour == 0) "전날부터" else "이전 시간부터", style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    Text(airing.clip.title, Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
                    if (onAir) Text("방송 중", Modifier.padding(start = 8.dp), style = MaterialTheme.typography.labelSmall)
                }
                HorizontalDivider()
            }
        }
    }
    credit?.let { track ->
        val links = LocalUriHandler.current
        AlertDialog(
            onDismissRequest = { credit = null },
            title = { Text(track.title) },
            text = {
                Column {
                    Text(track.credit)
                    if (track.sourceUrl.isNotEmpty()) TextButton(onClick = { links.openUri(track.sourceUrl) }) { Text("원본 음원") }
                    if (track.licenseUrl.isNotEmpty()) TextButton(onClick = { links.openUri(track.licenseUrl) }) { Text("이용 조건") }
                }
            },
            confirmButton = { TextButton(onClick = { credit = null }) { Text("닫기") } },
        )
    }
}

@Composable
private fun RadioRequests(
    catalog: RadioCatalog, channel: RadioChannel, controller: MediaController?, shared: String,
    onCredit: (RadioTrack) -> Unit,
) {
    var input by rememberSaveable(shared) { mutableStateOf(shared) }
    var submitted by rememberSaveable(channel.id, shared) { mutableStateOf(false) }
    var feedback by rememberSaveable(channel.id, shared) { mutableStateOf("") }
    var adding by remember { mutableStateOf(false) }
    val matches = remember(catalog, input) { if (input.isBlank()) emptyList() else catalog.match(input.trim()) }
    val scope = rememberCoroutineScope()
    val focus = LocalFocusManager.current
    fun add(track: RadioTrack) {
        val player = controller ?: return
        if (adding) return
        adding = true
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
        val exact = if (isRadioLink(text)) matches.singleOrNull() else
            matches.filter { it.title.equals(text, ignoreCase = true) }.singleOrNull()
        if (exact != null) add(exact)
    }
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        OutlinedTextField(input, {
            input = it; submitted = false; feedback = ""
        }, Modifier.fillMaxWidth(), singleLine = true, label = { Text("곡명, 가수 또는 유튜브 링크") },
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Go),
            keyboardActions = KeyboardActions(onGo = { submit() }))
        Button(onClick = { submit() }, enabled = input.isNotBlank() && controller != null && !adding,
            modifier = Modifier.align(Alignment.End)) { Text("신청하기") }
        if (feedback.isNotBlank()) Text(feedback, Modifier.semantics { liveRegion = LiveRegionMode.Polite })
        if (input.isNotBlank() && matches.isEmpty() && (submitted || isRadioLink(input.trim()))) {
            Text("이 버전은 아직 재생할 수 없어요.", Modifier.semantics { liveRegion = LiveRegionMode.Polite })
        } else if (input.isNotBlank()) {
            matches.take(20).forEach { track ->
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(track.title, style = MaterialTheme.typography.titleSmall)
                        Text("${track.artist} · ${track.version}", style = MaterialTheme.typography.bodySmall)
                        if (track.credit.isNotBlank()) TextButton(onClick = { onCredit(track) }) { Text("음원 정보") }
                    }
                    OutlinedButton(onClick = { focus.clearFocus(); add(track) }, enabled = controller != null && !adding) {
                        Text("추가")
                    }
                }
                HorizontalDivider()
            }
            if (matches.size > 20) Text("더 정확한 곡명이나 버전을 입력해 주세요.", style = MaterialTheme.typography.bodySmall)
        }
    }
}
