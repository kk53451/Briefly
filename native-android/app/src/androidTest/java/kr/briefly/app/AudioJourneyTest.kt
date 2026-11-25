package kr.briefly.app

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Looper
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.lifecycle.Lifecycle
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.util.concurrent.TimeUnit
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class AudioJourneyTest {
    @get:Rule val ui = createEmptyComposeRule()

    @Test
    fun playlistRestoreReorderAndBookmarkSurviveReopen() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val audio = context.getSharedPreferences("audio", Context.MODE_PRIVATE)
        val reader = context.getSharedPreferences("briefly", Context.MODE_PRIVATE)
        val originalPlaylist = audio.getString("playlist", null)
        val originalSaved = reader.getStringSet("saved", null)?.toSet()
        val initial = listOf("mccartney", "katherine", "ladyhawke", "chelsea", "susan", "sweetheart")
        val firstTitle = "함께 들으면 좋은 이야기: 매카트니, 가사 속 인생"
        val bookmark = "podcast:shakespeare"
        val intent = Intent(context, MainActivity::class.java)
            .setData(Uri.parse("briefly-preview:///playlist")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
            audio.edit().putString("playlist", initial.joinToString(",")).commit()
            reader.edit().putStringSet("saved", originalSaved.orEmpty() - bookmark).commit()
            ActivityScenario.launch<MainActivity>(intent).use {
                ui.waitUntil(15000) { ui.onAllNodesWithText("재생목록").fetchSemanticsNodes().isNotEmpty() }
                repeat(initial.size) {
                    ui.onAllNodes(hasContentDescription("목록에서 삭제", substring = true))
                        .onFirst().performScrollTo().performClick()
                }
                ui.onNodeWithText("재생목록이 비어 있어요.").assertIsDisplayed()
                assertEquals("", audio.getString("playlist", null))
                ui.onNodeWithContentDescription("재생목록 관리").performClick()
                ui.onNodeWithText("에피소드 모두 담기").performClick()
                ui.runOnIdle { assertEquals(initial.joinToString(","), audio.getString("playlist", null)) }
                ui.onNodeWithContentDescription(firstTitle + " 순서 변경").performScrollTo().performClick()
                ui.onNodeWithText("아래로 이동").performClick()
                ui.onNodeWithContentDescription("기사 저장").performClick()
                ui.onNodeWithContentDescription("기사 저장 해제").assertExists()
            }
            val reordered = listOf(initial[1], initial[0]) + initial.drop(2)
            ActivityScenario.launch<MainActivity>(intent).use {
                ui.waitUntil(15000) { ui.onAllNodesWithContentDescription("기사 저장 해제").fetchSemanticsNodes().isNotEmpty() }
                assertEquals(reordered.joinToString(","), audio.getString("playlist", null))
                assertTrue(bookmark in reader.getStringSet("saved", emptySet()).orEmpty())
                ui.onAllNodes(hasContentDescription("목록에서 삭제", substring = true)).onFirst()
                    .assertContentDescriptionEquals("자폐와 함께 걷는 캐서린 메이 목록에서 삭제")
                ui.onNodeWithContentDescription("기사 저장 해제").performClick()
                ui.onNodeWithContentDescription("기사 저장").assertExists()
                assertFalse(bookmark in reader.getStringSet("saved", emptySet()).orEmpty())
            }
        } finally {
            audio.edit().putString("playlist", originalPlaylist).commit()
            reader.edit().putStringSet("saved", originalSaved).commit()
        }
    }

    @Test
    fun readerSeekBackgroundAndReturnToMini() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val intent =
            Intent(context, MainActivity::class.java)
                .setData(Uri.parse("briefly-preview:///issues/music"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ActivityScenario.launch<MainActivity>(intent).use { scenario ->
            ui.waitUntil(15000) {
                ui.onAllNodesWithContentDescription("기사 듣기").fetchSemanticsNodes().isNotEmpty()
            }
            val reader =
                ui.onNode(
                    SemanticsMatcher.keyIsDefined(SemanticsProperties.VerticalScrollAxisRange)
                )
            reader.performSemanticsAction(SemanticsActions.ScrollBy) { it(0f, 80f) }
            ui.waitForIdle()
            val readerOffset =
                reader
                    .fetchSemanticsNode()
                    .config[SemanticsProperties.VerticalScrollAxisRange]
                    .value()
            ui.onNodeWithContentDescription("기사 듣기").performClick()
            val future =
                MediaController.Builder(
                        context,
                        SessionToken(context, ComponentName(context, AudioService::class.java)),
                    )
                    .setApplicationLooper(Looper.getMainLooper())
                    .buildAsync()
            val media = future.get(10, TimeUnit.SECONDS)
            instrumentation.runOnMainSync {
                assertFalse(
                    media.isCommandAvailable(
                        androidx.media3.common.Player.COMMAND_CHANGE_MEDIA_ITEMS
                    )
                )
                assertFalse(
                    media.isCommandAvailable(androidx.media3.common.Player.COMMAND_SET_MEDIA_ITEM)
                )
            }
            fun until(condition: () -> Boolean) {
                ui.waitUntil(15000) {
                    var met = false
                    instrumentation.runOnMainSync { met = condition() }
                    met
                }
            }
            try {
                until {
                    media.currentMediaItem?.mediaId == "024" &&
                        media.isPlaying &&
                        media.currentPosition in 51184L..92000L
                }
                instrumentation.runOnMainSync { media.seekTo(96000) }
                until { media.currentPosition in 96000L..102000L }
                scenario.moveToState(Lifecycle.State.CREATED)
                var start = 0L
                instrumentation.runOnMainSync { start = media.currentPosition }
                until { media.isPlaying && media.currentPosition > start + 500 }
                scenario.moveToState(Lifecycle.State.RESUMED)
                scenario.recreate()
                ui.onNodeWithTag("audio-sheet-handle").performClick()
                ui.onNodeWithTag("audio-mini").assertIsDisplayed()
                ui.onNodeWithContentDescription("기사 듣기").assertIsDisplayed()
                assertEquals(
                    readerOffset,
                    reader
                        .fetchSemanticsNode()
                        .config[SemanticsProperties.VerticalScrollAxisRange]
                        .value(),
                    1f,
                )
                ui.onNodeWithTag("audio-mini").performClick()
                until { media.isPlaying && media.currentPosition > 96000 }
                ui.onNodeWithText("일시정지").performClick()
                until {
                    !media.isPlaying &&
                        context
                            .getSharedPreferences("audio", Context.MODE_PRIVATE)
                            .getLong("position", 0) > 96000
                }
            } finally {
                instrumentation.runOnMainSync {
                    media.pause()
                    MediaController.releaseFuture(future)
                }
            }
        }
    }
}
