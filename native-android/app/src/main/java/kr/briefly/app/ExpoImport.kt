package kr.briefly.app

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteException
import android.util.Log
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/**
 * Upgrade the Expo Android databases on first launch with the same application ID and signing key.
 */
internal fun importExpoState(context: Context) {
    val prefs = context.getSharedPreferences("briefly", Context.MODE_PRIVATE)
    if (prefs.getBoolean("expoImported", false)) return
    val database = context.getDatabasePath("RKStorage")
    if (!database.exists()) {
        prefs.edit().putBoolean("expoImported", true).apply()
        return
    }
    val settings = prefs.edit()
    val audio = context.getSharedPreferences("audio", Context.MODE_PRIVATE).edit()
    val positionKey = "briefly-playback-024-local-speech-v1"
    val playlistKey = "briefly-podcast-playlist-v2"
    val keys =
        arrayOf("briefly-client-preferences-v1", "briefly-community-v1", positionKey, playlistKey)
    try {
        SQLiteDatabase.openDatabase(database.path, null, SQLiteDatabase.OPEN_READONLY).use { db ->
            db.rawQuery("SELECT key, value FROM catalystLocalStorage WHERE key IN (?,?,?,?)", keys)
                .use { rows ->
                    while (rows.moveToNext()) {
                        val key = rows.getString(0)
                        val raw = rows.getString(1) ?: continue
                        if (key == playlistKey) {
                            val list =
                                try {
                                    JSONArray(raw)
                                } catch (_: JSONException) {
                                    continue
                                }
                            val ids =
                                (0 until list.length())
                                    .mapNotNull { list.opt(it) as? String }
                                    .filter { it in defaultPlaylist }
                                    .distinct()
                            audio.putString("playlist", ids.joinToString(","))
                            continue
                        }
                        if (key == positionKey) {
                            val seconds = raw.toDoubleOrNull() ?: continue
                            if (seconds.isFinite() && seconds in 0.0..135.46) {
                                audio
                                    .putLong("position", (seconds * 1000).toLong())
                                    .putBoolean("opened", seconds > 0.0)
                            }
                            continue
                        }
                        val obj =
                            try {
                                JSONObject(raw)
                            } catch (_: JSONException) {
                                continue
                            }
                        for (name in
                            listOf(
                                "onboarded",
                                "serif",
                                "bold",
                                "uppercase",
                                "defaultTitleSize",
                                "defaultBodySize",
                            )) {
                            (obj.opt(name) as? Boolean)?.let { settings.putBoolean(name, it) }
                        }
                        mapOf(
                                "fontSize" to 8..32,
                                "titleSize" to 12..40,
                                "lineSpacing" to 1..3,
                                "titleLineSpacing" to 1..3,
                            )
                            .forEach { (name, range) ->
                                val n = obj.optDouble(name)
                                if (
                                    n >= range.first &&
                                        n <=
                                            (if (name == "titleLineSpacing") 2.5
                                            else range.last.toDouble())
                                )
                                    settings.putFloat(name, n.toFloat())
                            }
                        mapOf(
                                "mode" to setOf("system", "light", "dark"),
                                "align" to setOf("left", "right", "justify"),
                            )
                            .forEach { (name, allowed) ->
                                obj.optString(name)
                                    .takeIf { it in allowed }
                                    ?.let { settings.putString(name, it) }
                            }
                        for (name in
                            listOf(
                                "saved",
                                "selectedTopics",
                                "followedPublishers",
                                "notifications",
                                "topicOrder",
                            )) {
                            val values = obj.optJSONArray(name) ?: continue
                            val items =
                                (0 until values.length()).mapNotNull { values.opt(it) as? String }
                            if (name == "topicOrder")
                                settings.putString(name, items.distinct().joinToString(","))
                            else settings.putStringSet(name, items.toSet())
                        }
                        obj.optJSONObject("profile")?.optString("name")?.let {
                            settings.putString("profileName", it.take(20))
                        }
                        val comments = obj.optJSONArray("comments") ?: continue
                        val groups = mutableMapOf<String, JSONArray>()
                        for (i in 0 until comments.length()) {
                            val comment = comments.optJSONObject(i) ?: continue
                            if (
                                listOf("id", "issueId", "author", "body").any {
                                    comment.opt(it) !is String
                                }
                            )
                                continue
                            val id =
                                comment.getString("issueId").let {
                                    if (it == "seat" && comment.optBoolean("local")) "chatgpt"
                                    else it
                                }
                            groups.getOrPut(id) { JSONArray() }.put(comment.put("issueId", id))
                        }
                        groups.forEach { (id, list) ->
                            settings.putString("comments:$id", list.toString())
                        }
                    }
                }
        }
        if (audio.commit()) settings.putBoolean("expoImported", true).commit()
    } catch (e: SQLiteException) {
        Log.w("Briefly", "Previous app storage could not be read; retrying at next launch", e)
    }
}
