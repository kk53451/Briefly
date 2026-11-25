package kr.briefly.app

import android.content.res.AssetManager
import androidx.compose.runtime.staticCompositionLocalOf
import org.json.JSONObject

internal val LocalCatalog = staticCompositionLocalOf<BrieflyCatalog> { error("Catalog not loaded") }

/** Bundled catalogs are read-only and shared by every screen in this process. */
internal class BrieflyCatalog private constructor(assets: AssetManager) {
    val news = assets.json("news/catalog.json")
    val stories = news.getJSONArray("stories").objects().associateBy { it.getString("id") }
    val edition = assets.json("audio/edition.json")
    val manifest = assets.json("audio/audio-manifest.json")
    val shows: List<Show>
    val episodes: List<Episode>

    init {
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
