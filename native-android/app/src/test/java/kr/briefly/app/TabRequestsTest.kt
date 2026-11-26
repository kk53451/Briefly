package kr.briefly.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class TabRequestsTest {
    @Test
    fun repeatedPathCanOnlyCommitNewestTicketAndPreservesQuery() {
        val tabs = TabRequests()
        val routes = mutableListOf<String>()
        tabs.defer("/feed", "/feed")
        val first = requireNotNull(tabs.pending)
        tabs.defer("/podcasts", "/podcasts")
        val middle = requireNotNull(tabs.pending)
        tabs.defer("/feed", "/feed?tab=following")
        val last = requireNotNull(tabs.pending)
        for (request in listOf(first, middle, last, first, last)) {
            tabs.commit(request) { routes.add(it) }
        }
        assertEquals(listOf("/feed?tab=following"), routes)
        assertNull(tabs.pending)
    }

    @Test
    fun cancellationInvalidatesDeferredVisitWithoutAReplacement() {
        val tabs = TabRequests()
        tabs.defer("/podcasts", "/podcasts")
        val stale = requireNotNull(tabs.pending)
        tabs.cancel()
        tabs.commit(stale) { error("cancelled request navigated to $it") }
        assertNull(tabs.pending)
    }
}
