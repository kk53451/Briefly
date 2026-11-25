package kr.briefly.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class RadioScheduleHandoffTest {
    @Test
    fun revisedScheduleAlignsOnlyLiveListenersAtTheMomentOfRollover() {
        val speech = RadioClip("news", "News", "asset:///news.mp3", 0, 10000, false)
        val music = RadioClip("interlude", "Interlude", "asset:///music.mp3", 0, 5000, true)
        val old = RadioChannel("city", "City", listOf(speech, music))
        val same = RadioChannel("city", "City", listOf(speech.copy(), music.copy()))
        val revised = RadioChannel("city", "City", listOf(speech.copy(durationMs = 12000), music))

        assertEquals(RadioPosition(1, 1000), revised.liveAtRollover(old, false, 13000))
        assertNull(revised.liveAtRollover(old, true, 13000))
        assertNull(same.liveAtRollover(old, false, 13000))
    }
}
