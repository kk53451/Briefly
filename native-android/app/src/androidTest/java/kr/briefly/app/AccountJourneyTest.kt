package kr.briefly.app

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class AccountJourneyTest {
    @get:Rule val ui = createEmptyComposeRule()
    private val context: Context
        get() = ApplicationProvider.getApplicationContext()

    private val prefs
        get() = context.getSharedPreferences("briefly", Context.MODE_PRIVATE)

    private val changedKeys =
        setOf(
            "onboarded",
            "selectedTopics",
            "followedPublishers",
            "mode",
            "bold",
            "fontSize",
            "defaultBodySize",
        )
    private lateinit var previous: Map<String, *>

    @Before
    fun capturePreferences() {
        previous = prefs.all.filterKeys { it in changedKeys }
    }

    @After
    fun restorePreferences() {
        prefs
            .edit()
            .apply {
                changedKeys.forEach { key ->
                    when (val value = previous[key]) {
                        is String -> putString(key, value)
                        is Float -> putFloat(key, value)
                        is Boolean -> putBoolean(key, value)
                        is Set<*> -> putStringSet(key, value.filterIsInstance<String>().toSet())
                        else -> remove(key)
                    }
                }
            }
            .commit()
    }

    private fun launch(route: String) =
        ActivityScenario.launch<MainActivity>(
            Intent(context, MainActivity::class.java)
                .setData(Uri.parse("briefly-preview://$route"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )

    @Test
    fun completeOnboardingAndRetainChoicesAfterRelaunch() {
        prefs
            .edit()
            .putBoolean("onboarded", false)
            .putStringSet("selectedTopics", emptySet())
            .putStringSet("followedPublishers", emptySet())
            .commit()
        launch("welcome").use {
            ui.onNodeWithText("시작하기", substring = true).performScrollTo().performClick()
            ui.onNodeWithText("계속").assertIsNotEnabled()
            ui.onNodeWithText("비즈니스").performClick()
            ui.onNodeWithText("계속").performClick()
            ui.onNodeWithText("계속").assertIsNotEnabled()
            val publisher = ui.onNodeWithText("CNN", substring = false)
            publisher.performClick()
            publisher.assertIsOn()
            val continueButton = ui.onNodeWithText("계속").assertIsEnabled()
            ui.mainClock.autoAdvance = false
            try {
                continueButton.performClick()
                ui.mainClock.advanceTimeByFrame()
                ui.onNodeWithText("피드를 만들고 있어요...").assertIsDisplayed()
                ui.mainClock.advanceTimeUntil(5_000L) { prefs.getBoolean("onboarded", false) }
            } finally {
                ui.mainClock.autoAdvance = true
            }
            ui.onNodeWithText("둘러보기").assertIsDisplayed()
        }
        launch("onboarding?step=publishers").use {
            ui.onNodeWithText("CNN", substring = false).assertIsOn()
            assertEquals(setOf("business"), prefs.getStringSet("selectedTopics", emptySet()))
        }
    }

    @Test
    fun settingsPersistDisplayModeAndReaderTypography() {
        prefs.edit().putString("mode", "dark").putBoolean("bold", false).commit()
        launch("settings").use {
            ui.onNodeWithText("라이트").performScrollTo().performClick()
            ui.runOnIdle { assertEquals("light", prefs.getString("mode", null)) }
        }
        launch("reading-settings").use {
            ui.onNodeWithContentDescription("굵게").performScrollTo().performClick()
            ui.onNodeWithContentDescription("본문 크기").performSemanticsAction(
                SemanticsActions.SetProgress
            ) {
                it(23f)
            }
            ui.runOnIdle {
                assertTrue(prefs.getBoolean("bold", false))
                assertEquals(23f, prefs.getFloat("fontSize", 0f), 0.0f)
                assertFalse(prefs.getBoolean("defaultBodySize", true))
            }
        }
        launch("reading-settings").use { ui.onNodeWithContentDescription("굵게").assertIsSelected() }
    }
}
