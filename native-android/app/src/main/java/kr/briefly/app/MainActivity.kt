package kr.briefly.app

import android.content.Intent
import android.content.SharedPreferences
import android.net.Uri
import android.os.Bundle
import android.view.ViewTreeObserver
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.compose.LocalActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.focusGroup
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.SaveableStateHolder
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.imageResource
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.*
import androidx.compose.ui.unit.*
import kotlin.math.roundToInt

internal val audioRoutes =
    setOf(
        "/podcasts",
        "/radio",
        "/shows",
        "/show",
        "/episodes",
        "/playlist",
        "/podcast-player",
        "/article-player",
        "/player",
        "/motion-preview",
    )
internal val accountRoutes =
    setOf(
        "/welcome",
        "/sign-in",
        "/onboarding",
        "/settings",
        "/reading-settings",
        "/topics",
        "/notifications",
        "/notification-settings",
    )
internal val newsRoutes =
    setOf("/", "/feed", "/article", "/search", "/comments", "/edition", "/issues")
private val withNavigation =
    setOf(
        "/",
        "/search",
        "/feed",
        "/podcasts",
        "/shows",
        "/show",
        "/episodes",
        "/settings",
        "/topics",
        "/edition",
        "/issues",
    )
private val tabs = listOf("/" to "홈", "/feed" to "피드", "/podcasts" to "팟캐스트", "/settings" to "프로필")
private val retainedNewsTabs = listOf("/", "/feed")
private val otherTabRoots = setOf("/podcasts", "/settings")
internal val LocalTabInteractive = compositionLocalOf { true }
private val exitRoutes = setOf("/", "/welcome")

internal fun incomingRoute(uri: Uri?): String? {
    if (uri?.scheme != "briefly-preview") return null
    val path =
        "/" +
            listOfNotNull(uri.host, uri.encodedPath?.trim('/'))
                .filter { it.isNotEmpty() }
                .joinToString("/")
    return path + (uri.encodedQuery?.let { "?$it" } ?: "")
}

private fun routeForIntent(intent: Intent): String? {
    if (intent.action != Intent.ACTION_SEND || intent.type != "text/plain") return incomingRoute(intent.data)
    val text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.take(2048)?.trim()?.toString().orEmpty()
    if (text.isEmpty()) return null
    val input = Regex("""https?://[^\s<>]+""", RegexOption.IGNORE_CASE)
        .find(text)?.value?.trimEnd('.', ',', ')', ']') ?: text
    return "/radio?request=" + Uri.encode(input)
}

class MainActivity : ComponentActivity() {
    private val cachingTabs = mutableStateOf(false)

    override fun onStop() {
        cachingTabs.value = false
        super.onStop()
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        if (level >= android.content.ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW) cachingTabs.value = false
    }

    override fun onLowMemory() {
        super.onLowMemory()
        cachingTabs.value = false
    }

    private var navigateFromIntent: ((String) -> Unit)? = null
    private var waitingLink: String? = null
    private var linkSequence = 0

    private fun bindNavigator(navigate: ((String) -> Unit)?) {
        navigateFromIntent = navigate
        if (navigate != null) {
            val link = waitingLink
            waitingLink = null
            if (link != null) navigate(link)
        }
    }

    @Suppress("DEPRECATION")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val display = windowManager.defaultDisplay
        val current = display.mode
        val target =
            display.supportedModes
                .filter {
                    it.physicalWidth == current.physicalWidth &&
                        it.physicalHeight == current.physicalHeight &&
                        it.refreshRate <= 121f
                }
                .maxByOrNull { it.refreshRate }
        if (target != null && target.refreshRate >= 119f) {
            window.attributes = window.attributes.apply { preferredDisplayModeId = target.modeId }
        }
        setContent {
            val prefs = remember { getSharedPreferences("briefly", MODE_PRIVATE) }
            val catalog by
                produceState<BrieflyCatalog?>(null) {
                    value =
                        kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
                            importExpoState(this@MainActivity)
                            BrieflyCatalog.load(assets)
                        }
                }
            catalog?.let { loaded ->
                var mode by remember { mutableStateOf(prefs.getString("mode", "dark")) }
                DisposableEffect(prefs) {
                    val listener =
                        SharedPreferences.OnSharedPreferenceChangeListener { p, key ->
                            if (key == "mode") mode = p.getString(key, "dark")
                        }
                    prefs.registerOnSharedPreferenceChangeListener(listener)
                    onDispose { prefs.unregisterOnSharedPreferenceChangeListener(listener) }
                }
                val dark = mode == "dark" || (mode == "system" && isSystemInDarkTheme())
                SideEffect {
                    enableEdgeToEdge(
                        statusBarStyle =
                            if (dark) SystemBarStyle.dark(0) else SystemBarStyle.light(0, 0),
                        navigationBarStyle = SystemBarStyle.dark(android.graphics.Color.BLACK),
                    )
                }
                CompositionLocalProvider(LocalCatalog provides loaded) {
                    BrieflyTheme(dark) {
                        AppShell(
                            routeForIntent(intent)
                                ?: if (prefs.getBoolean("onboarded", false)) "/" else "/welcome",
                            cachingTabs,
                            ::bindNavigator,
                        )
                    }
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        routeForIntent(intent)?.let {
            linkSequence++
            val destination = if (intent.action == Intent.ACTION_SEND) "$it&share=$linkSequence" else it
            val navigate = navigateFromIntent
            if (navigate == null) waitingLink = destination else navigate(destination)
        }
    }
}

@Composable
private fun BrieflyTheme(dark: Boolean, content: @Composable () -> Unit) {
    val canvas = if (dark) Color(0xff171717) else Color(0xfff5f5f5)
    val surface = if (dark) Color(0xff262626) else Color.White
    val ink = if (dark) Color.White else Color.Black
    val muted = if (dark) Color(0xffbfbfbf) else Color(0xff595959)
    val line = if (dark) Color(0xff434343) else Color(0xffd9d9d9)
    val scheme =
        (if (dark) darkColorScheme() else lightColorScheme()).copy(
            primary = ink,
            onPrimary = canvas,
            secondary = muted,
            onSecondary = canvas,
            background = canvas,
            onBackground = ink,
            surface = surface,
            onSurface = ink,
            surfaceVariant = surface,
            onSurfaceVariant = muted,
            outline = line,
            outlineVariant = line,
            primaryContainer = surface,
            onPrimaryContainer = ink,
            surfaceContainer = surface,
            surfaceContainerHigh = surface,
            surfaceContainerHighest = surface,
            surfaceTint = Color.Transparent,
        )
    val fonts =
        FontFamily(
            Font(R.font.pretendard_regular),
            Font(R.font.pretendard_medium, FontWeight.Medium),
            Font(R.font.pretendard_semibold, FontWeight.SemiBold),
        )
    fun style(size: Int, lineHeight: Int, weight: FontWeight = FontWeight.Normal) =
        TextStyle(
            fontFamily = fonts,
            fontSize = size.sp,
            lineHeight = lineHeight.sp,
            fontWeight = weight,
        )
    val type =
        Typography(
            bodyLarge = style(16, 24),
            bodyMedium = style(14, 20),
            bodySmall = style(12, 16),
            titleLarge = style(24, 32, FontWeight.Medium),
            titleMedium = style(20, 32, FontWeight.SemiBold),
            titleSmall = style(16, 24, FontWeight.Medium),
            labelLarge = style(16, 24),
            labelMedium = style(14, 20),
            labelSmall = style(12, 16),
        )
    MaterialTheme(colorScheme = scheme, typography = type) {
        ProvideTextStyle(type.bodyLarge, content)
    }
}

@Composable
private fun AppShell(initial: String, switching: MutableState<Boolean>, bindNavigator: (((String) -> Unit)?) -> Unit) {
    var stack by rememberSaveable { mutableStateOf<List<String>>(arrayListOf(initial)) }
    fun canPop() = stack.size > 1 || stack.last().substringBefore('?') !in exitRoutes
    val backCallback = remember {
        object : OnBackPressedCallback(canPop()) {
            var action: () -> Unit = {}
            override fun handleOnBackPressed() = action()
        }
    }
    val tabRequests = remember { TabRequests { pending -> backCallback.isEnabled = pending || canPop() } }
    val holder = rememberSaveableStateHolder()
    val route = remember { derivedStateOf { stack.last() } }
    val focusManager = LocalFocusManager.current
    val inputMode = LocalInputModeManager.current
    val selectedTabFocus = remember { FocusRequester() }
    fun change(next: List<String>) {
        if (next.last().substringBefore('?') !in retainedNewsTabs && next.last() !in otherTabRoots) {
            switching.value = false
        }
        val previous = stack.last()
        if (previous != next.last() && tabs.any { it.first == previous.substringBefore('?') }) {
            // In keyboard mode clearFocus may immediately choose the departing editor again.
            // The persistent menu is still attached while the route changes.
            if (inputMode.inputMode == InputMode.Keyboard) selectedTabFocus.requestFocus()
            else focusManager.clearFocus()
        }
        (stack - next.toSet())
            .filterNot { removed -> tabs.any { it.first == removed } }
            .forEach(holder::removeState)
        stack = ArrayList(next)
        backCallback.isEnabled = canPop()
    }
    val navigate: (String) -> Unit = { dest ->
        tabRequests.cancel()
        val current = stack.last()
        if (current != dest) {
            val targetPath = dest.substringBefore('?')
            val tab = targetPath in retainedNewsTabs || tabs.any { it.first == dest }
            val samePage = targetPath == current.substringBefore('?')
            change(
                when {
                    targetPath == "/" -> listOf(dest)
                    tab -> {
                        val home = stack.firstOrNull { it.substringBefore('?') == "/" } ?: "/"
                        listOf(home, dest)
                    }
                    samePage && !dest.startsWith("/onboarding") -> stack.dropLast(1) + dest
                    else -> stack + dest
                }
            )
        }
    }
    val activity = LocalActivity.current
    val back: () -> Unit = {
        val pending = tabRequests.pending != null
        tabRequests.cancel()
        if (stack.size > 1) change(stack.dropLast(1))
        else if (stack.last().substringBefore('?') !in exitRoutes) change(listOf("/"))
        else if (!pending) activity?.finish()
    }
    val currentNavigate = rememberUpdatedState(navigate)
    SideEffect { backCallback.action = back }
    DisposableEffect(activity) {
        val host = activity as ComponentActivity
        host.onBackPressedDispatcher.addCallback(host, backCallback)
        bindNavigator { currentNavigate.value(it) }
        onDispose {
            bindNavigator(null)
            backCallback.remove()
        }
    }
    val contentRoute = remember {
        derivedStateOf {
            if (route.value.substringBefore('?') == "/player") stack.getOrNull(stack.lastIndex - 1) ?: "/edition"
            else route.value
        }
    }
    Surface(color = MaterialTheme.colorScheme.background, modifier = Modifier.fillMaxSize()) {
        Column(
            Modifier.fillMaxSize()
                .windowInsetsPadding(
                    WindowInsets.statusBars
                        .union(WindowInsets.displayCutout)
                        .only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal)
                )
        ) {
            AppPages(route, contentRoute, switching, holder, tabRequests, selectedTabFocus, navigate, back, Modifier.weight(1f))
            Spacer(
                Modifier.fillMaxWidth()
                    .background(Color.Black)
                    .windowInsetsBottomHeight(WindowInsets.navigationBars)
            )
        }
    }
}

/** A deferred first visit is valid only for the exact press that requested it. */
internal class TabRequests(private val onPendingChanged: (Boolean) -> Unit = {}) {
    class Request(val path: String, val destination: String)
    var pending by mutableStateOf<Request?>(null)
        private set

    fun defer(path: String, destination: String) {
        pending = Request(path, destination)
        onPendingChanged(true)
    }

    fun cancel() {
        if (pending == null) return
        pending = null
        onPendingChanged(false)
    }

    fun commit(request: Request, navigate: (String) -> Unit) {
        if (pending !== request) return
        cancel()
        navigate(request.destination)
    }
}

/** The news viewports outlive detail routes. Each keeps its own size independent of shared chrome and IME. */
@Composable
private fun AppPages(
    route: State<String>,
    contentRoute: State<String>,
    switching: MutableState<Boolean>,
    holder: SaveableStateHolder,
    tabRequests: TabRequests,
    selectedTabFocus: FocusRequester,
    navigate: (String) -> Unit,
    back: () -> Unit,
    modifier: Modifier,
) {
    val newsTab by remember(contentRoute) {
        derivedStateOf { contentRoute.value.substringBefore('?').takeIf { it in retainedNewsTabs } }
    }
    var firstVisit by remember { mutableStateOf(newsTab) }
    val first = firstVisit ?: newsTab
    var bothPrepared by remember { mutableStateOf(false) }
    val showBoth = bothPrepared || (newsTab != null && first != newsTab)
    if (firstVisit == null && first != null) SideEffect { firstVisit = first }
    if (showBoth && !bothPrepared) SideEffect { bothPrepared = true }
    var visitedRoots by remember { mutableStateOf(emptySet<String>()) }
    val newRoot by remember(contentRoute) {
        derivedStateOf { contentRoute.value.takeIf { it in otherTabRoots && it !in visitedRoots } }
    }
    val selectedRoots = newRoot?.let { visitedRoots + it } ?: visitedRoots
    if (selectedRoots !== visitedRoots) SideEffect { visitedRoots = selectedRoots }
    var podcastPrepared by remember { mutableStateOf(false) }
    val preparePodcast = showBoth && !podcastPrepared && "/podcasts" !in selectedRoots && newsTab == "/feed"
    val inputObserver =
        if ((showBoth && !preparePodcast) || newsTab == null || route.value != contentRoute.value || tabRequests.pending != null) Modifier
        else {
            val view = LocalView.current
            var touching by remember(newsTab) { mutableStateOf(false) }
            val prepare =
                remember(view, newsTab, preparePodcast) {
                    Runnable {
                        if (!touching && tabRequests.pending == null && view.isShown && view.hasWindowFocus()) {
                            if (preparePodcast) podcastPrepared = true else bothPrepared = true
                        }
                    }
                }
            fun waitForQuiet() {
                view.removeCallbacks(prepare)
                if (!touching) view.postDelayed(prepare, if (!preparePodcast && first == "/feed") 64L else 350L)
            }
            DisposableEffect(prepare) {
                // Every draw during loading, a fling or animation postpones the other tab's first
                // layout.
                val observer = view.viewTreeObserver
                val listener = ViewTreeObserver.OnDrawListener { waitForQuiet() }
                observer.addOnDrawListener(listener)
                waitForQuiet()
                onDispose {
                    if (observer.isAlive) observer.removeOnDrawListener(listener)
                    view.removeCallbacks(prepare)
                }
            }
            Modifier.pointerInput(prepare) {
                awaitPointerEventScope {
                    while (true) {
                        val held =
                            awaitPointerEvent(PointerEventPass.Initial).changes.any { it.pressed }
                        if (held != touching) {
                            touching = held
                            waitForQuiet()
                        }
                    }
                }
            }
        }
    val mounted = if (showBoth) retainedNewsTabs else listOfNotNull(first)
    // Preparing a viewport does not select the tab or change how its first press handles Back.
    val rootPages = if (podcastPrepared && "/podcasts" !in selectedRoots) selectedRoots + "/podcasts" else selectedRoots
    var lastHome by rememberSaveable { mutableStateOf("/") }
    var lastFeed by rememberSaveable { mutableStateOf("/feed") }
    val home by remember(contentRoute) {
        derivedStateOf { if (newsTab == "/") contentRoute.value else lastHome }
    }
    val feed by remember(contentRoute) {
        derivedStateOf { if (newsTab == "/feed") contentRoute.value else lastFeed }
    }
    if (home != lastHome || feed != lastFeed) SideEffect {
        lastHome = home
        lastFeed = feed
    }
    fun tabRoute(destination: String) = when (destination) {
        "/" -> home
        "/feed" -> feed
        else -> destination
    }
    val menuSettled = remember { mutableStateOf(true) }
    val view = LocalView.current
    val settleMenu = remember { Runnable { menuSettled.value = true } }
    val onMenuTouch: (Boolean) -> Unit = remember(view, switching) {
        { pressed ->
            view.removeCallbacks(settleMenu)
            if (pressed) {
                menuSettled.value = false
                switching.value = true
            } else {
                view.postDelayed(settleMenu, android.view.ViewConfiguration.getDoubleTapTimeout().toLong())
            }
        }
    }
    DisposableEffect(view) {
        onDispose { view.removeCallbacks(settleMenu) }
    }
    val latestNavigate = rememberUpdatedState(navigate)
    val latestBack = rememberUpdatedState(back)
    val onNavigate: (String) -> Unit = remember { { latestNavigate.value(it) } }
    val onBack: () -> Unit = remember { { latestBack.value() } }

    tabRequests.pending?.let { request ->
        LaunchedEffect(request) {
            // Commit the persistent bar's selection before composing a first-visit destination.
            withFrameNanos {}
            tabRequests.commit(request, onNavigate)
        }
    }

    Box(modifier.fillMaxWidth().clipToBounds().then(inputObserver)) {
        mounted.forEach { tab ->
            key(tab) {
                RetainedTab(tab, route, contentRoute, switching, menuSettled) {
                    holder.SaveableStateProvider(tab) {
                        val variant = tabRoute(tab)
                        key(variant) { NewsScreen(variant, onNavigate, onBack) }
                    }
                    if (tab == "/") NavigationCap(Modifier.align(Alignment.BottomCenter))
                }
            }
        }

        // None of the four tab roots changes the audio overlay or detail pane.
        val audioRoute by remember(route) {
            derivedStateOf {
                val dest = route.value
                val path = dest.substringBefore('?')
                if (path == "/player" || path == "/edition" || path.startsWith("/issues/")) dest else "/"
            }
        }
        val detail by remember(contentRoute) {
            derivedStateOf {
                contentRoute.value.takeUnless { it in otherTabRoots || it.substringBefore('?') in retainedNewsTabs }
            }
        }
        Box(Modifier.fillMaxSize().imePadding()) {
            AudioFrame(audioRoute, onNavigate, onBack) {
                Box(Modifier.fillMaxSize()) {
                    for (tab in rootPages) key(tab) {
                        RetainedTab(tab, route, contentRoute, switching, menuSettled) {
                            holder.SaveableStateProvider(tab) {
                                if (tab == "/podcasts") AudioScreen(tab, onNavigate, onBack)
                                else AccountScreen(tab, onNavigate, onBack)
                            }
                            NavigationCap(Modifier.align(Alignment.BottomCenter))
                        }
                    }
                    Column(Modifier.fillMaxSize()) {
                        Box(Modifier.weight(1f).fillMaxWidth()) {
                            detail?.let { detailRoute ->
                                val path = detailRoute.substringBefore('?')
                                holder.SaveableStateProvider(detailRoute) {
                                    when {
                                        path in audioRoutes -> AudioScreen(detailRoute, onNavigate, onBack)
                                        path == "/reading-settings" -> {
                                            if ("/" !in mounted) NewsScreen("/", onNavigate, onBack)
                                            AccountScreen(detailRoute, onNavigate, onBack)
                                        }
                                        path in accountRoutes ->
                                            AccountScreen(detailRoute, onNavigate, onBack)
                                        path in newsRoutes ||
                                            path.startsWith("/issues/") ||
                                            path.startsWith("/stories/") ->
                                            NewsScreen(detailRoute, onNavigate, onBack)
                                        else ->
                                            Column(Modifier.padding(24.dp)) {
                                                Text("페이지를 찾을 수 없어요.")
                                                TextButton(onClick = { onNavigate("/") }) {
                                                    Text("홈으로 돌아가기")
                                                }
                                            }
                                    }
                                }
                                if (path in withNavigation) NavigationCap(Modifier.align(Alignment.BottomCenter))
                            }
                        }
                        TabMenu(contentRoute, tabRequests, selectedTabFocus, onNavigate, onMenuTouch) { destination ->
                            if (destination in mounted || destination in selectedRoots ||
                                destination == contentRoute.value.substringBefore('?')) {
                                onNavigate(tabRoute(destination))
                            } else {
                                tabRequests.defer(destination, tabRoute(destination))
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun RetainedTab(
    tab: String,
    route: State<String>,
    contentRoute: State<String>,
    switching: MutableState<Boolean>,
    menuSettled: State<Boolean>,
    content: @Composable BoxScope.() -> Unit,
) {
    val news = tab in retainedNewsTabs
    val active by remember(tab, contentRoute) {
        derivedStateOf { (if (news) contentRoute.value.substringBefore('?') else contentRoute.value) == tab }
    }
    val visible by remember(tab, contentRoute) {
        derivedStateOf { active || (tab == "/" && contentRoute.value.substringBefore('?') == "/reading-settings") }
    }
    val interactive by remember(tab, route, contentRoute) {
        derivedStateOf { active && route.value.substringBefore('?') != "/player" }
    }
    // Keep hidden pages ready between presses, but let the settled page draw its original pixels.
    val cachePage = remember(switching, menuSettled) {
        derivedStateOf { switching.value && (!menuSettled.value || !visible) }
    }
    val onContentTouch: (Boolean) -> Unit = remember(switching) {
        { pressed -> if (pressed) switching.value = false }
    }
    val canvas = MaterialTheme.colorScheme.background
    val viewport = if (news) Modifier.graphicsLayer {
        clip = true
        compositingStrategy = if (cachePage.value) CompositingStrategy.Offscreen else CompositingStrategy.ModulateAlpha
        alpha = if (visible) 1f else 0f
        translationX = if (visible) 0f else size.width * 2
    } else Modifier.tabViewport(visible, cachePage)
    Box(
        Modifier.fillMaxSize().padding(bottom = tabBarHeight(tab))
            .then(viewport)
            .then(if (interactive) Modifier.observeTouch(onContentTouch) else Modifier)
            .drawBehind { if (cachePage.value) drawRect(canvas) }
            .then(if (interactive) Modifier else Modifier.clearAndSetSemantics {})
            .focusProperties { onEnter = { if (!interactive) cancelFocusChange() } }
            .focusGroup()
    ) {
        if (news) content()
        else CompositionLocalProvider(LocalTabInteractive provides interactive) { content() }
    }
}

@Composable
private fun TabMenu(
    contentRoute: State<String>,
    requests: TabRequests,
    focus: FocusRequester,
    navigate: (String) -> Unit,
    onMenuTouch: (Boolean) -> Unit,
    select: (String) -> Unit,
) {
    val path = contentRoute.value.substringBefore('?')
    if (path in withNavigation) BottomTabs(path, select, requests.pending?.path ?: path, focus, onMenuTouch)
    if (path == "/podcasts" && Uri.parse(contentRoute.value).getQueryParameter("mini") == "1") {
        AudioPodcastMini(navigate)
    }
}

/** Keep the same display list and viewport while another route resizes for its menu or keyboard. */
@Composable
private fun Modifier.tabViewport(visible: Boolean, cachePage: State<Boolean>): Modifier {
    val active = rememberUpdatedState(visible)
    return then(remember {
        var lastConstraints: Constraints? = null
        Modifier.layout { measurable, constraints ->
            val viewport = if (active.value) constraints else lastConstraints ?: constraints
            lastConstraints = viewport
            val page = measurable.measure(viewport)
            layout(constraints.maxWidth, constraints.maxHeight) {
                page.placeWithLayer(0, 0) {
                    clip = true
                    compositingStrategy = if (cachePage.value) CompositingStrategy.Offscreen else CompositingStrategy.ModulateAlpha
                    alpha = if (active.value) 1f else 0f
                    translationX = if (active.value) 0f else size.width * 2
                }
            }
        }
    })
}

private fun tabBarHeight(path: String) = if (path == "/") 72.dp else 58.dp

@Composable
internal fun NavigationCap(modifier: Modifier) {
    val edge = ImageBitmap.imageResource(R.drawable.navigation_cap_edge)
    Canvas(modifier.fillMaxWidth().height(52.dp)) {
        val side = size.height.roundToInt()
        val destination = IntSize(side, side)
        drawImage(edge, dstSize = destination)
        withTransform({
            translate(size.width)
            scale(-1f, 1f, androidx.compose.ui.geometry.Offset.Zero)
        }) { drawImage(edge, dstSize = destination) }
    }
}

private fun Modifier.observeTouch(onTouch: (Boolean) -> Unit): Modifier = pointerInput(onTouch) {
    var held = false
    try {
        awaitPointerEventScope {
            while (true) {
                val pressed = awaitPointerEvent(PointerEventPass.Initial).changes.any { it.pressed }
                if (pressed != held) {
                    held = pressed
                    onTouch(pressed)
                }
            }
        }
    } finally {
        if (held) onTouch(false)
    }
}

@Composable
internal fun BottomTabs(
    path: String,
    navigate: (String) -> Unit,
    selectedPath: String = path,
    selectedTabFocus: FocusRequester? = null,
    onMenuTouch: (Boolean) -> Unit = {},
) {
    val icons =
        listOf(
            R.drawable.nav_home,
            R.drawable.nav_issues,
            R.drawable.nav_listen,
            R.drawable.nav_profile,
        )
    Row(
        Modifier.fillMaxWidth().height(tabBarHeight(path))
            .observeTouch(onMenuTouch)
            .background(Color.Black).padding(horizontal = 8.dp)
    ) {
        tabs.forEachIndexed { index, (dest, label) ->
            val selected = dest == selectedPath || (dest == "/podcasts" &&
                selectedPath in setOf("/edition", "/shows", "/episodes", "/show"))
            BottomTab(label, icons[index], selected, selectedTabFocus.takeIf { dest == path }) {
                navigate(dest)
            }
        }
    }
}

@Composable
private fun RowScope.BottomTab(
    label: String,
    icon: Int,
    selected: Boolean,
    focus: FocusRequester?,
    onClick: () -> Unit,
) {
    val interactions = remember { MutableInteractionSource() }
    val pressed = interactions.collectIsPressedAsState()
    val focused = interactions.collectIsFocusedAsState()
    val hovered = interactions.collectIsHoveredAsState()
    Column(
        Modifier.weight(1f)
            .fillMaxHeight()
            .then(if (focus != null) Modifier.focusRequester(focus) else Modifier)
            .selectable(
                selected = selected,
                role = Role.Tab,
                interactionSource = interactions,
                indication = null,
                onClick = onClick,
            )
            .drawBehind {
                val opacity =
                    when {
                        focused.value -> .16f
                        hovered.value -> .08f
                        else -> 0f
                    }
                if (opacity > 0f) {
                    drawRoundRect(
                        Color.White.copy(alpha = opacity),
                        cornerRadius = CornerRadius(12.dp.toPx()),
                    )
                }
            }
            .padding(top = 10.dp)
            // The glyph layer keeps its measured height when the touch target changes height.
            .layout { measurable, bounds ->
                // Keep the child's constraints identical across both tab heights when it fits.
                val compactHeight = tabBarHeight("/feed").roundToPx() - 10.dp.roundToPx()
                val fits = measurable.maxIntrinsicHeight(bounds.maxWidth) <= minOf(compactHeight, bounds.maxHeight)
                val glyph = measurable.measure(bounds.copy(
                    minHeight = 0,
                    maxHeight = if (fits) Constraints.Infinity else bounds.maxHeight,
                ))
                layout(glyph.width, glyph.height.coerceIn(bounds.minHeight, bounds.maxHeight)) {
                    glyph.placeRelative(0, 0)
                }
            }
            .graphicsLayer {
                compositingStrategy = CompositingStrategy.ModulateAlpha
                alpha = when {
                    pressed.value -> if (selected) .72f else 1f
                    selected -> 1f
                    else -> .56f
                }
            },
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Image(
            painterResource(icon),
            null,
            Modifier.size(24.dp).clip(CircleShape),
        )
        Text(
            label,
            color = Color.White,
            style = MaterialTheme.typography.labelSmall,
        )
    }
}
