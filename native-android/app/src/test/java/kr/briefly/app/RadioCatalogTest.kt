package kr.briefly.app

import java.time.LocalDate
import java.time.ZoneId
import org.junit.Assert.*
import org.junit.Test

class RadioCatalogTest {
    private val news = RadioClip("news", "뉴스", "asset:///news.mp3", 1300, 72_000, false)
    private val song = RadioClip("original", "밤", "asset:///night.mp3", 0, 32_000, true)
    private val channel = RadioChannel("culture", "문화", listOf(news, song))
    private val recording = RadioTrack("original", "밤", "연주자", "원본", song, "credit", "", "", true, setOf("AAA_aaa-123"))

    @Test fun liveClockAndFullSeoulDayAgreeAcrossMidnight() {
        assertEquals(RadioPosition(0, 0), channel.at(0))
        assertEquals(RadioPosition(1, 0), channel.at(72_000))
        assertEquals(RadioPosition(1, 31_999), channel.at(-1))
        val day = LocalDate.of(2026, 11, 26)
        val start = day.atStartOfDay(ZoneId.of("Asia/Seoul")).toInstant().toEpochMilli()
        val end = start + 86_400_000L
        val grid = channel.schedule(day)
        assertTrue(start in grid.first().startMs until grid.first().endMs)
        assertTrue(end - 1 in grid.last().startMs until grid.last().endMs)
        assertTrue(grid.zipWithNext().all { (a,b) -> a.endMs == b.startMs })
        for (airing in grid) {
            val middle = (airing.startMs + airing.endMs) / 2
            val live = channel.at(middle)
            assertEquals(airing.clip, channel.slots[live.index])
            assertEquals(middle - airing.startMs, live.offsetMs)
        }
        val tomorrow = channel.schedule(day.plusDays(1)).first()
        assertTrue(tomorrow == grid.last() || tomorrow.startMs == grid.last().endMs)
    }

    @Test fun requestsRequireAnAuthorizedVersionAndAnExactVideoId() {
        val live = recording.copy(id="live", version="라이브", youtubeIds=setOf("BBB_bbb-234"))
        val blocked = recording.copy(id="blocked", version="리믹스", requestAllowed=false, youtubeIds=setOf("CCC_ccc-345"))
        val catalog = RadioCatalog(listOf(channel), listOf(recording, live, blocked))
        assertEquals(listOf(recording, live), catalog.match("밤"))
        assertEquals(listOf(live), catalog.match("연주자 라이브"))
        for (link in listOf("https://youtu.be/BBB_bbb-234?t=30", "music.youtube.com/watch?v=BBB_bbb-234",
            "https://www.youtube.com/live/BBB_bbb-234")) {
            assertTrue(isRadioLink(link))
            assertEquals(listOf(live), catalog.match(link))
        }
        for (link in listOf("/https://youtu.be/BBB_bbb-234", "https://youtu.be/CCC_ccc-345", "https://youtube.com.example.org/watch?v=BBB_bbb-234",
            "https://youtu.be/unknown-ID0", "https://youtube.com/watch?v=AAA_aaa-123&v=BBB_bbb-234")) {
            assertTrue(catalog.match(link).isEmpty())
        }
        assertTrue(catalog.match("밤 리믹스").isEmpty())
    }
}
