package com.aegym.app;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import java.util.function.IntConsumer;

/** Backup step source for phones without a recent Google Play services. Reads the hardware counter. */
final class StepSensor {
    private StepSensor() {}

    static void sampleIfUsed(Context c) {
        if (Store.prefs(c).getBoolean("sensorSteps", false)) read(c, x -> {});
    }

    static void read(Context c, IntConsumer done) {
        SensorManager m = (SensorManager) c.getSystemService(Context.SENSOR_SERVICE);
        Sensor s = m == null ? null : m.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
        boolean ok = Build.VERSION.SDK_INT < 29 || c.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED;
        if (s == null || !ok) { done.accept(-1); return; }
        Handler h = new Handler(Looper.getMainLooper());
        boolean[] over = { false };
        SensorEventListener l = new SensorEventListener() {
            @Override
            public void onSensorChanged(SensorEvent e) {
                if (over[0]) return;
                over[0] = true;
                m.unregisterListener(this);
                done.accept(today(c, (long) e.values[0]));
            }

            @Override
            public void onAccuracyChanged(Sensor x, int a) {}
        };
        m.registerListener(l, s, SensorManager.SENSOR_DELAY_NORMAL, h);
        h.postDelayed(() -> {
            if (over[0]) return;
            over[0] = true;
            m.unregisterListener(l);
            SharedPreferences p = Store.prefs(c);
            done.accept(Store.day(System.currentTimeMillis()).equals(p.getString("stepDay", "")) ? p.getInt("stepToday", 0) : 0);
        }, 2500);
    }

    /** The counter only resets on reboot, so add up the differences between readings. */
    private static synchronized int today(Context c, long count) {
        SharedPreferences p = Store.prefs(c);
        String day = Store.day(System.currentTimeMillis());
        long last = p.getLong("stepLast", -1);
        int sum = day.equals(p.getString("stepDay", "")) ? p.getInt("stepToday", 0) : 0;
        if (last >= 0) sum += (int) (count >= last ? count - last : count);
        p.edit().putLong("stepLast", count).putString("stepDay", day).putInt("stepToday", sum).apply();
        return sum;
    }
}
