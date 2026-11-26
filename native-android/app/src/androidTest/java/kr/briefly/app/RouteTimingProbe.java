package kr.briefly.app;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.SystemClock;
import android.view.InputDevice;
import android.view.MotionEvent;
import android.view.PixelCopy;
import android.view.Window;

import org.json.JSONArray;
import org.json.JSONObject;

import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Proxy;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** Measures the same gestures and visible content on either same-signed release APK. */
final class RouteTimingProbe {
    private static final String HERO = "비행기에서 가장 의견이 갈리는 말, ‘자리 바꿔 주실래요?’";
    private static final int RETURN_HOLD_MS = 120;
    private static final int FOLLOWUP_DELAY_MS = 96;
    private static final int WIDTH = 160;

    private final Instrumentation inst;
    private final Window window;
    private final Handler copies;
    private final Bitmap bitmap;
    private final int[] frame;
    private final Rect content;
    private Rect menu;
    private volatile long firstDown, firstUp, nextDown, nextUp, deliveredDown, deliveredUp;
    private volatile Throwable injectionFailure;

    private RouteTimingProbe(Instrumentation inst, Window window, Handler copies, int w, int h) {
        this.inst = inst;
        this.window = window;
        this.copies = copies;
        int height = Math.round(h * (float) WIDTH / w);
        bitmap = Bitmap.createBitmap(WIDTH, height, Bitmap.Config.ARGB_8888);
        frame = new int[WIDTH * height];
        // Includes the representative story image and text, excluding header and tab bar.
        content = new Rect(WIDTH / 10, height / 4, WIDTH * 8 / 10, height * 65 / 100);
    }

    static void measure(Instrumentation inst, Bundle report, int trials) throws Exception {
        if (trials < 1 || trials > 30) throw new IllegalArgumentException("trials must be 1..30");
        Activity activity = TabTimingRunner.startHome(inst);
        HandlerThread copyThread = new HandlerThread("RoutePixelCopy");
        copyThread.start();
        Window window = activity.getWindow();
        Window.Callback original = window.getCallback();
        RouteTimingProbe probe = null;
        try {
            TabTimingRunner.await(inst, HERO);
            int[] dims = new int[2];
            inst.runOnMainSync(() -> {
                dims[0] = window.getDecorView().getWidth();
                dims[1] = window.getDecorView().getHeight();
                if (!window.getDecorView().hasWindowFocus()) throw new AssertionError("App window not focused");
            });
            probe = new RouteTimingProbe(inst, window, new Handler(copyThread.getLooper()), dims[0], dims[1]);
            RouteTimingProbe active = probe;
            Window.Callback observer = (Window.Callback) Proxy.newProxyInstance(
                    RouteTimingProbe.class.getClassLoader(), new Class<?>[]{Window.Callback.class},
                    (proxy, method, args) -> {
                        if (method.getName().equals("dispatchTouchEvent")) {
                            MotionEvent event = (MotionEvent) args[0];
                            if (event.getDownTime() == active.nextDown && active.nextDown > 0) {
                                if (event.getActionMasked() == MotionEvent.ACTION_DOWN)
                                    active.deliveredDown = SystemClock.uptimeMillis();
                                if (event.getActionMasked() == MotionEvent.ACTION_UP)
                                    active.deliveredUp = SystemClock.uptimeMillis();
                            }
                        }
                        try { return method.invoke(original, args); }
                        catch (InvocationTargetException e) { throw e.getCause(); }
                    });
            inst.runOnMainSync(() -> window.setCallback(observer));
            probe.run(activity, report, trials, dims[0]);
        } finally {
            inst.runOnMainSync(() -> { window.setCallback(original); activity.finish(); });
            copyThread.quitSafely();
            if (probe != null) probe.bitmap.recycle();
        }
    }

    private void sample() throws Exception {
        CountDownLatch copied = new CountDownLatch(1);
        int[] status = {-1};
        PixelCopy.request(window, bitmap, result -> { status[0] = result; copied.countDown(); }, copies);
        if (!copied.await(2, TimeUnit.SECONDS) || status[0] != PixelCopy.SUCCESS)
            throw new AssertionError("Window PixelCopy status " + status[0]);
        bitmap.getPixels(frame, 0, WIDTH, 0, 0, WIDTH, bitmap.getHeight());
    }

    private static double error(int[] a, int[] b, Rect area) {
        long sum = 0;
        for (int y = area.top; y < area.bottom; y++) {
            for (int x = area.left; x < area.right; x++) {
                int left = a[y * WIDTH + x], right = b[y * WIDTH + x];
                for (int shift = 0; shift <= 16; shift += 8)
                    sum += Math.abs(((left >>> shift) & 255) - ((right >>> shift) & 255));
            }
        }
        return sum / (3.0 * area.width() * area.height());
    }

    private void touch(int action, long down, long at, Rect rect) {
        MotionEvent event = MotionEvent.obtain(down, at, action, rect.exactCenterX(), rect.exactCenterY(), 0);
        try {
            event.setSource(InputDevice.SOURCE_TOUCHSCREEN);
            if (!inst.getUiAutomation().injectInputEvent(event, false)) throw new AssertionError("Touch injection failed");
        } finally { event.recycle(); }
    }

    private static void sleepUntil(long uptime) {
        long remaining = uptime - SystemClock.uptimeMillis();
        if (remaining > 0) SystemClock.sleep(remaining);
    }

    private void inject(Rect back, Rect feed, boolean interrupt) {
        try {
            firstDown = SystemClock.uptimeMillis();
            touch(MotionEvent.ACTION_DOWN, firstDown, firstDown, back);
            sleepUntil(firstDown + RETURN_HOLD_MS);
            firstUp = SystemClock.uptimeMillis();
            touch(MotionEvent.ACTION_UP, firstDown, firstUp, back);
            if (interrupt) {
                sleepUntil(firstUp + FOLLOWUP_DELAY_MS);
                nextDown = SystemClock.uptimeMillis();
                touch(MotionEvent.ACTION_DOWN, nextDown, nextDown, feed);
                sleepUntil(nextDown + 32);
                nextUp = SystemClock.uptimeMillis();
                touch(MotionEvent.ACTION_UP, nextDown, nextUp, feed);
            }
        } catch (Throwable e) { injectionFailure = e; }
    }

    private int[] reference() throws Exception {
        SystemClock.sleep(800);
        sample();
        return frame.clone();
    }

    private Rect enter(boolean search, Rect searchButton, Rect story) {
        TabTimingRunner.tap(inst, search ? searchButton : story);
        if (search) TabTimingRunner.await(inst, "인기 검색어");
        return TabTimingRunner.await(inst, search ? "홈" : "이전 화면");
    }

    private void run(Activity activity, Bundle report, int trials, int windowWidth) throws Exception {
        Rect story = TabTimingRunner.await(inst, HERO);
        Rect searchButton = TabTimingRunner.await(inst, "둘러보기");
        Rect feedTab = TabTimingRunner.await(inst, "피드");
        TabTimingRunner.tap(inst, feedTab);
        TabTimingRunner.await(inst, "팔로잉");
        int[] feedRef = reference();
        TabTimingRunner.tap(inst, TabTimingRunner.await(inst, "홈"));
        TabTimingRunner.await(inst, HERO);
        Rect homeTab = TabTimingRunner.await(inst, "홈");
        int[] homeRef = reference();
        Rect fromSearch = enter(true, searchButton, story);
        int[] searchRef = reference();

        // Include both positions of the Home icon/label; the original app changes bar heights.
        float scale = WIDTH / (float) windowWidth;
        int[] screenOrigin = new int[2];
        inst.runOnMainSync(() -> window.getDecorView().getLocationOnScreen(screenOrigin));
        int x = Math.round((homeTab.exactCenterX() - screenOrigin[0]) * scale);
        int font = Math.max(homeTab.height(), fromSearch.height());
        menu = new Rect(x - Math.max(5, Math.round(font * 1.25f * scale)),
                Math.max(0, Math.round((Math.min(homeTab.top, fromSearch.top) - screenOrigin[1] - font * 2.3f) * scale)),
                x + Math.max(5, Math.round(font * 1.25f * scale)),
                Math.min(bitmap.getHeight(), Math.round((Math.max(homeTab.bottom, fromSearch.bottom) - screenOrigin[1] + font / 4f) * scale)));
        long calibrationDown = SystemClock.uptimeMillis();
        touch(MotionEvent.ACTION_DOWN, calibrationDown, calibrationDown, fromSearch);
        int[] pressedRef;
        try { SystemClock.sleep(300); sample(); pressedRef = frame.clone(); }
        finally { touch(MotionEvent.ACTION_CANCEL, calibrationDown, SystemClock.uptimeMillis(), fromSearch); }
        TabTimingRunner.await(inst, "인기 검색어");
        TabTimingRunner.tap(inst, fromSearch);
        TabTimingRunner.await(inst, HERO);
        Rect articleBack = enter(false, searchButton, story);
        int[] articleRef = reference();
        TabTimingRunner.tap(inst, articleBack);
        TabTimingRunner.await(inst, HERO);
        double pressDelta = error(searchRef, pressedRef, menu);
        double feedDelta = error(feedRef, homeRef, content);
        if (feedDelta <= 8 || pressDelta < .12) throw new AssertionError("Calibration feed/press " + feedDelta + "/" + pressDelta);
        report.putString("route_calibration", new JSONObject().put("scaled_window_width", WIDTH)
                .put("scaled_window_height", bitmap.getHeight()).put("content_px", content.toShortString())
                .put("menu_px", menu.toShortString()).put("feed_home_error", feedDelta)
                .put("press_error", pressDelta).toString());
        JSONArray samples = new JSONArray();
        for (int trial = 0; trial < trials; trial++) for (int offset = 0; offset < 4; offset++) {
            int condition = (offset + trial) % 4;
            boolean search = condition % 2 == 0, interrupt = condition >= 2;
            SystemClock.sleep(600);
            Rect back = enter(search, searchButton, story);
            SystemClock.sleep(700);
            int[] origin = search ? searchRef : articleRef;
            double homeDelta = error(homeRef, origin, content);
            double menuDelta = error(homeRef, origin, menu);
            if (homeDelta <= 8 || menuDelta < .3) throw new AssertionError("Indistinct destination " + homeDelta + "/" + menuDelta);
            sample();
            if (error(frame, origin, content) > Math.min(7, homeDelta * .24))
                throw new AssertionError("Wrong source pixels: " + (search ? "search" : "story"));
            firstDown = firstUp = nextDown = nextUp = deliveredDown = deliveredUp = 0;
            injectionFailure = null;
            Thread injector = new Thread(() -> inject(back, feedTab, interrupt), "RouteTouch");
            long pressAt = 0, menuAt = 0, homeAt = 0, feedAt = 0;
            long deadline = SystemClock.uptimeMillis() + 3000;
            injector.start();
            try {
                do {
                    sample();
                    long at = SystemClock.uptimeMillis();
                    if (injectionFailure != null) throw new AssertionError(injectionFailure);
                    if (search && firstDown > 0 && firstUp == 0 && pressAt == 0
                            && error(frame, pressedRef, menu) <= pressDelta * .30) pressAt = at;
                    if (firstUp > 0 && at >= firstUp) {
                        if (menuAt == 0 && error(frame, homeRef, menu) <= menuDelta * .22) menuAt = at;
                        if (homeAt == 0 && error(frame, homeRef, content) <= Math.min(7, homeDelta * .22)) homeAt = at;
                    }
                    if (interrupt && nextUp > 0 && at >= nextUp && error(frame, feedRef, content) <= Math.min(7, feedDelta * .22)) {
                        feedAt = at;
                        break;
                    }
                    if (!interrupt && homeAt > 0 && menuAt > 0) break;
                    SystemClock.sleep(4);
                } while (SystemClock.uptimeMillis() < deadline);
            } finally { injector.join(3000); }
            if (injector.isAlive() || injectionFailure != null) throw new AssertionError("Input did not finish", injectionFailure);
            JSONObject row = new JSONObject().put("trial", trial + 1).put("from", search ? "search" : "article")
                    .put("early_next_tap", interrupt).put("return_hold_ms", firstUp - firstDown)
                    .put("down_to_home_menu_pressed_ms", pressAt > 0 ? pressAt - firstDown : JSONObject.NULL)
                    .put("up_to_selected_home_menu_ms", menuAt > 0 ? menuAt - firstUp : JSONObject.NULL)
                    .put("up_to_home_content_ms", homeAt > 0 ? homeAt - firstUp : JSONObject.NULL);
            if (interrupt) {
                row.put("return_up_to_next_down_ms", nextDown - firstUp)
                        .put("next_down_to_app_dispatch_ms", deliveredDown > 0 ? deliveredDown - nextDown : JSONObject.NULL)
                        .put("next_up_to_app_dispatch_ms", deliveredUp > 0 ? deliveredUp - nextUp : JSONObject.NULL)
                        .put("next_up_to_feed_content_ms", feedAt > 0 ? feedAt - nextUp : JSONObject.NULL);
            }
            samples.put(row);
            Bundle progress = new Bundle();
            progress.putString("route_sample", row.toString());
            inst.sendStatus(0, progress);
            if (!interrupt && (homeAt == 0 || menuAt == 0)) throw new AssertionError("Home pixels never matched: " + row);
            if (interrupt && feedAt > 0) {
                TabTimingRunner.await(inst, "팔로잉");
                TabTimingRunner.tap(inst, TabTimingRunner.await(inst, "홈"));
            } else if (interrupt) {
                // Capture a missed follow-up rather than discarding the trial or changing the denominator.
                inst.runOnMainSync(() -> activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("briefly-preview:///"))
                        .setClass(activity, activity.getClass()).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)));
            }
            TabTimingRunner.await(inst, HERO);
        }
        report.putString("route_samples", samples.toString());
    }
}
