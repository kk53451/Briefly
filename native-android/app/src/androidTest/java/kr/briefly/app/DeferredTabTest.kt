package kr.briefly.app

import android.content.Intent
import android.net.Uri
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.test.core.app.ActivityScenario
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertFalse
import org.junit.Rule
import org.junit.Test

class DeferredTabTest {
    @get:Rule val ui = createEmptyComposeRule()

    @Test
    fun samePathIntentAndRootBackEachCancelColdTabBeforeTheNextFrame() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val home = Intent(instrumentation.targetContext, MainActivity::class.java)
            .setData(Uri.parse("briefly-preview:///"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ActivityScenario.launch<MainActivity>(home).use { scenario ->
            ui.waitUntil(15_000) { ui.onAllNodesWithText("둘러보기").fetchSemanticsNodes().isNotEmpty() }
            val podcasts = ui.onNodeWithText("팟캐스트")
            val press = requireNotNull(podcasts.fetchSemanticsNode().config[SemanticsActions.OnClick].action)
            scenario.onActivity { activity ->
                press()
                instrumentation.callActivityOnNewIntent(activity, home)
            }
            ui.waitForIdle()
            ui.onNodeWithText("둘러보기").assertIsDisplayed()
            scenario.onActivity { activity ->
                press()
                activity.onBackPressedDispatcher.onBackPressed()
                assertFalse(activity.isFinishing)
            }
            ui.waitForIdle()
            ui.onNodeWithText("둘러보기").assertIsDisplayed()
        }
    }
}
