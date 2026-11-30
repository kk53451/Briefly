package kr.briefly.app

import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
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
private enum class RadioPage { Home, Channels, Requests }

@Composable
internal fun RadioScreen(uri: Uri, navigate: (String) -> Unit, back: () -> Unit) {
    val context = LocalContext.current.applicationContext
    val controller = audioController(back)
    val catalog by RadioCatalog.updates.collectAsState()
    LaunchedEffect(context) {
        withContext(Dispatchers.IO) { RadioCatalog.load(context) }
        refreshRadioCatalog(context)
    }

    var playingId by remember(controller) { mutableStateOf(controller?.currentMediaItem?.mediaId) }
    var playingTitle by remember(controller) { mutableStateOf(controller?.mediaMetadata?.title?.toString()) }
    var playing by remember(controller) {
        mutableStateOf(controller?.playWhenReady == true && controller.playbackState != Player.STATE_ENDED)
    }
    DisposableEffect(controller) {
        val listener = object : Player.Listener {
            override fun onEvents(player: Player, events: Player.Events) {
                playingId = player.currentMediaItem?.mediaId
                playingTitle = player.mediaMetadata.title?.toString()
                playing = player.playWhenReady && player.playbackState != Player.STATE_ENDED
            }
        }
        controller?.addListener(listener)
        onDispose { controller?.removeListener(listener) }
    }

    val sharedText = uri.getQueryParameter("request").orEmpty()
    val listeningId = playingId?.takeIf { it.startsWith("radio:") }?.split(':')?.getOrNull(1)
    var chosenId by rememberSaveable { mutableStateOf(uri.getQueryParameter("channel")) }
    var page by rememberSaveable { mutableStateOf(if (sharedText.isBlank()) RadioPage.Home else RadioPage.Requests) }
    var returnPage by rememberSaveable { mutableStateOf(RadioPage.Home) }
    val openChannels = { returnPage = page; page = RadioPage.Channels }
    val closePage = {
        when (page) {
            RadioPage.Channels -> page = returnPage
            RadioPage.Requests -> page = RadioPage.Home
            RadioPage.Home -> back()
        }
    }
    BackHandler(page != RadioPage.Home, closePage)
    val holder = rememberSaveableStateHolder()
    val data = catalog
    val channel = data?.channels?.run { find { it.id == chosenId } ?: find { it.id == listeningId } ?: firstOrNull() }
    var credit by remember { mutableStateOf<RadioTrack?>(null) }
    val scope = rememberCoroutineScope()

    if (data == null || channel == null) {
        Column(Modifier.fillMaxSize()) {
            AudioHeader("24시간 라디오", closePage)
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                if (data == null) CircularProgressIndicator() else Text("현재 편성된 채널이 없어요.")
            }
        }
        return
    }
    Column(Modifier.fillMaxSize()) {
        if (listeningId != null && data.channels.none { it.id == listeningId }) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("듣던 채널의 편성이 종료됐어요.", Modifier.weight(1f))
                TextButton(onClick = { controller?.let { scope.launch { leaveRadio(it) } } }) { Text("청취 종료") }
            }
        }
        Box(Modifier.weight(1f)) {
            when (page) {
                RadioPage.Home -> holder.SaveableStateProvider("home-" + channel.id) {
                    RadioHome(channel, data, controller, channel.id == listeningId, playingId, playingTitle, playing,
                        back, openChannels, { page = RadioPage.Requests }, { credit = it })
                }
                RadioPage.Channels -> RadioChannelChooser(data.channels, channel.id, onSelect = {
                    chosenId = it.id
                    page = returnPage
                }, onBack = closePage)
                RadioPage.Requests -> holder.SaveableStateProvider("requests") {
                    RadioRequestScreen(data, channel, controller, sharedText, playingTitle.takeIf { channel.id == listeningId },
                        closePage, openChannels, { credit = it })
                }
            }
            if (page != RadioPage.Requests) NavigationCap(Modifier.align(Alignment.BottomCenter))
        }
        if (page != RadioPage.Requests) BottomTabs("/podcasts", navigate)
    }

    credit?.let { track ->
        val links = LocalUriHandler.current
        AlertDialog(onDismissRequest = { credit = null }, title = { Text(track.title) },
            text = {
                Column {
                    Text(track.credit)
                    if (track.sourceUrl.isNotEmpty()) TextButton(onClick = { links.openUri(track.sourceUrl) }) { Text("원본 음원") }
                    if (track.licenseUrl.isNotEmpty()) TextButton(onClick = { links.openUri(track.licenseUrl) }) { Text("이용 조건") }
                }
            },
            confirmButton = { TextButton(onClick = { credit = null }) { Text("닫기") } })
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun RadioHome(
    channel: RadioChannel, catalog: RadioCatalog, controller: MediaController?, active: Boolean,
    playingId: String?, playingTitle: String?, playing: Boolean, back: () -> Unit,
    openChannels: () -> Unit, openRequests: () -> Unit, onCredit: (RadioTrack) -> Unit,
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
    val creditId = if (active) playingId?.substringAfterLast(':') else live.id
    val track = catalog.tracks.find { it.id == creditId }
    val dateTime = Instant.ofEpochMilli(now).atZone(seoulZone)
    val day = dateTime.toLocalDate()
    val midnight = day.atStartOfDay(seoulZone).toInstant().toEpochMilli()
    var chosenHour by rememberSaveable(day.toEpochDay()) { mutableStateOf<Int?>(null) }
    val schedule = remember(channel, day) { channel.schedule(day) }
    val hour = chosenHour
    val hourStart = midnight + (hour ?: dateTime.hour) * 3_600_000L
    val airings = remember(schedule, now, hour) {
        if (hour == null) schedule.dropWhile { it.endMs <= now }
        else schedule.filter { it.startMs < hourStart + 3_600_000L && it.endMs > hourStart }
    }
    val scope = rememberCoroutineScope()
    var notice by remember(channel.id) { mutableStateOf("") }
    val programList = rememberLazyListState()
    fun selectHour(value: Int?) {
        chosenHour = value
        if (programList.firstVisibleItemIndex > 0) {
            programList.requestScrollToItem(if (notice.isBlank()) 1 else 2)
        }
    }
    LazyColumn(Modifier.fillMaxSize().testTag("radio-program-list"), state = programList,
        contentPadding = PaddingValues(bottom = 48.dp)) {
        item(key = "hero") {
            RadioChannelHero(channel, if (active) playingTitle ?: live.title else live.title,
                active, playing, controller != null,
                onPlay = {
                    controller?.let { player ->
                        when {
                            !active || player.playbackState == Player.STATE_ENDED -> scope.launch {
                                if (!tuneRadio(player, channel.id)) notice = "방송을 시작할 수 없어요. 다시 시도해 주세요."
                            }
                            playing -> player.pause()
                            else -> player.play()
                        }
                    }
                },
                onLeave = { controller?.let { scope.launch {
                    if (!leaveRadio(it)) notice = "채널에서 나올 수 없어요. 다시 시도해 주세요."
                } } },
                onChannels = openChannels, onBack = back,
                onCredit = track?.takeIf { it.credit.isNotBlank() }?.let { { onCredit(it) } },
            )
        }
        if (notice.isNotBlank()) item(key = "notice") {
            Text(notice, Modifier.padding(16.dp).semantics { liveRegion = LiveRegionMode.Polite })
        }
        stickyHeader(key = "schedule") {
            Column(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.background)) {
                Row(Modifier.fillMaxWidth().padding(start = 16.dp, end = 6.dp, top = 6.dp),
                    verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("하루 편성표", fontSize = 20.sp, lineHeight = 28.sp, fontWeight = FontWeight.Bold)
                        Text("${day.monthValue}월 ${day.dayOfMonth}일 · 한국 시간", fontSize = 12.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    TextButton(onClick = openRequests) {
                        Text("내 신청곡", color = MaterialTheme.colorScheme.onBackground, fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.width(4.dp))
                        Text("›", color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                val hourRail = rememberLazyListState(initialFirstVisibleItemIndex = (hour ?: dateTime.hour).coerceAtLeast(0))
                Row(Modifier.fillMaxWidth().selectableGroup().padding(start = 8.dp, end = 8.dp),
                    verticalAlignment = Alignment.CenterVertically) {
                    ScheduleHour("지금", hour == null) {
                        selectHour(null)
                        scope.launch { hourRail.scrollToItem(dateTime.hour) }
                    }
                    LazyRow(state = hourRail, modifier = Modifier.weight(1f).testTag("radio-schedule-hours")) {
                        items(24, key = { it }) { h -> ScheduleHour("${h}시", hour == h) { selectHour(h) } }
                    }
                }
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            }
        }
        items(airings, key = { it.startMs }, contentType = { "airing" }) { airing ->
            val current = now >= airing.startMs && now < airing.endMs
            TimelineRow(airing, channel.title, current, airing.startMs < midnight)
        }
    }
}

@Composable
private fun ScheduleHour(text: String, selected: Boolean, onClick: () -> Unit) {
    Box(Modifier.heightIn(min = 44.dp).widthIn(min = 44.dp)
        .selectable(selected, role = Role.Tab, onClick = onClick).padding(horizontal = 8.dp),
        contentAlignment = Alignment.Center) {
        Text(text, fontSize = 14.sp, fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal,
            color = if (selected) MaterialTheme.colorScheme.onBackground else MaterialTheme.colorScheme.onSurfaceVariant)
        if (selected) Spacer(Modifier.align(Alignment.BottomCenter).size(17.dp, 2.dp)
            .clip(CircleShape).background(MaterialTheme.colorScheme.onBackground))
    }
}

@Composable
private fun TimelineRow(airing: RadioAiring, channelTitle: String, current: Boolean, previousDay: Boolean) {
    val colors = MaterialTheme.colorScheme
    val rail = colors.outlineVariant
    val dot = if (current) Color(0xff77cc42) else colors.onSurfaceVariant
    Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp).height(IntrinsicSize.Min)) {
        Canvas(Modifier.width(12.dp).fillMaxHeight()) {
            val x = size.width / 2
            drawLine(rail, Offset(x, 0f), Offset(x, size.height), 1.dp.toPx())
            drawCircle(dot, if (current) 4.dp.toPx() else 2.5.dp.toPx(), Offset(x, 21.dp.toPx()))
        }
        Column(Modifier.weight(1f).padding(start = 10.dp)) {
            Row(Modifier.fillMaxWidth().padding(top = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                val kind = if (airing.clip.music) "음악" else "${channelTitle} 코너"
                Text(if (current) "방송 중 · $kind" else kind, Modifier.weight(1f),
                    fontSize = 12.sp, lineHeight = 18.sp, fontWeight = FontWeight.SemiBold,
                    color = if (current) colors.onBackground else colors.onSurfaceVariant)
                val time = scheduleTime.format(Instant.ofEpochMilli(airing.startMs))
                Text(if (previousDay) "전날 $time" else time, fontSize = 12.sp, lineHeight = 18.sp,
                    color = colors.onSurfaceVariant)
            }
            Text(airing.clip.title, Modifier.padding(top = 3.dp, bottom = 12.dp),
                fontSize = 16.sp, lineHeight = 23.sp, fontWeight = if (current) FontWeight.Bold else FontWeight.Medium)
            HorizontalDivider(color = colors.outlineVariant)
        }
    }
}
