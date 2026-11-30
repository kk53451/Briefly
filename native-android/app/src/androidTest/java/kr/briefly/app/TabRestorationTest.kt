package kr.briefly.app

import android.content.Intent
import android.net.Uri
import android.view.KeyEvent
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.test.core.app.ActivityScenario
import androidx.test.platform.app.InstrumentationRegistry
import kotlin.math.abs
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

class TabRestorationTest {
    @get:Rule val ui = createEmptyComposeRule()

    private fun launch(route: String): ActivityScenario<MainActivity> {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val intent =
            Intent(context, MainActivity::class.java)
                .setData(Uri.parse("briefly-preview://$route"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return ActivityScenario.launch(intent)
    }

    @Test
    fun keyboardActivatesTheFocusedTabAndExposesOneSelectedTab() {
        val tab = SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Tab) and hasClickAction()
        val selected = SemanticsMatcher.expectValue(SemanticsProperties.Selected, true)
        val home = ui.onNode(tab and hasText("홈"))
        val feed = ui.onNode(tab and hasText("피드"))
        val podcasts = ui.onNode(tab and hasText("팟캐스트"))
        val keyboard = InstrumentationRegistry.getInstrumentation()
        launch("/").use {
            ui.waitUntil(15_000) { ui.onAllNodes(tab).fetchSemanticsNodes().size == 4 }
            home.assertIsSelected()
            keyboard.sendKeyDownUpSync(KeyEvent.KEYCODE_TAB)
            home.performSemanticsAction(SemanticsActions.RequestFocus)
            keyboard.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_RIGHT)
            feed.assertIsFocused().assertIsNotSelected()
            home.assertIsSelected()

            keyboard.sendKeyDownUpSync(KeyEvent.KEYCODE_ENTER)
            ui.waitUntil(10_000) { ui.onAllNodesWithText("팔로잉").fetchSemanticsNodes().isNotEmpty() }
            ui.onNodeWithText("팔로잉").assertIsDisplayed()
            feed.assertIsSelected()
            ui.onAllNodes(tab and selected).assertCountEquals(1)

            podcasts.performSemanticsAction(SemanticsActions.RequestFocus)
            podcasts.assertIsFocused().assertIsNotSelected()
            keyboard.sendKeyDownUpSync(KeyEvent.KEYCODE_DPAD_CENTER)
            val search = hasContentDescription("프로그램·에피소드 검색")
            ui.waitUntil(10_000) { ui.onAllNodes(search).fetchSemanticsNodes().isNotEmpty() }
            ui.onNode(search).assertIsDisplayed()
            podcasts.assertIsSelected()
            ui.onAllNodes(tab and selected).assertCountEquals(1)
        }
    }

    @Test
    fun sustainedTabPressShowsFeedbackAndCancelRestoresIt() {
        launch("/").use {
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
    fun podcastsAndProfileReuseTheirViewportsWithoutExposingHiddenContent() {
        launch("/feed").use {
            val search = ui.onNodeWithContentDescription("프로그램·에피소드 검색")
            val profile = ui.onNodeWithText("화면 모드")
            ui.waitUntil(15_000) { ui.onAllNodesWithText("팟캐스트").fetchSemanticsNodes().isNotEmpty() }
            ui.onNodeWithText("팟캐스트").performClick()
            val searchId = search.assertIsDisplayed().fetchSemanticsNode().id
            ui.onNodeWithText("프로필").performClick()
            val profileId = profile.assertIsDisplayed().fetchSemanticsNode().id
            search.assertDoesNotExist()
            repeat(2) {
                ui.onNodeWithText("피드").performClick()
                profile.assertDoesNotExist()
                search.assertDoesNotExist()
                ui.onNodeWithText("팟캐스트").performClick()
                assertEquals(searchId, search.assertIsDisplayed().fetchSemanticsNode().id)
                ui.onNodeWithText("프로필").performClick()
                assertEquals(profileId, profile.assertIsDisplayed().fetchSemanticsNode().id)
            }
        }
    }

    @Test
    fun podcastMiniDeepLinkClearsTheRetainedSearchFocus() {
        launch("/podcasts").use { scenario ->
            val matcher = hasContentDescription("프로그램·에피소드 검색")
            ui.waitUntil(15_000) { ui.onAllNodes(matcher).fetchSemanticsNodes().isNotEmpty() }
            val search = ui.onNode(matcher)
            val rootId = search.fetchSemanticsNode().id
            fun open(route: String) = scenario.onActivity { activity ->
                activity.startActivity(Intent(activity, MainActivity::class.java).apply {
                    data = Uri.parse("briefly-preview://$route")
                    addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
                })
            }
            val mini = hasContentDescription("팟캐스트 재생")
            for (keyboard in listOf(false, true)) {
                if (keyboard) {
                    InstrumentationRegistry.getInstrumentation().sendKeyDownUpSync(KeyEvent.KEYCODE_TAB)
                    search.performSemanticsAction(SemanticsActions.RequestFocus)
                } else {
                    search.performTouchInput { click() }
                }
                search.assertIsFocused()
                open("/podcasts?mini=1")
                ui.waitUntil(10_000) { ui.onAllNodes(mini).fetchSemanticsNodes().isNotEmpty() }
                ui.onNode(mini).assertIsDisplayed()
                assertTrue(rootId != search.fetchSemanticsNode().id)
                search.assertIsNotFocused()
                open("/podcasts")
                ui.waitUntil(10_000) { ui.onAllNodes(mini).fetchSemanticsNodes().isEmpty() }
                assertEquals(rootId, search.fetchSemanticsNode().id)
                search.assertIsNotFocused()
                ui.waitUntil(5_000) {
                    var imeVisible = false
                    scenario.onActivity { activity ->
                        imeVisible = ViewCompat.getRootWindowInsets(activity.window.decorView)
                            ?.isVisible(WindowInsetsCompat.Type.ime()) == true
                    }
                    !imeVisible
                }
            }
        }
    }

    @Test
    fun repeatedTabTouchesKeepCardAndExposeOnlyTheActivePage() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        launch("/feed").use {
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

    @Test
    fun searchAndReaderReturnsReuseBothTabsAndKeepOneInteractiveMenu() {
        launch("/").use {
            val home = ui.onNodeWithText("홈")
            val feed = ui.onNodeWithText("피드")
            val grid = ui.onNodeWithContentDescription("대표 카드로 보기")
            val next = ui.onNodeWithContentDescription("다음 카드")
            val search = ui.onNode(hasText("둘러보기") and hasClickAction())
            ui.waitUntil(15_000) { ui.onAllNodesWithText("홈").fetchSemanticsNodes().isNotEmpty() }
            val menuId = home.assertIsSelected().fetchSemanticsNode().id
            ui.onNodeWithContentDescription("그리드로 보기").performTouchInput { click() }
            val gridId = grid.fetchSemanticsNode().id

            feed.performTouchInput { click() }
            feed.assertIsSelected()
            assertEquals(menuId, home.fetchSemanticsNode().id)
            next.performTouchInput { click() }
            ui.waitForIdle()
            val nextId = next.fetchSemanticsNode().id
            val secondStory = ui.onNodeWithText("영국, 청소년 성별 관련 약물 제한… 유럽의 큰 변화")
            secondStory.assertIsDisplayed()

            home.performTouchInput { click() }
            search.performTouchInput { click() }
            ui.onNodeWithText("인기 검색어").assertIsDisplayed()
            grid.assertDoesNotExist()
            next.assertDoesNotExist()
            assertEquals(menuId, home.fetchSemanticsNode().id)
            home.performTouchInput { click() }
            assertEquals(gridId, grid.assertIsDisplayed().fetchSemanticsNode().id)

            val title = "로스앤젤레스 도심, 예술에 다시 큰 기대를 걸다"
            ui.onNode(hasText(title) and hasClickAction()).performTouchInput { click() }
            ui.onNodeWithContentDescription("기사 듣기").assertIsDisplayed()
            ui.onNodeWithText(title).assertIsDisplayed()
            home.assertDoesNotExist()
            grid.assertDoesNotExist()
            next.assertDoesNotExist()
            ui.onNodeWithContentDescription("이전 화면").performTouchInput { click() }
            assertEquals(gridId, grid.assertIsDisplayed().fetchSemanticsNode().id)
            home.assertIsSelected()

            feed.performTouchInput { click() }
            assertEquals(nextId, next.assertIsDisplayed().fetchSemanticsNode().id)
            secondStory.assertIsDisplayed()
            ui.onNodeWithContentDescription("이전 카드").performTouchInput { click() }
            ui.waitForIdle()
            ui.onNodeWithContentDescription("이전 카드").assertIsNotEnabled()
        }
    }

    @Test
    fun systemBackFromReaderReturnsToTheRetainedFollowingDeepLink() {
        launch("/feed?tab=following").use {
            val title = "크루앙빈의 사운드는 어떻게 새로운 무드 음악이 되었을까"
            val next = ui.onNodeWithContentDescription("다음 카드")
            ui.waitUntil(15_000) { ui.onAllNodesWithText(title).fetchSemanticsNodes().isNotEmpty() }
            val nextId = next.fetchSemanticsNode().id
            ui.onNodeWithText("피드").assertIsSelected()
            ui.onNodeWithText("읽기").performTouchInput { click() }
            ui.onNodeWithContentDescription("기사 듣기").assertIsDisplayed()
            next.assertDoesNotExist()

            InstrumentationRegistry.getInstrumentation().sendKeyDownUpSync(KeyEvent.KEYCODE_BACK)
            ui.onNodeWithText(title).assertIsDisplayed()
            ui.onNodeWithText("피드").assertIsSelected()
            assertEquals(nextId, next.assertIsDisplayed().fetchSemanticsNode().id)
        }
    }

    @Test
    fun scrolledHomeReturnsToTheSameArticleTouchTarget() {
        launch("/").use {
            val listMatcher =
                SemanticsMatcher.keyIsDefined(SemanticsProperties.VerticalScrollAxisRange) and
                    SemanticsMatcher.keyIsDefined(SemanticsActions.ScrollToIndex)
            ui.waitUntil(15_000) { ui.onAllNodes(listMatcher).fetchSemanticsNodes().isNotEmpty() }
            val list = ui.onNode(listMatcher)
            fun scrollValue() =
                list.fetchSemanticsNode().config[SemanticsProperties.VerticalScrollAxisRange].value()

            val title = "다음 여행에서는 편안한 울타리를 벗어나 현지인을 만나 보세요"
            val cardMatcher = hasText(title) and hasClickAction()
            val start = scrollValue()
            list.performScrollToNode(hasText(title))
            val scrolled = scrollValue()
            assertTrue("The article must be reached by scrolling down the home list", scrolled > start)
            val card = ui.onNode(cardMatcher)
            val originalCenter = card.assertIsDisplayed().fetchSemanticsNode().boundsInRoot.center
            val root = ui.onRoot()
            val touchPoint = originalCenter - root.fetchSemanticsNode().boundsInRoot.topLeft
            root.performTouchInput { click(touchPoint) }
            val toolbarBack = ui.onNodeWithContentDescription("이전 화면")
            toolbarBack.assertIsDisplayed()
            ui.onNodeWithText(title).assertIsDisplayed()
            toolbarBack.performTouchInput { click() }

            val restoredCenter = card.assertIsDisplayed().fetchSemanticsNode().boundsInRoot.center
            assertEquals(scrolled, scrollValue(), 0.01f)
            assertEquals(originalCenter.y, restoredCenter.y, 1f)
            root.performTouchInput { click(touchPoint) }
            toolbarBack.assertIsDisplayed()
            ui.onNodeWithText(title).assertIsDisplayed()
        }
    }
}
