package kr.briefly.app

import android.graphics.BitmapFactory
import android.net.Uri
import android.util.LruCache
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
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
import androidx.compose.ui.graphics.drawscope.CanvasDrawScope
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.*
import kotlinx.coroutines.Dispatchers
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
    val catalog = LocalCatalog.current
    val uri = remember(route) { Uri.parse(route) }
    val path = uri.path ?: "/"
    when (path) {
        "/" -> NewsHome(uri, catalog, navigate)
        "/feed" -> NewsFeed(uri, catalog, navigate)
        "/search" -> NewsSearch(uri, catalog.stories, navigate)
        "/comments" -> NewsComments(uri, catalog.news, back)
        else -> NewsReader(uri, catalog.news, catalog.stories, navigate, back)
    }
}

@Composable
internal fun NewsPublisher(story: JSONObject) {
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
internal fun NewsCard(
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
internal fun WeatherLabel() {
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
internal fun NewsSports(navigate: (String) -> Unit) {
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
