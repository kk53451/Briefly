package kr.briefly.app

import android.os.Bundle
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Test

class TabDisplayTimingTest {
    @Test
    fun tapToPopulatedWindowBuffer() {
        val inst = InstrumentationRegistry.getInstrumentation()
        val report = Bundle()
        TabTimingRunner.measure(inst, report)
        inst.sendStatus(2, report)
    }
}
