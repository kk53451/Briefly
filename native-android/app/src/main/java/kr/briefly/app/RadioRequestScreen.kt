package kr.briefly.app

import android.content.SharedPreferences
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.media3.session.MediaController
import java.util.Locale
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
    val eligible = remember(catalog) { catalog.tracks.filter { it.requestAllowed }.associateBy { it.id } }
    val queue = remember(eligible, queueIds) { queueIds.mapNotNull(eligible::get) }
    val available = remember(eligible, queueIds) {
        eligible.values.asSequence().filterNot { it.id in queueIds }.take(4).toList()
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

    var input by rememberSaveable(sharedText) { mutableStateOf(sharedText) }
    val term = input.trim()
    val matches = remember(catalog, term) { catalog.match(term) }
    val scope = rememberCoroutineScope()
    val focus = LocalFocusManager.current
    val messages = remember(channel.id) { SnackbarHostState() }
    var adding by remember { mutableStateOf(false) }

    fun add(track: RadioTrack) {
        val player = controller ?: return
        if (adding) return
        adding = true
        focus.clearFocus()
        scope.launch {
            val accepted = try {
                queueRadioTrack(player, channel.id, track.id)
            } finally {
                adding = false
            }
            if (accepted) input = ""
            messages.currentSnackbarData?.dismiss()
            messages.showSnackbar(if (accepted) "${channel.title} 신청 목록에 추가했어요." else "지금 이 버전을 추가할 수 없어요.")
        }
    }

    val colors = MaterialTheme.colorScheme
    val type = MaterialTheme.typography
    val canRequest = controller != null && !adding
    Box(Modifier.fillMaxSize().background(colors.background).imePadding()) {
        Column(Modifier.fillMaxSize()) {
            AudioHeader("내 신청곡", onBack)
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 40.dp),
            ) {
                item(key = "station") {
                    Row(Modifier.fillMaxWidth().testTag("radio-now-playing").padding(top = 8.dp, bottom = 20.dp),
                        horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
                        RadioStationCover(channel, Modifier.size(80.dp))
                        Column(Modifier.weight(1f)) {
                            Row(
                                Modifier.clickable(role = Role.Button, onClick = onChannels)
                                    .semantics { contentDescription = "채널 선택" }.heightIn(min = 48.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text("${channel.title} 라디오", Modifier.weight(1f, fill = false),
                                    style = type.titleLarge, fontWeight = FontWeight.SemiBold)
                                Icon(Icons.Filled.ArrowDropDown, null, Modifier.size(22.dp), tint = colors.onSurfaceVariant)
                            }
                            Text(if (currentTitle != null) "내 재생" else "현재 편성",
                                style = type.labelSmall, color = colors.onSurfaceVariant)
                            Text(currentTitle ?: scheduled.title, style = type.bodyMedium, color = colors.onBackground,
                                maxLines = 2, overflow = TextOverflow.Ellipsis)
                        }
                        if (currentTrack != null && currentTrack.credit.isNotBlank()) {
                            IconButton(onClick = { onCredit(currentTrack) }) {
                                Icon(Icons.Outlined.Info, "음원 정보", Modifier.size(20.dp), tint = colors.onSurfaceVariant)
                            }
                        }
                    }
                }
                item(key = "search") {
                    val hint = "곡명, 가수 또는 유튜브 링크"
                    var focused by remember { mutableStateOf(false) }
                    val centered = input.isEmpty() && !focused
                    BasicTextField(
                        value = input, onValueChange = { input = it },
                        modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)
                            .border(1.dp, colors.outlineVariant, CircleShape)
                            .testTag("radio-request-search").onFocusChanged { focused = it.isFocused }
                            .semantics { contentDescription = hint },
                        singleLine = true,
                        textStyle = type.bodyLarge.copy(color = colors.onBackground),
                        cursorBrush = SolidColor(colors.onBackground),
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                        keyboardActions = KeyboardActions(onSearch = {
                            val exact = if (isRadioLink(term)) matches.singleOrNull()
                                else matches.singleOrNull { it.title.equals(term, true) }
                            if (exact != null && canRequest) add(exact) else focus.clearFocus()
                        }),
                        decorationBox = { field ->
                            Row(Modifier.fillMaxWidth().padding(start = 12.dp, end = if (input.isEmpty()) 12.dp else 0.dp),
                                horizontalArrangement = if (centered) Arrangement.Center else Arrangement.Start,
                                verticalAlignment = Alignment.CenterVertically) {
                                Icon(painterResource(R.drawable.audio_search), null, Modifier.size(18.dp),
                                    tint = colors.onSurfaceVariant)
                                Spacer(Modifier.width(6.dp))
                                Box(if (centered) Modifier else Modifier.weight(1f)) {
                                    if (input.isEmpty()) Text(hint, style = type.bodyMedium, color = colors.onSurfaceVariant,
                                        maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    field()
                                }
                                if (input.isNotEmpty()) IconButton(onClick = { input = "" }) {
                                    Icon(Icons.Filled.Close, "검색어 지우기", Modifier.size(18.dp), tint = colors.onSurfaceVariant)
                                }
                            }
                        },
                    )
                }
                if (term.isNotEmpty()) {
                    item(key = "result-heading") { RequestHeading("검색 결과", matches.size) }
                    if (matches.isEmpty()) item {
                        Text(if (isRadioLink(term)) "이 버전은 아직 재생할 수 없어요." else "신청 가능한 곡을 찾지 못했어요.",
                            Modifier.padding(vertical = 12.dp).semantics { liveRegion = LiveRegionMode.Polite },
                            style = type.bodyMedium, color = colors.onSurfaceVariant)
                    }
                    items(matches, key = { "match-" + it.id }) { track ->
                        RequestTrackRow(track, onCredit = { onCredit(track) }) {
                            TextButton(onClick = { add(track) }, enabled = canRequest) {
                                Text("신청하기", style = type.labelMedium, fontWeight = FontWeight.SemiBold)
                            }
                        }
                    }
                } else {
                    item(key = "queue-heading") { RequestHeading("신청 대기열", queue.size) }
                    if (queue.isEmpty()) item {
                        Text("신청곡이 없으면 기본 선곡이 재생돼요.", Modifier.padding(vertical = 12.dp),
                            style = type.bodyMedium, color = colors.onSurfaceVariant)
                    }
                    itemsIndexed(queue) { index, track ->
                        RequestTrackRow(track, position = index + 1, onCredit = { onCredit(track) }) {
                            val seconds = track.clip.durationMs / 1000
                            Text("%d:%02d".format(Locale.ROOT, seconds / 60, seconds % 60),
                                style = type.labelSmall, color = colors.onSurfaceVariant)
                        }
                    }
                    if (available.isNotEmpty()) {
                        item(key = "available-heading") { RequestHeading("신청 가능한 곡") }
                        items(available, key = { "available-" + it.id }) { track ->
                            RequestTrackRow(track, onCredit = { onCredit(track) }) {
                                IconButton(onClick = { add(track) }, enabled = canRequest) {
                                    Icon(Icons.Filled.Add, "${track.title} 신청", Modifier.size(22.dp))
                                }
                            }
                        }
                    }
                }
            }
        }
        SnackbarHost(messages, Modifier.align(Alignment.BottomCenter).padding(8.dp)) { data ->
            Snackbar(snackbarData = data, containerColor = colors.onBackground, contentColor = colors.background)
        }
    }
}

@Composable
private fun RequestHeading(title: String, count: Int? = null) {
    val type = MaterialTheme.typography
    Row(Modifier.fillMaxWidth().padding(top = 26.dp, bottom = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(title, Modifier.semantics { heading() }, style = type.titleMedium)
        if (count != null) Text("${count}곡", style = type.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
}

@Composable
private fun RequestTrackRow(
    track: RadioTrack, position: Int? = null, onCredit: () -> Unit, trailing: @Composable () -> Unit,
) {
    val type = MaterialTheme.typography
    val muted = MaterialTheme.colorScheme.onSurfaceVariant
    val row = if (position == null) Modifier else Modifier.testTag("radio-queue-${position - 1}")
    Row(row.fillMaxWidth().heightIn(min = 68.dp).clickable(onClickLabel = "음원 정보", onClick = onCredit),
        horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
        if (position != null) {
            Text(position.toString(), Modifier.widthIn(min = 22.dp), style = type.labelMedium, color = muted)
        }
        Column(Modifier.weight(1f).padding(vertical = 8.dp)) {
            Text(track.title, style = type.titleSmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text("${track.artist} · ${track.version}", style = type.bodySmall, color = muted,
                maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
        trailing()
    }
    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
}
