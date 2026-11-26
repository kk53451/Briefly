package kr.briefly.app

import android.net.Uri
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.collectIsDraggedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.PagerState
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.List
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import org.json.JSONObject

private val categories = listOf(
    "hot" to "인기", "recent" to "최신", "world" to "세계", "sports" to "스포츠",
    "science" to "과학", "health" to "건강", "business" to "경제", "culture" to "문화",
)

internal enum class HomeArticleStyle { Compact, Hero, Update, PhotoUpdate }

internal sealed class HomeRow(val key: String) {
    data object Greeting : HomeRow("greeting")
    data object Scores : HomeRow("scores")
    data object Headlines : HomeRow("headlines")
    class Shelf(val stories: List<JSONObject>, val sports: Boolean) : HomeRow("shelf")
    class PairOfCards(val stories: List<JSONObject>) : HomeRow("grid-pair")
    class Article(val story: JSONObject, val style: HomeArticleStyle = HomeArticleStyle.Compact) :
        HomeRow("article:" + story.getString("id"))
}

@Composable
internal fun NewsHome(uri: Uri, catalog: BrieflyCatalog, navigate: (String) -> Unit) {
    val initial = uri.getQueryParameter("view")
    var grid by rememberSaveable(initial) { mutableStateOf(initial == "grid") }
    val pager = rememberPagerState(
        initialPage = categories.indexOfFirst { it.first == initial }.coerceAtLeast(0),
    ) { categories.size }
    val pageStates = rememberSaveableStateHolder()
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
        HomeCategoryStrip(pager, grid) {
            grid = !grid
            scope.launch { pager.scrollToPage(0) }
        }
        HorizontalPager(
            pager, Modifier.testTag("home-pages"), key = { categories[it].first },
            verticalAlignment = Alignment.Top,
        ) { page ->
            val category = categories[page].first
            val hotGrid = category == "hot" && grid
            val rows = if (hotGrid) catalog.hotGrid else catalog.homePages.getValue(category)
            pageStates.SaveableStateProvider(if (hotGrid) "hot-grid" else category) {
                val saver = remember(rows) {
                    listSaver<LazyListState, Any>(
                        save = { list ->
                            val index = list.firstVisibleItemIndex
                            listOf(rows.getOrNull(index)?.key.orEmpty(), index, list.firstVisibleItemScrollOffset)
                        },
                        restore = { saved ->
                            val anchor = rows.indexOfFirst { it.key == saved[0] }
                            val fallback = (saved[1] as Int).coerceIn(0, rows.lastIndex.coerceAtLeast(0))
                            LazyListState(if (anchor >= 0) anchor else fallback, saved[2] as Int)
                        },
                    )
                }
                val scroll = rememberSaveable(saver = saver) { LazyListState() }
                LazyColumn(
                    Modifier.fillMaxSize(),
                    state = scroll,
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    items(rows, key = { it.key }, contentType = { if (it is HomeRow.Article) it.style else it.javaClass }) { row ->
                        when (row) {
                            HomeRow.Greeting -> Row {
                                Column(Modifier.weight(1f)) {
                                    NewsHeading("좋은 아침이에요")
                                    Text("2월 28일 화요일")
                                }
                                WeatherLabel()
                            }
                            HomeRow.Scores -> NewsSports(navigate)
                            HomeRow.Headlines -> Column {
                                Text("주요 뉴스")
                                catalog.headlines.forEach {
                                    Text("•  " + it, Modifier.padding(12.dp))
                                    HorizontalDivider()
                                }
                            }
                            is HomeRow.PairOfCards -> Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                row.stories.forEach {
                                    NewsCard(it, "grid", Modifier.weight(1f).heightIn(min = 270.dp), navigate)
                                }
                            }
                            is HomeRow.Shelf -> Column {
                                if (row.sports) Text("하이라이트")
                                LazyRow(
                                    Modifier.testTag("home-shelf-$category"),
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                ) {
                                    items(row.stories, key = { it.getString("id") }) {
                                        NewsCard(it, "hero", Modifier.width(if (row.sports) 257.dp else 319.dp), navigate)
                                    }
                                }
                            }
                            is HomeRow.Article -> when (row.style) {
                                HomeArticleStyle.Compact -> NewsCard(row.story, "compact", Modifier.fillMaxWidth(), navigate)
                                HomeArticleStyle.Hero -> NewsCard(row.story, "hero", Modifier.fillMaxWidth(), navigate)
                                HomeArticleStyle.Update, HomeArticleStyle.PhotoUpdate ->
                                    Column(
                                        Modifier.fillMaxWidth().clickable { navigate(row.story.getString("href")) }
                                            .padding(start = 12.dp),
                                    ) {
                                        NewsPublisher(row.story)
                                        Text(row.story.getString("title"), fontWeight = FontWeight.SemiBold)
                                        if (row.style == HomeArticleStyle.PhotoUpdate) {
                                            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                                items(listOf("plane-moon", "airline-passengers", "statue-of-liberty", "plane-window", "airline-cabin"), key = { it }) {
                                                    NewsThumbnail(it + ".webp", 64.dp)
                                                }
                                            }
                                        } else Text(row.story.getString("summary"), fontSize = 14.sp)
                                    }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun HomeCategoryStrip(pager: PagerState, grid: Boolean, toggleGrid: () -> Unit) {
    val scope = rememberCoroutineScope()
    val scroll = rememberScrollState()
    val draggingStrip by scroll.interactionSource.collectIsDraggedAsState()
    val requesters = remember { categories.map { BringIntoViewRequester() } }
    LaunchedEffect(pager.settledPage) {
        if (!draggingStrip) requesters[pager.settledPage].bringIntoView()
    }
    Layout(
        modifier = Modifier.horizontalScroll(scroll),
        content = {
            IconButton(onClick = toggleGrid) {
                Icon(Icons.AutoMirrored.Filled.List, if (grid) "대표 카드로 보기" else "그리드로 보기")
            }
            categories.forEachIndexed { index, (_, label) ->
                TextButton(
                    onClick = { scope.launch { pager.animateScrollToPage(index) } },
                    modifier = Modifier.bringIntoViewRequester(requesters[index])
                        .semantics { selected = pager.settledPage == index },
                ) { Text(label, color = MaterialTheme.colorScheme.onSurface) }
            }
            HorizontalDivider(
                Modifier.width(24.dp).testTag("home-category-indicator"),
                thickness = 2.dp, color = MaterialTheme.colorScheme.onSurface,
            )
        },
    ) { measurables, constraints ->
        val childConstraints = constraints.copy(minWidth = 0, minHeight = 0)
        val children = measurables.map { it.measure(childConstraints) }
        val icon = children.first()
        val indicator = children.last()
        val labels = children.subList(1, children.lastIndex)
        val width = icon.width + labels.sumOf { it.width }
        val height = maxOf(icon.height, labels.maxOf { it.height } + indicator.height)
        var nextStart = icon.width
        val starts = IntArray(labels.size) { i -> nextStart.also { nextStart += labels[i].width } }
        val indicatorLefts = IntArray(labels.size) { i ->
            val left = if (layoutDirection == LayoutDirection.Rtl) width - starts[i] - labels[i].width else starts[i]
            left + Alignment.CenterHorizontally.align(indicator.width, labels[i].width, layoutDirection)
        }
        layout(width, height) {
            icon.placeRelative(0, Alignment.CenterVertically.align(icon.height, height))
            labels.forEachIndexed { i, label ->
                // The original selected label and its 2dp divider formed one centered column.
                val columnHeight = label.height + if (i == pager.currentPage) indicator.height else 0
                label.placeRelative(starts[i], Alignment.CenterVertically.align(columnHeight, height))
            }
            indicator.placeWithLayer(0, height - indicator.height) {
                val page = pager.currentPage
                val offset = pager.currentPageOffsetFraction
                val neighbor = (page + if (offset < 0f) -1 else 1).coerceIn(labels.indices)
                translationX = indicatorLefts[page] + kotlin.math.abs(offset) * (indicatorLefts[neighbor] - indicatorLefts[page])
            }
        }
    }
}
