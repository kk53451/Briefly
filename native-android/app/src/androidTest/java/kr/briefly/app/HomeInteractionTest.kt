package kr.briefly.app

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.setContent
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.unit.LayoutDirection
import androidx.test.core.app.ActivityScenario
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

class HomeInteractionTest {
    @get:Rule val ui = createEmptyComposeRule()

    private fun launchHome(): ActivityScenario<MainActivity> {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        return ActivityScenario.launch(Intent(context, MainActivity::class.java)
            .setData(Uri.parse("briefly-preview:///"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    @Test
    fun indicatorTracksPartialDragAndReversalInEitherLayoutDirection() {
        for (direction in listOf(LayoutDirection.Ltr, LayoutDirection.Rtl)) {
            launchHome().use { scenario ->
                scenario.onActivity { activity ->
                    val catalog = BrieflyCatalog.load(activity.assets)
                    activity.setContent {
                        CompositionLocalProvider(LocalLayoutDirection provides direction) {
                            NewsHome(Uri.parse("/"), catalog) {}
                        }
                    }
                }
                val marker = ui.onNodeWithTag("home-category-indicator", useUnmergedTree = true)
                val pages = ui.onNodeWithTag("home-pages")
                val first = ui.onNodeWithText("인기").fetchSemanticsNode().boundsInRoot.center.x
                val second = ui.onNodeWithText("최신").fetchSemanticsNode().boundsInRoot.center.x
                fun fraction() = (marker.fetchSemanticsNode().boundsInRoot.center.x - first) / (second - first)
                assertEquals(0f, fraction(), .015f)
                val sign = if (direction == LayoutDirection.Ltr) -1f else 1f
                ui.mainClock.autoAdvance = false
                try {
                    pages.performTouchInput {
                        down(Offset(width * .5f, height * .94f))
                        moveBy(Offset(width * .30f * sign, 0f))
                    }
                    ui.mainClock.advanceTimeBy(48)
                    val forward = fraction()
                    assertTrue("Partial drag $direction was $forward", forward in .12f.. .36f)
                    pages.performTouchInput { moveBy(Offset(-width * .10f * sign, 0f)) }
                    ui.mainClock.advanceTimeBy(48)
                    val reversed = fraction()
                    assertTrue("Reversal $direction was $reversed after $forward", reversed > 0f && reversed < forward - .04f)
                    pages.performTouchInput { up() }
                } finally {
                    ui.mainClock.autoAdvance = true
                }
            }
        }
    }

    @Test
    fun categoryListRestoresViewedStoryAfterRecreationOnAnotherPage() {
        launchHome().use { scenario ->
            val verticalList = SemanticsMatcher.keyIsDefined(SemanticsProperties.VerticalScrollAxisRange) and
                SemanticsMatcher.keyIsDefined(SemanticsActions.ScrollToIndex)
            ui.waitUntil(15_000) { ui.onAllNodes(verticalList).fetchSemanticsNodes().isNotEmpty() }
            val title = "다음 여행에서는 편안한 울타리를 벗어나 현지인을 만나 보세요"
            ui.onNode(verticalList).performScrollToNode(hasText(title))
            val article = ui.onNode(hasText(title) and hasClickAction())
            val original = article.assertIsDisplayed().fetchSemanticsNode().boundsInRoot.center.y
            ui.onNodeWithText("스포츠").performClick()
            ui.onNodeWithText("스포츠").assertIsSelected()
            scenario.recreate()
            ui.waitUntil(15_000) { ui.onAllNodesWithText("인기").fetchSemanticsNodes().isNotEmpty() }
            ui.onNodeWithText("인기").performClick()
            assertEquals(original, article.assertIsDisplayed().fetchSemanticsNode().boundsInRoot.center.y, 1f)
        }
    }

    @Test
    fun heroShelfConsumesItsOwnSwipeAndPassesItsEdgeToPager() {
        launchHome().use {
            val shelf = ui.onNodeWithTag("home-shelf-hot")
            ui.waitUntil(15_000) { ui.onAllNodesWithTag("home-shelf-hot").fetchSemanticsNodes().isNotEmpty() }
            val scroll = SemanticsProperties.HorizontalScrollAxisRange
            val start = shelf.fetchSemanticsNode().config[scroll].value()
            shelf.performTouchInput {
                swipe(Offset(width * .7f, centerY), Offset(width * .5f, centerY), durationMillis = 450)
            }
            assertTrue(shelf.fetchSemanticsNode().config[scroll].value() > start)
            ui.onNodeWithText("인기").assertIsSelected()
            shelf.performScrollToIndex(1)
            shelf.performTouchInput {
                swipe(Offset(width * .9f, centerY), Offset(width * .1f, centerY), durationMillis = 220)
            }
            ui.onNodeWithText("최신").assertIsSelected()
        }
    }
}
