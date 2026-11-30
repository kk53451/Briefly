package kr.briefly.app

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import org.json.JSONObject

@Composable
internal fun AudioMotionPreview(navigate: (String) -> Unit, back: () -> Unit) {
    var previewRoute by rememberSaveable { mutableStateOf("/edition") }
    val expanded = previewRoute.startsWith("/player")
    val collapse = { previewRoute = "/edition" }
    BackHandler(enabled = expanded, onBack = collapse)
    val assets = LocalContext.current.assets
    val issue = remember {
        JSONObject(assets.open("audio/edition.json").bufferedReader().use { it.readText() })
            .getJSONArray("issues")
            .getJSONObject(0)
    }
    AudioFrame(
        previewRoute,
        { if (it.startsWith("/player")) previewRoute = it else navigate(it) },
        collapse,
        preview = true,
    ) {
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp),
        ) {
            TextButton(onClick = back) { Text("뒤로") }
            Text("읽기와 듣기 사이", style = MaterialTheme.typography.labelLarge)
            Text(issue.getString("title"), style = MaterialTheme.typography.headlineMedium)
            Text(issue.getString("summary"))
            Text("아래 플레이어를 펼치거나, 손잡이를 위로 끌어 보세요. 움직이는 중에도 다시 잡을 수 있어요.")
            Button(onClick = { previewRoute = "/player?issue=seat&play=1" }) {
                Text("시안에서 이 구간 듣기")
            }
            val paragraphs = issue.getJSONArray("paragraphs")
            for (i in 0 until paragraphs.length()) Text(paragraphs.getString(i))
        }
    }
}
