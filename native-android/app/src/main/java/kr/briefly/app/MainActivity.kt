package kr.briefly.app

import android.content.Intent
import android.content.SharedPreferences
import android.net.Uri
import android.os.Bundle
import android.view.ViewTreeObserver
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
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
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.*
import androidx.compose.ui.unit.*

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
    private var newLink by mutableStateOf<Pair<Int, String>?>(null)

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
                            newLink,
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
            val sequence = (newLink?.first ?: 0) + 1
            val destination = if (intent.action == Intent.ACTION_SEND) "$it&share=$sequence" else it
            newLink = sequence to destination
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
private fun AppShell(initial: String, link: Pair<Int, String>?) {
    var stack by rememberSaveable { mutableStateOf<List<String>>(arrayListOf(initial)) }
    val holder = rememberSaveableStateHolder()
    val route = stack.last()
    val focusManager = LocalFocusManager.current
    fun change(next: List<String>) {
        if ((route == "/" && next.last() == "/feed") || (route == "/feed" && next.last() == "/")) {
            focusManager.clearFocus()
        }
        (stack - next.toSet())
            .filterNot { removed -> tabs.any { it.first == removed } }
            .forEach(holder::removeState)
        stack = ArrayList(next)
    }
    val navigate: (String) -> Unit = { dest ->
        if (route != dest) {
            val tab = tabs.any { it.first == dest }
            val samePage = dest.substringBefore('?') == route.substringBefore('?')
            change(
                when {
                    tab -> if (dest == "/") listOf("/") else listOf("/", dest)
                    samePage && !dest.startsWith("/onboarding") -> stack.dropLast(1) + dest
                    else -> stack + dest
                }
            )
        }
    }
    val activity = LocalActivity.current
    val back: () -> Unit = {
        if (stack.size > 1) change(stack.dropLast(1))
        else if (route.substringBefore('?') !in setOf("/", "/welcome")) change(listOf("/"))
        else activity?.finish()
    }
    BackHandler(stack.size > 1 || route.substringBefore('?') !in setOf("/", "/welcome"), back)
    LaunchedEffect(link) { link?.second?.let(navigate) }
    val contentRoute =
        if (route.substringBefore('?') == "/player") stack.dropLast(1).lastOrNull() ?: "/edition"
        else route
    val path = contentRoute.substringBefore('?')
    Surface(color = MaterialTheme.colorScheme.background, modifier = Modifier.fillMaxSize()) {
        Column(
            Modifier.fillMaxSize()
                .windowInsetsPadding(
                    WindowInsets.statusBars
                        .union(WindowInsets.displayCutout)
                        .only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal)
                )
        ) {
            Box(Modifier.weight(1f).imePadding()) {
                AudioFrame(route, navigate, back) {
                    if (contentRoute == "/" || contentRoute == "/feed") {
                        NewsTabs(contentRoute, holder, navigate, back)
                        return@AudioFrame
                    }
                    Column {
                        Box(Modifier.weight(1f)) {
                            holder.SaveableStateProvider(contentRoute) {
                                when {
                                    path in audioRoutes -> AudioScreen(contentRoute, navigate, back)
                                    path == "/reading-settings" -> {
                                        NewsScreen("/", navigate, back)
                                        AccountScreen(contentRoute, navigate, back)
                                    }
                                    path in accountRoutes ->
                                        AccountScreen(contentRoute, navigate, back)
                                    path in newsRoutes ||
                                        path.startsWith("/issues/") ||
                                        path.startsWith("/stories/") ->
                                        NewsScreen(contentRoute, navigate, back)
                                    else ->
                                        Column(Modifier.padding(24.dp)) {
                                            Text("페이지를 찾을 수 없어요.")
                                            TextButton(onClick = { navigate("/") }) {
                                                Text("홈으로 돌아가기")
                                            }
                                        }
                                }
                            }
                            if (path in withNavigation && path != "/feed")
                                NavigationCap(Modifier.align(Alignment.BottomCenter))
                        }
                        if (path in withNavigation) BottomTabs(path, navigate)
                        if (
                            path == "/podcasts" &&
                                Uri.parse(contentRoute).getQueryParameter("mini") == "1"
                        )
                            AudioPodcastMini(navigate)
                    }
                }
            }
            Spacer(
                Modifier.fillMaxWidth()
                    .background(Color.Black)
                    .windowInsetsBottomHeight(WindowInsets.navigationBars)
            )
        }
    }
}

/** Keep each visited tab at its own viewport size and retain its drawing layer between visits. */
@Composable
private fun NewsTabs(
    selected: String,
    holder: SaveableStateHolder,
    navigate: (String) -> Unit,
    back: () -> Unit,
) {
    val first = remember { selected }
    var bothPrepared by remember { mutableStateOf(false) }
    val showBoth = bothPrepared || first != selected
    if (showBoth && !bothPrepared) SideEffect { bothPrepared = true }
    val inputObserver =
        if (showBoth) Modifier
        else {
            val view = LocalView.current
            var touching by remember { mutableStateOf(false) }
            val prepare =
                remember(view) {
                    Runnable {
                        if (!touching && view.isShown && view.hasWindowFocus()) bothPrepared = true
                    }
                }
            fun waitForQuiet() {
                view.removeCallbacks(prepare)
                if (!touching) view.postDelayed(prepare, 350L)
            }
            DisposableEffect(view) {
                // Every draw during loading, a fling or animation postpones the other tab's first
                // layout.
                val observer = view.viewTreeObserver
                val listener = ViewTreeObserver.OnDrawListener { waitForQuiet() }
                observer.addOnDrawListener(listener)
                onDispose {
                    if (observer.isAlive) observer.removeOnDrawListener(listener)
                    view.removeCallbacks(prepare)
                }
            }
            Modifier.pointerInput(view) {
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
    val mounted = if (showBoth) listOf("/", "/feed") else listOf(first)
    val latestNavigate = rememberUpdatedState(navigate)
    val latestBack = rememberUpdatedState(back)
    val onNavigate: (String) -> Unit = remember { { latestNavigate.value(it) } }
    val onBack: () -> Unit = remember { { latestBack.value() } }

    Box(Modifier.fillMaxSize().clipToBounds().then(inputObserver)) {
        mounted.forEach { tab ->
            key(tab) {
                val active = tab == selected
                val semantics = if (active) Modifier else Modifier.clearAndSetSemantics {}
                Column(
                    Modifier.fillMaxSize()
                        .graphicsLayer { translationX = if (active) 0f else size.width * 2 }
                        .then(semantics)
                        .focusProperties { onEnter = { if (!active) cancelFocusChange() } }
                        .focusGroup()
                ) {
                    Box(Modifier.weight(1f).fillMaxWidth().clipToBounds()) {
                        holder.SaveableStateProvider(tab) { NewsScreen(tab, onNavigate, onBack) }
                        if (tab == "/") NavigationCap(Modifier.align(Alignment.BottomCenter))
                    }
                    BottomTabs(tab, onNavigate)
                }
            }
        }
    }
}

@Composable
internal fun NavigationCap(modifier: Modifier) {
    val edge = remember {
        Path().apply {
            moveTo(51.2f, 52.2f)
            cubicTo(33.28f, 52.2f, 24.32f, 52.2f, 17.47f, 48.71f)
            cubicTo(11.45f, 45.64f, 6.56f, 40.75f, 3.49f, 34.73f)
            cubicTo(0f, 27.88f, 0f, 18.92f, 0f, 1f)
            lineTo(0f, 52.2f)
            close()
        }
    }
    Canvas(modifier.fillMaxWidth().height(52.dp)) {
        val scale = size.height / 52f
        withTransform({ scale(scale, scale, androidx.compose.ui.geometry.Offset.Zero) }) {
            drawPath(edge, Color.Black)
        }
        withTransform({
            translate(size.width)
            scale(-scale, scale, androidx.compose.ui.geometry.Offset.Zero)
        }) {
            drawPath(edge, Color.Black)
        }
    }
}

@Composable
internal fun BottomTabs(path: String, navigate: (String) -> Unit) {
    val icons =
        listOf(
            R.drawable.nav_home,
            R.drawable.nav_issues,
            R.drawable.nav_listen,
            R.drawable.nav_profile,
        )
    Row(Modifier.fillMaxWidth().background(Color.Black).padding(horizontal = 8.dp)) {
        tabs.forEachIndexed { index, (dest, label) ->
            val selected =
                dest == path ||
                    (dest == "/podcasts" &&
                        path in setOf("/edition", "/shows", "/episodes", "/show"))
            val interactions = remember { MutableInteractionSource() }
            val pressed = interactions.collectIsPressedAsState()
            val focused = interactions.collectIsFocusedAsState()
            val hovered = interactions.collectIsHoveredAsState()
            Column(
                Modifier.weight(1f)
                    .height(if (path == "/") 72.dp else 58.dp)
                    .selectable(
                        selected = selected,
                        role = Role.Tab,
                        interactionSource = interactions,
                        indication = null,
                        onClick = { navigate(dest) },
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
                    .graphicsLayer {
                        compositingStrategy = CompositingStrategy.ModulateAlpha
                        alpha = when {
                            pressed.value -> if (selected) .72f else 1f
                            selected -> 1f
                            else -> .56f
                        }
                    }
                    .padding(top = 10.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Image(
                    painterResource(icons[index]),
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
    }
}
