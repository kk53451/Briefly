package kr.briefly.app

import android.content.SharedPreferences
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.*
import androidx.compose.foundation.shape.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.semantics.*
import androidx.compose.ui.unit.*
import kotlin.math.roundToInt

@Composable
internal fun AccountSwitch(checked: Boolean, label: String, active: Color, toggle: () -> Unit) {
    val x by animateDpAsState(if (checked) 20.dp else 0.dp, tween(180), label = "switch")
    Box(
        Modifier.size(44.dp)
            .toggleable(checked, role = Role.Switch) { toggle() }
            .semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) {
        Box(
            Modifier.size(44.dp, 24.dp)
                .background(if (checked) active else Color(0xff434343), CircleShape)
                .padding(4.dp)
        ) {
            Spacer(
                Modifier.offset(x = x)
                    .size(16.dp)
                    .background(if (checked) Color(0xff597ef7) else Color.Gray, CircleShape)
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun AccountReading(prefs: SharedPreferences, state: Map<String, *>, back: () -> Unit) {
    val dark = MaterialTheme.colorScheme.background.luminance() < .5f
    val panel = if (dark) Color(0xff242424) else MaterialTheme.colorScheme.surface
    val group = if (dark) Color(0xff2b2b2b) else MaterialTheme.colorScheme.surfaceVariant
    val chip = if (dark) Color(0xff434343) else Color.LightGray
    ModalBottomSheet(
        onDismissRequest = back,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        dragHandle = null,
        containerColor = panel,
        shape = RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp),
    ) {
        Column(
            Modifier.fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            for (title in listOf(false, true)) {
                Column(
                    Modifier.clip(RoundedCornerShape(16.dp)),
                    verticalArrangement = Arrangement.spacedBy(1.dp),
                ) {
                    val row =
                        Modifier.fillMaxWidth()
                            .height(48.dp)
                            .background(group)
                            .padding(horizontal = 12.dp)
                    if (!title) {
                        var menu by remember { mutableStateOf(false) }
                        Box {
                            Row(
                                row.clickable { menu = true },
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text("글꼴", Modifier.weight(1f))
                                Text(
                                    if (state["serif"] == true) "Noto Serif KR  ⌄"
                                    else "Pretendard  ⌄"
                                )
                            }
                            DropdownMenu(menu, { menu = false }) {
                                for ((name, serif) in
                                    listOf("Pretendard" to false, "Noto Serif KR" to true)) {
                                    DropdownMenuItem(
                                        text = { Text(name) },
                                        onClick = {
                                            prefs.edit().putBoolean("serif", serif).apply()
                                            menu = false
                                        },
                                    )
                                }
                            }
                        }
                    }
                    val default = if (title) "defaultTitleSize" else "defaultBodySize"
                    val keySize = if (title) "titleSize" else "fontSize"
                    val initial = if (title) 20f else 16f
                    val defaultLabel = if (title) "기본 제목 크기 사용" else "기본 글자 크기 사용"
                    Row(row, verticalAlignment = Alignment.CenterVertically) {
                        Text(defaultLabel, Modifier.weight(1f))
                        val on = state[default] != false
                        AccountSwitch(on, defaultLabel, chip) {
                            prefs
                                .edit()
                                .apply {
                                    putBoolean(default, !on)
                                    if (!on) putFloat(keySize, initial)
                                }
                                .apply()
                        }
                    }
                    for (spacing in listOf(false, true)) {
                        val key =
                            if (!spacing) keySize
                            else if (title) "titleLineSpacing" else "lineSpacing"
                        val label =
                            if (spacing && title) "제목 간격"
                            else if (spacing) "줄 간격" else if (title) "제목 크기" else "본문 크기"
                        val value =
                            state[key] as? Float
                                ?: if (!spacing) initial else if (title) 1.8f else 1.5f
                        val range =
                            if (spacing && title) 1f..2.5f
                            else if (spacing) 1f..3f else if (title) 12f..40f else 8f..32f
                        Row(row, verticalAlignment = Alignment.CenterVertically) {
                            Text(label, Modifier.width(72.dp))
                            Slider(
                                value,
                                { raw ->
                                    val v =
                                        if (spacing) (raw * 10f).roundToInt() / 10f
                                        else raw.roundToInt().toFloat()
                                    prefs
                                        .edit()
                                        .apply {
                                            putFloat(key, v)
                                            if (!spacing) putBoolean(default, false)
                                        }
                                        .apply()
                                },
                                Modifier.weight(1f).padding(horizontal = 16.dp).semantics {
                                    contentDescription = label
                                },
                                valueRange = range,
                                thumb = {
                                    Spacer(
                                        Modifier.size(12.dp)
                                            .background(
                                                MaterialTheme.colorScheme.onSurface,
                                                CircleShape,
                                            )
                                    )
                                },
                                track = { slider ->
                                    val f =
                                        (slider.value - range.start) /
                                            (range.endInclusive - range.start)
                                    Box(
                                        Modifier.fillMaxWidth()
                                            .height(4.dp)
                                            .background(chip, CircleShape)
                                    ) {
                                        Spacer(
                                            Modifier.fillMaxWidth(f.coerceIn(0f, 1f))
                                                .height(4.dp)
                                                .background(Color(0xff597ef7), CircleShape)
                                        )
                                    }
                                },
                            )
                            Box(
                                Modifier.size(44.dp, 24.dp).background(chip, CircleShape),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    if (value % 1f == 0f) value.toInt().toString()
                                    else value.toString(),
                                    fontSize = 12.sp,
                                )
                            }
                        }
                    }
                    if (title)
                        Row(
                            row,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            for (options in
                                listOf(
                                    listOf("굵게" to "B"),
                                    listOf("대소문자 유지" to "Abc", "대문자" to "ABC"),
                                    listOf("왼쪽 정렬" to "", "오른쪽 정렬" to ""),
                                )) {
                                Row(Modifier.clip(CircleShape).background(chip)) {
                                    for ((label, glyph) in options) {
                                        val right = state["align"] == "right"
                                        val upper = state["uppercase"] == true
                                        val active =
                                            when (label) {
                                                "굵게" -> state["bold"] == true
                                                "대문자" -> upper
                                                "대소문자 유지" -> !upper
                                                "오른쪽 정렬" -> right
                                                else -> !right
                                            }
                                        Box(
                                            Modifier.size(45.dp, 32.dp)
                                                .background(
                                                    if (active) MaterialTheme.colorScheme.onSurface
                                                    else chip
                                                )
                                                .selectable(active, role = Role.Button) {
                                                    prefs
                                                        .edit()
                                                        .apply {
                                                            when (label) {
                                                                "굵게" -> putBoolean("bold", !active)
                                                                "대문자",
                                                                "대소문자 유지" ->
                                                                    putBoolean(
                                                                        "uppercase",
                                                                        label == "대문자",
                                                                    )
                                                                else ->
                                                                    putString(
                                                                        "align",
                                                                        if (label == "오른쪽 정렬")
                                                                            "right"
                                                                        else "left",
                                                                    )
                                                            }
                                                        }
                                                        .apply()
                                                }
                                                .semantics { contentDescription = label },
                                            contentAlignment = Alignment.Center,
                                        ) {
                                            val ink =
                                                if (active) MaterialTheme.colorScheme.surface
                                                else MaterialTheme.colorScheme.onSurface
                                            if (glyph.isNotEmpty())
                                                Text(glyph, fontSize = 14.sp, color = ink)
                                            else
                                                Column(
                                                    horizontalAlignment =
                                                        if (label == "왼쪽 정렬") Alignment.Start
                                                        else Alignment.End,
                                                    verticalArrangement = Arrangement.spacedBy(2.dp),
                                                ) {
                                                    for (w in listOf(16, 11, 16, 11, 6)) Spacer(
                                                        Modifier.size(w.dp, 1.dp).background(ink)
                                                    )
                                                }
                                        }
                                    }
                                }
                            }
                        }
                }
            }
        }
    }
}
