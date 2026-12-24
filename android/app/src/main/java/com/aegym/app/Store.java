package com.aegym.app;

import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Environment;
import android.os.Process;
import java.io.File;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;

/** Small shared state for the background jobs, plus reading of screen events. */
final class Store {
    static final long MIN = 60_000L;

    private Store() {}

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("ae", Context.MODE_PRIVATE);
    }

    static String day(long t) {
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(t);
        return String.format(Locale.US, "%04d-%02d-%02d", k.get(Calendar.YEAR), k.get(Calendar.MONTH) + 1, k.get(Calendar.DAY_OF_MONTH));
    }

    /** The camera app leaves its photo behind after a food scan. Ten minutes later nothing needs it. */
    static void clearPhotos(Context c) {
        File dir = c.getExternalFilesDir(Environment.DIRECTORY_PICTURES);
        File[] photos = dir == null ? null : dir.listFiles();
        if (photos != null) for (File f : photos) if (System.currentTimeMillis() - f.lastModified() > 10 * MIN) f.delete();
    }

    /** "HH:MM" today as a timestamp. */
    static long at(long now, String hhmm) {
        String[] p = hhmm.split(":");
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(now);
        k.set(Calendar.HOUR_OF_DAY, Integer.parseInt(p[0]));
        k.set(Calendar.MINUTE, Integer.parseInt(p[1]));
        k.set(Calendar.SECOND, 0);
        k.set(Calendar.MILLISECOND, 0);
        return k.getTimeInMillis();
    }

    static boolean usageAllowed(Context c) {
        AppOpsManager ops = (AppOpsManager) c.getSystemService(Context.APP_OPS_SERVICE);
        return ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.getPackageName()) == AppOpsManager.MODE_ALLOWED;
    }

    static final class Ev {
        final long t;
        final String k;

        Ev(long t, String k) {
            this.t = t;
            this.k = k;
        }
    }

    static List<Ev> screenEvents(Context c, long start, long end) {
        List<Ev> out = new ArrayList<>();
        UsageStatsManager m = (UsageStatsManager) c.getSystemService(Context.USAGE_STATS_SERVICE);
        UsageEvents ev = m == null ? null : m.queryEvents(start, end);
        if (ev == null) return out;
        UsageEvents.Event e = new UsageEvents.Event();
        while (ev.hasNextEvent()) {
            ev.getNextEvent(e);
            String k = null;
            switch (e.getEventType()) {
                case 15: k = "on"; break; // SCREEN_INTERACTIVE
                case 16: k = "off"; break; // SCREEN_NON_INTERACTIVE
                case 17: k = "lock"; break; // KEYGUARD_SHOWN
                case 18: k = "unlock"; break; // KEYGUARD_HIDDEN
                case 26: k = "shutdown"; break; // DEVICE_SHUTDOWN
                case 27: k = "startup"; break; // DEVICE_STARTUP
                default: break;
            }
            if (k != null) out.add(new Ev(e.getTimeStamp(), k));
        }
        return out;
    }

    /** Same rule as src/lib/sleep.ts: the longest phone-off stretch that has already ended. Returns {start, end, asleepMs}. */
    static long[] night(List<Ev> events, long from) {
        List<long[]> use = new ArrayList<>();
        long on = -1;
        boolean unlocked = false, locked = true, lockless = true;
        for (Ev e : events) if (e.k.equals("lock") || e.k.equals("unlock")) lockless = false;
        // Phones without a lock screen never report an unlock, so there 20 seconds of screen counts as use.
        long least = lockless ? MIN / 3 : 3 * MIN;
        for (Ev e : events) {
            switch (e.k) {
                case "unlock": locked = false; if (on >= 0) unlocked = true; break;
                case "lock": locked = true; break;
                case "on": if (on < 0) { on = e.t; unlocked = !locked; } break;
                case "off":
                case "shutdown":
                    if (on >= 0) { if (unlocked || e.t - on > least) use.add(new long[] { on, e.t }); on = -1; unlocked = false; }
                    if (e.k.equals("shutdown")) locked = true;
                    break;
                default: break;
            }
        }
        if (on >= 0 && (unlocked || lockless)) use.add(new long[] { on, Long.MAX_VALUE });
        List<long[]> gaps = new ArrayList<>();
        for (int i = 0; i + 1 < use.size(); i++) {
            long a = Math.max(from, use.get(i)[1]), b = use.get(i + 1)[0];
            if (b - a >= 40 * MIN) gaps.add(new long[] { a, b });
        }
        long[] best = null;
        long bestSleep = 3 * 60 * MIN;
        for (int i = 0; i < gaps.size(); i++) {
            long start = gaps.get(i)[0], end = gaps.get(i)[1], awake = 0;
            for (int j = i; j < gaps.size(); j++) {
                if (j > i) {
                    long between = gaps.get(j)[0] - end;
                    if (between > 15 * MIN || !midNight(end, end - start - awake)) break;
                    awake += between;
                    end = gaps.get(j)[1];
                }
                long s = end - start - awake;
                if (s >= bestSleep) { bestSleep = s; best = new long[] { start, end, s }; }
            }
        }
        return best;
    }

    private static boolean midNight(long t, long asleep) {
        if (asleep < 90 * MIN) return false;
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(t);
        int h = k.get(Calendar.HOUR_OF_DAY);
        return h < 5 || (h < 10 && asleep < 270 * MIN);
    }
}
