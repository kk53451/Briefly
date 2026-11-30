package kr.briefly.app

import android.content.res.AssetManager
import androidx.compose.runtime.staticCompositionLocalOf
import org.json.JSONObject

internal val LocalCatalog = staticCompositionLocalOf<BrieflyCatalog> { error("Catalog not loaded") }

/** Bundled catalogs are read-only and shared by every screen in this process. */
internal class BrieflyCatalog private constructor(assets: AssetManager) {
    val news = assets.json("news/catalog.json")
    val stories = news.getJSONArray("stories").objects().associateBy { it.getString("id") }
    val recommendedIds = news.getJSONArray("recommended").strings()
    val followingIds = news.getJSONArray("following").strings()
    val headlines = news.getJSONArray("headlines").strings()
    val homePages: Map<String, List<HomeRow>>
    val hotGrid: List<HomeRow>
    val edition = assets.json("audio/edition.json")
    val manifest = assets.json("audio/audio-manifest.json")
    val shows: List<Show>
    val episodes: List<Episode>

    init {
        val categories = news.getJSONObject("categories")
        val byCategory = categories.keys().asSequence().associateWith { category ->
            categories.getJSONArray(category).strings().map(stories::getValue)
        }
        homePages = byCategory.mapValues { (category, articles) ->
            buildList {
                when (category) {
                    "hot", "sports" -> {
                        val sports = category == "sports"
                        add(if (sports) HomeRow.Scores else HomeRow.Greeting)
                        add(HomeRow.Shelf(articles.take(2), sports))
                        articles.drop(2).forEach { add(HomeRow.Article(it)) }
                    }
                    "world" -> {
                        articles.firstOrNull()?.let { add(HomeRow.Article(it, HomeArticleStyle.Hero)) }
                        add(HomeRow.Headlines)
                        articles.drop(1).forEach { add(HomeRow.Article(it)) }
                    }
                    "recent" -> articles.forEachIndexed { index, article ->
                        add(HomeRow.Article(article, if (index == 1) HomeArticleStyle.PhotoUpdate else HomeArticleStyle.Update))
                    }
                    else -> articles.forEach { add(HomeRow.Article(it)) }
                }
            }
        }
        val gridIds = listOf("joshua-tree", "los-angeles-arts", "electric-car-factory", "meeting-locals")
        hotGrid = buildList {
            add(HomeRow.Article(stories.getValue(gridIds.first())))
            add(HomeRow.PairOfCards(gridIds.subList(1, 3).map(stories::getValue)))
            add(HomeRow.Article(stories.getValue(gridIds.last())))
            byCategory.getValue("hot").filterNot { it.getString("id") in gridIds }
                .forEach { add(HomeRow.Article(it)) }
        }
        val audio = assets.json("audio/catalog.json")
        shows =
            audio.getJSONArray("shows").objects().map {
                Show(
                    it.getString("id"),
                    it.getString("title"),
                    it.getString("cover"),
                    it.getString("publisher"),
                )
            }
        val byId = shows.associateBy { it.id }
        episodes =
            audio.getJSONArray("episodes").objects().map {
                Episode(
                    it.getString("id"),
                    it.getString("title"),
                    byId.getValue(it.getString("show")),
                    it.getString("summary"),
                )
            }
    }

    companion object {
        private var cached: BrieflyCatalog? = null

        @Synchronized
        fun load(assets: AssetManager): BrieflyCatalog =
            cached ?: BrieflyCatalog(assets).also { cached = it }
    }
}

private fun AssetManager.json(path: String) =
    open(path).bufferedReader().use { JSONObject(it.readText()) }
