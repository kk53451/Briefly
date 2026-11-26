package kr.briefly.app

import android.graphics.BitmapFactory
import android.net.Uri
import android.util.LruCache
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.animate
import androidx.compose.animation.core.tween
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.draggable
import androidx.compose.foundation.gestures.rememberDraggableState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.pager.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.automirrored.filled.List
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.graphics.Canvas
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.drawscope.CanvasDrawScope
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.*
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

internal fun JSONArray.objects() = List(length()) { getJSONObject(it) }

internal fun JSONArray.strings() = List(length()) { getString(it) }

private val bitmaps =
    object : LruCache<String, ImageBitmap>(16 * 1024 * 1024) {
        override fun sizeOf(key: String, value: ImageBitmap) = value.width * value.height * 4
    }

@Composable
internal fun NewsPhoto(name: String, modifier: Modifier, thumbnailEdge: Dp = Dp.Unspecified) {
    val assets = LocalContext.current.assets
    val edgePx =
        with(LocalDensity.current) {
            if (thumbnailEdge == Dp.Unspecified) 0 else thumbnailEdge.roundToPx().coerceAtLeast(1)
        }
    val cacheKey = if (edgePx == 0) name else "$name:$edgePx"
    val bitmap =
        key(cacheKey) {
                produceState(bitmaps.get(cacheKey)) {
                    if (value == null)
                        value =
                            withContext(Dispatchers.IO) {
                                val path = "news/$name"
                                val options = BitmapFactory.Options().apply { inSampleSize = 1 }
                                if (edgePx > 0) {
                                    options.inJustDecodeBounds = true
                                    assets.open(path).use {
                                        BitmapFactory.decodeStream(it, null, options)
                                    }
                                    val shortEdge = minOf(options.outWidth, options.outHeight)
                                    while (shortEdge / (options.inSampleSize * 2) >= edgePx) {
                                        options.inSampleSize *= 2
                                    }
                                    options.inJustDecodeBounds = false
                                }
                                val decoded =
                                    assets.open(path).use {
                                        checkNotNull(
                                            BitmapFactory.decodeStream(it, null, options)
                                        ) {
                                            "Invalid bundled image: $path"
                                        }
                                    }
                                decoded.prepareToDraw()
                                decoded.asImageBitmap().also { bitmaps.put(cacheKey, it) }
                            }
                }
            }
            .value
    Box(
        modifier.clip(RoundedCornerShape(8.dp)).background(MaterialTheme.colorScheme.surfaceVariant)
    ) {
        bitmap?.let { Image(it, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop) }
    }
}

@Composable
internal fun NewsThumbnail(name: String, size: Dp) {
    NewsPhoto(name, Modifier.size(size), thumbnailEdge = size)
}

@Composable
internal fun NewsHeading(title: String) {
    Text(title, fontSize = 24.sp, lineHeight = 32.sp, fontWeight = FontWeight.SemiBold)
}

@Composable
internal fun NewsAction(text: String, action: () -> Unit) {
    TextButton(onClick = action) { Text(text, color = MaterialTheme.colorScheme.onSurface) }
}

@Composable
fun NewsScreen(route: String, navigate: (String) -> Unit, back: () -> Unit) {
    val db = LocalCatalog.current.news
    val stories = LocalCatalog.current.stories
    val uri = remember(route) { Uri.parse(route) }
    val path = uri.path ?: "/"
    when (path) {
        "/" -> NewsHome(uri, db, stories, navigate)
        "/feed" -> NewsFeed(uri, db, stories, navigate)
        "/search" -> NewsSearch(uri, stories, navigate)
        "/comments" -> NewsComments(uri, db, back)
        else -> NewsReader(uri, db, stories, navigate, back)
    }
}

@Composable
private fun NewsPublisher(story: JSONObject) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        NewsThumbnail(story.getString("logo"), 24.dp)
        Text(story.getString("publisher"), fontSize = 12.sp, modifier = Modifier.weight(1f))
        Text(story.getString("time"), fontSize = 12.sp)
    }
}

@Composable
private fun NewsCard(
    story: JSONObject,
    mode: String,
    modifier: Modifier,
    navigate: (String) -> Unit,
) {
    Column(
        modifier
            .clip(RoundedCornerShape(16.dp))
            .background(MaterialTheme.colorScheme.surfaceVariant)
            .clickable { navigate(story.getString("href")) }
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        if (mode == "hero")
            NewsPhoto(story.getString("image"), Modifier.fillMaxWidth().height(156.dp))
        NewsPublisher(story)
        if (mode == "grid")
            NewsPhoto(story.getString("image"), Modifier.fillMaxWidth().height(106.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(
                story.getString("title"),
                Modifier.weight(1f),
                fontSize = 16.sp,
                lineHeight = 24.sp,
                fontWeight = FontWeight.SemiBold,
                maxLines = if (mode == "grid") 4 else 3,
                overflow = TextOverflow.Ellipsis,
            )
            if (mode == "compact") NewsThumbnail(story.getString("image"), 72.dp)
        }
        if (mode == "hero")
            Text(
                story.getString("summary"),
                maxLines = 3,
                overflow = TextOverflow.Ellipsis,
                fontSize = 14.sp,
            )
    }
}

@Composable
private fun WeatherLabel() {
    val layout = remember { mutableStateOf<TextLayoutResult?>(null) }
    val styleColor = LocalTextStyle.current.color
    val color = if (styleColor == Color.Unspecified) LocalContentColor.current else styleColor
    Text(
        "36°C  ⛅",
        color = color,
        onTextLayout = { layout.value = it },
        modifier = Modifier.drawWithCache {
            val result = layout.value
            if (result == null || result.size.width == 0 || result.size.height == 0) {
                onDrawWithContent { drawContent() }
            } else {
                // Rasterize the platform's color emoji with the same shaped text used for layout.
                val bitmap = ImageBitmap(result.size.width, result.size.height)
                CanvasDrawScope().draw(this, layoutDirection, Canvas(bitmap), size) {
                    drawText(result, color = color)
                }
                onDrawWithContent { drawImage(bitmap) }
            }
        },
    )
}

@Composable
private fun NewsHome(
    uri: Uri,
    db: JSONObject,
    stories: Map<String, JSONObject>,
    navigate: (String) -> Unit,
) {
    val categories =
        listOf(
            "hot" to "인기",
            "recent" to "최신",
            "world" to "세계",
            "sports" to "스포츠",
            "science" to "과학",
            "health" to "건강",
            "business" to "경제",
            "culture" to "문화",
        )
    val initial = uri.getQueryParameter("view")
    var grid by rememberSaveable(initial) { mutableStateOf(initial == "grid") }
    val pager =
        rememberPagerState(
            initialPage = categories.indexOfFirst { it.first == initial }.coerceAtLeast(0)
        ) {
            categories.size
        }
    val scope = rememberCoroutineScope()
    Column {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            OutlinedButton(onClick = { navigate("/search") }, modifier = Modifier.weight(1f)) {
                Icon(Icons.Filled.Search, null, Modifier.size(20.dp))
                Spacer(Modifier.width(8.dp))
                Text("둘러보기")
            }
            NewsAction("Aa") { navigate("/reading-settings") }
            IconButton(onClick = { navigate("/notifications") }) {
                Icon(Icons.Filled.Notifications, "알림 확인")
            }
        }
        Row(
            Modifier.horizontalScroll(rememberScrollState()),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(
                onClick = {
                    grid = !grid
                    scope.launch { pager.scrollToPage(0) }
                }
            ) {
                Icon(Icons.AutoMirrored.Filled.List, if (grid) "대표 카드로 보기" else "그리드로 보기")
            }
            categories.forEachIndexed { index, (_, label) ->
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    NewsAction(label) { scope.launch { pager.animateScrollToPage(index) } }
                    if (index == pager.currentPage)
                        HorizontalDivider(
                            Modifier.width(24.dp),
                            thickness = 2.dp,
                            color = MaterialTheme.colorScheme.onSurface,
                        )
                }
            }
        }
        HorizontalPager(pager, verticalAlignment = Alignment.Top) { index ->
            val key = categories[index].first
            val rows =
                db.getJSONObject("categories").getJSONArray(key).strings().map(stories::getValue)
            LazyColumn(
                Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                if (key == "hot" && !grid) {
                    item {
                        Row {
                            Column(Modifier.weight(1f)) {
                                NewsHeading("좋은 아침이에요")
                                Text("2월 28일 화요일")
                            }
                            WeatherLabel()
                        }
                    }
                    item {
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            items(rows.take(2)) {
                                NewsCard(it, "hero", Modifier.width(319.dp), navigate)
                            }
                        }
                    }
                    items(rows.drop(2)) {
                        NewsCard(it, "compact", Modifier.fillMaxWidth(), navigate)
                    }
                } else if (key == "hot") {
                    item {
                        NewsCard(
                            stories.getValue("joshua-tree"),
                            "compact",
                            Modifier.fillMaxWidth(),
                            navigate,
                        )
                    }
                    item {
                        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            listOf("los-angeles-arts", "electric-car-factory").forEach {
                                NewsCard(
                                    stories.getValue(it),
                                    "grid",
                                    Modifier.weight(1f).heightIn(min = 270.dp),
                                    navigate,
                                )
                            }
                        }
                    }
                    item {
                        NewsCard(
                            stories.getValue("meeting-locals"),
                            "compact",
                            Modifier.fillMaxWidth(),
                            navigate,
                        )
                    }
                    items(
                        rows.filter {
                            it.getString("id") !in
                                listOf(
                                    "los-angeles-arts",
                                    "electric-car-factory",
                                    "meeting-locals",
                                    "joshua-tree",
                                )
                        }
                    ) {
                        NewsCard(it, "compact", Modifier.fillMaxWidth(), navigate)
                    }
                } else {
                    when (key) {
                        "sports" -> {
                            item { NewsSports(navigate) }
                            item {
                                Text("하이라이트")
                                LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                    items(rows.take(2)) {
                                        NewsCard(it, "hero", Modifier.width(257.dp), navigate)
                                    }
                                }
                            }
                            items(rows.drop(2)) {
                                NewsCard(it, "compact", Modifier.fillMaxWidth(), navigate)
                            }
                        }
                        "world" -> {
                            item {
                                NewsCard(rows.first(), "hero", Modifier.fillMaxWidth(), navigate)
                            }
                            item {
                                Text("주요 뉴스")
                                db.getJSONArray("headlines").strings().forEach {
                                    Text("•  " + it, Modifier.padding(12.dp))
                                    HorizontalDivider()
                                }
                            }
                            items(rows.drop(1)) {
                                NewsCard(it, "compact", Modifier.fillMaxWidth(), navigate)
                            }
                        }
                        "recent" ->
                            itemsIndexed(rows) { i, row ->
                                Column(
                                    Modifier.fillMaxWidth()
                                        .clickable { navigate(row.getString("href")) }
                                        .padding(start = 12.dp)
                                ) {
                                    NewsPublisher(row)
                                    Text(row.getString("title"), fontWeight = FontWeight.SemiBold)
                                    if (i == 1)
                                        LazyRow(
                                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                                        ) {
                                            items(
                                                listOf(
                                                    "plane-moon",
                                                    "airline-passengers",
                                                    "statue-of-liberty",
                                                    "plane-window",
                                                    "airline-cabin",
                                                )
                                            ) {
                                                NewsThumbnail(it + ".webp", 64.dp)
                                            }
                                        }
                                    else Text(row.getString("summary"), fontSize = 14.sp)
                                }
                            }
                        else ->
                            items(rows) { row ->
                                NewsCard(row, "compact", Modifier.fillMaxWidth(), navigate)
                            }
                    }
                }
            }
        }
    }
}

@Composable
private fun NewsFeed(
    uri: Uri,
    db: JSONObject,
    stories: Map<String, JSONObject>,
    navigate: (String) -> Unit,
) {
    var following by rememberSaveable {
        mutableStateOf(uri.getQueryParameter("tab") == "following")
    }
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            NewsAction("팔로잉") { following = true }
            NewsAction("추천") { following = false }
            IconButton(onClick = { navigate("/notifications") }) {
                Icon(Icons.Filled.Notifications, "알림 확인")
            }
        }
        key(following) {
            val rows =
                remember(db, following) {
                    db.getJSONArray(if (following) "following" else "recommended").strings()
                }
            var index by rememberSaveable { mutableIntStateOf(0) }
            var position by remember { mutableFloatStateOf(index.toFloat()) }
            val frontIndex by remember {
                derivedStateOf { kotlin.math.floor(position).toInt().coerceIn(rows.indices) }
            }
            var moving by remember { mutableStateOf(false) }
            var dragging by remember { mutableStateOf(false) }
            var settleJob by remember { mutableStateOf<kotlinx.coroutines.Job?>(null) }
            var dragOrigin by remember { mutableFloatStateOf(position) }
            val animationScope = rememberCoroutineScope()
            fun settle(target: Int, cardsPerSecond: Float = 0f) {
                settleJob?.cancel()
                val next = target.coerceIn(rows.indices)
                val distance = abs(next - position)
                val duration =
                    (1000f * distance / cardsPerSecond.coerceAtLeast(3.125f))
                        .toInt()
                        .coerceIn(80, 320)
                index = next
                moving = true
                settleJob =
                    animationScope.launch {
                        animate(
                            position,
                            next.toFloat(),
                            animationSpec =
                                tween(duration, easing = CubicBezierEasing(.215f, .61f, .355f, 1f)),
                        ) { value, _ ->
                            position = value
                        }
                        moving = false
                    }
            }
            BoxWithConstraints(
                Modifier.fillMaxWidth().weight(1f),
                contentAlignment = Alignment.Center,
            ) {
                val cardWidth = minOf(360.dp, maxWidth * (324f / 375))
                val cardHeight =
                    minOf(
                        559.dp,
                        (maxHeight - (if (maxHeight < 300.dp) 16.dp else 52.dp)).coerceAtLeast(0.dp),
                    )
                val angle = 7.7206f
                val radians = Math.toRadians(angle.toDouble()).toFloat()
                val travel =
                    with(LocalDensity.current) {
                        (maxWidth.toPx() +
                            cardWidth.toPx() * cos(radians) +
                            cardHeight.toPx() * sin(radians)) / 2f + 1f
                    }
                val distanceThreshold = with(LocalDensity.current) { 60.dp.toPx() }
                val speedThreshold = with(LocalDensity.current) { 500.dp.toPx() }
                Box(
                    Modifier.fillMaxSize()
                        .draggable(
                            orientation = Orientation.Horizontal,
                            startDragImmediately = moving,
                            state =
                                rememberDraggableState { delta ->
                                    val atEdge =
                                        (delta > 0 && position <= 0) ||
                                            (delta < 0 && position >= rows.lastIndex)
                                    position =
                                        (position - delta * (if (atEdge) .2f else 1f) / travel)
                                            .coerceIn(-.25f, rows.lastIndex + .25f)
                                },
                            onDragStarted = {
                                settleJob?.cancel()
                                moving = false
                                dragOrigin = position
                                dragging = true
                            },
                            onDragStopped = { velocity ->
                                dragging = false
                                val distance = (position - dragOrigin) * travel
                                val direction =
                                    when {
                                        abs(velocity) > speedThreshold ->
                                            if (velocity < 0f) 1 else -1
                                        abs(distance) >= distanceThreshold ->
                                            if (distance > 0f) 1 else -1
                                        else -> 0
                                    }
                                val target = index + direction
                                settle(target, abs(velocity) / travel)
                            },
                        ),
                    contentAlignment = Alignment.Center,
                ) {
                    for (i in
                        minOf(frontIndex + 1, rows.lastIndex) downTo maxOf(frontIndex - 1, 0)) key(
                        rows[i]
                    ) {
                        val story = stories.getValue(rows[i])
                        val active = i == index
                        Column(
                            Modifier.size(cardWidth, cardHeight)
                                .then(if (active) Modifier else Modifier.clearAndSetSemantics {})
                                .graphicsLayer {
                                    // Rasterize each card once while its translation and rotation
                                    // change.
                                    compositingStrategy = CompositingStrategy.Offscreen
                                    // Derive both cards from the same continuous coordinate, even
                                    // when a second gesture changes the pending destination.
                                    val front =
                                        kotlin.math.floor(position).toInt().coerceIn(rows.indices)
                                    val offset = position - front
                                    val turning = i == front
                                    val turn =
                                        (abs(offset) * travel / (size.width / 2f).coerceAtLeast(1f))
                                            .coerceAtMost(1f)
                                    val promotion = (offset * 2f).coerceIn(0f, 1f)
                                    alpha =
                                        if (turning || (i == front + 1 && offset > 0f)) 1f else 0f
                                    translationX =
                                        when {
                                            turning -> -offset * travel
                                            i < front ->
                                                -travel // Keep the previous card outside the touch
                                                        // area.
                                            else -> 0f
                                        }
                                    translationY =
                                        if (turning) -8.dp.toPx() * turn
                                        else 8.dp.toPx() * (1 - promotion)
                                    rotationZ =
                                        if (turning) (if (offset < 0f) angle else -angle) * turn
                                        else 0f
                                    scaleX = if (turning) 1f else .9f + .1f * promotion
                                    scaleY = scaleX
                                }
                                .clip(RoundedCornerShape(20.dp))
                                .background(MaterialTheme.colorScheme.surfaceVariant)
                                .padding(16.dp)
                        ) {
                            Column(
                                Modifier.weight(1f).verticalScroll(rememberScrollState()),
                                verticalArrangement = Arrangement.spacedBy(16.dp),
                            ) {
                                Text(
                                    story.getString("title"),
                                    Modifier.fillMaxWidth(),
                                    fontFamily = FontFamily(Font(R.font.editorial)),
                                    fontSize = 18.sp,
                                    lineHeight = 24.sp,
                                    textAlign = TextAlign.Center,
                                )
                                NewsPhoto(
                                    story.getString("image"),
                                    Modifier.fillMaxWidth().aspectRatio(319f / 195),
                                )
                                Text(story.getString("summary"))
                                Text(story.optString("fadedText"))
                            }
                            OutlinedButton(
                                enabled = active && !moving && !dragging,
                                onClick = { navigate(story.getString("href")) },
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text("읽기")
                            }
                        }
                    }
                }
            }
            Row(
                horizontalArrangement = Arrangement.spacedBy(24.dp),
                modifier = Modifier.padding(vertical = 6.dp),
            ) {
                OutlinedIconButton(
                    modifier = Modifier.size(52.dp),
                    enabled = !moving && index > 0,
                    onClick = { settle(index - 1) },
                ) {
                    Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, "이전 카드")
                }
                OutlinedIconButton(
                    modifier = Modifier.size(52.dp),
                    enabled = !moving && index < rows.lastIndex,
                    onClick = { settle(index + 1) },
                ) {
                    Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, "다음 카드")
                }
            }
        }
    }
}

@Composable
private fun NewsSearch(uri: Uri, stories: Map<String, JSONObject>, navigate: (String) -> Unit) {
    var query by rememberSaveable { mutableStateOf(uri.getQueryParameter("q").orEmpty()) }
    val term = query.trim()
    val matches =
        remember(term) {
            stories.values.filter { s ->
                listOf("title", "summary", "topic").any { s.getString(it).contains(term, true) }
            }
        }
    Column(Modifier.padding(16.dp)) {
        BasicTextField(
            query,
            { query = it },
            singleLine = true,
            modifier =
                Modifier.fillMaxWidth()
                    .padding(bottom = 12.dp)
                    .height(44.dp)
                    .border(
                        1.dp,
                        MaterialTheme.colorScheme.outlineVariant,
                        RoundedCornerShape(24.dp),
                    )
                    .semantics { contentDescription = "뉴스 검색" },
            textStyle =
                MaterialTheme.typography.bodyLarge.copy(
                    color = MaterialTheme.colorScheme.onSurface
                ),
            cursorBrush = SolidColor(MaterialTheme.colorScheme.onSurface),
            decorationBox = { inner ->
                Row(
                    Modifier.fillMaxSize().padding(horizontal = 12.dp),
                    horizontalArrangement =
                        if (query.isEmpty()) Arrangement.Center else Arrangement.Start,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(Icons.Filled.Search, null, Modifier.size(20.dp))
                    Spacer(Modifier.width(6.dp))
                    Box(if (query.isEmpty()) Modifier.width(72.dp) else Modifier.weight(1f)) {
                        if (query.isEmpty()) Text("둘러보기")
                        inner()
                    }
                    if (query.isNotEmpty()) NewsAction("지우기") { query = "" }
                }
            },
        )
        LazyColumn {
            item {
                Text(
                    if (term.isEmpty()) "인기 검색어" else "검색 결과 " + matches.size + "개",
                    modifier = Modifier.padding(vertical = 4.dp),
                    fontSize = 14.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            if (term.isEmpty())
                items(
                    listOf(
                        "충전소",
                        "음식",
                        "해양",
                        "건강 관리",
                        "여가",
                        "응급",
                        "스포츠",
                        "카페와 식당",
                        "대중교통",
                        "관광",
                        "상점",
                        "주유소",
                        "숙박",
                        "금융",
                        "개인 교통수단",
                    )
                ) {
                    Box(
                        Modifier.fillMaxWidth().height(40.dp).clickable { query = it },
                        contentAlignment = Alignment.CenterStart,
                    ) {
                        Text(it)
                    }
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                }
            else {
                items(matches) { NewsCard(it, "compact", Modifier.fillMaxWidth(), navigate) }
                if (matches.isEmpty()) item { Text("검색 결과가 없습니다.") }
            }
        }
    }
}

@Composable
private fun NewsSports(navigate: (String) -> Unit) {
    var league by rememberSaveable { mutableStateOf("EPL") }
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(
            Modifier.horizontalScroll(rememberScrollState()),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            NewsAction("편집") { navigate("/topics") }
            listOf(
                    "EPL" to "premier-league.webp",
                    "MLS" to "mls.png",
                    "MLB" to "mlb.png",
                    "NYM" to "bundesliga.png",
                )
                .forEach { (label, image) ->
                    Column(
                        Modifier.clip(RoundedCornerShape(16.dp))
                            .background(
                                if (league == label) MaterialTheme.colorScheme.surfaceVariant
                                else MaterialTheme.colorScheme.surface
                            )
                            .clickable { league = label }
                            .padding(12.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        NewsThumbnail(image, 44.dp)
                        Text(label)
                    }
                }
        }
        if (league == "EPL")
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(
                    listOf(
                        listOf("뉴캐슬" to "newcastle", "토트넘" to "tottenham"),
                        listOf("맨시티" to "man-city", "루턴" to "luton-town"),
                        listOf("번리" to "burnley", "브라이턴" to "brighton"),
                    )
                ) { match ->
                    Column(
                        Modifier.width(148.dp)
                            .border(
                                1.dp,
                                MaterialTheme.colorScheme.outlineVariant,
                                RoundedCornerShape(16.dp),
                            )
                            .padding(12.dp)
                    ) {
                        Text("오늘", fontSize = 12.sp)
                        match.forEach { (label, file) ->
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                NewsThumbnail(file + ".png", 18.dp)
                                Text(label, fontSize = 14.sp)
                            }
                        }
                    }
                }
            }
        else Text("등록된 경기가 없습니다.")
    }
}
