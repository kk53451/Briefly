package kr.briefly.app

import android.content.ComponentName
import android.content.Context
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.*
import androidx.media3.common.Player
import androidx.media3.session.*
import java.util.Locale
import java.util.concurrent.Executor
import kotlinx.coroutines.delay
import org.json.JSONObject

private val artCache =
    object : android.util.LruCache<String, android.graphics.Bitmap>(8 * 1024 * 1024) {
        override fun sizeOf(key: String, value: android.graphics.Bitmap) = value.byteCount
    }

@Composable
internal fun AudioBackdrop(name: String, modifier: Modifier) {
    Box(modifier.background(androidx.compose.ui.graphics.Color(0xFF17363D))) {
        AudioArt(
            "backdrop-" + name.substringBeforeLast('.') + ".webp",
            null,
            Modifier.matchParentSize(),
            rounding = 0,
        )
        Box(
            Modifier.matchParentSize()
                .background(androidx.compose.ui.graphics.Color.Black.copy(alpha = .2f))
        )
    }
}

@Composable
internal fun AudioArt(name: String, label: String?, modifier: Modifier, rounding: Int = 12) {
    val assets = LocalContext.current.assets
    val bitmap by
        produceState<android.graphics.Bitmap?>(artCache.get(name), name) {
            value =
                artCache.get(name)
                    ?: kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
                        assets
                            .open("audio/" + name)
                            .use { requireNotNull(BitmapFactory.decodeStream(it)) }
                            .also { artCache.put(name, it) }
                    }
        }
    val image = bitmap
    if (image == null) Box(modifier)
    else
        Image(
            image.asImageBitmap(),
            label,
            modifier.clip(RoundedCornerShape(rounding.dp)),
            contentScale = ContentScale.Crop,
        )
}

@Composable
internal fun audioController(close: () -> Unit): MediaController? {
    val context = LocalContext.current.applicationContext
    var current by remember { mutableStateOf<MediaController?>(null) }
    var attempt by remember { mutableIntStateOf(0) }
    var failed by remember { mutableStateOf(false) }
    DisposableEffect(context, attempt) {
        var alive = true
        failed = false
        current = null
        val future =
            MediaController.Builder(
                    context,
                    SessionToken(context, ComponentName(context, AudioService::class.java)),
                )
                .setListener(
                    object : MediaController.Listener {
                        override fun onDisconnected(controller: MediaController) {
                            if (alive) {
                                current = null
                                failed = true
                            }
                        }
                    }
                )
                .buildAsync()
        future.addListener(
            {
                if (alive) {
                    runCatching { future.get() }
                        .onSuccess { current = it }
                        .onFailure { failed = true }
                }
            },
            Executor { runnable -> android.os.Handler(context.mainLooper).post(runnable) },
        )
        onDispose {
            alive = false
            MediaController.releaseFuture(future)
        }
    }
    if (failed)
        AlertDialog(
            onDismissRequest = close,
            title = { Text("재생 서비스 연결이 끊겼어요") },
            text = { Text("다시 연결하면 저장된 위치에서 들을 수 있어요.") },
            confirmButton = { TextButton(onClick = { attempt++ }) { Text("다시 연결") } },
            dismissButton = { TextButton(onClick = close) { Text("뒤로") } },
        )
    return current
}

@Composable
internal fun AudioToggle(player: MediaController?) {
    var playing by remember(player) { mutableStateOf(player?.playWhenReady == true) }
    DisposableEffect(player) {
        val listener =
            object : Player.Listener {
                override fun onEvents(p: Player, events: Player.Events) {
                    playing = p.playWhenReady && p.playbackState != Player.STATE_ENDED
                }
            }
        player?.addListener(listener)
        onDispose { player?.removeListener(listener) }
    }
    Button(
        onClick = {
            player?.let {
                if (playing) it.pause()
                else {
                    if (it.playbackState == Player.STATE_ENDED) it.seekTo(0)
                    it.play()
                }
            }
        },
        enabled = player != null,
    ) {
        Text(if (playing) "일시정지" else "재생")
    }
}

internal fun audioTime(ms: Long) =
    String.format(Locale.ROOT, "%02d:%02d", ms / 60000, ms / 1000 % 60)

@Composable
internal fun EditionPlayer(
    route: String,
    navigate: (String) -> Unit,
    player: MediaController?,
    sharedArtwork: Boolean = false,
) {
    val context = LocalContext.current

    val edition = remember {
        JSONObject(context.assets.open("audio/edition.json").bufferedReader().use { it.readText() })
    }
    val manifest = remember {
        JSONObject(
            context.assets.open("audio/audio-manifest.json").bufferedReader().use { it.readText() }
        )
    }
    val segments = manifest.getJSONArray("segments")
    val issues = edition.getJSONArray("issues")
    val uri = Uri.parse(route)
    val requested = uri.getQueryParameter("issue") ?: uri.getQueryParameter("issueId")
    var applied by rememberSaveable(route) { mutableStateOf(false) }
    LaunchedEffect(player, route) {
        val active = player ?: return@LaunchedEffect
        context
            .getSharedPreferences("audio", Context.MODE_PRIVATE)
            .edit()
            .putBoolean("opened", true)
            .apply()
        if (!applied) {
            for (i in 0 until segments.length()) {
                val segment = segments.getJSONObject(i)
                if (segment.getString("issueId") == requested)
                    active.seekTo((segment.getDouble("start") * 1000).toLong())
            }
            if (uri.getQueryParameter("play") == "1") active.play()
            applied = true
        }
    }
    Box(Modifier.fillMaxSize()) {
        AudioBackdrop("cover.webp", Modifier.matchParentSize())
        CompositionLocalProvider(
            LocalContentColor provides androidx.compose.ui.graphics.Color.White
        ) {
            Column(
                Modifier.fillMaxSize().padding(16.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                if (sharedArtwork) Spacer(Modifier.size(150.dp))
                else AudioArt("cover.webp", edition.getString("title"), Modifier.size(150.dp))
                Text("BRIEFLY · 024", Modifier.padding(top = 12.dp))
                var pos by remember { mutableLongStateOf(0L) }
                LaunchedEffect(player) {
                    while (player != null) {
                        pos = player.currentPosition
                        delay(250)
                    }
                }
                val selected =
                    (0 until segments.length()).lastOrNull {
                        pos >= (segments.getJSONObject(it).getDouble("start") * 1000).toLong()
                    } ?: 0
                val current = issues.getJSONObject(selected)
                Text(current.getString("short"), style = MaterialTheme.typography.headlineMedium)
                val duration = (manifest.getDouble("duration") * 1000).toLong()
                var scrub by remember { mutableStateOf<Float?>(null) }
                Slider(
                    value = scrub ?: pos.toFloat().coerceIn(0f, duration.toFloat()),
                    onValueChange = { scrub = it },
                    valueRange = 0f..duration.toFloat(),
                    onValueChangeFinished = {
                        scrub?.let {
                            pos = it.toLong()
                            player?.seekTo(pos)
                        }
                        scrub = null
                    },
                )
                Text(audioTime(pos) + " / " + audioTime(duration))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    TextButton(onClick = { player?.seekTo((pos - 10000).coerceAtLeast(0)) }) {
                        Text("−10초")
                    }
                    AudioToggle(player)
                    TextButton(onClick = { player?.seekTo((pos + 10000).coerceAtMost(duration)) }) {
                        Text("+10초")
                    }
                }
                Column(Modifier.verticalScroll(rememberScrollState())) {
                    Text(
                        current.getString("summary"),
                        Modifier.padding(vertical = 12.dp),
                        style = MaterialTheme.typography.titleMedium,
                    )
                    val paragraphs = current.getJSONArray("paragraphs")
                    for (p in 0 until paragraphs.length()) Text(
                        paragraphs.getString(p),
                        Modifier.padding(bottom = 12.dp),
                    )
                    for (i in 0 until issues.length()) {
                        val issue = issues.getJSONObject(i)
                        val start = (segments.getJSONObject(i).getDouble("start") * 1000).toLong()
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            TextButton(
                                onClick = {
                                    player?.seekTo(start)
                                    player?.play()
                                },
                                modifier = Modifier.weight(1f),
                            ) {
                                Text(audioTime(start) + "  " + issue.getString("short"))
                            }
                            TextButton(onClick = { navigate("/issues/" + issue.getString("id")) }) {
                                Text("읽기")
                            }
                        }
                    }
                }
            }
        }
    }
}
