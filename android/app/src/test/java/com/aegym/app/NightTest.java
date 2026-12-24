package com.aegym.app;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import org.junit.Test;

/** The same nights as tests/engine.test.ts, so the background job and the app always agree. */
public class NightTest {
    private final List<Store.Ev> ev = new ArrayList<>();

    /** Day 9 is yesterday, day 10 is today. */
    private static long at(int day, String hm) {
        Calendar k = Calendar.getInstance();
        k.set(2026, Calendar.JUNE, day, Integer.parseInt(hm.split(":")[0]), Integer.parseInt(hm.split(":")[1]), 0);
        k.set(Calendar.MILLISECOND, 0);
        return k.getTimeInMillis();
    }

    private NightTest use(int day, String a, String b) {
        ev.add(new Store.Ev(at(day, a), "on"));
        ev.add(new Store.Ev(at(day, a) + 1000, "unlock"));
        ev.add(new Store.Ev(at(day, b), "off"));
        ev.add(new Store.Ev(at(day, b) + 1, "lock"));
        return this;
    }

    private long[] night() { return Store.night(ev, at(9, "18:00")); }

    private void expect(long start, long end) {
        long[] n = night();
        assertArrayEquals(new long[] { start, end }, new long[] { n[0], n[1] });
    }

    @Test public void lastUseToFirstUse() { use(9, "18:10", "18:30").use(9, "22:00", "23:40").use(10, "07:15", "07:30").use(10, "09:00", "09:10"); expect(at(9, "23:40"), at(10, "07:15")); }

    @Test public void checkAtThreeIsOneNight() { use(9, "22:00", "23:30").use(10, "03:00", "03:06").use(10, "07:00", "07:20"); expect(at(9, "23:30"), at(10, "07:00")); assertEquals(444 * Store.MIN, night()[2]); }

    @Test public void eveningBreakIsNotTheStart() { use(9, "20:00", "21:00").use(9, "22:35", "22:45").use(10, "07:00", "07:20"); expect(at(9, "22:45"), at(10, "07:00")); }

    @Test public void lateSleeperCheckingAtSix() { use(9, "23:00", "23:59").use(10, "00:20", "02:00").use(10, "06:00", "06:04").use(10, "10:00", "10:30"); expect(at(10, "02:00"), at(10, "10:00")); }

    @Test public void ignoresScreenLitByNotification() {
        use(9, "22:00", "23:30");
        ev.add(new Store.Ev(at(10, "02:00"), "on"));
        ev.add(new Store.Ev(at(10, "02:00") + 8000, "off"));
        use(10, "07:00", "07:20");
        expect(at(9, "23:30"), at(10, "07:00"));
    }

    @Test public void worksWithoutALockScreen() {
        long[][] on = { { at(9, "23:00"), 1800000 }, { at(10, "02:00"), 8000 }, { at(10, "07:00"), 60000 }, { at(10, "09:00"), 600000 } };
        for (long[] o : on) { ev.add(new Store.Ev(o[0], "on")); ev.add(new Store.Ev(o[0] + o[1], "off")); }
        expect(at(9, "23:30"), at(10, "07:00"));
    }

    @Test public void deadBatteryCountsAsOff() {
        ev.add(new Store.Ev(at(9, "22:00"), "on"));
        ev.add(new Store.Ev(at(9, "22:00") + 5, "unlock"));
        ev.add(new Store.Ev(at(9, "23:50"), "shutdown"));
        ev.add(new Store.Ev(at(10, "07:30"), "startup"));
        use(10, "07:31", "08:00");
        expect(at(9, "23:50"), at(10, "07:31"));
    }

    @Test public void napsAndNoDataAreNotNights() { assertNull(night()); use(9, "18:00", "23:59").use(10, "02:00", "14:59"); assertNull(night()); }

    @Test public void unfinishedNightIsNotReported() { use(9, "22:00", "23:30"); assertNull(night()); }

    @Test public void usingThePhoneAfterWakingEndsTheNight() { use(9, "22:00", "23:30").use(10, "07:00", "07:08").use(10, "08:30", "09:00"); expect(at(9, "23:30"), at(10, "07:00")); }
}
