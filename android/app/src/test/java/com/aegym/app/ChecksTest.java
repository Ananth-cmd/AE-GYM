package com.aegym.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** Times are minutes since midnight. Usual wake 07:00, bed 23:00, target 2,400 ml, cup 300 ml. */
public class ChecksTest {
    private static final long MIN = Checks.MIN;

    private static Checks at(long minute) {
        Checks k = new Checks();
        k.now = minute * MIN; k.wake = 420 * MIN; k.bed = 1380 * MIN; k.beforeMidnight = 1435 * MIN;
        k.lastSip = k.reminded = -Checks.DAY;
        k.spots = k.morning = k.water = true;
        k.target = 2400; k.cup = 300;
        return k;
    }

    private static long next(Checks k) { return k.next() / MIN; }

    @Test public void sleepsThroughTheNight() {
        assertEquals(1435, next(at(1400)));
        Checks k = at(1435); k.woke = 420 * MIN; k.logged = 2400;
        assertEquals(1440 + 300, next(k));
        assertEquals(300, next(at(10)));
        assertEquals(300, next(at(200)));
    }

    @Test public void looksOftenOnlyAroundWaking() { assertEquals(435, next(at(420))); Checks k = at(600); k.reminded = 600 * MIN; assertEquals(630, next(k)); }

    @Test public void lieInsAreStillNoticed() { Checks k = at(720); k.reminded = 720 * MIN; assertEquals(750, next(k)); }

    @Test public void waitsUntilACupIsDue() {
        Checks k = at(480); k.woke = 420 * MIN; k.logged = 600; k.lastSip = 480 * MIN;
        long due = k.due() / MIN;
        assertEquals(420 + Math.round((600 + 270) / 2400.0 * 870), due, 1);
        assertEquals(480 + 180, next(k));
        k.now = (due - 5) * MIN; assertFalse(k.nudge());
        k.now = (due + 1) * MIN; assertTrue(k.nudge());
    }

    @Test public void neverNudgesTwiceInAnHour() { Checks k = at(900); k.woke = 420 * MIN; k.reminded = 860 * MIN; assertFalse(k.nudge()); assertEquals(920, next(k)); k.now = 920 * MIN; assertTrue(k.nudge()); }

    @Test public void openingTheAppDoesNotPostponeALateReminder() {
        Checks k = at(900); k.woke = 420 * MIN;
        assertTrue(k.due() <= k.now);
        assertTrue(k.keeps(905 * MIN));
        assertFalse(k.keeps(1000 * MIN));
        assertFalse(k.keeps(899 * MIN));
        // After a drink the old, earlier check is pointless and moves back.
        k.logged = 1800; k.lastSip = 900 * MIN;
        assertFalse(k.keeps(905 * MIN));
        assertTrue(k.keeps(k.next()));
    }

    @Test public void quietOnceEnoughIsIn() { Checks k = at(900); k.woke = 420 * MIN; k.logged = 2200; assertEquals(Checks.NEVER, k.due()); assertFalse(k.nudge()); }

    @Test public void noNudgesLateInTheEvening() { Checks k = at(1300); k.woke = 420 * MIN; assertFalse(k.nudge()); }

    @Test public void sameNudgesAsBeforeWithoutScreenTimes() { Checks k = at(464); k.spots = false; assertFalse(k.nudge()); k.now = 600 * MIN; assertTrue(k.nudge()); }

    @Test public void waitsWhenWakingWasNotSeen() { Checks k = at(530); assertFalse(k.nudge()); k.now = 545 * MIN; assertTrue(k.nudge()); }

    @Test public void everythingOffMeansAlmostNoChecks() { Checks k = at(60); k.spots = k.water = k.morning = false; assertEquals(60 + 720, next(k)); }

    @Test public void bedAfterMidnight() { Checks k = at(1380); k.bed = 1470 * MIN; k.woke = 540 * MIN; k.wake = 540 * MIN; k.logged = 2400; assertEquals(1435, next(k)); }

    /** A whole day: up at 06:50, drinking on time or ignoring every reminder. The old job ran 96 times. */
    private static int day(boolean drinks, int[] nudges) {
        long now = 5, sip = -9999, told = -9999;
        int runs = 0, logged = 0;
        while (now < 1440) {
            Checks k = at(now);
            if (now >= 410) k.woke = 410 * MIN;
            k.logged = logged; k.lastSip = sip * MIN; k.reminded = told * MIN;
            runs++;
            if (k.nudge()) { nudges[0]++; told = now; k.reminded = now * MIN; if (drinks) { logged += 300; sip = now; k.logged = logged; k.lastSip = now * MIN; } }
            long n = next(k);
            assertTrue(n >= now + 15);
            now = n;
        }
        return runs;
    }

    @Test public void aWholeDayTakesFewChecks() {
        int[] a = { 0 }, b = { 0 };
        int good = day(true, a), ignored = day(false, b);
        System.out.println("CHECKS drinks=" + good + " nudges=" + a[0] + " ignores=" + ignored + " nudges=" + b[0]);
        assertTrue(good <= 22);
        assertTrue(ignored <= 26);
        assertTrue(a[0] >= 6);
    }
}
