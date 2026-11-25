package kr.briefly.app

import android.content.Intent
import android.net.Uri
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.test.core.app.ActivityScenario
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Rule
import org.junit.Test

class TabRestorationTest {
    @get:Rule val ui = createEmptyComposeRule()

    @Test
    fun feedKeepsSelectedCardAcrossBottomTabSwitch() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val intent =
            Intent(context, MainActivity::class.java)
                .setData(Uri.parse("briefly-preview:///feed"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ActivityScenario.launch<MainActivity>(intent).use {
            val next = hasContentDescription("다음 카드")
            ui.waitUntil(15_000) { ui.onAllNodes(next).fetchSemanticsNodes().isNotEmpty() }
            val previous = ui.onNodeWithContentDescription("이전 카드")
            previous.assertIsNotEnabled()
            ui.onNode(next).performClick()
            ui.waitForIdle()
            previous.assertIsEnabled()
            ui.onNodeWithText("홈").performClick()
            ui.onNodeWithText("피드").performClick()
            previous.assertIsEnabled()
        }
    }
}
