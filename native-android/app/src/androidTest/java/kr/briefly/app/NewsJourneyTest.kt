package kr.briefly.app

import android.content.Intent
import android.net.Uri
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.test.core.app.ActivityScenario
import androidx.test.platform.app.InstrumentationRegistry
import kotlin.math.abs
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

class NewsJourneyTest {
    @get:Rule val ui = createEmptyComposeRule()
    private val context
        get() = InstrumentationRegistry.getInstrumentation().targetContext

    private fun launch(route: String): ActivityScenario<MainActivity> {
        val intent =
            Intent(context, MainActivity::class.java)
                .setData(Uri.parse("briefly-preview://$route"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return ActivityScenario.launch(intent)
    }

    private fun awaitNode(matcher: SemanticsMatcher): SemanticsNodeInteraction {
        ui.waitUntil(15_000) { ui.onAllNodes(matcher).fetchSemanticsNodes().isNotEmpty() }
        return ui.onNode(matcher)
    }

    @Test
    fun homeGridKeepsEqualColumnsAndOpensSelectedStory() {
        launch("/?view=grid").use {
            val leftTitle = "로스앤젤레스 도심, 예술에 다시 큰 기대를 걸다"
            val rightTitle = "독일 자동차 공장이 전기차 생산으로 전환한 뒤 일어난 변화"
            val left = awaitNode(hasText(leftTitle) and hasClickAction())
            val right = ui.onNode(hasText(rightTitle) and hasClickAction())
            val leftBox = left.fetchSemanticsNode().boundsInRoot
            val rightBox = right.fetchSemanticsNode().boundsInRoot
            assertTrue(
                "Left and right columns must share available pixels",
                abs(leftBox.width - rightBox.width) <= 1f && leftBox.width > 0f,
            )
            assertTrue(
                "Both cards must occupy the same row",
                abs(leftBox.top - rightBox.top) <= 1f && leftBox.right < rightBox.left,
            )
            left.performClick()
            awaitNode(hasText("Aa") and hasClickAction()).performClick()
            awaitNode(hasText("기본 글자 크기 사용")).assertIsDisplayed()
        }
    }

    @Test
    fun feedArrowsReturnToOriginalCard() {
        launch("feed").use {
            val previous = awaitNode(hasContentDescription("이전 카드"))
            previous.assertIsNotEnabled()
            ui.onNodeWithContentDescription("다음 카드").performClick()
            ui.waitForIdle()
            previous.assertIsEnabled().performClick()
            ui.waitForIdle()
            previous.assertIsNotEnabled()
            ui.onNodeWithContentDescription("다음 카드").assertIsEnabled()
        }
    }

    @Test
    fun localCommentSurvivesRecreationAndKeepsReplies() {
        val issue = "native-journey-fixture"
        val prefs = context.getSharedPreferences("briefly", 0)
        val key = "comments:" + issue
        val original = prefs.getString(key, null)
        try {
            prefs.edit().remove(key).commit()
            launch("comments?issue=" + issue).use { scenario ->
                awaitNode(hasSetTextAction()).performTextInput("Local comment")
                ui.onNodeWithText("등록").performClick()
                awaitNode(hasText("Local comment")).assertIsDisplayed()
                ui.onNodeWithText("답글").performClick()
                ui.onNode(hasSetTextAction()).performTextInput("Local reply")
                ui.onNodeWithText("등록").performClick()
                scenario.recreate()
                awaitNode(hasText("Local comment")).assertExists()
                awaitNode(hasText("Local reply")).assertExists()
            }
        } finally {
            prefs.edit().putString(key, original).commit()
        }
    }
}
