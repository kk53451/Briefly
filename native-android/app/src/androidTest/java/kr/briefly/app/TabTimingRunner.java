package kr.briefly.app;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.ComponentName;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.os.Trace;
import android.view.InputDevice;
import android.view.MotionEvent;
import android.view.PixelCopy;
import android.view.Window;
import android.view.accessibility.AccessibilityNodeInfo;

import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** Framework-only runner works against the same-signed, R8-optimized target. */
public class TabTimingRunner extends Instrumentation {
    private String probe;
    private String trials;

    @Override public void onCreate(Bundle args) {
        super.onCreate(args);
        probe = args == null ? null : args.getString("probe");
        trials = args == null ? null : args.getString("trials");
        start();
    }

    @Override public void onStart() {
        Bundle report = new Bundle();
        try {
            if ("routes".equals(probe)) RouteTimingProbe.measure(this, report, trials == null ? 7 : Integer.parseInt(trials));
            else if ("resident".equals(probe)) measureResident(report);
            else measure(this, report);
            finish(Activity.RESULT_OK, report);
        } catch (Exception | AssertionError e) {
            report.putString("failure", android.util.Log.getStackTraceString(e));
            finish(Activity.RESULT_CANCELED, report);
        }
    }

    private static Rect find(AccessibilityNodeInfo node, String label) {
        if (node == null) return null;
        if (node.isVisibleToUser() && (label.contentEquals(String.valueOf(node.getText()))
                || label.contentEquals(String.valueOf(node.getContentDescription())))) {
            Rect bounds = new Rect();
            node.getBoundsInScreen(bounds);
            if (!bounds.isEmpty()) return bounds;
        }
        for (int i = 0; i < node.getChildCount(); i++) {
            Rect child = find(node.getChild(i), label);
            if (child != null) return child;
        }
        return null;
    }

    static Rect await(Instrumentation inst, String label) {
        long deadline = SystemClock.uptimeMillis() + 10000;
        do {
            Rect rect = find(inst.getUiAutomation().getRootInActiveWindow(), label);
            if (rect != null) return rect;
            SystemClock.sleep(50);
        } while (SystemClock.uptimeMillis() < deadline);
        throw new AssertionError("Visible node missing: " + label);
    }

    static long tap(Instrumentation inst, Rect rect) {
        long down = SystemClock.uptimeMillis();
        long at = down;
        for (int action : new int[]{MotionEvent.ACTION_DOWN, MotionEvent.ACTION_UP}) {
            at = SystemClock.uptimeMillis();
            MotionEvent event = MotionEvent.obtain(down, at, action, rect.exactCenterX(), rect.exactCenterY(), 0);
            try {
                event.setSource(InputDevice.SOURCE_TOUCHSCREEN);
                if (!inst.getUiAutomation().injectInputEvent(event, false)) throw new AssertionError("Touch injection failed");
            } finally { event.recycle(); }
            if (action == MotionEvent.ACTION_DOWN) SystemClock.sleep(32);
        }
        return at;
    }

    private static int[] pixels(Window window, Rect crop, Bitmap bitmap, Handler main) throws Exception {
        CountDownLatch latch = new CountDownLatch(1);
        int[] status = {-1};
        PixelCopy.request(window, crop, bitmap, result -> { status[0] = result; latch.countDown(); }, main);
        if (!latch.await(2, TimeUnit.SECONDS) || status[0] != PixelCopy.SUCCESS)
            throw new AssertionError("PixelCopy status " + status[0]);
        int[] out = new int[1024];
        bitmap.getPixels(out, 0, 32, 0, 0, 32, 32);
        return out;
    }

    private static double distance(int[] a, int[] b) {
        int total = 0;
        for (int i = 0; i < a.length; i++)
            for (int shift = 0; shift <= 16; shift += 8)
                total += Math.abs(((a[i] >>> shift) & 255) - ((b[i] >>> shift) & 255));
        return total / (a.length * 3.0);
    }

    static Activity startHome(Instrumentation inst) {
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse("briefly-preview:///"))
                .setComponent(new ComponentName(inst.getTargetContext().getPackageName(), "kr.briefly.app.MainActivity"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return inst.startActivitySync(intent);
    }

    private void measureResident(Bundle report) {
        Activity activity = startHome(this);
        try {
            await(this, "둘러보기");
            Rect feed = await(this, "피드");
            tap(this, feed);
            await(this, "팔로잉");
            Rect home = await(this, "홈");
            tap(this, home);
            await(this, "둘러보기");
            SystemClock.sleep(550);
            long start = SystemClock.elapsedRealtimeNanos();
            Trace.beginSection("BrieflyWarmTabProbe");
            try {
                for (int pair = 0; pair < 5; pair++) {
                    tap(this, feed);
                    SystemClock.sleep(550);
                    tap(this, home);
                    SystemClock.sleep(550);
                }
            } finally {
                Trace.endSection();
            }
            long end = SystemClock.elapsedRealtimeNanos();
            await(this, "둘러보기");
            report.putLong("resident_start_ns", start);
            report.putLong("resident_end_ns", end);
            report.putInt("resident_pid", android.os.Process.myPid());
            report.putInt("resident_taps", 10);
        } finally {
            runOnMainSync(activity::finish);
        }
    }

    static void measure(Instrumentation inst, Bundle report) throws Exception {
        Activity activity = startHome(inst);
        Window window = activity.getWindow();
        Rect crop = new Rect();
        Handler main = new Handler(Looper.getMainLooper());
        Bitmap bitmap = Bitmap.createBitmap(32, 32, Bitmap.Config.ARGB_8888);
        try {
            await(inst, "둘러보기");
            inst.runOnMainSync(() -> {
                int w = window.getDecorView().getWidth(), h = window.getDecorView().getHeight();
                crop.set(w/10, h/4, w*9/10, h*7/10);
            });
            Rect[] tabs = {await(inst, "피드"), await(inst, "홈")};
            String[] labels = {"팔로잉", "둘러보기"};
            int[][] refs = new int[2][];
            for (int i = 0; i < 2; i++) {
                tap(inst, tabs[i]);
                await(inst, labels[i]);
                SystemClock.sleep(800);
                refs[i] = pixels(window, crop, bitmap, main);
                Map<Integer, Integer> counts = new HashMap<>();
                int dominant = 0, max = 0;
                for (int pixel : refs[i]) {
                    int count = counts.getOrDefault(pixel, 0) + 1;
                    counts.put(pixel, count);
                    if (count > max) { dominant = pixel; max = count; }
                }
                int[] flat = new int[1024];
                Arrays.fill(flat, dominant);
                if (distance(refs[i], flat) <= 7) throw new AssertionError("Blank calibration");
            }
            double separation = distance(refs[0], refs[1]);
            if (separation <= 8) throw new AssertionError("Indistinct screens");
            long[][] samples = new long[2][5];
            for (int trial = 0; trial < 5; trial++) for (int i = 0; i < 2; i++) {
                long up = tap(inst, tabs[i]);
                while (true) {
                    int[] sample = pixels(window, crop, bitmap, main);
                    long elapsed = SystemClock.uptimeMillis() - up;
                    if (distance(sample, refs[i]) <= Math.min(7.0, separation * .22)) {
                        samples[i][trial] = elapsed;
                        break;
                    }
                    if (elapsed >= 5000) throw new AssertionError("Destination missing: " + labels[i]);
                    SystemClock.sleep(4);
                }
                await(inst, labels[i]);
                SystemClock.sleep(350);
            }
            for (int i = 0; i < 2; i++) {
                String name = i == 0 ? "feed" : "home";
                report.putString(name + "_input_up_to_matching_buffer_upper_ms", Arrays.toString(samples[i]));
                Arrays.sort(samples[i]);
                report.putLong(name + "_median_upper_ms", samples[i][2]);
            }
        } finally {
            bitmap.recycle();
            inst.runOnMainSync(activity::finish);
        }
    }
}
