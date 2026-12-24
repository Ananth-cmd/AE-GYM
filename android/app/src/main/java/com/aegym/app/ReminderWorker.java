package com.aegym.app;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.annotation.NonNull;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** Runs about every 15 minutes. Spots waking up, and nudges when water falls behind. */
public class ReminderWorker extends Worker {
    public ReminderWorker(@NonNull Context c, @NonNull WorkerParameters p) {
        super(c, p);
    }

    static void schedule(Context c) {
        PeriodicWorkRequest r = new PeriodicWorkRequest.Builder(ReminderWorker.class, 15, TimeUnit.MINUTES).build();
        WorkManager.getInstance(c).enqueueUniquePeriodicWork("ae-reminders", ExistingPeriodicWorkPolicy.KEEP, r);
    }

    @NonNull
    @Override
    public Result doWork() {
        Store.clearPhotos(getApplicationContext());
        CountDownLatch read = new CountDownLatch(1);
        StepSensor.read(getApplicationContext(), chip -> read.countDown());
        try { read.await(4, TimeUnit.SECONDS); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        check(getApplicationContext(), System.currentTimeMillis());
        return Result.success();
    }

    static void check(Context c, long now) {
        SharedPreferences p = Store.prefs(c);
        if (!p.contains("targetMl")) return;
        String today = Store.day(now);
        int cup = p.getInt("cupMl", 300), target = p.getInt("targetMl", 2000);
        int logged = today.equals(p.getString("day", "")) ? p.getInt("loggedMl", 0) : 0;
        long usualWake = Store.at(now, p.getString("wake", "07:00")), bed = Store.at(now, p.getString("bed", "23:00"));
        if (bed <= usualWake) bed += 24 * 60 * Store.MIN;

        long woke = usualWake;
        boolean awake = now >= usualWake;
        if (Store.usageAllowed(c)) {
            List<Store.Ev> events = Store.screenEvents(c, now - 24 * 60 * Store.MIN, now);
            long[] n = Store.night(events, now - 20 * 60 * Store.MIN);
            boolean fresh = n != null && Store.day(n[1]).equals(today);
            // A 3 am check is not a morning: wait until it is near the usual time, or the night was long enough.
            boolean morning = fresh && (now >= usualWake - 120 * Store.MIN || n[2] >= 390 * Store.MIN);
            if (morning) woke = n[1];
            awake = morning || now >= usualWake + 120 * Store.MIN;
            if (morning && now - n[1] < 180 * Store.MIN && p.getBoolean("morning", true) && !today.equals(p.getString("morningDay", ""))) {
                p.edit().putString("morningDay", today).putLong("remindedAt", now).apply();
                String slept = n[2] / (60 * Store.MIN) + "h " + (n[2] / Store.MIN) % 60 + "m";
                if (logged == 0) Notes.water(c, Notes.MORNING, "Morning, " + p.getString("name", "you") + ". Water first.", "You slept about " + slept + ". Start with " + cup + " ml before coffee.", cup);
                return;
            }
        }
        if (!p.getBoolean("water", true) || !awake) return;
        long end = Math.max(bed - 90 * Store.MIN, woke + 240 * Store.MIN);
        if (now < woke + 45 * Store.MIN || now > end) return;
        double due = target * Math.min(1.0, (now - woke) / (double) (end - woke));
        long quiet = now - Math.max(p.getLong("lastSipAt", 0), p.getLong("remindedAt", 0));
        if (due - logged >= cup * 0.9 && quiet >= 60 * Store.MIN) {
            p.edit().putLong("remindedAt", now).apply();
            Notes.water(c, Notes.WATER, "Time for a cup", logged + " of " + target + " ml so far today.", cup);
        }
    }
}
