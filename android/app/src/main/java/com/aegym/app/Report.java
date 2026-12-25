package com.aegym.app;

import java.util.Calendar;
import java.util.Locale;

/** The rules of the 23:59 report. No Android classes in here, so they can be tested on a computer. */
final class Report {
    static final int QUIET_AFTER = 3;

    private Report() {}

    /** The next 23:59 that has not been used yet. Goes by the calendar, so clock changes do not move it. */
    static long next(long now, String shown) {
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(now);
        k.set(Calendar.HOUR_OF_DAY, 23);
        k.set(Calendar.MINUTE, 59);
        k.set(Calendar.SECOND, 0);
        k.set(Calendar.MILLISECOND, 0);
        if (k.getTimeInMillis() <= now || Store.day(now).equals(shown)) k.add(Calendar.DAY_OF_MONTH, 1);
        return k.getTimeInMillis();
    }

    /** Whole days from one day to a later one, or a big number when that makes no sense. */
    static int age(String from, String to) {
        try { long d = Math.round((start(to) - start(from)) / (24.0 * 60 * Store.MIN)); return d < 0 ? 999 : (int) d; }
        catch (RuntimeException e) { return 999; }
    }

    private static long start(String day) {
        String[] v = day.split("-");
        Calendar k = Calendar.getInstance();
        k.clear();
        k.set(Integer.parseInt(v[0]), Integer.parseInt(v[1]) - 1, Integer.parseInt(v[2]));
        return k.getTimeInMillis();
    }

    static String fill(String text, int steps, int water) {
        return text.replace("%steps%", String.format(Locale.US, "%,d", steps)).replace("%water%", String.format(Locale.US, "%.2f", water / 1000.0));
    }
}
