package kr.briefly.app

import android.graphics.BitmapFactory
import android.net.Uri
import android.text.Html
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import java.io.IOException
import java.net.URL
import javax.net.ssl.HttpsURLConnection
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONException
import org.json.JSONObject

internal class VideoSearchFailure(val status: Int) : IOException()

private val htmlEntity = Regex("&(?:#[0-9]+|#[xX][0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);")
private fun String.displayTitle() = htmlEntity.replace(this) {
    Html.fromHtml(it.value, Html.FROM_HTML_MODE_COMPACT).toString()
}

internal suspend fun searchRadioVideos(feed: String, term: String, ccOnly: Boolean): List<RadioYouTubeVideo> =
    withContext(Dispatchers.IO) {
        if (feed.isBlank()) throw VideoSearchFailure(503)
        val base = Uri.parse(feed)
        if (base.scheme != "https" || base.host.isNullOrEmpty()) throw VideoSearchFailure(503)
        val url = base.buildUpon().path(base.path.orEmpty().trimEnd('/') + "/youtube/search")
            .clearQuery().fragment(null).appendQueryParameter("q", term)
            .appendQueryParameter("license", if (ccOnly) "creativeCommon" else "any").build()
        val connection = URL(url.toString()).openConnection() as HttpsURLConnection
        try {
            connection.connectTimeout = 6000
            connection.readTimeout = 10000
            connection.instanceFollowRedirects = false
            if (connection.responseCode != 200) throw VideoSearchFailure(connection.responseCode)
            val rows = connection.inputStream.bufferedReader().use { JSONObject(it.readText()).getJSONArray("items") }
            List(rows.length()) { index ->
                val item = rows.getJSONObject(index)
                RadioYouTubeVideo(item.getString("videoId"), item.getString("title").displayTitle(),
                    item.getString("channelTitle").displayTitle(), item.getString("thumbnailUrl"))
            }
        } catch (error: JSONException) {
            throw IOException("Invalid video search response", error)
        } finally {
            connection.disconnect()
        }
    }

@Composable
internal fun YouTubeHeading(label: String, detail: String? = null) {
    val links = LocalUriHandler.current
    Row(Modifier.fillMaxWidth().padding(top = 20.dp), verticalAlignment = Alignment.CenterVertically) {
        IconButton(onClick = { links.openUri("https://www.youtube.com/") }) {
            Image(painterResource(R.drawable.youtube_icon), "YouTube", Modifier.size(30.dp))
        }
        Text(label, style = MaterialTheme.typography.titleSmall)
        if (detail != null) Text(detail, Modifier.padding(start = 8.dp),
            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
}

@Composable
internal fun RadioVideoRow(
    video: RadioYouTubeVideo, inShelf: Boolean, saved: Boolean, track: RadioTrack?, canRequest: Boolean,
    onRequest: (RadioTrack) -> Unit, onSave: () -> Unit, onRemove: () -> Unit,
) {
    val links = LocalUriHandler.current
    val preview by produceState<ImageBitmap?>(null, video.thumbnailUrl) {
        value = null
        val address = Uri.parse(video.thumbnailUrl)
        if (address.scheme == "https" && address.host?.endsWith(".ytimg.com") == true && address.userInfo == null) {
            value = withContext(Dispatchers.IO) {
                try {
                    val conn = URL(video.thumbnailUrl).openConnection() as HttpsURLConnection
                    try {
                        conn.connectTimeout = 4000
                        conn.readTimeout = 5000
                        conn.instanceFollowRedirects = false
                        conn.inputStream.use { BitmapFactory.decodeStream(it)?.asImageBitmap() }
                    } finally { conn.disconnect() }
                } catch (_: IOException) { null }
            }
        }
    }
    val type = MaterialTheme.typography
    val secondary = MaterialTheme.colorScheme.onSurfaceVariant
    val selection = when {
        track != null -> Modifier.clickable(enabled = canRequest, onClickLabel = "라디오 신청") { onRequest(track) }
        !inShelf && !saved -> Modifier.clickable(onClickLabel = "영상 보관", onClick = onSave)
        else -> Modifier
    }
    Column(Modifier.fillMaxWidth().testTag((if (inShelf) "youtube-saved-" else "youtube-result-") + video.videoId)) {
        Row(Modifier.fillMaxWidth().then(selection).padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Box(Modifier.width(96.dp).aspectRatio(16f / 9)) {
                preview?.let { Image(it, null, Modifier.fillMaxSize(), contentScale = ContentScale.Fit) }
            }
            Column(Modifier.weight(1f)) {
                Text(video.title, style = type.titleSmall)
                Text(video.channelTitle, style = type.bodySmall, color = secondary)
            }
        }
        Text(if (track == null) "Briefly 재생 권리 미확인" else "Briefly · ${track.version}",
            style = type.bodySmall, color = secondary)
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            TextButton(onClick = { links.openUri("https://www.youtube.com/watch?v=" + Uri.encode(video.videoId)) }) {
                Text("YouTube에서 보기", style = type.labelMedium)
            }
            Spacer(Modifier.weight(1f))
            if (track != null) TextButton(onClick = { onRequest(track) }, enabled = canRequest) { Text("라디오 신청") }
            if (inShelf) TextButton(onClick = onRemove) { Text("삭제") }
            else if (track == null) TextButton(onClick = onSave, enabled = !saved) { Text(if (saved) "보관됨" else "보관") }
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
    }
}
