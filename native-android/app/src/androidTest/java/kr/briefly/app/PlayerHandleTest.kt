package kr.briefly.app

import android.content.Intent
import android.net.Uri
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.test.core.app.ActivityScenario
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

class PlayerHandleTest {
    @get:Rule val ui = createEmptyComposeRule()

    @Test
    fun holdingStopsMotionAndCancelResumesWhereasTapReverses() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val intent = Intent(context, MainActivity::class.java)
            .setData(Uri.parse("briefly-preview:///motion-preview"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ActivityScenario.launch<MainActivity>(intent).use {
            val handle = ui.onNodeWithTag("audio-sheet-handle")
            ui.waitUntil(15_000) { ui.onAllNodesWithTag("audio-mini").fetchSemanticsNodes().isNotEmpty() }
            fun top() = handle.fetchSemanticsNode().boundsInRoot.top
            val folded = top()
            ui.mainClock.autoAdvance = false
            try {
                handle.performClick()
                ui.mainClock.advanceTimeBy(96)
                val opening = top()
                assertTrue("sheet started moving", opening < folded)
                handle.performTouchInput { down(center) }
                ui.mainClock.advanceTimeBy(112)
                assertEquals(opening, top(), 2f)
                handle.performTouchInput { cancel() }
                ui.mainClock.advanceTimeBy(700)
                val opened = top()
                assertTrue("cancel resumes opening", opened < opening)
                handle.performClick()
                ui.mainClock.advanceTimeBy(96)
                val closing = top()
                assertTrue(closing > opened && closing < folded)
                handle.performTouchInput { click() }
                ui.mainClock.advanceTimeBy(700)
                assertEquals("single tap reverses the closing sheet", opened, top(), 2f)
                handle.performClick()
                ui.mainClock.advanceTimeBy(700)
                ui.onNodeWithTag("audio-mini").assertIsDisplayed()

                handle.performClick()
                ui.mainClock.advanceTimeBy(96)
                val handleCenter = handle.fetchSemanticsNode().boundsInRoot.center
                val root = ui.onRoot()
                val origin = root.fetchSemanticsNode().boundsInRoot.topLeft
                val downward = (folded - top()) * .85f
                root.performTouchInput {
                    swipe(handleCenter - origin, handleCenter - origin + Offset(0f, downward), 120)
                }
                ui.mainClock.advanceTimeBy(700)
                ui.onNodeWithTag("audio-mini").assertIsDisplayed()
            } finally {
                ui.mainClock.autoAdvance = true
            }
        }
    }
}
