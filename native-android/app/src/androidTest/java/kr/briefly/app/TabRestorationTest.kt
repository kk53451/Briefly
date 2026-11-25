package kr.briefly.app

import android.content.Intent
import android.net.Uri
import android.view.KeyEvent
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.test.core.app.ActivityScenario
import androidx.test.platform.app.InstrumentationRegistry
import kotlin.math.abs
import org.junit.Rule
import org.junit.Test

class TabRestorationTest {
    @get:Rule val ui = createEmptyComposeRule()

    @Test
    fun sustainedTabPressShowsFeedbackAndCancelRestoresIt() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val intent =
            Intent(context, MainActivity::class.java)
                .setData(Uri.parse("briefly-preview:///"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ActivityScenario.launch<MainActivity>(intent).use {
            val feedTab = ui.onNodeWithText("피드")
            ui.waitUntil(15_000) { ui.onAllNodesWithText("피드").fetchSemanticsNodes().isNotEmpty() }
            feedTab.performTouchInput { click() }
            val feedContent = ui.onNodeWithContentDescription("다음 카드")
            feedContent.assertIsDisplayed()

            val homeTab = ui.onNodeWithText("홈")
            fun ImageBitmap.pixels() = IntArray(width * height).also { readPixels(it) }
            val resting = homeTab.captureToImage().pixels()
            fun visiblyChanged(): Boolean {
                val current = homeTab.captureToImage().pixels()
                check(current.size == resting.size) { "Tab bounds changed during the press" }
                return current.indices.count { i ->
                    (0..16 step 8).any { shift ->
                        abs(((current[i] ushr shift) and 255) - ((resting[i] ushr shift) and 255)) >= 12
                    }
                } >= 16
            }

            homeTab.performTouchInput { down(center) }
            try {
                ui.waitUntil(5_000) { visiblyChanged() }
                feedContent.assertIsDisplayed()
            } finally {
                homeTab.performTouchInput { cancel() }
            }
            ui.waitUntil(5_000) { !visiblyChanged() }
            feedContent.assertIsDisplayed()
            homeTab.performTouchInput { click() }
            ui.onNodeWithText("둘러보기").assertIsDisplayed()
        }
    }

    @Test
    fun repeatedTabTouchesKeepCardAndExposeOnlyTheActivePage() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val context = instrumentation.targetContext
        val intent =
            Intent(context, MainActivity::class.java)
                .setData(Uri.parse("briefly-preview:///feed"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ActivityScenario.launch<MainActivity>(intent).use {
            val next = hasContentDescription("다음 카드")
            ui.waitUntil(15_000) { ui.onAllNodes(next).fetchSemanticsNodes().isNotEmpty() }
            val previous = ui.onNodeWithContentDescription("이전 카드")
            previous.assertIsNotEnabled()
            ui.onNode(next).performTouchInput { click() }
            ui.waitForIdle()
            previous.assertIsEnabled()
            instrumentation.sendKeyDownUpSync(KeyEvent.KEYCODE_TAB)
            previous.performSemanticsAction(SemanticsActions.RequestFocus)
            previous.assertIsFocused()

            val secondStory = ui.onNodeWithText("영국, 청소년 성별 관련 약물 제한… 유럽의 큰 변화")
            val homeSearch = ui.onNodeWithText("둘러보기")
            repeat(2) { visit ->
                ui.onNodeWithText("홈").performTouchInput { click() }
                homeSearch.assertIsDisplayed()
                previous.assertDoesNotExist()
                secondStory.assertDoesNotExist()

                val openGrid = "그리드로 보기"
                val closeGrid = "대표 카드로 보기"
                ui.onNodeWithContentDescription(if (visit == 0) openGrid else closeGrid)
                    .performTouchInput { click() }
                ui.onNodeWithContentDescription(if (visit == 0) closeGrid else openGrid)
                    .assertIsDisplayed()

                ui.onNodeWithText("피드").performTouchInput { click() }
                homeSearch.assertDoesNotExist()
                previous.assertIsEnabled()
                secondStory.assertIsDisplayed()
            }
            previous.performTouchInput { click() }
            ui.waitForIdle()
            previous.assertIsNotEnabled()
        }
    }
}
