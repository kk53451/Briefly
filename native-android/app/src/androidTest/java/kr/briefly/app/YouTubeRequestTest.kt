package kr.briefly.app

import android.content.Context
import android.content.ContextWrapper
import android.database.sqlite.SQLiteDatabase
import androidx.activity.compose.setContent
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.*
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import java.io.File
import java.nio.file.Files
import java.util.concurrent.TimeUnit
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class YouTubeRequestTest {
    @get:Rule val ui = createEmptyComposeRule()

    @Test
    fun savedReferencesAreUniquePerStationAndExpireAfterThirtyDays() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        // Keep simulated expiry independent of the OS job that cleans the app's real shelf.
        val directory = Files.createTempDirectory(context.cacheDir.toPath(), "radio-shelf-").toFile()
        val isolated = object : ContextWrapper(context) {
            override fun getApplicationContext(): Context = this
            override fun getNoBackupFilesDir(): File = directory
        }
        val started = System.currentTimeMillis()
        var now = started
        val shelf = RadioVideoShelf(isolated) { now }
        val video = RadioYouTubeVideo("AbC123xxXyZ", "Initial title", "Artist", "")
        try {
            shelf.save("qa-expiry", video)
            now = started + TimeUnit.DAYS.toMillis(30) - 1
            shelf.save("qa-current", video)
            val updated = video.copy(title = "New title")
            shelf.save("qa-current", updated)
            assertEquals(listOf(video), shelf.list("qa-expiry"))
            assertEquals(listOf(updated), shelf.list("qa-current"))
            now++
            shelf.cleanUp()
            assertTrue(shelf.list("qa-expiry").isEmpty())
            assertEquals(listOf(updated), shelf.list("qa-current"))
        } finally {
            SQLiteDatabase.deleteDatabase(File(directory, "radio-saved-videos.db"))
            directory.delete()
        }
    }

    @Test
    fun submittedVideoSearchKeepsOrderAndSeparatesSavedVideosFromPlayableRequests() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val catalog = RadioCatalog.load(context)
        val station = catalog.channels.first()
        val track = catalog.tracks.first { it.requestAllowed && it.youtubeIds.isNotEmpty() }
        val playable = RadioYouTubeVideo(track.youtubeIds.first(), "Licensed recording", "Artist", "")
        val unknown = RadioYouTubeVideo("AbC123xxXyZ", "Different live recording", "Concert channel", "")
        val calls = mutableListOf<Pair<String, Boolean>>()
        val prefs = context.radioRequestPreferences()
        val previous = prefs.getString(station.id, null)
        val shelf = RadioVideoShelf(context)
        val oldVideo = shelf.list(station.id).find { it.videoId == unknown.videoId }
        shelf.remove(station.id, unknown.videoId)
        prefs.edit().remove(station.id).commit()
        try {
            ActivityScenario.launch(MainActivity::class.java).use { scenario ->
                scenario.onActivity { activity ->
                    activity.setContent {
                        MaterialTheme {
                            var channel by remember { mutableStateOf(station) }
                            RadioRequestScreen(catalog, channel, audioController {}, "", null, {},
                                { channel = if (channel == station) catalog.channels.last() else station }, {},
                                searchVideos = { query, cc ->
                                    calls.add(query to cc)
                                    when {
                                        query == "quota" && calls.count { it.first == query } == 1 -> throw VideoSearchFailure(429)
                                        query == "offline" -> throw VideoSearchFailure(503)
                                        query == "empty" -> emptyList()
                                        cc -> listOf(unknown)
                                        else -> listOf(unknown, playable)
                                    }
                                })
                        }
                    }
                }
                fun search(q: String) {
                    val field = ui.onNodeWithTag("radio-request-search").performScrollTo()
                    field.performTextReplacement(q)
                    field.performImeAction()
                }
                ui.onNodeWithTag("radio-request-search").performTextReplacement("free text")
                ui.runOnIdle { assertTrue(calls.isEmpty()) }
                ui.onNodeWithTag("radio-request-search").performImeAction()
                val unknownTag = "youtube-result-${unknown.videoId}"
                val playableTag = "youtube-result-${playable.videoId}"
                ui.waitUntil { ui.onAllNodesWithTag(playableTag).fetchSemanticsNodes().isNotEmpty() }
                val first = ui.onNodeWithTag(unknownTag).fetchSemanticsNode().boundsInRoot.top
                val second = ui.onNodeWithTag(playableTag).fetchSemanticsNode().boundsInRoot.top
                assertTrue(first < second)
                assertTrue(prefs.radioRequestIds(station.id).isEmpty())
                ui.onNodeWithText("CC 표시 영상만").performClick()
                ui.waitUntil { calls.contains("free text" to true) }
                ui.onNodeWithTag(playableTag).assertDoesNotExist()
                ui.onNodeWithText(unknown.title).performScrollTo().performClick()
                ui.waitUntil { shelf.list(station.id).any { it.videoId == unknown.videoId } }
                assertTrue(prefs.radioRequestIds(station.id).isEmpty())
                ui.onAllNodesWithContentDescription("검색어 지우기").fetchSemanticsNodes().firstOrNull()?.let {
                    ui.onNodeWithContentDescription("검색어 지우기").performClick()
                }
                val savedTag = "youtube-saved-${unknown.videoId}"
                ui.onNodeWithTag(savedTag).performScrollTo().assertExists()
                ui.onNodeWithContentDescription("채널 선택").performScrollTo().performClick()
                ui.onNodeWithTag(savedTag).assertDoesNotExist()
                ui.onNodeWithContentDescription("채널 선택").performScrollTo().performClick()
                ui.onNodeWithText("삭제").performScrollTo().performClick()
                ui.waitUntil { shelf.list(station.id).none { it.videoId == unknown.videoId } }
                search("free text")
                if (ui.onAllNodesWithTag(playableTag).fetchSemanticsNodes().isEmpty()) {
                    ui.onNodeWithText("CC 표시 영상만").performClick()
                }
                ui.waitUntil(10_000) {
                    ui.onAllNodes(hasText("라디오 신청") and isEnabled()).fetchSemanticsNodes().isNotEmpty()
                }
                ui.onNodeWithText("라디오 신청").performScrollTo().performClick()
                ui.waitUntil { prefs.radioRequestIds(station.id) == listOf(track.id) }
                search("empty")
                ui.waitUntil { calls.any { it.first == "empty" } }
                ui.onNodeWithTag(playableTag).assertDoesNotExist()
                ui.onNodeWithTag(unknownTag).assertDoesNotExist()
                ui.onNodeWithText("검색 결과가 없어요.").assertExists()
                search("quota")
                ui.onNodeWithText("YouTube 검색 한도에 도달했어요.", substring = true).assertExists()
                ui.onNodeWithText("다시 시도").performScrollTo().performClick()
                ui.waitUntil { calls.count { it.first == "quota" } == 2 }
                ui.onNodeWithTag(unknownTag).assertExists()
                search("offline")
                ui.onNodeWithText("지금은 YouTube 검색을 이용할 수 없어요.").assertExists()
                ui.onNodeWithText("다시 시도").assertExists()
                ui.onNodeWithTag(unknownTag).assertDoesNotExist()
            }
        } finally {
            shelf.remove(station.id, unknown.videoId)
            if (oldVideo != null) shelf.save(station.id, oldVideo)
            prefs.edit().putString(station.id, previous).commit()
        }
    }
}
