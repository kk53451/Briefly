package briefly.design

import kotlin.math.abs

// One instance per feed. Input is dp, velocity is dp/s; position is in cards.
// A Compose adapter draws position and supplies the animation clock on the UI thread.
class FeedDeck(stories: List<String>, restoredId: String? = null) {
    var settledId: String? = null
        private set
    var targetId: String? = null
        private set
    var position = 0f
        private set

    private var ids = emptyList<String>()
    private var pendingRestoreId = restoredId
    private var dragging = false
    private var origin = 0f
    private var active: Settle? = null

    class Settle(val from: Float, val to: Int)

    init { replaceStories(stories) }

    // Same ordered IDs preserve an ongoing gesture across content-only updates.
    fun replaceStories(next: List<String>) {
        if (next == ids) return
        require(next.distinct().size == next.size)
        val previousIndex = ids.indexOf(settledId)
        val anchorId = pendingRestoreId ?: settledId
        ids = next.toList()
        dragging = false
        active = null
        settledId = when {
            ids.isEmpty() -> null
            anchorId in ids -> anchorId
            else -> ids[previousIndex.coerceIn(ids.indices)]
        }
        pendingRestoreId = if (ids.isEmpty()) anchorId else null
        targetId = settledId
        position = ids.indexOf(settledId).coerceAtLeast(0).toFloat()
    }

    fun beginDrag() {
        active = null
        origin = position
        dragging = ids.isNotEmpty()
    }

    fun dragBy(deltaDp: Float, travelDp: Float) {
        if (!dragging) return
        require(travelDp > 0f)
        position = (position - deltaDp / travelDp).coerceIn(0f, ids.lastIndex.toFloat())
    }

    fun release(velocityDpPerSecond: Float, travelDp: Float): Settle? {
        if (!dragging) return null
        require(travelDp > 0f)
        val distance = (position - origin) * travelDp
        val step = when {
            abs(velocityDpPerSecond) > 500f -> if (velocityDpPerSecond < 0f) 1 else -1
            distance >= 60f -> 1
            distance <= -60f -> -1
            else -> 0
        }
        return settle(step)
    }

    fun cancelDrag(): Settle? = if (dragging) settle(0) else null

    // Buttons and accessibility steps navigate from targetId, which can be ahead of the visible card.
    fun moveByOne(direction: Int): Settle? {
        require(direction == -1 || direction == 1)
        if (ids.indexOf(targetId) + direction !in ids.indices) return null
        return settle(direction)
    }

    private fun settle(step: Int): Settle {
        dragging = false
        val index = (ids.indexOf(targetId) + step).coerceIn(ids.indices)
        targetId = ids[index]
        return Settle(position, index).also { active = it }
    }

    fun frame(animation: Settle, progress: Float) {
        if (animation !== active) return
        position = animation.from + (animation.to - animation.from) * progress.coerceIn(0f, 1f)
    }

    fun finish(animation: Settle) {
        if (animation !== active) return
        position = animation.to.toFloat()
        settledId = targetId
        active = null
    }
}

// The navigator owns history. A ticket coordinates only the bar and displayed route.
class TabPresentation(initial: String) {
    class Ticket(val destination: String)
    var committed = initial
        private set
    private var pending: Ticket? = null
    val selected get() = pending?.destination ?: committed

    fun request(destination: String): Ticket? {
        pending = if (destination == committed) null else Ticket(destination)
        return pending
    }

    fun present(ticket: Ticket): Boolean {
        if (ticket !== pending) return false
        routeChanged(ticket.destination)
        return true
    }

    fun routeChanged(destination: String) {
        pending = null
        committed = destination
    }
}

// Physical centers share one coordinate space and are ordered by logical page (also in RTL).
fun categoryIndicatorCenter(centersPx: List<Float>, page: Int, offsetFraction: Float): Float? {
    if (centersPx.isEmpty()) return null
    val position = (page + offsetFraction).coerceIn(0f, centersPx.lastIndex.toFloat())
    val left = position.toInt()
    val right = (left + 1).coerceAtMost(centersPx.lastIndex)
    return centersPx[left] + (centersPx[right] - centersPx[left]) * (position - left)
}

fun main() {
    val centers = listOf(30f, 110f, 200f)
    check(categoryIndicatorCenter(centers, 0, .25f) == 50f)
    check(categoryIndicatorCenter(centers, 1, -.5f) == 70f)
    check(categoryIndicatorCenter(centers.reversed(), 1, .5f) == 70f)
    check(categoryIndicatorCenter(centers, 2, .25f) == 200f)
    check(categoryIndicatorCenter(listOf(10f), 0, -.5f) == 10f)
    check(categoryIndicatorCenter(emptyList(), 0, 0f) == null)
    val ids = listOf("a", "b", "c")
    val deck = FeedDeck(ids)
    deck.beginDrag()
    deck.dragBy(-90f, 300f)
    val first = checkNotNull(deck.release(0f, 300f))
    deck.frame(first, .5f)
    val grabbed = deck.position
    deck.beginDrag()
    deck.frame(first, 1f)
    deck.finish(first)
    check(deck.position == grabbed && deck.settledId == "a")
    val second = checkNotNull(deck.release(-800f, 300f))
    check(second.to == 2 && deck.targetId == "c")
    deck.beginDrag()
    deck.dragBy(-80f, 300f)
    val reversed = checkNotNull(deck.release(900f, 300f))
    deck.finish(second)
    check(reversed.to == 1 && deck.settledId == "a")
    deck.beginDrag()
    deck.dragBy(-100f, 300f)
    deck.finish(checkNotNull(deck.cancelDrag()))
    check(deck.settledId == "b" && deck.position == 1f)
    deck.replaceStories(listOf("b", "a", "c"))
    check(deck.position == 0f && deck.settledId == "b")
    deck.replaceStories(listOf("a"))
    deck.beginDrag()
    deck.dragBy(-300f, 300f)
    deck.finish(checkNotNull(deck.release(-900f, 300f)))
    check(deck.position == 0f && deck.settledId == "a")
    deck.replaceStories(emptyList())
    deck.beginDrag()
    check(deck.release(0f, 300f) == null && deck.settledId == null)
    check(FeedDeck(ids, "c").position == 2f)

    val restored = FeedDeck(emptyList(), restoredId = "b")
    check(restored.moveByOne(1) == null)
    restored.replaceStories(ids)
    check(restored.settledId == "b" && restored.position == 1f)
    val button = checkNotNull(restored.moveByOne(1))
    restored.frame(button, .3f)
    check(restored.moveByOne(1) == null && restored.targetId == "c")
    restored.replaceStories(ids.toList())
    check(restored.position == 1.3f && restored.targetId == "c")
    restored.beginDrag()
    val opposite = checkNotNull(restored.release(800f, 300f))
    check(restored.targetId == "b" && opposite.from == 1.3f)
    restored.replaceStories(listOf("c", "b", "a", "d"))
    restored.frame(opposite, .3f)
    restored.finish(button)
    check(restored.settledId == "b" && restored.position == 1f)

    val beforeEmpty = checkNotNull(restored.moveByOne(1))
    restored.replaceStories(emptyList())
    check(restored.settledId == null && restored.targetId == null && restored.position == 0f)
    restored.replaceStories(emptyList())
    restored.replaceStories(listOf("d", "c", "b"))
    restored.frame(beforeEmpty, .5f)
    restored.finish(beforeEmpty)
    check(restored.settledId == "b" && restored.targetId == "b" && restored.position == 2f)
    restored.replaceStories(emptyList())
    restored.replaceStories(listOf("d", "c"))
    check(restored.settledId == "d" && restored.position == 0f)

    val bar = TabPresentation("/")
    val early = checkNotNull(bar.request("/feed"))
    check(bar.selected == "/feed" && bar.committed == "/")
    check(bar.request("/") == null && !bar.present(early))
    val stale = checkNotNull(bar.request("/feed"))
    val newest = checkNotNull(bar.request("/feed"))
    check(!bar.present(stale) && bar.present(newest))
    val interrupted = checkNotNull(bar.request("/podcasts"))
    bar.routeChanged("/article?id=7")
    check(!bar.present(interrupted) && bar.selected == "/article?id=7")
    println("Category indicator, FeedDeck and TabPresentation checks passed")
}
