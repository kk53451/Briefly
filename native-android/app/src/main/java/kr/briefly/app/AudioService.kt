package kr.briefly.app

import android.os.Handler
import android.os.Looper
import androidx.media3.common.*
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService

class AudioService : MediaSessionService() {
    private lateinit var player: ExoPlayer
    private lateinit var session: MediaSession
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
        val position = player.currentPosition
        prefs.edit().putLong("position", position).apply()
        val item = player.currentMediaItem ?: return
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
        player.addListener(
            object : Player.Listener {
                override fun onEvents(player: Player, events: Player.Events) {
                    if (
                        events.contains(Player.EVENT_IS_PLAYING_CHANGED) ||
                            events.contains(Player.EVENT_POSITION_DISCONTINUITY)
                    ) {
                        handler.removeCallbacks(checkpoint)
                        save()
                        if (player.isPlaying) handler.postDelayed(checkpoint, 5000)
                    }
                }
            }
        )
        val open =
            android.content
                .Intent(
                    android.content.Intent.ACTION_VIEW,
                    android.net.Uri.parse("briefly-preview:///player"),
                )
                .setClass(this, MainActivity::class.java)
                .addFlags(android.content.Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val pending =
            android.app.PendingIntent.getActivity(
                this,
                24,
                open,
                android.app.PendingIntent.FLAG_IMMUTABLE or
                    android.app.PendingIntent.FLAG_UPDATE_CURRENT,
            )
        session =
            MediaSession.Builder(this, player)
                .setSessionActivity(pending)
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
                                .setAvailableSessionCommands(base.availableSessionCommands)
                                .setAvailablePlayerCommands(
                                    base.availablePlayerCommands
                                        .buildUpon()
                                        .remove(Player.COMMAND_CHANGE_MEDIA_ITEMS)
                                        .remove(Player.COMMAND_SET_MEDIA_ITEM)
                                        .build()
                                )
                                .build()
                        }
                    }
                )
                .build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo) = session

    override fun onDestroy() {
        handler.removeCallbacks(checkpoint)
        save()
        session.release()
        player.release()
        super.onDestroy()
    }
}
