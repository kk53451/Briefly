package kr.briefly.app

import android.content.SharedPreferences
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.LruCache
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

internal val accountEditorial = FontFamily(Font(R.font.editorial))

internal val defaultTopics =
    setOf("business", "culture", "sport", "health", "food", "style", "science-extra")
internal val defaultPublishers = setOf("cbs", "nyt", "guardian", "cnn", "cnbc", "wsj", "bbc")

private val accountImages = LruCache<String, ImageBitmap>(20)

@Composable
internal fun AccountImage(file: String, modifier: Modifier, tint: Color? = null) {
    val assets = LocalContext.current.assets
    val image by
        produceState(accountImages.get(file), file) {
            value =
                accountImages.get(file)
                    ?: withContext(Dispatchers.IO) {
                        assets
                            .open("account/$file")
                            .use { BitmapFactory.decodeStream(it).asImageBitmap() }
                            .also { accountImages.put(file, it) }
                    }
        }
    image?.let {
        Image(
            it,
            null,
            modifier,
            colorFilter =
                tint?.let { color -> androidx.compose.ui.graphics.ColorFilter.tint(color) },
        )
    } ?: Spacer(modifier)
}

@Composable
internal fun AccountHeader(title: String, back: () -> Unit) {
    Box(Modifier.fillMaxWidth().height(48.dp)) {
        Box(
            Modifier.align(Alignment.CenterStart)
                .size(44.dp)
                .clickable(role = Role.Button, onClick = back)
                .semanticsBack(),
            contentAlignment = Alignment.Center,
        ) {
            AccountImage("back.png", Modifier.size(24.dp), MaterialTheme.colorScheme.onSurface)
        }
        Text(
            title,
            Modifier.align(Alignment.Center),
            fontSize = 16.sp,
            fontWeight = FontWeight.Medium,
        )
    }
}

@Composable
fun AccountScreen(route: String, navigate: (String) -> Unit, back: () -> Unit) {
    val uri = Uri.parse(route)
    val prefs = LocalContext.current.getSharedPreferences("briefly", 0)
    var version by remember { mutableIntStateOf(0) }
    DisposableEffect(prefs) {
        val listener = SharedPreferences.OnSharedPreferenceChangeListener { _, _ -> version++ }
        prefs.registerOnSharedPreferenceChangeListener(listener)
        onDispose { prefs.unregisterOnSharedPreferenceChangeListener(listener) }
    }
    // Read on the outer composition so controls see preferences modified by other screens.
    val state = remember(version) { prefs.all }
    when (uri.path) {
        "/welcome" -> AccountWelcome { navigate("/onboarding?step=interests") }
        "/onboarding" -> {
            val step = uri.getQueryParameter("step") ?: "interests"
            if (step == "building") {
                var ready by remember(route) { mutableStateOf(false) }
                val preview = uri.getQueryParameter("preview")
                val next by rememberUpdatedState(navigate)
                LaunchedEffect(route) {
                    if (preview == "true") return@LaunchedEffect
                    delay(1800)
                    ready = true
                    if (preview != "complete") {
                        delay(1620)
                        prefs.edit().putBoolean("onboarded", true).apply()
                        next("/")
                    }
                }
                Column {
                    AccountHeader("", back)
                    androidx.compose.animation.Crossfade(
                        ready,
                        animationSpec = tween(720),
                        label = "피드 준비",
                    ) { done ->
                        Column(
                            Modifier.fillMaxWidth().padding(top = 100.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            Text(if (done) "피드가 준비됐어요" else "피드를 만들고 있어요...", fontSize = 26.sp)
                            Spacer(Modifier.height(110.dp))
                            if (done) AccountCompletion(80.dp) else AccountLoadingCards()
                        }
                    }
                }
            } else {
                val topics = step != "publishers"
                val key = if (topics) "selectedTopics" else "followedPublishers"
                val selected =
                    state[key] as? Set<*> ?: if (topics) defaultTopics else defaultPublishers
                var query by rememberSaveable(step) { mutableStateOf("") }
                val choices =
                    (if (topics) accountTopics else accountPublishers).filter {
                        it.name.contains(query.trim(), true)
                    }
                val toggle: (AccountItem) -> Unit = { item ->
                    val ids = selected.filterIsInstance<String>().toMutableSet()
                    if (!ids.add(item.id)) ids.remove(item.id)
                    prefs.edit().putStringSet(key, ids).apply()
                }
                Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
                    AccountHeader("", back)
                    Text(
                        if (topics) "어떤 이야기에\n관심 있나요?" else "좋아하는 언론사를\n팔로우하세요",
                        modifier = Modifier.padding(vertical = 8.dp),
                        fontSize = 32.sp,
                        lineHeight = 40.sp,
                        fontFamily = accountEditorial,
                    )
                    BasicTextField(
                        value = query,
                        onValueChange = { query = it },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().height(44.dp),
                        textStyle =
                            MaterialTheme.typography.bodyLarge.copy(
                                color = MaterialTheme.colorScheme.onSurface,
                                textAlign = TextAlign.Center,
                            ),
                        cursorBrush = SolidColor(MaterialTheme.colorScheme.onSurface),
                        decorationBox = { input ->
                            Box(
                                Modifier.fillMaxSize()
                                    .background(
                                        MaterialTheme.colorScheme.surfaceVariant,
                                        RoundedCornerShape(24.dp),
                                    )
                                    .border(
                                        1.dp,
                                        MaterialTheme.colorScheme.outlineVariant,
                                        RoundedCornerShape(24.dp),
                                    ),
                                contentAlignment = Alignment.Center,
                            ) {
                                if (query.isEmpty())
                                    Text("⌕ 검색", color = MaterialTheme.colorScheme.onSurfaceVariant)
                                input()
                            }
                        },
                    )
                    LazyColumn(
                        Modifier.weight(1f),
                        contentPadding = PaddingValues(vertical = 16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        if (topics)
                            items(choices, key = { it.id }) { item ->
                                Row(
                                    Modifier.fillMaxWidth()
                                        .height(54.dp)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(MaterialTheme.colorScheme.surfaceVariant)
                                        .toggleable(item.id in selected, role = Role.Checkbox) {
                                            toggle(item)
                                        }
                                        .padding(horizontal = 12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    AccountImage(item.file, Modifier.size(24.dp))
                                    Text(item.name, Modifier.weight(1f).padding(start = 8.dp))
                                    AccountCheck(item.id in selected)
                                }
                            }
                        else
                            items(choices.chunked(3)) { row ->
                                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                    for (item in row) Column(
                                        Modifier.weight(1f).toggleable(
                                            item.id in selected,
                                            role = Role.Checkbox,
                                        ) {
                                            toggle(item)
                                        },
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                    ) {
                                        Box {
                                            AccountImage(
                                                item.file,
                                                Modifier.fillMaxWidth()
                                                    .aspectRatio(1f)
                                                    .clip(RoundedCornerShape(12.dp)),
                                            )
                                            Box(
                                                Modifier.align(Alignment.TopEnd)
                                                    .padding(4.dp)
                                                    .background(
                                                        MaterialTheme.colorScheme.surface,
                                                        RoundedCornerShape(3.dp),
                                                    )
                                            ) {
                                                AccountCheck(item.id in selected)
                                            }
                                        }
                                        Text(item.name, fontSize = 14.sp)
                                    }
                                    repeat(3 - row.size) { Spacer(Modifier.weight(1f)) }
                                }
                            }
                    }
                    Button(
                        {
                            navigate("/onboarding?step=" + if (topics) "publishers" else "building")
                        },
                        Modifier.fillMaxWidth().padding(vertical = 8.dp).height(48.dp),
                        enabled = selected.isNotEmpty(),
                        shape = RoundedCornerShape(12.dp),
                    ) {
                        Text("계속")
                    }
                }
            }
        }
        "/sign-in" -> AccountSignIn(uri.getQueryParameter("preview"), navigate)
        "/reading-settings" -> AccountReading(prefs, state, back)
        else -> AccountPreferences(uri.path.orEmpty(), prefs, state, navigate, back)
    }
}

@Composable
private fun AccountCheck(checked: Boolean) {
    val shape = RoundedCornerShape(6.dp)
    Box(
        Modifier.size(20.dp)
            .background(
                if (checked) Color(0xff758bff) else MaterialTheme.colorScheme.surfaceVariant,
                shape,
            )
            .border(
                1.dp,
                if (checked) Color.Transparent else MaterialTheme.colorScheme.outline,
                shape,
            ),
        contentAlignment = Alignment.Center,
    ) {
        if (checked) Text("✓", color = Color.Black, fontSize = 12.sp, lineHeight = 14.sp)
    }
}

@Composable
private fun AccountWelcome(start: () -> Unit) {
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(vertical = 28.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Spacer(Modifier.height(24.dp))
        Text("좋은 아침이에요!", fontSize = 24.sp, fontFamily = accountEditorial)
        Spacer(Modifier.height(32.dp))
        for ((index, ids) in
            listOf(listOf("cbs", "nyt", "cnn", "guardian"), listOf("wsj", "cnbc", "post"))
                .withIndex()) {
            val period = 136 * ids.size
            val motion = rememberInfiniteTransition(label = "언론사")
            val fraction =
                motion.animateFloat(
                    0f,
                    1f,
                    infiniteRepeatable(tween(period * 1000 / 18, easing = LinearEasing)),
                    label = "이동",
                )
            BoxWithConstraints(
                Modifier.fillMaxWidth().height(120.dp).clip(RoundedCornerShape(0.dp))
            ) {
                val center = (maxWidth.value - (period - 16)) / 2f
                val origin = center - kotlin.math.ceil(center / period) * period - period
                val copies = (maxWidth.value / period).toInt() + 3
                Row(
                    Modifier.wrapContentWidth(Alignment.Start, unbounded = true).graphicsLayer {
                        translationX =
                            origin.dp.toPx() +
                                period.dp.toPx() *
                                    (if (index == 0) -fraction.value else fraction.value)
                    },
                    horizontalArrangement = Arrangement.spacedBy(16.dp),
                ) {
                    repeat(copies) {
                        for (id in ids) AccountImage(
                            accountPublishers.first { it.id == id }.file,
                            Modifier.size(120.dp),
                        )
                    }
                }
            }
            Spacer(Modifier.height(16.dp))
        }
        Spacer(Modifier.height(64.dp))
        Text(
            "손끝에서 만나는\n세상의 모든 소식.",
            fontWeight = FontWeight.Bold,
            fontSize = 24.sp,
            fontFamily = accountEditorial,
            textAlign = TextAlign.Center,
            lineHeight = 32.sp,
        )
        Text(
            "수백 개의 매거진과\n주요 언론사의 이야기를 만나보세요.",
            Modifier.padding(12.dp),
            textAlign = TextAlign.Center,
        )
        Spacer(Modifier.height(74.dp))
        Button(
            start,
            Modifier.fillMaxWidth().padding(horizontal = 20.dp).height(56.dp),
            shape = RoundedCornerShape(16.dp),
        ) {
            Text("시작하기  →")
        }
    }
}
