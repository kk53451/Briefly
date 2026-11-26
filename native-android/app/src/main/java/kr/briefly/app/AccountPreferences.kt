package kr.briefly.app

import android.content.SharedPreferences
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.detectDragGesturesAfterLongPress
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.input.*
import androidx.compose.ui.unit.*
import kotlin.math.roundToInt
import kotlinx.coroutines.delay

internal fun Modifier.semanticsBack() = semantics { contentDescription = "뒤로" }

@Composable
internal fun AccountPreferences(
    route: String,
    prefs: SharedPreferences,
    state: Map<String, *>,
    navigate: (String) -> Unit,
    back: () -> Unit,
) {
    var message by rememberSaveable(route) { mutableStateOf("") }
    val order = (state["topicOrder"] as? String)?.split(",") ?: accountTopics.map { it.id }
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        when (route) {
            "/notifications" -> {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.weight(1f)) { AccountHeader("활동", back) }
                    Text("모두 읽기", color = MaterialTheme.colorScheme.onSurface.copy(alpha = .4f))
                }
                Box(Modifier.fillMaxWidth().height(480.dp), contentAlignment = Alignment.Center) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        val dark = MaterialTheme.colorScheme.background.luminance() < .5f
                        AccountImage(
                            if (dark) "notificationsDark.png" else "notificationsLight.png",
                            Modifier.size(236.dp, 230.dp),
                        )
                        Spacer(Modifier.height(28.dp))
                        Text("아직 알림이 없습니다")
                        OutlinedButton({ navigate("/notification-settings") }) { Text("알림 관리") }
                    }
                }
            }
            "/notification-settings",
            "/topics" -> {
                val topics = route == "/topics"
                AccountHeader(if (topics) "편집" else "", back)
                if (!topics) Text("알림", fontFamily = accountEditorial, fontSize = 32.sp)
                Text(if (topics) "주제" else "소식을 받을 언론사를 선택하세요")
                val key = if (topics) "selectedTopics" else "notifications"
                val selected =
                    state[key] as? Set<*>
                        ?: if (topics) defaultTopics
                        else setOf("cbs", "nyt", "guardian", "cnn", "post")
                val choices =
                    if (topics) order.mapNotNull { id -> accountTopics.find { it.id == id } }
                    else accountPublishers
                choices.forEachIndexed { i, item ->
                    val move: (Int) -> Boolean = { dest ->
                        if (dest in order.indices && dest != i) {
                            val moved = order.toMutableList()
                            moved.add(dest, moved.removeAt(i))
                            prefs.edit().putString("topicOrder", moved.joinToString(",")).apply()
                            true
                        } else false
                    }
                    Row(
                        Modifier.fillMaxWidth()
                            .height(if (topics) 48.dp else 56.dp)
                            .background(
                                if (
                                    !topics &&
                                        MaterialTheme.colorScheme.background.luminance() < .5f
                                )
                                    Color.Black
                                else MaterialTheme.colorScheme.surfaceVariant,
                                RoundedCornerShape(12.dp),
                            )
                            .padding(horizontal = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        AccountImage(
                            item.file,
                            Modifier.size(if (topics) 24.dp else 32.dp)
                                .clip(if (topics) RoundedCornerShape(0.dp) else CircleShape),
                        )
                        Text(item.name, Modifier.weight(1f).padding(start = 10.dp))
                        val checked = item.id in selected
                        val toggle = {
                            val ids = selected.filterIsInstance<String>().toMutableSet()
                            if (!ids.add(item.id)) ids.remove(item.id)
                            prefs.edit().putStringSet(key, ids).apply()
                        }
                        val label = item.name + if (topics) " 표시" else " 알림"
                        if (topics) {
                            Box(
                                Modifier.size(48.dp, 44.dp)
                                    .toggleable(checked, role = Role.Switch) { toggle() }
                                    .semantics { contentDescription = label },
                                contentAlignment = Alignment.Center,
                            ) {
                                AccountImage(
                                    if (checked) "eye.png" else "eyeClosed.png",
                                    Modifier.size(24.dp),
                                    MaterialTheme.colorScheme.onSurface,
                                )
                            }
                        } else AccountSwitch(checked, label, Color(0xff061178), toggle)
                        if (topics)
                            Box(
                                Modifier.size(24.dp, 44.dp)
                                    .semantics {
                                        contentDescription = item.name + " 순서"
                                        customActions =
                                            listOf(
                                                CustomAccessibilityAction("위로") { move(i - 1) },
                                                CustomAccessibilityAction("아래로") { move(i + 1) },
                                            )
                                    }
                                    .pointerInput(order, item.id) {
                                        var dy = 0f
                                        detectDragGesturesAfterLongPress(
                                            onDragStart = { dy = 0f },
                                            onDragEnd = {
                                                move(
                                                    (i + (dy / 56.dp.toPx()).roundToInt()).coerceIn(
                                                        order.indices
                                                    )
                                                )
                                            },
                                        ) { change, delta ->
                                            change.consume()
                                            dy += delta.y
                                        }
                                    },
                                contentAlignment = Alignment.Center,
                            ) {
                                AccountImage(
                                    "drag.png",
                                    Modifier.size(24.dp),
                                    MaterialTheme.colorScheme.onSurface,
                                )
                            }
                    }
                }
            }
            else -> {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Column {
                        Text("좋은 아침이에요", fontSize = 20.sp)
                        Text("2월 28일 화요일", fontSize = 14.sp)
                    }
                    Text("36°C  ⛅")
                }
                Row(
                    Modifier.fillMaxWidth()
                        .clickable { message = "시안에 표시된 프로필입니다. 실제 계정은 연결되어 있지 않습니다." }
                        .padding(vertical = 20.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    AccountImage("memoji-shushing.webp", Modifier.size(64.dp))
                    Column {
                        Text("Trung", fontSize = 20.sp)
                        Text("info.trungluu@gmail.com")
                    }
                }
                Text("일반")
                AccountAction("저장한 세션") {
                    val saved = state["saved"] as? Set<*> ?: emptySet<String>()
                    val target =
                        when {
                            "chatgpt" in saved -> "/article"
                            "bitcoin" in saved -> "/stories/bitcoin"
                            else ->
                                saved
                                    .filterIsInstance<String>()
                                    .firstOrNull { ":" in it }
                                    ?.let { "/issues/" + it.substringAfter(":") }
                        }
                    if (target != null) navigate(target) else message = "저장한 세션이 없습니다."
                }
                AccountAction("활동") { navigate("/notifications") }
                Text("화면 모드")
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    listOf("light" to "라이트", "dark" to "다크", "system" to "시스템").forEach {
                        (mode, label) ->
                        FilterChip(
                            selected = (state["mode"] ?: "dark") == mode,
                            onClick = { prefs.edit().putString("mode", mode).apply() },
                            label = { Text(label) },
                        )
                    }
                }
                Text("설정")
                AccountAction("이용 방법") { navigate("/welcome") }
                AccountAction("문의하기") { message = "문의 서비스가 아직 연결되지 않았습니다." }
                AccountAction("개인정보 및 안전") {
                    message = "현재 선택한 주제와 읽기 설정은 이 기기에 저장됩니다. 실제 계정·인증·푸시 서비스는 연결되어 있지 않습니다."
                }
            }
        }
    }
    AccountMessage(message) { message = "" }
}

@Composable
private fun AccountAction(label: String, click: () -> Unit) {
    Row(
        Modifier.fillMaxWidth()
            .height(56.dp)
            .background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(12.dp))
            .clickable(onClick = click)
            .padding(horizontal = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, Modifier.weight(1f))
        Text("›")
    }
}

@Composable
private fun AccountMessage(value: String, close: () -> Unit) {
    if (value.isNotEmpty() && !LocalTabInteractive.current) SideEffect(close)
    else if (value.isNotEmpty())
        AlertDialog(
            onDismissRequest = close,
            text = { Text(value) },
            confirmButton = { TextButton(close) { Text("확인") } },
        )
}

@Composable
internal fun AccountSignIn(preview: String?, navigate: (String) -> Unit) {
    var email by rememberSaveable { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var message by remember { mutableStateOf("") }
    var phase by
        rememberSaveable(preview) { mutableIntStateOf(if (preview == "complete") 2 else 0) }
    val unavailable = "인증 서비스가 연결되어 있지 않아 로그인할 수 없습니다. 입력한 정보는 저장하거나 전송하지 않았습니다."
    val next by rememberUpdatedState(navigate)
    LaunchedEffect(phase) {
        if (preview == "motion" && phase > 0) {
            delay(1100)
            if (phase == 1) phase = 2 else next("/")
        }
    }
    Column(
        Modifier.fillMaxSize()
            .verticalScroll(rememberScrollState())
            .imePadding()
            .padding(horizontal = 20.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Spacer(Modifier.height(44.dp))
        Text("안녕하세요!", fontSize = 32.sp, fontFamily = accountEditorial)
        Text("뉴스 계정으로 로그인하세요.")
        Spacer(Modifier.height(42.dp))
        for (provider in listOf("Facebook", "Apple", "Google")) {
            val background =
                when (provider) {
                    "Facebook" -> Color(0xff597ef7)
                    "Apple" -> Color.White
                    else -> MaterialTheme.colorScheme.surfaceVariant
                }
            OutlinedButton(
                { message = unavailable },
                Modifier.fillMaxWidth().height(48.dp),
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.outlinedButtonColors(containerColor = background),
            ) {
                AccountImage(provider.lowercase() + "Logo.png", Modifier.size(24.dp))
                Spacer(Modifier.width(8.dp))
                Text(
                    provider + "로 계속",
                    color = if (background.luminance() > .45f) Color.Black else Color.White,
                )
            }
        }
        Text("또는", Modifier.align(Alignment.CenterHorizontally))
        for (secret in listOf(false, true)) {
            val label = if (secret) "비밀번호" else "이메일"
            val value = if (secret) password else email
            val shape = RoundedCornerShape(12.dp)
            BasicTextField(
                value,
                { if (secret) password = it else email = it },
                Modifier.fillMaxWidth()
                    .height(48.dp)
                    .background(MaterialTheme.colorScheme.surfaceVariant, shape)
                    .border(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = .5f), shape)
                    .semantics { contentDescription = label },
                singleLine = true,
                textStyle =
                    MaterialTheme.typography.bodyLarge.copy(
                        color = MaterialTheme.colorScheme.onSurface
                    ),
                cursorBrush = SolidColor(MaterialTheme.colorScheme.onSurface),
                keyboardOptions =
                    KeyboardOptions(
                        keyboardType = if (secret) KeyboardType.Password else KeyboardType.Email
                    ),
                visualTransformation =
                    if (secret) PasswordVisualTransformation() else VisualTransformation.None,
                decorationBox = { input ->
                    Box(
                        Modifier.fillMaxSize().padding(horizontal = 12.dp),
                        contentAlignment = Alignment.CenterStart,
                    ) {
                        if (value.isEmpty())
                            Text(label, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        input()
                    }
                },
            )
        }
        val press = remember { Animatable(1f) }
        LaunchedEffect(phase) {
            if (phase == 2) {
                delay(600)
                press.animateTo(.9f, tween(120))
                press.animateTo(1f, spring(dampingRatio = .9f, stiffness = 360f))
            }
        }
        BoxWithConstraints(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
            val buttonWidth by
                animateDpAsState(if (phase == 2) 48.dp else maxWidth, tween(320), label = "로그인 완료")
            Button(
                {
                    if (preview == "motion") phase = 1
                    else
                        message =
                            when {
                                !android.util.Patterns.EMAIL_ADDRESS.matcher(email.trim())
                                    .matches() -> "이메일 주소를 확인해 주세요."
                                password.isEmpty() -> "비밀번호를 입력해 주세요."
                                else -> unavailable
                            }
                },
                Modifier.width(buttonWidth).height(48.dp).graphicsLayer {
                    scaleX = press.value
                    scaleY = press.value
                },
                enabled = phase == 0,
                shape = if (phase == 2) CircleShape else RoundedCornerShape(12.dp),
                contentPadding = PaddingValues(0.dp),
            ) {
                when (phase) {
                    1 -> {
                        CircularProgressIndicator(Modifier.size(20.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("로그인 중")
                    }
                    2 -> AccountCompletion(48.dp)
                    else -> Text("로그인")
                }
            }
        }
        TextButton(
            { message = "비밀번호 재설정 서비스가 아직 연결되지 않았습니다." },
            Modifier.align(Alignment.CenterHorizontally),
        ) {
            Text("비밀번호 찾기")
        }
        TextButton(
            { message = "회원가입 서비스가 아직 연결되지 않았습니다." },
            Modifier.align(Alignment.CenterHorizontally),
        ) {
            Text("아직 계정이 없으신가요?  회원가입")
        }
    }
    AccountMessage(message) { message = "" }
}
