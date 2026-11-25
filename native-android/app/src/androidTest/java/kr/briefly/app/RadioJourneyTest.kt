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
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class RadioJourneyTest {
    @get:Rule val ui = createEmptyComposeRule()

    @Test
    fun podcastEntryOpensScheduleAndChecksSharedRequest() {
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
            ui.onNodeWithText("신청하기").performScrollTo().assertExists()
            ui.onNodeWithText("이 버전은 아직 재생할 수 없어요.").performScrollTo().assertExists()
        } finally {
            instrumentation.runOnMainSync { activity.finish() }
        }
    }

    @Test
    fun licensedYoutubeShareAddsExactRecordingToChosenChannel() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val catalog = RadioCatalog.load(context)
        val channel = catalog.channels.first { it.id == "culture" }
        val url = "https://youtu.be/2eZVbrO6Z1M"
        val recording = catalog.match(url).single()
        val requests = context.getSharedPreferences("radio-requests", Context.MODE_PRIVATE)
        val original = requests.getString(channel.id, null)
        try {
            val intent = Intent(context, MainActivity::class.java).apply {
                action = Intent.ACTION_SEND
                type = "text/plain"
                putExtra(Intent.EXTRA_TEXT, url)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            ActivityScenario.launch<MainActivity>(intent).use {
                ui.waitUntil(15_000) { ui.onAllNodesWithText(channel.title).fetchSemanticsNodes().isNotEmpty() }
                ui.onNodeWithText(channel.title).performClick()
                ui.waitUntil(15_000) { ui.onAllNodesWithText("신청하기").filter(isEnabled()).fetchSemanticsNodes().isNotEmpty() }
                ui.onNodeWithText("신청하기").performScrollTo().performClick()
                ui.waitUntil(15_000) { ui.onAllNodesWithText("신청 목록에", substring = true).fetchSemanticsNodes().isNotEmpty() }
                val ids = org.json.JSONArray(requests.getString(channel.id, "[]"))
                org.junit.Assert.assertEquals(recording.id, ids.getString(ids.length() - 1))
            }
        } finally {
            requests.edit().putString(channel.id, original).commit()
        }
    }
}
