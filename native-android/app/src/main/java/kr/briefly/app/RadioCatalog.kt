package kr.briefly.app

import android.content.Context
import android.util.AtomicFile
import android.util.Log
import java.io.File
import java.net.URI
import java.net.URL
import java.time.LocalDate
import java.time.ZoneId
import java.util.Locale
import javax.net.ssl.HttpsURLConnection
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONObject

internal data class RadioClip(val id: String, val title: String, val uri: String,
    val startMs: Long, val durationMs: Long, val music: Boolean)

internal data class RadioTrack(val id: String, val title: String, val artist: String, val version: String,
    val clip: RadioClip, val credit: String, val sourceUrl: String, val licenseUrl: String,
    val requestAllowed: Boolean, val youtubeIds: Set<String>)

internal data class RadioPosition(val index: Int, val offsetMs: Long)
internal data class RadioAiring(val startMs: Long, val endMs: Long, val clip: RadioClip)

internal fun isRadioLink(query: String): Boolean {
    val text = query.trim().lowercase(Locale.ROOT).removePrefix("www.")
    return text.contains("://") || listOf("youtube.com/", "m.youtube.com/", "music.youtube.com/", "youtu.be/").any(text::startsWith)
}

internal data class RadioChannel(val id: String, val title: String, val slots: List<RadioClip>) {
    private val ends = slots.runningFold(0L) { start, slot -> start + slot.durationMs }.drop(1)

    /** The broadcast clock is continuous across local midnight and independent of any device session. */
    fun at(epochMs: Long): RadioPosition {
        val offset = Math.floorMod(epochMs, ends.last())
        val insertion = ends.binarySearch(offset)
        val index = if (insertion < 0) -insertion - 1 else insertion + 1
        return RadioPosition(index, offset - if (index == 0) 0L else ends[index - 1])
    }

    fun schedule(day: LocalDate): List<RadioAiring> {
        val zone = ZoneId.of("Asia/Seoul")
        val midnight = day.atStartOfDay(zone).toInstant().toEpochMilli()
        val until = day.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli()
        val first = at(midnight)
        var index = first.index
        var time = midnight - first.offsetMs
        return buildList {
            while (time < until) {
                val clip = slots[index]
                add(RadioAiring(time, time + clip.durationMs, clip))
                time += clip.durationMs
                index = (index + 1) % slots.size
            }
        }
    }
}

internal class RadioCatalog(val channels: List<RadioChannel>, val tracks: List<RadioTrack>) {
    private val eligible = tracks.filter { it.requestAllowed }

    fun match(query: String): List<RadioTrack> {
        val text = query.trim()
        if (text.isEmpty()) return emptyList()
        if (isRadioLink(text)) {
            val url = runCatching { URI(if (text.contains("://")) text else "https://$text") }.getOrNull()
                ?: return emptyList()
            if (url.scheme?.lowercase(Locale.ROOT) !in setOf("http", "https") || url.userInfo != null) return emptyList()
            val path = url.path.orEmpty().trimEnd('/')
            val id = when (url.host?.lowercase(Locale.ROOT)) {
                "youtu.be" -> path.removePrefix("/")
                "youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com" -> when {
                    path == "/watch" -> url.rawQuery.orEmpty().split('&').singleOrNull { it.startsWith("v=") }?.substring(2)
                    path.substringBeforeLast('/') in setOf("/shorts", "/live", "/embed") -> path.substringAfterLast('/')
                    else -> null
                }
                else -> null
            } ?: return emptyList()
            return eligible.filter { id in it.youtubeIds }
        }
        val words = text.split(Regex("\\s+"))
        return eligible.filter { track ->
            val label = "${track.title} ${track.artist} ${track.version}"
            words.all { label.contains(it, ignoreCase = true) }
        }
    }

    companion object {
        private val current = MutableStateFlow<RadioCatalog?>(null)
        val updates = current.asStateFlow()

        private fun cache(context: Context) = AtomicFile(File(context.filesDir, "radio-feed-v1.json"))

        @Synchronized fun load(context: Context): RadioCatalog {
            current.value?.let { return it }
            val cached = if (context.getString(R.string.radio_feed_url).isNotBlank()) {
                runCatching { parse(cache(context).readFully().toString(Charsets.UTF_8)) }.getOrNull()
            } else null
            val catalog = cached ?: context.assets.open("radio/catalog.json").bufferedReader().use { parse(it.readText()) }
            current.value = catalog
            return catalog
        }

        private val refreshLock = Mutex()

        suspend fun refresh(context: Context): RadioCatalog = withContext(Dispatchers.IO) {
            refreshLock.withLock {
                val endpoint = context.getString(R.string.radio_feed_url)
                if (endpoint.isBlank()) return@withLock load(context)
                try {
                    require(URI(endpoint).scheme == "https")
                    val connection = URL(endpoint).openConnection() as HttpsURLConnection
                    val bytes = try {
                        connection.connectTimeout = 5000
                        connection.readTimeout = 5000
                        check(connection.responseCode == 200)
                        connection.inputStream.use { it.readBytes() }
                    } finally {
                        connection.disconnect()
                    }
                    val fresh = parse(bytes.toString(Charsets.UTF_8))
                    val file = cache(context)
                    val output = file.startWrite()
                    try {
                        output.write(bytes)
                        file.finishWrite(output)
                    } catch (error: Exception) {
                        file.failWrite(output)
                        throw error
                    }
                    current.value = fresh
                    fresh
                } catch (error: Exception) {
                    Log.w("BrieflyRadio", "Keeping the last playable schedule", error)
                    load(context)
                }
            }
        }

        internal fun parse(json: String): RadioCatalog {
            val root = JSONObject(json)
            fun JSONObject.ids(key: String): List<String> = getJSONArray(key).let { array ->
                List(array.length()) { array.getString(it) }
            }
            fun JSONObject.clip(music: Boolean): RadioClip {
                val uri = getString("uri")
                val location = URI(uri)
                require((location.scheme == "https" && !location.host.isNullOrBlank()) ||
                    (uri.startsWith("asset:///") && ".." !in location.path.split('/')))
                val duration = getLong("durationMs")
                val start = optLong("startMs")
                require(duration in 1000L..86_400_000L && start >= 0 && start <= Long.MAX_VALUE - duration)
                val id = getString("id")
                val title = getString("title")
                require(id.isNotBlank() && title.isNotBlank())
                return RadioClip(id, title, uri, start, duration, music)
            }
            val tracks = root.getJSONArray("tracks").objects().map { row ->
                val clip = row.clip(true)
                RadioTrack(clip.id, clip.title, row.getString("artist"), row.getString("version"), clip,
                    row.getString("credit"), row.getString("sourceUrl"), row.getString("licenseUrl"),
                    row.getBoolean("requestAllowed"), row.ids("youtubeIds").toSet())
            }
            val byId = tracks.associateBy { it.id }
            require(byId.size == tracks.size)
            val youtubeIds = tracks.flatMap { it.youtubeIds }
            require(youtubeIds.size == youtubeIds.toSet().size && youtubeIds.all { it.matches(Regex("[A-Za-z0-9_-]{11}")) })
            val channels = root.getJSONArray("channels").objects().map { row ->
                val programs = row.getJSONArray("programs").objects().map { it.clip(false) }
                val defaults = row.ids("defaultTrackIds").map { byId.getValue(it).clip }
                require(programs.isNotEmpty() && defaults.isNotEmpty())
                val slots = buildList {
                    var program = 0
                    var music = 0
                    do {
                        add(programs[program])
                        add(defaults[music])
                        program = (program + 1) % programs.size
                        music = (music + 1) % defaults.size
                    } while (program != 0 || music != 0)
                }
                val id = row.getString("id")
                require(id.isNotBlank() && ':' !in id)
                RadioChannel(id, row.getString("title"), slots)
            }
            require(channels.isNotEmpty() && channels.distinctBy { it.id }.size == channels.size)
            return RadioCatalog(channels, tracks)
        }
    }
}

internal suspend fun refreshRadioCatalog(context: Context): RadioCatalog = RadioCatalog.refresh(context)
