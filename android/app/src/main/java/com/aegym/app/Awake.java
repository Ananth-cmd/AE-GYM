package com.aegym.app;

import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.Window;
import android.view.WindowManager;

/** Keeps the screen on during training, but dims it when nobody touches it and lets it go off after a while. */
final class Awake {
    private static final long DIM = 25_000;
    private static final Handler h = new Handler(Looper.getMainLooper());
    private static Window w;
    /** 0 means stay on for as long as it runs. */
    private static long offAfter;

    private Awake() {}

    static void on(Window window, long off) { w = window; offAfter = off; touched(); }

    static void off() {
        if (w == null) return;
        h.removeCallbacksAndMessages(null);
        w.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        light(WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE);
        w = null;
    }

    /** Any touch brings full brightness back and starts the wait again. */
    static void touched() {
        if (w == null) return;
        h.removeCallbacksAndMessages(null);
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        light(WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE);
        h.postDelayed(Awake::dim, DIM);
        // It stays dim here, and the phone's own screen timeout does the rest.
        if (offAfter > 0) h.postDelayed(() -> { if (w != null) w.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }, offAfter);
    }

    private static void dim() {
        if (w == null) return;
        float now = Math.min(1f, Settings.System.getInt(w.getContext().getContentResolver(), Settings.System.SCREEN_BRIGHTNESS, 128) / 255f);
        light(Math.min(now, Math.max(0.05f, now * 0.4f)));
    }

    private static void light(float x) {
        WindowManager.LayoutParams a = w.getAttributes();
        if (a.screenBrightness == x) return;
        a.screenBrightness = x;
        w.setAttributes(a);
    }
}
