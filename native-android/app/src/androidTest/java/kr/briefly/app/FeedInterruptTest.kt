package kr.briefly.app

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.unit.dp
import androidx.test.core.app.ActivityScenario
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Rule
import org.junit.Test

class FeedInterruptTest {
    @get:Rule val ui = createEmptyComposeRule()

    @Test
    fun emptyAndReorderedFeedRestoreTheSettledStoryId() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val catalog = BrieflyCatalog.load(context.assets)
        val initial = catalog.recommendedIds.take(3)
        val second = catalog.stories.getValue(initial[1]).getString("title")
        val rows = mutableStateOf(initial)
        val intent = Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ActivityScenario.launch<MainActivity>(intent).use { scenario ->
            scenario.onActivity { activity ->
                activity.setContent {
                    Column(Modifier.fillMaxSize()) {
                        FeedCards(rows.value, catalog.stories) {}
                    }
                }
            }
            val next = ui.onNodeWithContentDescription("다음 카드")
            val previous = ui.onNodeWithContentDescription("이전 카드")
            next.performClick()
            ui.waitForIdle()
            ui.runOnIdle { rows.value = emptyList() }
            ui.onNodeWithText("표시할 기사가 없어요.").assertIsDisplayed()
            ui.runOnIdle { rows.value = listOf(initial[2], initial[0], initial[1]) }
            ui.onNodeWithText(second).assertIsDisplayed()
            next.assertIsNotEnabled()
            previous.assertIsEnabled()
            ui.runOnIdle { rows.value = listOf(initial[1]) }
            ui.onNodeWithText(second).assertIsDisplayed()
            previous.assertIsNotEnabled()
            next.assertIsNotEnabled()
        }
    }

    @Test
    fun rapidButtonsPreserveBothFeedsAcrossRecreation() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val catalog = BrieflyCatalog.load(context.assets)
        val third = catalog.stories.getValue(catalog.recommendedIds[2]).getString("title")
        val followingId = catalog.followingIds[3]
        val followingTitle = catalog.stories.getValue(followingId).getString("title")
        val intent = Intent(context, MainActivity::class.java)
            .setData(Uri.parse("briefly-preview:///feed"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ActivityScenario.launch<MainActivity>(intent).use { scenario ->
            val next = ui.onNodeWithContentDescription("다음 카드")
            val first = catalog.stories.getValue(catalog.recommendedIds.first()).getString("title")
            ui.waitUntil(15_000) { ui.onNodeWithText(first).isDisplayed() && next.isDisplayed() }
            ui.waitForIdle()
            ui.mainClock.autoAdvance = false
            try {
                next.performTouchInput { click() }
                ui.mainClock.advanceTimeBy(32)
                ui.onNodeWithContentDescription("이전 카드").assertIsEnabled()
                next.assertIsEnabled().performTouchInput { click() }
            } finally {
                ui.mainClock.autoAdvance = true
            }
            ui.waitForIdle()
            ui.onNodeWithText(third).assertIsDisplayed()
            ui.onNodeWithText("팔로잉").performClick()
            repeat(3) {
                next.performClick()
                ui.waitForIdle()
            }
            ui.onNodeWithText(followingTitle).assertIsDisplayed()
            scenario.recreate()
            ui.waitUntil(15_000) { ui.onNodeWithText(followingTitle).isDisplayed() }
            ui.onNodeWithText("추천").performClick()
            ui.onNodeWithText(third).assertIsDisplayed()
        }
    }

    @Test
    fun readDuringQueuedButtonPressesOpensTheCardUnderTheFinger() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val catalog = BrieflyCatalog.load(context.assets)
        val first = catalog.stories.getValue(catalog.recommendedIds.first()).getString("title")
        val intent = Intent(context, MainActivity::class.java)
            .setData(Uri.parse("briefly-preview:///feed"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ActivityScenario.launch<MainActivity>(intent).use {
            val read = ui.onNode(hasText("읽기") and isEnabled())
            val next = ui.onNodeWithContentDescription("다음 카드")
            ui.waitUntil(15_000) { read.isDisplayed() }
            ui.mainClock.autoAdvance = false
            try {
                next.performClick()
                next.performClick()
                // No animation frame has elapsed. A is visible while the pending target is C.
                read.performTouchInput { click() }
            } finally {
                ui.mainClock.autoAdvance = true
            }
            ui.onNodeWithContentDescription("기사 듣기").assertIsDisplayed()
            ui.onNodeWithText(first).assertIsDisplayed()
        }
    }

    @Test
    fun cancelledLongDragKeepsPreviousTarget() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val intent = Intent(context, MainActivity::class.java)
            .setData(Uri.parse("briefly-preview:///feed"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ActivityScenario.launch<MainActivity>(intent).use {
            val previous = ui.onNodeWithContentDescription("이전 카드")
            ui.waitUntil(15_000) { previous.isDisplayed() }
            ui.onRoot().performTouchInput {
                down(Offset(width * .8f, height * .45f))
                moveTo(Offset(width * .6f, height * .45f), delayMillis = 70)
                moveTo(Offset(width * .3f, height * .45f), delayMillis = 70)
                cancel()
            }
            ui.waitForIdle()
            previous.assertIsNotEnabled()
        }
    }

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
    fun reverseDragSurvivesViewportResizeBeforeRelease() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val catalog = BrieflyCatalog.load(context.assets)
        val height = mutableStateOf(540.dp)
        val intent = Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ActivityScenario.launch<MainActivity>(intent).use { scenario ->
            scenario.onActivity { activity ->
                activity.setContent {
                    Column(Modifier.fillMaxWidth().height(height.value)) {
                        FeedCards(catalog.recommendedIds, catalog.stories) {}
                    }
                }
            }
            val previous = ui.onNodeWithContentDescription("이전 카드")
            val next = ui.onNodeWithContentDescription("다음 카드")
            previous.assertIsNotEnabled()
            ui.mainClock.autoAdvance = false
            try {
                next.performSemanticsAction(SemanticsActions.OnClick)
                ui.onRoot().performTouchInput {
                    down(Offset(85.dp.toPx(), 120.dp.toPx()))
                    moveBy(Offset(35.dp.toPx(), 0f), delayMillis = 150)
                }
                ui.runOnUiThread { height.value = 395.dp }
                ui.mainClock.advanceTimeByFrame()
                ui.waitForIdle()
                ui.onRoot().performTouchInput {
                    repeat(7) { moveBy(Offset(10.dp.toPx(), 0f), delayMillis = 80) }
                    advanceEventTime(150)
                    up()
                }
            } finally {
                ui.mainClock.autoAdvance = true
            }
            previous.assertIsNotEnabled()
            ui.onNodeWithText(catalog.stories.getValue(catalog.recommendedIds.first()).getString("title"))
                .assertIsDisplayed()
        }
    }

    @Test
    fun slowReverseDragCountsFingerDistanceAtTheResistedEdge() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val catalog = BrieflyCatalog.load(context.assets)
        val firstTitle = catalog.stories.getValue(catalog.recommendedIds.first()).getString("title")
        val intent = Intent(context, MainActivity::class.java)
            .setData(Uri.parse("briefly-preview:///feed"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ActivityScenario.launch<MainActivity>(intent).use {
            val previous = ui.onNodeWithContentDescription("이전 카드")
            val next = ui.onNodeWithContentDescription("다음 카드")
            ui.waitUntil(15_000) { next.isDisplayed() && ui.onNodeWithText(firstTitle).isDisplayed() }
            ui.waitForIdle()
            previous.assertIsNotEnabled()
            ui.mainClock.autoAdvance = false
            try {
                next.performSemanticsAction(SemanticsActions.OnClick)
                // Catch the pending move before its first pixel. The sheet of cards has edge
                // resistance here, but the finger still travels well beyond 60dp at low speed.
                ui.onRoot().performTouchInput {
                    down(Offset(width * .28f, height * .45f))
                    repeat(10) { moveBy(Offset(10.dp.toPx(), 0f), delayMillis = 80) }
                    advanceEventTime(150)
                    up()
                }
            } finally {
                ui.mainClock.autoAdvance = true
            }
            ui.waitForIdle()
            previous.assertIsNotEnabled()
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
            val next = ui.onNodeWithContentDescription("다음 카드")
            val previous = ui.onNodeWithContentDescription("이전 카드")
            val catalog = BrieflyCatalog.load(context.assets)
            val first = ui.onNodeWithText(catalog.stories.getValue(catalog.recommendedIds.first()).getString("title"))
            ui.waitUntil(15_000) { next.isDisplayed() && first.isDisplayed() }
            ui.waitForIdle()
            previous.assertIsNotEnabled()
            ui.mainClock.autoAdvance = false
            try {
                next.performTouchInput { click() }
                ui.mainClock.advanceTimeBy(96)
                previous.assertIsEnabled()
                ui.onRoot().performTouchInput {
                    swipe(
                        Offset(width * .25f, height * .45f),
                        Offset(width * .83f, height * .45f),
                        durationMillis = 140,
                    )
                }
            } finally {
                ui.mainClock.autoAdvance = true
            }
            ui.waitForIdle()
            first.assertIsDisplayed()
            previous.assertIsNotEnabled()
            next.assertIsEnabled()
        }
    }
}
