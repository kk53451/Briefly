package kr.briefly.qa;

import android.accessibilityservice.AccessibilityServiceInfo;
import android.app.Activity;
import android.app.Instrumentation;
import android.app.UiAutomation;
import android.graphics.Rect;
import android.os.Bundle;
import android.os.ParcelFileDescriptor;
import android.os.SystemClock;
import android.view.InputDevice;
import android.view.MotionEvent;
import android.view.accessibility.AccessibilityNodeInfo;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/** On-device input timing for the Note9 comparison. The app under measurement owns no test files. */
public final class AsyncBurst extends Instrumentation {
    private static final String APP = "com.briefly.preview";
    private static final String[] TABS = {"홈", "피드", "팟캐스트", "프로필"};
    private static final String[][] MARKERS = {
        {"세계", "최신"}, {"팔로잉"}, {"추천 프로그램", "프로그램, 에피소드 등", "24시간 라디오"},
        {"화면 모드", "활동", "이용 방법"}
    };
    private static final int HOLD_MS = 35;
    private static final int CADENCE_MS = 120;
    private static final int TRIALS = 8;
    private Bundle args;
    private UiAutomation ui;

    @Override public void onCreate(Bundle arguments) {
        super.onCreate(arguments);
        args = arguments;
        start();
    }

    @Override public void onStart() {
        Bundle result = new Bundle();
        try {
            runBursts();
            result.putString("stream", "PASS\n");
            finish(Activity.RESULT_OK, result);
        } catch (Exception e) {
            result.putString("stream", "FAIL " + e + "\n");
            finish(Activity.RESULT_CANCELED, result);
        }
    }

    private void runBursts() throws IOException {
        String phase = args.getString("phase", "run");
        int routes = Integer.parseInt(args.getString("routes", "4"));
        if (!phase.matches("[a-zA-Z0-9_-]+") || (routes != 2 && routes != 4)
                || Integer.parseInt(args.getString("cadence", "120")) != CADENCE_MS
                || Integer.parseInt(args.getString("trials", "8")) != TRIALS) {
            throw new IllegalArgumentException("Expected a phase label, 2 or 4 routes, 120ms and 8 trials");
        }
        File output = getTargetContext().getExternalFilesDir(null);
        if (output == null) throw new IOException("Probe output directory unavailable");
        ui = getUiAutomation();
        AccessibilityServiceInfo info = ui.getServiceInfo();
        info.flags |= AccessibilityServiceInfo.FLAG_INCLUDE_NOT_IMPORTANT_VIEWS;
        ui.setServiceInfo(info);

        Rect screen = awaitBrieflyWindow();
        Rect[] tabs = new Rect[routes];
        for (int i = 0; i < routes; i++) {
            // A heading can share a tab's text. Use that tab's column near the bottom of the window.
            Rect slot = new Rect(screen.left + screen.width() * i / 4, screen.bottom - screen.height() / 4,
                    screen.left + screen.width() * (i + 1) / 4, screen.bottom);
            tabs[i] = awaitLabel(new String[]{TABS[i]}, slot, 1500);
        }
        Rect body = new Rect(screen.left, screen.top, screen.right, tabs[0].top);
        if (routes == 4) {
            awaitLabel(MARKERS[0], body, 1500);
            for (int i = 1; i <= routes; i++) {
                int page = i % routes;
                tap(tabs[page]);
                awaitLabel(MARKERS[page], body, 2500);
                SystemClock.sleep(900);
            }
        }

        for (int trial = 0; trial < TRIALS; trial++) {
            tap(tabs[0]);
            SystemClock.sleep(700);
            awaitLabel(MARKERS[0], body, 800);
            String base = "async-" + phase + "-" + routes + "-" + trial;
            gfx("reset", new File("/dev/null"));
            int taps = 5 + trial % routes;
            long[] starts = new long[taps];
            long[] lengths = new long[taps];
            long start = SystemClock.uptimeMillis();
            for (int i = 0; i < taps; i++) {
                sleepUntil(start + (long) i * CADENCE_MS);
                starts[i] = SystemClock.uptimeMillis() - start;
                lengths[i] = tap(tabs[(i + 1) % routes]);
            }
            SystemClock.sleep(450);
            gfx("framestats", new File(output, base + "-hwui.txt"));
            int end = taps % routes;
            boolean correct = findBefore(MARKERS[end], body, 850) != null;
            String line = "BURST trial=" + trial + " taps=" + taps + " expected=" + end
                    + " correct=" + correct + " starts_ms=" + Arrays.toString(starts)
                    + " click_ms=" + Arrays.toString(lengths);
            try (OutputStream out = new FileOutputStream(new File(output, base + "-result.txt"))) {
                out.write((line + "\n").getBytes(StandardCharsets.UTF_8));
            }
            Bundle status = new Bundle();
            status.putString("stream", line + "\n");
            sendStatus(0, status);
            if (!correct) throw new IllegalStateException("Missing destination body for " + base + ": " + TABS[end]);
        }
    }

    private Rect awaitBrieflyWindow() {
        // On Android 10 the accessibility service may attach before its active window is available.
        long deadline = SystemClock.uptimeMillis() + 5000;
        Rect bounds = new Rect();
        do {
            AccessibilityNodeInfo root = ui.getRootInActiveWindow();
            if (root != null) {
                try {
                    if (APP.contentEquals(String.valueOf(root.getPackageName()))) {
                        root.getBoundsInScreen(bounds);
                        if (!bounds.isEmpty()) return bounds;
                    }
                } finally {
                    root.recycle();
                }
            }
            SystemClock.sleep(50);
        } while (SystemClock.uptimeMillis() < deadline);
        throw new IllegalStateException("Briefly foreground window unavailable after 5s; unlock the phone and open Home");
    }

    private Rect awaitLabel(String[] labels, Rect area, long timeoutMs) {
        Rect found = findBefore(labels, area, timeoutMs);
        if (found == null) throw new IllegalStateException("Missing on-screen Briefly label " + Arrays.toString(labels));
        return found;
    }

    private Rect findBefore(String[] labels, Rect area, long timeoutMs) {
        long end = SystemClock.uptimeMillis() + timeoutMs;
        do {
            AccessibilityNodeInfo root = ui.getRootInActiveWindow();
            if (root != null) {
                try {
                    Rect found = find(root, labels, area);
                    if (found != null) return found;
                } finally {
                    root.recycle();
                }
            }
            SystemClock.sleep(50);
        } while (SystemClock.uptimeMillis() < end);
        return null;
    }

    private Rect find(AccessibilityNodeInfo node, String[] labels, Rect area) {
        Rect best = null;
        if (node.isVisibleToUser() && APP.contentEquals(String.valueOf(node.getPackageName()))) {
            CharSequence text = node.getText();
            CharSequence description = node.getContentDescription();
            for (String label : labels) {
                if ((text != null && label.contentEquals(text))
                        || (description != null && label.contentEquals(description))) {
                    Rect bounds = new Rect();
                    node.getBoundsInScreen(bounds);
                    if (!bounds.isEmpty() && area.contains(bounds.centerX(), bounds.centerY())) best = bounds;
                    break;
                }
            }
        }
        for (int i = 0; i < node.getChildCount(); i++) {
            AccessibilityNodeInfo child = node.getChild(i);
            if (child == null) continue;
            try {
                Rect found = find(child, labels, area);
                if (found != null && (best == null || found.centerY() > best.centerY())) best = found;
            } finally {
                child.recycle();
            }
        }
        return best;
    }

    private static void sleepUntil(long target) {
        long remaining = target - SystemClock.uptimeMillis();
        if (remaining > 0) SystemClock.sleep(remaining);
    }

    private long tap(Rect bounds) {
        long down = SystemClock.uptimeMillis();
        for (int action : new int[]{MotionEvent.ACTION_DOWN, MotionEvent.ACTION_UP}) {
            if (action == MotionEvent.ACTION_UP) sleepUntil(down + HOLD_MS);
            MotionEvent event = MotionEvent.obtain(down, SystemClock.uptimeMillis(), action,
                    bounds.centerX(), bounds.centerY(), 0);
            try {
                event.setSource(InputDevice.SOURCE_TOUCHSCREEN);
                if (!ui.injectInputEvent(event, false)) throw new IllegalStateException("Tap rejected");
            } finally {
                event.recycle();
            }
        }
        return SystemClock.uptimeMillis() - down;
    }

    private void gfx(String arg, File file) throws IOException {
        ParcelFileDescriptor pipe = ui.executeShellCommand("dumpsys gfxinfo " + APP + " " + arg);
        try (InputStream in = new ParcelFileDescriptor.AutoCloseInputStream(pipe);
             OutputStream out = new FileOutputStream(file)) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = in.read(buffer)) != -1) out.write(buffer, 0, count);
        }
    }
}
