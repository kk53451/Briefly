package kr.briefly.app

import android.net.Uri
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.*
import java.util.UUID
import org.json.JSONArray
import org.json.JSONObject

@Composable
internal fun NewsReader(
    uri: Uri,
    db: JSONObject,
    stories: Map<String, JSONObject>,
    navigate: (String) -> Unit,
    back: () -> Unit,
) {
    val edition = db.getJSONObject("edition")
    val issues = edition.getJSONArray("issues").objects()
    val path = uri.path
    if (path == "/edition" || path == "/issues") {
        var query by rememberSaveable { mutableStateOf("") }
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            if (path == "/edition") {
                Row {
                    NewsAction("팟캐스트 둘러보기") { navigate("/podcasts") }
                    NewsAction("재생목록") { navigate("/playlist") }
                }
                NewsPhoto(
                    "cover.webp",
                    Modifier.size(180.dp).align(androidx.compose.ui.Alignment.CenterHorizontally),
                )
                Text("10월 24일 · 024회")
                NewsHeading(edition.getString("title"))
                Button(onClick = { navigate("/player?issue=seat&play=1") }) { Text("전체 듣기") }
                Text(edition.getString("audioNotice"))
                NewsAction("이번 회차의 이슈") { navigate("/issues") }
            } else {
                NewsAction("뒤로", back)
                NewsHeading("이번 회차의 이슈")
                OutlinedTextField(query, { query = it }, label = { Text("회차·이슈 검색") })
            }
            issues
                .filter { it.toString().contains(query.trim(), true) }
                .forEach { issue ->
                    val id = issue.getString("id")
                    Row {
                        Column(
                            Modifier.weight(1f)
                                .clickable { navigate("/issues/" + id) }
                                .padding(vertical = 12.dp)
                        ) {
                            Text(issue.getString("short"), fontWeight = FontWeight.SemiBold)
                            Text(issue.getString("summary"))
                        }
                        NewsAction("듣기") { navigate("/player?issue=" + id + "&play=1") }
                    }
                    HorizontalDivider()
                }
        }
        return
    }
    val issue = path?.startsWith("/issues/") == true
    val id = if (path == "/article") "chatgpt" else uri.lastPathSegment.orEmpty()
    val content =
        when {
            issue -> issues.find { it.getString("id") == id }
            path == "/article" ->
                db.getJSONObject(
                    if (uri.getQueryParameter("related") == "1") "relatedArticle" else "article"
                )
            else -> stories[id]
        }
    if (content == null) {
        Column {
            NewsAction("뒤로", back)
            Text("이 기사를 찾을 수 없습니다.")
        }
        return
    }
    val prefs = LocalContext.current.getSharedPreferences("briefly", 0)
    val savedKey = if (issue) "024:" + id else id
    var saved by
        remember(savedKey) {
            mutableStateOf(prefs.getStringSet("saved", emptySet()).orEmpty().contains(savedKey))
        }
    var sources by rememberSaveable(id) { mutableStateOf(false) }
    var noAudio by remember { mutableStateOf(false) }
    var unavailable by remember { mutableStateOf(false) }
    var size by remember { mutableFloatStateOf(prefs.getFloat("fontSize", 16f)) }
    val defaultTitle = !issue && prefs.getBoolean("defaultTitleSize", true)
    val titleSize = if (defaultTitle) 24f else prefs.getFloat("titleSize", 20f)
    val scroll = rememberScrollState()
    LaunchedEffect(uri, scroll.maxValue) {
        if (uri.getQueryParameter("related") == "1" && scroll.maxValue < Int.MAX_VALUE)
            scroll.scrollTo(scroll.maxValue)
    }
    Column {
        Column(
            Modifier.weight(1f).verticalScroll(scroll).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            if (issue) Text("10월 24일 · 이슈 " + (issues.indexOf(content) + 1) + " / " + issues.size)
            else
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center) {
                    NewsPhoto(content.optString("logo", "cnn.png"), Modifier.size(20.dp))
                    Text("  " + content.optString("publisher"), fontWeight = FontWeight.SemiBold)
                }
            if (!issue)
                Text(
                    content.optString("time"),
                    Modifier.fillMaxWidth(),
                    textAlign = TextAlign.Center,
                    fontSize = 14.sp,
                )
            val title = content.getString("title")
            Text(
                if (prefs.getBoolean("uppercase", false)) title.uppercase() else title,
                modifier = Modifier.fillMaxWidth(),
                textAlign = TextAlign.Center,
                fontFamily = FontFamily(Font(R.font.editorial)),
                fontWeight = FontWeight.SemiBold,
                fontSize = titleSize.sp,
                lineHeight =
                    (if (defaultTitle) 32f
                        else
                            titleSize *
                                (if (issue) 1.4f else prefs.getFloat("titleLineSpacing", 1.8f)))
                        .sp,
            )
            val paragraphs =
                (if (issue) listOf(content.getString("summary")) else emptyList()) +
                    content.getJSONArray("paragraphs").strings()
            for ((i, paragraph) in paragraphs.withIndex()) {
                Text(
                    paragraph,
                    fontSize = size.sp,
                    lineHeight = (size * prefs.getFloat("lineSpacing", 1.5f)).sp,
                    fontFamily =
                        if (prefs.getBoolean("serif", false)) FontFamily(Font(R.font.editorial))
                        else null,
                    fontWeight =
                        if (prefs.getBoolean("bold", false)) FontWeight.Bold else FontWeight.Normal,
                    textAlign =
                        when (prefs.getString("align", "left")) {
                            "right" -> TextAlign.Right
                            "justify" -> TextAlign.Justify
                            else -> TextAlign.Left
                        },
                )
                if (i == 0) {
                    NewsPhoto(
                        if (issue) id + ".webp" else content.getString("image"),
                        Modifier.fillMaxWidth().height(217.dp),
                    )
                    if (content.has("caption")) Text(content.getString("caption"), fontSize = 12.sp)
                }
            }
            if (issue) {
                Button(onClick = { navigate("/player?issue=" + id + "&play=1") }) {
                    Text("이 구간 듣기")
                }
                NewsAction(if (sources) "출처 접기" else "출처 보기") { sources = !sources }
                if (sources) Text("이 회차는 편집 예시입니다. 아래 항목은 원문 기사 링크가 아닌 작성 메모입니다.")
                if (sources)
                    content.getJSONArray("sources").objects().forEach {
                        Text(it.getString("title"))
                    }
                issues
                    .filter { it != content }
                    .forEach { next ->
                        NewsAction(next.getString("short")) {
                            navigate("/issues/" + next.getString("id"))
                        }
                    }
            }
            if (id == "chatgpt") {
                NewsHeading("관련 기사")
                db.getJSONArray("related").objects().forEach { item ->
                    Row(
                        Modifier.fillMaxWidth()
                            .clickable {
                                if (item.isNull("href")) unavailable = true
                                else navigate(item.getString("href"))
                            }
                            .padding(12.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Text(
                            item.getString("title"),
                            Modifier.weight(1f),
                            fontWeight = FontWeight.SemiBold,
                        )
                        NewsPhoto(item.getString("image"), Modifier.size(72.dp))
                    }
                }
            }
        }
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = back) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "이전 화면") }
            Spacer(Modifier.weight(1f))
            Row(
                Modifier.border(
                        1.dp,
                        MaterialTheme.colorScheme.outlineVariant,
                        RoundedCornerShape(20.dp),
                    )
                    .clickable { navigate("/comments?issue=" + id) }
                    .padding(horizontal = 10.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                NewsGlyph("댓글")
                Text(if (issue) "댓글" else "125", fontSize = 14.sp)
            }
            IconButton(
                onClick = {
                    when {
                        issue -> navigate("/player?issue=" + id + "&play=1")
                        id == "chatgpt" -> navigate("/article-player")
                        else -> noAudio = true
                    }
                }
            ) {
                NewsGlyph("기사 듣기")
            }
            if (issue)
                NewsAction("글자 크기 변경") {
                    size =
                        when (size) {
                            16f -> 19f
                            19f -> 22f
                            else -> 16f
                        }
                    prefs.edit().putFloat("fontSize", size).apply()
                }
            IconButton(onClick = { navigate("/reading-settings") }) {
                Text("Aa", fontFamily = FontFamily(Font(R.font.editorial)), fontSize = 20.sp)
            }
            IconButton(
                onClick = {
                    val updated = prefs.getStringSet("saved", emptySet()).orEmpty().toMutableSet()
                    if (saved) updated.remove(savedKey) else updated.add(savedKey)
                    prefs.edit().putStringSet("saved", updated).apply()
                    saved = !saved
                }
            ) {
                NewsGlyph(if (saved) "기사 저장 해제" else "기사 저장")
            }
        }
    }
    if (noAudio || unavailable)
        AlertDialog(
            onDismissRequest = {
                noAudio = false
                unavailable = false
            },
            text = {
                Text(if (noAudio) "이 기사의 오디오가 아직 연결되어 있지 않습니다." else "이 기사의 본문은 아직 제공되지 않습니다.")
            },
            confirmButton = {
                NewsAction("확인") {
                    noAudio = false
                    unavailable = false
                }
            },
        )
}

@Composable
internal fun NewsComments(uri: Uri, db: JSONObject, back: () -> Unit) {
    val issue = uri.getQueryParameter("issue")?.takeUnless { it == "seat" } ?: "chatgpt"
    val prefs = LocalContext.current.getSharedPreferences("briefly", 0)
    val key = "comments:" + issue
    var serialized by
        remember(key) {
            mutableStateOf(
                prefs.getString(key, null)
                    ?: JSONArray(
                            db.getJSONArray("comments").objects().filter {
                                it.getString("issueId") == issue
                            }
                        )
                        .toString()
            )
        }
    val entries = remember(serialized) { JSONArray(serialized).objects() }
    var reply by rememberSaveable(issue) { mutableStateOf(uri.getQueryParameter("reply")) }
    val focus = remember { FocusRequester() }
    val keyboard = LocalSoftwareKeyboardController.current
    val focusManager = LocalFocusManager.current
    LaunchedEffect(reply) {
        if (reply != null) {
            focus.requestFocus()
            withFrameNanos {}
            keyboard?.show()
        }
    }
    var draft by rememberSaveable(issue) { mutableStateOf("") }
    var posted by rememberSaveable(issue) { mutableStateOf(false) }
    var reactionError by remember { mutableStateOf(false) }
    fun save(rows: List<JSONObject>) {
        serialized = JSONArray(rows).toString()
        prefs.edit().putString(key, serialized).apply()
    }
    val ordered =
        remember(entries) {
            buildList<Pair<JSONObject, Int>> {
                fun addThread(parent: String, depth: Int) {
                    entries
                        .filter { it.optString("parentId") == parent }
                        .forEach {
                            add(it to depth)
                            addThread(it.getString("id"), depth + 1)
                        }
                }
                addThread("", 0)
            }
        }
    Column(Modifier.padding(horizontal = 16.dp)) {
        IconButton(onClick = back) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "이전 화면") }
        NewsHeading("댓글")
        LazyColumn(Modifier.weight(1f)) {
            if (ordered.isEmpty()) item { Text("첫 댓글을 남겨보세요.") }
            items(ordered, key = { it.first.getString("id") }) { (item, depth) ->
                val id = item.getString("id")
                Column(Modifier.padding(start = (depth.coerceAtMost(3) * 16).dp, top = 12.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        val avatar =
                            when (item.optString("avatar")) {
                                "jorge" -> "memoji-thinking.png"
                                "milke" -> "memoji-facepalm.png"
                                else -> "memoji-shushing.webp"
                            }
                        NewsPhoto(avatar, Modifier.size(36.dp))
                        Text(item.getString("author"), fontWeight = FontWeight.SemiBold)
                    }
                    Text(
                        if (item.optBoolean("local")) "내 기기 · 방금"
                        else "로스앤젤레스 · " + item.optInt("minutes") + "분 전",
                        fontSize = 12.sp,
                    )
                    Text(item.getString("body"), modifier = Modifier.padding(vertical = 8.dp))
                    Row {
                        NewsAction("비공감") { reactionError = true }
                        val liked = item.optBoolean("liked")
                        NewsAction((if (liked) "♥ " else "♡ ") + item.optInt("likes")) {
                            val updated =
                                JSONObject(item.toString())
                                    .put("liked", !liked)
                                    .put(
                                        "likes",
                                        (item.optInt("likes") + if (liked) -1 else 1).coerceAtLeast(
                                            0
                                        ),
                                    )
                            save(entries.map { if (it === item) updated else it })
                        }
                        NewsAction("답글") { reply = id }
                    }
                }
            }
        }
        if (reactionError)
            AlertDialog(
                onDismissRequest = { reactionError = false },
                text = { Text("반응 서버가 연결되어 있지 않습니다.") },
                confirmButton = { NewsAction("확인") { reactionError = false } },
            )
        if (posted) Text("이 기기에만 저장했습니다. 서버에 게시되지 않았습니다.", fontSize = 12.sp)
        if (reply != null) NewsAction("답글 취소") { reply = null }
        Row {
            OutlinedTextField(
                draft,
                {
                    draft = it.take(1000)
                    posted = false
                },
                modifier = Modifier.weight(1f).focusRequester(focus),
                shape = RoundedCornerShape(24.dp),
                singleLine = true,
                placeholder = { Text(if (reply == null) "댓글을 남겨보세요.." else "답글 쓰기") },
            )
            TextButton(
                enabled = draft.isNotBlank(),
                onClick = {
                    val entry =
                        JSONObject()
                            .put("id", UUID.randomUUID().toString())
                            .put("author", prefs.getString("profileName", "나"))
                            .put("body", draft.trim())
                            .put("issueId", issue)
                            .put("local", true)
                            .put("parentId", reply)
                    save(entries + entry)
                    draft = ""
                    reply = null
                    focusManager.clearFocus()
                    posted = true
                },
            ) {
                Text("등록")
            }
        }
    }
}

@Composable
private fun NewsGlyph(label: String) {
    val color = MaterialTheme.colorScheme.onSurface
    Canvas(Modifier.size(20.dp).semantics { contentDescription = label }) {
        val unit = size.width / 24f
        val stroke = Stroke(1.5f * unit)
        when (label) {
            "기사 듣기" -> {
                drawArc(
                    color,
                    180f,
                    180f,
                    false,
                    Offset(3 * unit, 3 * unit),
                    Size(18 * unit, 18 * unit),
                    style = stroke,
                )
                drawRoundRect(
                    color,
                    Offset(3 * unit, 12 * unit),
                    Size(4 * unit, 8 * unit),
                    style = stroke,
                )
                drawRoundRect(
                    color,
                    Offset(17 * unit, 12 * unit),
                    Size(4 * unit, 8 * unit),
                    style = stroke,
                )
            }
            "댓글" -> {
                val path =
                    Path().apply {
                        moveTo(3 * unit, 4 * unit)
                        lineTo(21 * unit, 4 * unit)
                        lineTo(21 * unit, 16 * unit)
                        lineTo(12 * unit, 16 * unit)
                        lineTo(7 * unit, 21 * unit)
                        lineTo(7 * unit, 16 * unit)
                        lineTo(3 * unit, 16 * unit)
                        close()
                    }
                drawPath(path, color, style = stroke)
            }
            else -> {
                val path =
                    Path().apply {
                        moveTo(5 * unit, 3 * unit)
                        lineTo(19 * unit, 3 * unit)
                        lineTo(19 * unit, 21 * unit)
                        lineTo(12 * unit, 16 * unit)
                        lineTo(5 * unit, 21 * unit)
                        close()
                    }
                if (label.endsWith("해제")) drawPath(path, color)
                else drawPath(path, color, style = stroke)
            }
        }
    }
}
