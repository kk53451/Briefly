package kr.briefly.app

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.time.ZoneId
import java.time.ZonedDateTime
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class RadioJourneyTest {
    @get:Rule val ui = createEmptyComposeRule()

    @Test
    fun browseStationsAndScheduleWithoutInterruptingTheCurrentStation() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val intent = Intent(context, MainActivity::class.java)
            .setData(Uri.parse("briefly-preview:///podcasts"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val activity = instrumentation.startActivitySync(intent) as MainActivity
        try {
            ui.waitUntil(15_000) { ui.onAllNodesWithText("24시간 라디오").fetchSemanticsNodes().isNotEmpty() }
            ui.onNodeWithText("24시간 라디오").performClick()
            ui.waitUntil(15_000) { ui.onAllNodesWithText("하루 편성표").fetchSemanticsNodes().isNotEmpty() }
            ui.onNodeWithText("내 신청곡").performClick()
            ui.onNodeWithTag("radio-request-search").assertExists()
            ui.onNodeWithContentDescription("뒤로").performClick()
            ui.waitUntil(15_000) { ui.onAllNodes(hasText("지금 방송 듣기") and isEnabled()).fetchSemanticsNodes().isNotEmpty() }
            ui.onNodeWithText("지금 방송 듣기").performClick()
            ui.waitUntil(15_000) { ui.onAllNodesWithText("일시정지").fetchSemanticsNodes().isNotEmpty() }
            ui.onNodeWithText("채널 선택").performClick()
            ui.onNodeWithText("문화").assertExists()
            ui.onNodeWithText("사회").performClick()
            ui.onNodeWithText("지금 방송 듣기").assertExists()
            ui.onNodeWithText("채널 선택").performClick()
            ui.onNodeWithText("문화").performClick()
            ui.onNodeWithText("일시정지").assertExists()
            ui.onNodeWithText("채널 나가기").performClick()

            val otherHour = (ZonedDateTime.now(ZoneId.of("Asia/Seoul")).hour + 12) % 24
            ui.onNodeWithTag("radio-schedule-hours").performScrollTo().performScrollToIndex(otherHour)
            ui.onNodeWithText("${otherHour}시").performClick().assertIsSelected()
            ui.onNodeWithText("지금").performScrollTo().performClick().assertIsSelected()
            ui.onNodeWithText("한국 시간", substring = true).assertExists()
            val url = "https://youtu.be/AbC123xxXyZ"
            instrumentation.runOnMainSync {
                activity.startActivity(Intent(activity, MainActivity::class.java).apply {
                    action = Intent.ACTION_SEND
                    type = "text/plain"
                    putExtra(Intent.EXTRA_TEXT, "추천한 음악 $url")
                    addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
                })
            }
            ui.waitUntil(15_000) { ui.onAllNodesWithText(url).fetchSemanticsNodes().isNotEmpty() }
            ui.onNodeWithText("이 버전은 아직 재생할 수 없어요.").performScrollTo().assertExists()
            ui.onNodeWithText("신청하기").assertDoesNotExist()
            ui.onNodeWithContentDescription("검색어 지우기").performClick()
            ui.onNodeWithText("이 버전은 아직 재생할 수 없어요.").assertDoesNotExist()
            ui.onNodeWithText("신청 대기열").assertExists()
        } finally {
            instrumentation.runOnMainSync { activity.finish() }
        }
    }

    @Test
    fun licensedShareQuickAddAndTitleSearchPopulateTheSelectedStationsQueueInOrder() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val catalog = RadioCatalog.load(context)
        val channel = catalog.channels.first { it.id == "society" }
        val url = "https://youtu.be/2eZVbrO6Z1M"
        val recording = catalog.match(url).single()
        val requests = context.getSharedPreferences("radio-requests", Context.MODE_PRIVATE)
        val original = requests.getString(channel.id, null)
        try {
            requests.edit().remove(channel.id).commit()
            val intent = Intent(context, MainActivity::class.java).apply {
                action = Intent.ACTION_SEND
                type = "text/plain"
                putExtra(Intent.EXTRA_TEXT, url)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            ActivityScenario.launch<MainActivity>(intent).use {
                ui.waitUntil(15_000) { ui.onAllNodesWithContentDescription("채널 선택").fetchSemanticsNodes().isNotEmpty() }
                ui.onNodeWithContentDescription("채널 선택").performClick()
                ui.onNodeWithText(channel.title).performClick()
                ui.waitUntil(15_000) { ui.onAllNodesWithText("신청하기").filter(isEnabled()).fetchSemanticsNodes().isNotEmpty() }
                ui.onNodeWithText("신청하기").performScrollTo().performClick()
                ui.waitUntil(15_000) { ui.onAllNodesWithTag("radio-queue-0").fetchSemanticsNodes().isNotEmpty() }
                ui.onNodeWithTag("radio-queue-0").performScrollTo().assert(hasText(recording.title))
                val second = catalog.tracks.first { it.requestAllowed && it.id != recording.id }
                ui.onNodeWithText("신청 가능한 곡").assertExists()
                ui.onNodeWithContentDescription("${recording.title} 신청").assertDoesNotExist()
                ui.onNodeWithContentDescription("${second.title} 신청").performScrollTo().performClick()
                ui.waitUntil(15_000) { ui.onAllNodesWithTag("radio-queue-1").fetchSemanticsNodes().isNotEmpty() }
                ui.onNodeWithTag("radio-queue-1").performScrollTo().assert(hasText(second.title))
                ui.onNodeWithTag("radio-request-search").performScrollTo().performTextReplacement(recording.title)
                ui.onNodeWithText("신청 대기열").assertDoesNotExist()
                ui.onNodeWithText("신청하기").performScrollTo().performClick()
                ui.waitUntil(15_000) { org.json.JSONArray(requests.getString(channel.id, "[]")).length() == 3 }
                val ids = org.json.JSONArray(requests.getString(channel.id, "[]"))
                assertEquals(recording.id, ids.getString(0))
                assertEquals(second.id, ids.getString(1))
                assertEquals(recording.id, ids.getString(2))
                ui.onNodeWithTag("radio-queue-2").performScrollTo().assert(hasText(recording.title))
                ui.onNodeWithContentDescription("채널 선택").performClick()
                ui.onNodeWithText("문화").performClick()
                ui.onNodeWithText("사회 신청 목록에", substring = true).assertDoesNotExist()
                ui.onNodeWithTag("radio-request-search").assertExists()
            }
        } finally {
            requests.edit().putString(channel.id, original).commit()
        }
    }
}
