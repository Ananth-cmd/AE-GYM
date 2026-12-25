package com.aegym.app;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.annotation.NonNull;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** Spots waking up, and nudges when water falls behind. Each run sets the time of the next one, see Checks. */
public class ReminderWorker extends Worker {
    private static final String NAME = "ae-reminders";

    public ReminderWorker(@NonNull Context c, @NonNull WorkerParameters p) {
        super(c, p);
    }

    /** Plans the next check from what is known now. Nothing runs until the first setup is done. */
    static void schedule(Context c) {
        SharedPreferences p = Store.prefs(c);
        if (!p.contains("targetMl")) return;
        Checks k = read(c, System.currentTimeMillis());
        if (!k.keeps(p.getLong("nextCheck", 0))) at(c, k.next());
    }

    static void stop(Context c) { WorkManager.getInstance(c).cancelUniqueWork(NAME); }

    private static void at(Context c, long next) {
        // The six hours only count if a run ever fails to plan the next one.
        PeriodicWorkRequest r = new PeriodicWorkRequest.Builder(ReminderWorker.class, 6, TimeUnit.HOURS).setNextScheduleTimeOverride(next).build();
        WorkManager.getInstance(c).enqueueUniquePeriodicWork(NAME, ExistingPeriodicWorkPolicy.UPDATE, r);
        Store.prefs(c).edit().putLong("nextCheck", next).apply();
    }

    @NonNull
    @Override
    public Result doWork() {
        Context c = getApplicationContext();
        if (!Store.prefs(c).contains("targetMl")) return Result.success();
        Store.clearPhotos(c);
        // In case the phone dropped the alarm.
        ReportReceiver.arm(c);
        CountDownLatch read = new CountDownLatch(1);
        StepSensor.read(c, chip -> read.countDown());
        try { read.await(4, TimeUnit.SECONDS); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        at(c, check(c, System.currentTimeMillis()));
        return Result.success();
    }

    private static Checks read(Context c, long now) {
        SharedPreferences p = Store.prefs(c);
        String today = Store.day(now);
        Checks k = new Checks();
        k.now = now;
        k.cup = p.getInt("cupMl", 300);
        k.target = p.getInt("targetMl", 2000);
        k.logged = today.equals(p.getString("day", "")) ? p.getInt("loggedMl", 0) : 0;
        k.wake = Store.at(now, p.getString("wake", "07:00"));
        k.bed = Store.at(now, p.getString("bed", "23:00"));
        if (k.bed <= k.wake) k.bed += Checks.DAY;
        k.beforeMidnight = Store.at(now, "23:55");
        k.lastSip = p.getLong("lastSipAt", 0);
        k.reminded = p.getLong("remindedAt", 0);
        k.water = p.getBoolean("water", true);
        k.morning = p.getBoolean("morning", true);
        k.spots = Store.usageAllowed(c);
        if (k.spots && today.equals(p.getString("wokeDay", ""))) k.woke = p.getLong("wokeAt", 0);
        return k;
    }

    /** Returns when to look again. */
    static long check(Context c, long now) {
        SharedPreferences p = Store.prefs(c);
        String today = Store.day(now);
        Checks k = read(c, now);
        if (k.spots && k.woke == 0 && (k.morning || k.water)) {
            long[] n = Store.night(Store.screenEvents(c, now - Checks.DAY, now), now - 20 * 60 * Store.MIN);
            // A 3 am check is not a morning: wait until it is near the usual time, or the night was long enough.
            if (n != null && Store.day(n[1]).equals(today) && (now >= k.wake - 120 * Store.MIN || n[2] >= 390 * Store.MIN)) {
                k.woke = n[1];
                // You may still doze off again, so the time is only final after a while.
                if (now - n[1] > 90 * Store.MIN) p.edit().putString("wokeDay", today).putLong("wokeAt", n[1]).apply();
                if (now - n[1] < 180 * Store.MIN && k.morning && !today.equals(p.getString("morningDay", ""))) {
                    p.edit().putString("morningDay", today).putLong("remindedAt", now).apply();
                    k.reminded = now;
                    String slept = n[2] / (60 * Store.MIN) + "h " + (n[2] / Store.MIN) % 60 + "m";
                    if (k.logged == 0) Notes.water(c, Notes.MORNING, "Morning, " + p.getString("name", "you") + ". Water first.", "You slept about " + slept + ". Start with " + k.cup + " ml before coffee.", k.cup);
                    return k.next();
                }
            }
        }
        if (k.nudge()) {
            p.edit().putLong("remindedAt", now).apply();
            k.reminded = now;
            Notes.water(c, Notes.WATER, "Time for a cup", k.logged + " of " + k.target + " ml so far today.", k.cup);
        }
        return k.next();
    }
}
