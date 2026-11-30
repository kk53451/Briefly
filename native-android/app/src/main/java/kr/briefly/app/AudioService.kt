package kr.briefly.app

import android.app.PendingIntent
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.media3.common.*
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionError
import androidx.media3.session.SessionResult
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture

class AudioService : MediaSessionService() {
    private lateinit var player: ExoPlayer
    private lateinit var session: MediaSession
    private lateinit var radio: RadioPlayback
    private val handler = Handler(Looper.getMainLooper())
    private val prefs by lazy { getSharedPreferences("audio", MODE_PRIVATE) }
    private val chapters by lazy {
        val segments =
            org.json
                .JSONObject(
                    assets.open("audio/audio-manifest.json").bufferedReader().use { it.readText() }
                )
                .getJSONArray("segments")
        val issues =
            org.json
                .JSONObject(
                    assets.open("audio/edition.json").bufferedReader().use { it.readText() }
                )
                .getJSONArray("issues")
        List(segments.length()) { i ->
            (segments.getJSONObject(i).getDouble("start") * 1000).toLong() to
                issues.getJSONObject(i).getString("short")
        }
    }
    private val checkpoint =
        object : Runnable {
            override fun run() {
                save()
                handler.postDelayed(this, 5000)
            }
        }

    private fun save() {
        val item = player.currentMediaItem ?: return
        if (item.mediaId != "024") return
        val position = player.currentPosition
        prefs.edit().putLong("position", position).apply()
        val title = chapters.lastOrNull { it.first <= position }?.second ?: return
        if (item.mediaMetadata.title != title) {
            val metadata =
                item.mediaMetadata
                    .buildUpon()
                    .setTitle(title)
                    .setAlbumTitle("오늘을 다시 읽다")
                    .setArtist("Briefly")
                    .build()
            player.replaceMediaItem(0, item.buildUpon().setMediaMetadata(metadata).build())
        }
    }

    private fun openEdition() {
        radio.clear()
        player.pause()
        player.setMediaItem(
            MediaItem.Builder()
                .setMediaId("024")
                .setUri("asset:///audio/edition-024.mp3")
                .setMediaMetadata(
                    MediaMetadata.Builder().setTitle("오늘을 다시 읽다").setArtist("Briefly · 024").build()
                )
                .build(),
            prefs.getLong("position", 0),
        )
        player.prepare()
    }

    private fun openPlayerIntent(path: String): PendingIntent {
        val open = Intent(Intent.ACTION_VIEW, Uri.parse("briefly-preview:///$path"))
            .setClass(this, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
        return PendingIntent.getActivity(
            this, 24, open,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
    }

    @androidx.annotation.OptIn(androidx.media3.common.util.UnstableApi::class)
    override fun onCreate() {
        super.onCreate()
        player = ExoPlayer.Builder(this).setWakeMode(C.WAKE_MODE_LOCAL).build()
        player.setAudioAttributes(
            AudioAttributes.Builder()
                .setUsage(C.USAGE_MEDIA)
                .setContentType(C.AUDIO_CONTENT_TYPE_SPEECH)
                .build(),
            true,
        )
        player.setHandleAudioBecomingNoisy(true)
        radio = RadioPlayback(this, player)
        player.addListener(radio)
        openEdition()
        player.addListener(
            object : Player.Listener {
                override fun onEvents(player: Player, events: Player.Events) {
                    if (
                        events.contains(Player.EVENT_IS_PLAYING_CHANGED) ||
                            events.contains(Player.EVENT_POSITION_DISCONTINUITY)
                    ) {
                        handler.removeCallbacks(checkpoint)
                        save()
                        if (player.isPlaying && player.currentMediaItem?.mediaId == "024")
                            handler.postDelayed(checkpoint, 5000)
                    }
                }
            }
        )
        session =
            MediaSession.Builder(this, player)
                .setSessionActivity(openPlayerIntent("player"))
                .setCallback(
                    object : MediaSession.Callback {
                        override fun onConnect(
                            session: MediaSession,
                            controller: MediaSession.ControllerInfo,
                        ): MediaSession.ConnectionResult {
                            if (controller.uid != applicationInfo.uid && !controller.isTrusted) {
                                return MediaSession.ConnectionResult.reject()
                            }
                            val base = super.onConnect(session, controller)
                            return MediaSession.ConnectionResult.AcceptedResultBuilder(session)
                                .setAvailableSessionCommands(
                                    base.availableSessionCommands.buildUpon().apply {
                                        if (controller.uid == applicationInfo.uid) {
                                            add(RadioCommands.tune)
                                            add(RadioCommands.request)
                                            add(RadioCommands.leave)
                                        }
                                    }.build()
                                )
                                .setAvailablePlayerCommands(
                                    base.availablePlayerCommands
                                        .buildUpon()
                                        .remove(Player.COMMAND_CHANGE_MEDIA_ITEMS)
                                        .remove(Player.COMMAND_SET_MEDIA_ITEM)
                                        .build()
                                )
                                .build()
                        }

                        override fun onCustomCommand(
                            session: MediaSession,
                            controller: MediaSession.ControllerInfo,
                            customCommand: SessionCommand,
                            args: Bundle,
                        ): ListenableFuture<SessionResult> {
                            if (controller.uid != applicationInfo.uid)
                                return Futures.immediateFuture(SessionResult(SessionError.ERROR_PERMISSION_DENIED))
                            val channelId = args.getString("channel")
                            val ok = when (customCommand) {
                                RadioCommands.tune -> {
                                    save()
                                    val tuned = channelId != null && radio.tune(channelId)
                                    if (tuned) {
                                        val path = "radio?channel=" + Uri.encode(channelId) + "&resume=1"
                                        session.setSessionActivity(openPlayerIntent(path))
                                    }
                                    tuned
                                }
                                RadioCommands.request -> {
                                    val trackId = args.getString("track")
                                    channelId != null && trackId != null && radio.request(channelId, trackId)
                                }
                                RadioCommands.leave -> {
                                    if (player.currentMediaItem?.mediaId != "024") {
                                        openEdition()
                                        session.setSessionActivity(openPlayerIntent("player"))
                                    }
                                    true
                                }
                                else -> return super.onCustomCommand(session, controller, customCommand, args)
                            }
                            return Futures.immediateFuture(SessionResult(
                                if (ok) SessionResult.RESULT_SUCCESS else SessionError.ERROR_BAD_VALUE
                            ))
                        }
                    }
                )
                .build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo) = session

    override fun onDestroy() {
        handler.removeCallbacks(checkpoint)
        save()
        radio.clear()
        session.release()
        player.release()
        super.onDestroy()
    }
}
