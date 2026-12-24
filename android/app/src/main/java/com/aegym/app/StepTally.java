package com.aegym.app;

import java.util.Map;
import java.util.TreeMap;

/**
 * Turns the phone's step counter, which only ever counts up since the last restart, into steps per day.
 * No Android classes in here, so the rules can be tested on a computer.
 */
final class StepTally {
    static final class Day {
        int steps;
        final int[] hours = new int[24];
    }

    private final TreeMap<String, Day> days = new TreeMap<>();
    private long last = -1;
    private int boot = -1;
    /** Steps the fast detector saw that the slower, more exact counter has not confirmed yet. */
    private int ahead;
    /** Steps that arrived in one lump across midnight. They sit in today until the log says how to split them. */
    private int loose;

    Day day(String d) {
        Day x = days.get(d);
        if (x == null) { x = new Day(); days.put(d, x); while (days.size() > 12) days.pollFirstEntry(); }
        return x;
    }

    /** A reading of the counter. day and hour say when the last step was taken. */
    void counted(long count, int bootNow, String d, int hour) {
        boolean restarted = last >= 0 && (bootNow != boot || count + 50 < last);
        // Two readings can arrive in the wrong order. An older one changes nothing.
        if (last >= 0 && !restarted && count < last) return;
        long delta = last < 0 ? 0 : restarted ? count : count - last;
        String before = days.isEmpty() ? d : days.lastKey();
        Day x = day(d);
        if (d.compareTo(before) > 0) { loose = (int) delta; ahead = 0; }
        x.steps += (int) delta;
        x.hours[hour] += (int) delta;
        ahead = (int) Math.max(0, ahead - delta);
        last = count;
        boot = bootNow;
    }

    void detected() { ahead++; }

    /** The detector sometimes sees a step the counter rejects. Drop those once walking stops. */
    void settle() { ahead = 0; }

    int shown(String today) { Day x = days.get(today); return (x == null ? 0 : x.steps) + ahead; }

    /** What the app already shows for a day, for example after restoring a backup. */
    void known(String d, int n) { Day x = day(d); if (n > x.steps + 20) x.steps = n; }

    /**
     * Google's step log for a day. It lags behind the chip, so normally it changes nothing.
     * It fills in what the chip missed: a restart, or a time when nothing kept the chip switched on.
     */
    void logged(String d, int n, String today) {
        Day x = day(d);
        if (!d.equals(today) && loose > 0) {
            int move = Math.min(loose, Math.min(n - x.steps, day(today).steps));
            if (move > 0) { x.steps += move; day(today).steps -= move; loose -= move; }
        }
        if (n > x.steps + 20) x.steps = n;
    }

    void splitDone() { loose = 0; }

    Map<String, Day> all() { return days; }

    String save() {
        StringBuilder o = new StringBuilder().append(last).append(',').append(boot).append(',').append(loose);
        for (Map.Entry<String, Day> e : days.entrySet()) {
            o.append(';').append(e.getKey()).append('=').append(e.getValue().steps);
            for (int h : e.getValue().hours) o.append(',').append(h);
        }
        return o.toString();
    }

    static StepTally load(String s) {
        StepTally t = new StepTally();
        if (s == null || s.isEmpty()) return t;
        try {
            String[] parts = s.split(";"), head = parts[0].split(",");
            t.last = Long.parseLong(head[0]);
            t.boot = Integer.parseInt(head[1]);
            t.loose = Integer.parseInt(head[2]);
            for (int i = 1; i < parts.length; i++) {
                String[] kv = parts[i].split("="), v = kv[1].split(",");
                Day d = t.day(kv[0]);
                d.steps = Integer.parseInt(v[0]);
                for (int h = 0; h < 24; h++) d.hours[h] = Integer.parseInt(v[1 + h]);
            }
            return t;
        } catch (RuntimeException e) { return new StepTally(); }
    }
}
