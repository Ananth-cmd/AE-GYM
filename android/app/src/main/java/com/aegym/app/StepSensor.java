package com.aegym.app;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import java.util.Calendar;
import java.util.function.Consumer;

/**
 * Reads the phone's own step chip. While the app is open every step arrives as it happens.
 * While it is closed the chip keeps counting by itself, and the background job stores the total a few times a day.
 */
final class StepSensor {
    private static StepTally tally;
    private static SensorEventListener live;
    private static long savedAt;

    private StepSensor() {}

    private static synchronized StepTally tally(Context c) {
        if (tally == null) tally = StepTally.load(Store.prefs(c).getString("stepTally", ""));
        return tally;
    }

    /** Every change to the tally goes through here, so readings from the job and the open app never mix. */
    static synchronized void with(Context c, boolean save, Consumer<StepTally> change) {
        change.accept(tally(c));
        long now = SystemClock.elapsedRealtime();
        if (save || now - savedAt > 30_000) { savedAt = now; Store.prefs(c).edit().putString("stepTally", tally.save()).apply(); }
    }

    static synchronized void forget() { tally = null; }

    static synchronized int shown(Context c) { return shown(c, Store.day(System.currentTimeMillis())); }

    static synchronized int shown(Context c, String day) { return tally(c).shown(day); }

    private static Sensor sensor(Context c, int type) {
        SensorManager m = (SensorManager) c.getSystemService(Context.SENSOR_SERVICE);
        boolean ok = Build.VERSION.SDK_INT < 29 || c.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED;
        return m == null || !ok ? null : m.getDefaultSensor(type);
    }

    private static void count(Context c, SensorEvent e, boolean save) {
        long now = System.currentTimeMillis(), age = SystemClock.elapsedRealtime() - e.timestamp / 1_000_000L;
        // Some phones stamp the reading with odd clocks. Only trust an age that makes sense.
        long at = age >= 0 && age < 24 * 60 * Store.MIN ? now - age : now;
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(at);
        int boot = Settings.Global.getInt(c.getContentResolver(), Settings.Global.BOOT_COUNT, 0);
        with(c, save, t -> t.counted((long) e.values[0], boot, Store.day(at), k.get(Calendar.HOUR_OF_DAY)));
    }

    /** One reading. Calls back on the main thread with false when the phone has no step chip. */
    static void read(Context c, Consumer<Boolean> done) {
        Sensor s = sensor(c, Sensor.TYPE_STEP_COUNTER);
        if (s == null) { done.accept(false); return; }
        SensorManager m = (SensorManager) c.getSystemService(Context.SENSOR_SERVICE);
        Handler h = new Handler(Looper.getMainLooper());
        boolean[] over = { false };
        SensorEventListener l = new SensorEventListener() {
            @Override
            public void onSensorChanged(SensorEvent e) {
                if (over[0]) return;
                over[0] = true;
                m.unregisterListener(this);
                count(c, e, true);
                done.accept(true);
            }

            @Override
            public void onAccuracyChanged(Sensor x, int a) {}
        };
        m.registerListener(l, s, SensorManager.SENSOR_DELAY_UI, 0, h);
        // The chip may stay silent until the next step. Then the stored total is still right.
        h.postDelayed(() -> {
            if (over[0]) return;
            over[0] = true;
            m.unregisterListener(l);
            done.accept(true);
        }, 2500);
    }

    /** Calls back on every step until stop(). */
    static void start(Context c, Runnable changed) {
        stop(c);
        Sensor counter = sensor(c, Sensor.TYPE_STEP_COUNTER), detector = sensor(c, Sensor.TYPE_STEP_DETECTOR);
        if (counter == null) return;
        SensorManager m = (SensorManager) c.getSystemService(Context.SENSOR_SERVICE);
        Handler h = new Handler(Looper.getMainLooper());
        Runnable calm = () -> { with(c, true, StepTally::settle); changed.run(); };
        live = new SensorEventListener() {
            @Override
            public void onSensorChanged(SensorEvent e) {
                if (live != this) return;
                if (e.sensor.getType() == Sensor.TYPE_STEP_COUNTER) count(c, e, false);
                else with(c, false, StepTally::detected);
                h.removeCallbacks(calm);
                h.postDelayed(calm, 12_000);
                changed.run();
            }

            @Override
            public void onAccuracyChanged(Sensor x, int a) {}
        };
        m.registerListener(live, counter, SensorManager.SENSOR_DELAY_UI, 0, h);
        if (detector != null) m.registerListener(live, detector, SensorManager.SENSOR_DELAY_UI, 0, h);
    }

    static void stop(Context c) {
        if (live == null) return;
        ((SensorManager) c.getSystemService(Context.SENSOR_SERVICE)).unregisterListener(live);
        live = null;
        with(c, true, StepTally::settle);
    }
}
