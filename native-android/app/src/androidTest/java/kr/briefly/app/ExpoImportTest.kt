package kr.briefly.app

import android.content.Context
import android.content.ContextWrapper
import android.database.sqlite.SQLiteDatabase
import androidx.test.core.app.ApplicationProvider
import java.io.File
import java.util.UUID
import org.junit.Assert.*
import org.junit.Test

class ExpoImportTest {
    @Test
    fun upgradeImportsLegacyRowsOnceIncludingEmptyPlaylist() {
        for (empty in listOf(true, false)) {
            val app = ApplicationProvider.getApplicationContext<Context>()
            val prefix = "expo-import-test-" + UUID.randomUUID()
            val context =
                object : ContextWrapper(app) {
                    override fun getDatabasePath(name: String): File =
                        super.getDatabasePath(prefix + name)

                    override fun getSharedPreferences(name: String, mode: Int) =
                        super.getSharedPreferences(prefix + name, mode)
                }
            val dbFile = context.getDatabasePath("RKStorage")
            dbFile.parentFile!!.mkdirs()
            try {
                SQLiteDatabase.openOrCreateDatabase(dbFile, null).use { db ->
                    db.execSQL("CREATE TABLE catalystLocalStorage(key TEXT PRIMARY KEY,value TEXT)")
                    mapOf(
                            "briefly-podcast-playlist-v2" to
                                if (empty) "[]" else """["susan","missing","chelsea","susan"]""",
                            "briefly-playback-024-local-speech-v1" to "51.25",
                            "briefly-community-v1" to
                                """{"onboarded":true,"topicOrder":["sport","culture"],"profile":{"name":"독자"}}""",
                            "briefly-client-preferences-v1" to
                                """{"mode":"light","saved":["024:city"],"fontSize":18}""",
                        )
                        .forEach { (key, value) ->
                            db.execSQL(
                                "INSERT INTO catalystLocalStorage VALUES (?,?)",
                                arrayOf(key, value),
                            )
                        }
                }
                importExpoState(context)
                val settings = context.getSharedPreferences("briefly", 0)
                val audio = context.getSharedPreferences("audio", 0)
                assertTrue(settings.getBoolean("onboarded", false))
                assertEquals(setOf("024:city"), settings.getStringSet("saved", null))
                assertEquals(18f, settings.getFloat("fontSize", 0f), 0f)
                assertEquals(if (empty) "" else "susan,chelsea", audio.getString("playlist", null))
                assertEquals(51250L, audio.getLong("position", 0L))
                audio.edit().putLong("position", 70000).commit()
                importExpoState(context)
                assertEquals(70000L, audio.getLong("position", 0L))
            } finally {
                SQLiteDatabase.deleteDatabase(dbFile)
                app.deleteSharedPreferences(prefix + "briefly")
                app.deleteSharedPreferences(prefix + "audio")
            }
        }
    }
}
