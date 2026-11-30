// Test-only shell input driver. Run only through the verified Note ADB 5038.
// Keeps one pointer downTime across moves so CANCEL/re-grab tests use real streams.
import android.os.SystemClock;
import android.view.InputDevice;
import android.view.InputEvent;
import android.view.KeyEvent;
import android.view.MotionEvent;
import java.lang.reflect.Method;
import java.nio.file.Files;
import java.nio.file.Paths;

public final class BrieflyMotionInput {
  private static Object manager;
  private static Method inject;
  private static long down;
  private static float x, y;
  private static boolean pressed;
  private static void event(int action) throws Exception {
    MotionEvent e = MotionEvent.obtain(down, SystemClock.uptimeMillis(), action, x, y,
      action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL ? 0f : 1f,
      1f, 0, 1f, 1f, 0, 0);
    e.setSource(InputDevice.SOURCE_TOUCHSCREEN);
    boolean ok = (Boolean)inject.invoke(manager, e, 2);
    e.recycle();
    if (!ok) throw new IllegalStateException("Input injection failed");
  }
  public static void main(String[] args) throws Exception {
    Class<?> type = Class.forName("android.hardware.input.InputManager");
    manager = type.getMethod("getInstance").invoke(null);
    inject = type.getMethod("injectInputEvent", InputEvent.class, int.class);
    try {
      for (String line : Files.readAllLines(Paths.get(args[0]))) {
        String[] p = line.trim().split(" +");
        if (line.trim().isEmpty() || p[0].startsWith("#")) continue;
        switch (p[0]) {
          case "down":
            if (pressed) throw new IllegalStateException("Already down");
            x=Float.parseFloat(p[1]); y=Float.parseFloat(p[2]); down=SystemClock.uptimeMillis(); pressed=true;
            event(MotionEvent.ACTION_DOWN); break;
          case "move":
            if (!pressed) throw new IllegalStateException("No pointer");
            float x0=x, y0=y, x1=Float.parseFloat(p[1]), y1=Float.parseFloat(p[2]);
            long start=SystemClock.uptimeMillis(), duration=Long.parseLong(p[3]);
            do {
              float t=Math.min(1f,(SystemClock.uptimeMillis()-start)/(float)duration);
              x=x0+(x1-x0)*t; y=y0+(y1-y0)*t; event(MotionEvent.ACTION_MOVE);
              if (t>=1f) break;
              SystemClock.sleep(16);
            } while (true);
            break;
          case "wait": SystemClock.sleep(Long.parseLong(p[1])); break;
          case "up": event(MotionEvent.ACTION_UP); pressed=false; break;
          case "cancel": event(MotionEvent.ACTION_CANCEL); pressed=false; break;
          case "back":
            long now=SystemClock.uptimeMillis();
            inject.invoke(manager,new KeyEvent(now,now,KeyEvent.ACTION_DOWN,KeyEvent.KEYCODE_BACK,0),2);
            inject.invoke(manager,new KeyEvent(now,now,KeyEvent.ACTION_UP,KeyEvent.KEYCODE_BACK,0),2);
            break;
          default: throw new IllegalArgumentException(line);
        }
      }
    } finally { if (pressed) event(MotionEvent.ACTION_CANCEL); }
  }
}
