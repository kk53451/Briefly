package kr.briefly.app

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Looper
import androidx.lifecycle.Lifecycle
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class RadioPlaybackTest {
    @Test
    fun personalTrackBetweenCornersSurvivesBackgroundAndRejoinUsesLiveTime() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val catalog = RadioCatalog.load(context)
        val channel = catalog.channels.first()
        val track = catalog.tracks.first { it.requestAllowed && it.youtubeIds.isNotEmpty() }
        val requests = context.getSharedPreferences("radio-requests", Context.MODE_PRIVATE)
        val oldQueue = requests.getString(channel.id, null)
        val intent = Intent(context, MainActivity::class.java)
            .setData(Uri.parse("briefly-preview:///podcasts"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ActivityScenario.launch<MainActivity>(intent).use { scenario ->
            val connection = MediaController.Builder(context, SessionToken(context, ComponentName(context, AudioService::class.java)))
                .setApplicationLooper(Looper.getMainLooper()).buildAsync()
            val controller = connection.get(15, TimeUnit.SECONDS)
            try {
                requests.edit().remove(channel.id).apply()
                runBlocking {
                    withContext(Dispatchers.Main) {
                        assertFalse(queueRadioTrack(controller, channel.id, "unavailable-recording"))
                        for (linearOnly in catalog.tracks.filter { !it.requestAllowed }) {
                            assertFalse(queueRadioTrack(controller, channel.id, linearOnly.id))
                        }
                        assertTrue(queueRadioTrack(controller, channel.id, track.id))
                        assertTrue(tuneRadio(controller, channel.id))
                        await { controller.isPlaying && controller.mediaItemCount == 2 }
                        // Live entry might land in a music break. The request belongs to the next one.
                        if (channel.slots[slot(controller)].music) {
                            val entry = controller.currentMediaItem?.mediaId
                            controller.seekTo(controller.duration - 200)
                            await { controller.currentMediaItem?.mediaId != entry && controller.isPlaying }
                        }
                        assertFalse(channel.slots[slot(controller)].music)
                    }
                }
                scenario.moveToState(Lifecycle.State.CREATED)
                runBlocking {
                    withContext(Dispatchers.Main) {
                        val spoken = slot(controller)
                        controller.seekTo(controller.duration - 200)
                        await { controller.currentMediaItem?.mediaId?.endsWith(":request:" + track.id) == true && controller.isPlaying }
                        assertEquals((spoken + 1) % channel.slots.size, slot(controller))
                        controller.seekTo(controller.duration - 200)
                        val next = (spoken + 2) % channel.slots.size
                        await { slot(controller) == next && controller.isPlaying }
                        assertTrue("Next program starts at its beginning", controller.currentPosition < 2500)
                        assertEquals("[]", requests.getString(channel.id, null))
                        assertTrue(leaveRadio(controller))
                        await { controller.currentMediaItem?.mediaId == "024" && !controller.playWhenReady }
                    }
                }
                scenario.moveToState(Lifecycle.State.RESUMED)
                runBlocking {
                    withContext(Dispatchers.Main) {
                        assertTrue(tuneRadio(controller, channel.id))
                        await { controller.isPlaying }
                        val live = channel.at(System.currentTimeMillis())
                        assertEquals(live.index, slot(controller))
                        assertTrue(kotlin.math.abs(live.offsetMs - controller.currentPosition) < 3000)
                        assertTrue(leaveRadio(controller))
                    }
                }
            } finally {
                runBlocking { withContext(Dispatchers.Main) {
                    leaveRadio(controller)
                    MediaController.releaseFuture(connection)
                } }
                requests.edit().putString(channel.id, oldQueue).apply()
            }
        }
    }

    private fun slot(controller: MediaController): Int =
        controller.currentMediaItem?.mediaId?.split(':')?.getOrNull(2)?.toIntOrNull() ?: -1

    private suspend fun await(predicate: () -> Boolean) = withTimeout(15000) {
        while (!predicate()) delay(30)
    }
}
