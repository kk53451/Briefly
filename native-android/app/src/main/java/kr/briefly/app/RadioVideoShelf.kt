package kr.briefly.app

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import java.io.File
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

internal data class RadioYouTubeVideo(
    val videoId: String,
    val title: String,
    val channelTitle: String,
    val thumbnailUrl: String,
)

private val shelfLifetimeMs = TimeUnit.DAYS.toMillis(30)
private const val cleanupJobId = 0x425253

private class ShelfDatabase(file: File, context: Context) : SQLiteOpenHelper(context, file.path, null, 1) {
    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL("""CREATE TABLE saved_videos (
            station TEXT NOT NULL, video_id TEXT NOT NULL, title TEXT NOT NULL,
            creator TEXT NOT NULL, thumbnail TEXT NOT NULL, saved_at INTEGER NOT NULL,
            PRIMARY KEY (station, video_id))""")
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) = Unit
}

/** A channel's video references. Only the independent audio catalog feeds the player. */
internal class RadioVideoShelf(context: Context, private val now: () -> Long = System::currentTimeMillis) {
    private val app = context.applicationContext
    private val file = File(app.noBackupFilesDir, "radio-saved-videos.db")
    private val jobs = app.getSystemService(JobScheduler::class.java)

    fun list(channelId: String): List<RadioYouTubeVideo> {
        if (!file.exists()) return emptyList()
        return ShelfDatabase(file, app).use { helper ->
            val db = helper.writableDatabase
            val cutoff = (now() - shelfLifetimeMs).toString()
            db.delete("saved_videos", "saved_at <= ?", arrayOf(cutoff))
            db.rawQuery("""SELECT video_id, title, creator, thumbnail FROM saved_videos
                WHERE station = ? ORDER BY saved_at DESC, rowid DESC""", arrayOf(channelId)).use { rows ->
                buildList {
                    while (rows.moveToNext()) add(RadioYouTubeVideo(rows.getString(0), rows.getString(1),
                        rows.getString(2), rows.getString(3)))
                }
            }
        }
    }

    fun save(channelId: String, video: RadioYouTubeVideo) {
        ShelfDatabase(file, app).use { helper ->
            val row = ContentValues().apply {
                put("station", channelId)
                put("video_id", video.videoId)
                put("title", video.title)
                put("creator", video.channelTitle)
                put("thumbnail", video.thumbnailUrl)
                put("saved_at", now())
            }
            helper.writableDatabase.replaceOrThrow("saved_videos", null, row)
        }
        if (jobs.getPendingJob(cleanupJobId) == null) {
            jobs.schedule(JobInfo.Builder(cleanupJobId, ComponentName(app, RadioShelfCleanup::class.java))
                .setPeriodic(TimeUnit.DAYS.toMillis(1)).setPersisted(true).build())
        }
    }

    fun remove(channelId: String, videoId: String) {
        if (file.exists()) ShelfDatabase(file, app).use { helper ->
            helper.writableDatabase.delete("saved_videos", "station = ? AND video_id = ?", arrayOf(channelId, videoId))
        }
    }

    fun cleanUp() {
        val empty = !file.exists() || ShelfDatabase(file, app).use { helper ->
            val db = helper.writableDatabase
            db.delete("saved_videos", "saved_at <= ?", arrayOf((now() - shelfLifetimeMs).toString()))
            db.compileStatement("SELECT COUNT(*) FROM saved_videos").use { it.simpleQueryForLong() == 0L }
        }
        if (empty) jobs.cancel(cleanupJobId)
    }
}

class RadioShelfCleanup : JobService() {
    private var job: Job? = null

    override fun onStartJob(params: JobParameters): Boolean {
        job = CoroutineScope(Dispatchers.Main).launch {
            withContext(Dispatchers.IO) { RadioVideoShelf(applicationContext).cleanUp() }
            jobFinished(params, false)
        }
        return true
    }

    override fun onStopJob(params: JobParameters): Boolean {
        job?.cancel()
        return true
    }
}
