package kr.briefly.app

import android.content.Intent
import android.net.Uri
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.test.core.app.ActivityScenario
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Rule
import org.junit.Test

class FeedInterruptTest {
    @get:Rule val ui = createEmptyComposeRule()

    @Test
    fun secondCardRespondsToTouchOnRead() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val intent =
            Intent(context, MainActivity::class.java)
                .setData(Uri.parse("briefly-preview:///feed"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ActivityScenario.launch<MainActivity>(intent).use {
            ui.waitUntil(15_000) {
                ui.onAllNodesWithContentDescription("다음 카드").fetchSemanticsNodes().isNotEmpty()
            }
            ui.onNodeWithContentDescription("이전 카드").assertIsNotEnabled()
            val secondStory = ui.onNodeWithText("영국, 청소년 성별 관련 약물 제한… 유럽의 큰 변화")
            val read = ui.onNode(hasText("읽기") and isEnabled())
            ui.onNodeWithContentDescription("다음 카드").performTouchInput { click() }
            ui.waitUntil(10_000) { secondStory.isDisplayed() && read.isDisplayed() }
            read.performTouchInput { click() }
            ui.waitUntil(10_000) { ui.onNodeWithContentDescription("기사 듣기").isDisplayed() }
            secondStory.assertIsDisplayed()
        }
    }

    @Test
    fun consecutiveForwardFlicksAdvanceTwoCards() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val data =
            context.assets.open("news/catalog.json").bufferedReader().use {
                org.json.JSONObject(it.readText())
            }
        val thirdId = data.getJSONArray("recommended").getString(2)
        val stories = data.getJSONArray("stories")
        val expected =
            (0 until stories.length())
                .map { stories.getJSONObject(it) }
                .first { it.getString("id") == thirdId }
                .getString("title")
        val intent =
            Intent(context, MainActivity::class.java)
                .setData(Uri.parse("briefly-preview:///feed"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ActivityScenario.launch<MainActivity>(intent).use {
            ui.waitUntil(15_000) {
                ui.onAllNodesWithContentDescription("다음 카드").fetchSemanticsNodes().isNotEmpty()
            }
            ui.mainClock.autoAdvance = false
            try {
                repeat(2) {
                    ui.onRoot().performTouchInput {
                        swipe(
                            Offset(width * .75f, height * .45f),
                            Offset(width * .38f, height * .45f),
                            durationMillis = 110,
                        )
                    }
                    ui.mainClock.advanceTimeBy(32)
                }
                ui.mainClock.advanceTimeBy(600)
                ui.onNodeWithText(expected).assertIsDisplayed()
            } finally {
                ui.mainClock.autoAdvance = true
            }
        }
    }

    @Test
    fun oppositeDragInterruptsNextCardBeforeItSettles() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val intent =
            Intent(context, MainActivity::class.java)
                .setData(Uri.parse("briefly-preview:///feed"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ActivityScenario.launch<MainActivity>(intent).use {
            ui.waitUntil(15_000) {
                ui.onAllNodesWithContentDescription("다음 카드").fetchSemanticsNodes().isNotEmpty()
            }
            ui.mainClock.autoAdvance = false
            try {
                ui.onNodeWithContentDescription("다음 카드").performClick()
                ui.mainClock.advanceTimeBy(96)
                ui.onRoot().performTouchInput {
                    swipe(
                        Offset(width * .1f, height * .45f),
                        Offset(width * .94f, height * .45f),
                        durationMillis = 140,
                    )
                }
                ui.mainClock.advanceTimeBy(600)
                ui.onNodeWithContentDescription("이전 카드").assertIsNotEnabled()
                ui.onNodeWithContentDescription("다음 카드").assertIsEnabled()
            } finally {
                ui.mainClock.autoAdvance = true
            }
        }
    }
}
