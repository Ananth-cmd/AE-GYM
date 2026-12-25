package com.aegym.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import java.util.Calendar;
import java.util.TimeZone;
import org.junit.After;
import org.junit.Test;

public class ReportTest {
    private final TimeZone home = TimeZone.getDefault();

    @After public void back() { TimeZone.setDefault(home); }

    private static long at(int y, int m, int d, int h, int min) {
        Calendar k = Calendar.getInstance();
        k.clear();
        k.set(y, m - 1, d, h, min);
        return k.getTimeInMillis();
    }

    @Test public void comesTonight() { assertEquals(at(2026, 3, 10, 23, 59), Report.next(at(2026, 3, 10, 9, 0), "2026-03-09")); }

    @Test public void onlyOncePerDay() {
        long tomorrow = at(2026, 3, 11, 23, 59);
        assertEquals(tomorrow, Report.next(at(2026, 3, 10, 23, 59), "2026-03-10"));
        assertEquals(tomorrow, Report.next(at(2026, 3, 10, 23, 59) + 40_000, ""));
        // An alarm that the phone delivers a little early must not repeat itself a minute later.
        assertEquals(tomorrow, Report.next(at(2026, 3, 10, 23, 58), "2026-03-10"));
    }

    @Test public void crossesMonthAndYear() { assertEquals(at(2027, 1, 1, 23, 59), Report.next(at(2026, 12, 31, 23, 59), "2026-12-31")); }

    @Test public void staysAtTheSameClockTimeWhenClocksChange() {
        TimeZone.setDefault(TimeZone.getTimeZone("Europe/Berlin"));
        long n = Report.next(at(2026, 3, 28, 23, 59), "2026-03-28");
        assertEquals(at(2026, 3, 29, 23, 59), n);
        assertEquals("2026-03-29", Store.day(n));
        assertEquals(1, Report.age("2026-03-28", "2026-03-29"));
    }

    @Test public void knowsHowOldTheReportIs() {
        assertEquals(0, Report.age("2026-02-28", "2026-02-28"));
        assertEquals(2, Report.age("2026-02-27", "2026-03-01"));
        assertTrue(Report.age("", "2026-03-01") > Report.QUIET_AFTER);
        assertTrue(Report.age("2026-03-05", "2026-03-01") > Report.QUIET_AFTER);
    }

    @Test public void fillsInTheLastNumbers() { assertEquals("9,120 steps, 2.35 L", Report.fill("%steps% steps, %water% L", 9120, 2350)); }
}
