package kr.briefly.app

import android.content.Context
import android.content.SharedPreferences
import android.os.Bundle
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.MediaController
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionResult
import kotlin.coroutines.resume
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import org.json.JSONArray

internal object RadioCommands {
    val tune = SessionCommand("kr.briefly.radio.TUNE", Bundle.EMPTY)
    val request = SessionCommand("kr.briefly.radio.REQUEST", Bundle.EMPTY)
    val leave = SessionCommand("kr.briefly.radio.LEAVE", Bundle.EMPTY)
}

private suspend fun MediaController.radioCommand(
    command: SessionCommand,
    channelId: String? = null,
    trackId: String? = null,
): Boolean = suspendCancellableCoroutine { reply ->
    val args = Bundle().apply {
        putString("channel", channelId)
        putString("track", trackId)
    }
    val result = sendCustomCommand(command, args)
    result.addListener({
        if (reply.isActive) {
            reply.resume(runCatching { result.get().resultCode == SessionResult.RESULT_SUCCESS }.getOrDefault(false))
        }
    }, { it.run() })
    reply.invokeOnCancellation { result.cancel(false) }
}

internal suspend fun tuneRadio(controller: MediaController, channelId: String) =
    controller.radioCommand(RadioCommands.tune, channelId)

internal suspend fun queueRadioTrack(controller: MediaController, channelId: String, trackId: String) =
    controller.radioCommand(RadioCommands.request, channelId, trackId)

internal suspend fun leaveRadio(controller: MediaController) = controller.radioCommand(RadioCommands.leave)

internal fun Context.radioRequestPreferences(): SharedPreferences =
    getSharedPreferences("radio-requests", Context.MODE_PRIVATE)

internal fun SharedPreferences.radioRequestIds(channelId: String): MutableList<String> {
    val ids = JSONArray(getString(channelId, "[]"))
    return MutableList(ids.length()) { ids.getString(it) }
}

internal fun RadioChannel.liveAtRollover(
    previous: RadioChannel, playedRequest: Boolean, nowMs: Long,
): RadioPosition? =
    if (!playedRequest && slots != previous.slots) at(nowMs) else null

/** The service owns the playout cursor, including while every activity is stopped. */
@androidx.annotation.OptIn(androidx.media3.common.util.UnstableApi::class)
internal class RadioPlayback(private val context: Context, private val player: ExoPlayer) : Player.Listener {
    private val requests = context.radioRequestPreferences()
    private var channel: RadioChannel? = null
    private var playedRequest = false
    private var consecutiveErrors = 0
    private var refreshJob: Job? = null
    private data class Slot(val channel: RadioChannel, val index: Int, val requestId: String?)

    private fun store(channelId: String, ids: List<String>) {
        requests.edit().putString(channelId, JSONArray(ids).toString()).apply()
    }

    private fun item(channel: RadioChannel, index: Int, request: RadioTrack? = null): MediaItem {
        val clip = request?.clip ?: channel.slots[index]
        return MediaItem.Builder()
            .setMediaId("radio:${channel.id}:$index:" + (request?.let { "request:${it.id}" } ?: clip.id))
            .setUri(clip.uri)
            .setClippingConfiguration(
                MediaItem.ClippingConfiguration.Builder()
                    .setStartPositionMs(clip.startMs)
                    .setEndPositionMs(clip.startMs + clip.durationMs)
                    .build()
            )
            .setMediaMetadata(
                MediaMetadata.Builder()
                    .setTitle(request?.title ?: clip.title)
                    .setArtist(request?.artist ?: channel.title)
                    .setAlbumTitle(channel.title)
                    .build()
            )
            .setTag(Slot(channel, index, request?.id))
            .build()
    }

    private fun next(channel: RadioChannel, current: Int): MediaItem {
        val catalog = RadioCatalog.load(context)
        val index = (current + 1) % channel.slots.size
        // Finish this edition of the schedule before adopting newly published programs.
        val scheduled = if (index == 0) catalog.channels.find { it.id == channel.id } ?: channel else channel
        val requested =
            if (scheduled.slots[index].music) {
                val tracks = catalog.tracks.filter { it.requestAllowed }.associateBy { it.id }
                val ids = requests.radioRequestIds(channel.id)
                if (ids.retainAll(tracks.keys)) store(channel.id, ids)
                ids.firstOrNull()?.let(tracks::get)
            } else null
        return item(scheduled, index, requested)
    }

    private fun updateUpcoming() {
        val current = player.currentMediaItem?.localConfiguration?.tag as? Slot ?: return
        val index = player.currentMediaItemIndex + 1
        val following = next(current.channel, current.index)
        if (index < player.mediaItemCount && player.getMediaItemAt(index) != following) {
            player.replaceMediaItem(index, following)
        }
    }

    private fun reconcileRequest(current: MediaItem, slot: Slot): Boolean {
        val id = slot.requestId ?: return false
        val allowed = RadioCatalog.load(context).tracks.find { it.id == id && it.requestAllowed }
        val authorized = item(slot.channel, slot.index, allowed)
        if (current == authorized) return false
        val offset = if (allowed == null) 0L else player.currentPosition.coerceIn(0, allowed.clip.durationMs - 1)
        player.setMediaItems(listOf(authorized, next(slot.channel, slot.index)), 0, offset)
        player.prepare()
        return true
    }

    private fun installLive(selected: RadioChannel, live: RadioPosition) {
        channel = selected
        player.setMediaItems(
            listOf(item(selected, live.index), next(selected, live.index)),
            0, live.offsetMs,
        )
        player.prepare()
    }

    fun tune(channelId: String): Boolean {
        val fresh = RadioCatalog.load(context)
        val selected = fresh.channels.find { it.id == channelId } ?: return false
        playedRequest = false
        consecutiveErrors = 0
        player.repeatMode = Player.REPEAT_MODE_OFF
        player.shuffleModeEnabled = false
        installLive(selected, selected.at(System.currentTimeMillis()))
        player.play()
        if (refreshJob == null) {
            refreshJob = CoroutineScope(Dispatchers.Main.immediate).launch {
                while (true) {
                    delay(30 * 60_000L)
                    if (player.playWhenReady) {
                        refreshRadioCatalog(context)
                        val current = player.currentMediaItem ?: continue
                        val slot = current.localConfiguration?.tag as? Slot ?: continue
                        if (!reconcileRequest(current, slot)) updateUpcoming()
                    }
                }
            }
        }
        return true
    }

    fun clear() {
        refreshJob?.cancel()
        refreshJob = null
        channel = null
        playedRequest = false
    }

    fun request(channelId: String, trackId: String): Boolean {
        val fresh = RadioCatalog.load(context)
        if (fresh.channels.none { it.id == channelId } ||
            fresh.tracks.none { it.id == trackId && it.requestAllowed }) return false
        val ids = requests.radioRequestIds(channelId)
        ids.add(trackId)
        store(channelId, ids)
        val active = channel ?: return true
        if (active.id == channelId) {
            updateUpcoming()
        }
        return true
    }

    override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
        val slot = mediaItem?.localConfiguration?.tag as? Slot ?: return
        val active = slot.channel
        val current = player.currentMediaItemIndex
        if (current < 1) return // Joining live installs both the current and next items.
        if (slot.index == 0) {
            val previous = channel ?: return
            val latest = RadioCatalog.load(context).channels.find { it.id == active.id } ?: active
            val live = latest.liveAtRollover(previous, playedRequest, System.currentTimeMillis())
            if (live != null) {
                installLive(latest, live)
                return
            }
        }
        channel = active
        slot.requestId?.let { id ->
            val ids = requests.radioRequestIds(active.id)
            ids.remove(id)
            store(active.id, ids)
            if (RadioCatalog.load(context).tracks.any { it.id == id && it.requestAllowed }) playedRequest = true
        }
        if (reconcileRequest(mediaItem, slot)) return
        // Keep one item prefetched. Its start is always zero, even after a longer personal track.
        player.addMediaItem(next(active, slot.index))
        player.removeMediaItems(0, current)
    }

    override fun onIsPlayingChanged(isPlaying: Boolean) {
        if (isPlaying) consecutiveErrors = 0
    }

    override fun onRepeatModeChanged(repeatMode: Int) {
        if (channel != null && repeatMode != Player.REPEAT_MODE_OFF)
            player.repeatMode = Player.REPEAT_MODE_OFF
    }

    override fun onShuffleModeEnabledChanged(shuffleModeEnabled: Boolean) {
        if (channel != null && shuffleModeEnabled) player.shuffleModeEnabled = false
    }

    override fun onPlayerError(error: PlaybackException) {
        val active = channel ?: return
        if (++consecutiveErrors >= active.slots.size || !player.hasNextMediaItem()) return
        player.seekToNextMediaItem()
        player.prepare()
    }
}
