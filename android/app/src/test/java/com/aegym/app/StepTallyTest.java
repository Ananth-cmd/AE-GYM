package com.aegym.app;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class StepTallyTest {
    private static final String MON = "2026-06-08", TUE = "2026-06-09";
    private final StepTally t = new StepTally();

    /** The chip has counted 50,000 steps since the phone was last restarted. */
    private void installed() { t.counted(50_000, 7, MON, 9); }

    @Test public void startsAtZeroThenCountsEveryStep() {
        installed();
        assertEquals(0, t.shown(MON));
        for (int i = 1; i <= 137; i++) { t.counted(50_000 + i, 7, MON, 9); assertEquals(i, t.shown(MON)); }
    }

    @Test public void catchesUpOnStepsTakenWhileClosed() { installed(); t.counted(53_421, 7, MON, 14); assertEquals(3_421, t.shown(MON)); assertEquals(3_421, t.day(MON).hours[14]); }

    @Test public void fastStepsAreNotCountedTwice() {
        installed();
        for (int i = 1; i <= 5; i++) { t.detected(); assertEquals(i, t.shown(MON)); }
        t.counted(50_005, 7, MON, 9);
        assertEquals(5, t.shown(MON));
        t.detected(); t.counted(50_006, 7, MON, 9);
        assertEquals(6, t.shown(MON));
    }

    @Test public void falseFastStepsAreDroppedWhenYouStop() { installed(); t.detected(); t.detected(); t.counted(50_001, 7, MON, 9); assertEquals(2, t.shown(MON)); t.settle(); assertEquals(1, t.shown(MON)); }

    @Test public void readingsInTheWrongOrderChangeNothing() { installed(); t.counted(50_100, 7, MON, 9); t.counted(50_099, 7, MON, 9); t.counted(50_101, 7, MON, 9); assertEquals(101, t.shown(MON)); }

    @Test public void survivesARestart() {
        installed();
        t.counted(51_000, 7, MON, 10);
        t.counted(200, 8, MON, 11);
        assertEquals(1_200, t.shown(MON));
        // 60 steps were taken after the last look and before the restart. Google's log knows about them.
        t.logged(MON, 1_260, MON);
        t.counted(210, 8, MON, 11);
        assertEquals(1_270, t.shown(MON));
    }

    @Test public void restartWithMoreStepsThanBefore() { t.counted(300, 7, MON, 9); t.counted(500, 7, MON, 9); t.counted(900, 8, MON, 12); assertEquals(1_100, t.shown(MON)); }

    @Test public void newDayStartsFresh() { installed(); t.counted(58_000, 7, MON, 23); t.splitDone(); t.counted(58_040, 7, TUE, 7); assertEquals(40, t.shown(TUE)); assertEquals(8_000, t.day(MON).steps); }

    @Test public void lateReadingBelongsToTheDayOfTheStep() { installed(); t.counted(58_000, 7, MON, 22); t.counted(58_500, 7, MON, 23); assertEquals(8_500, t.day(MON).steps); assertEquals(0, t.shown(TUE)); }

    @Test public void lumpAcrossMidnightIsSplitByTheLog() {
        installed();
        t.counted(58_000, 7, MON, 21);
        t.counted(59_000, 7, TUE, 0);
        t.logged(MON, 8_700, TUE); t.logged(TUE, 300, TUE); t.splitDone();
        assertEquals(8_700, t.day(MON).steps);
        assertEquals(300, t.shown(TUE));
        t.counted(59_010, 7, TUE, 0);
        assertEquals(310, t.shown(TUE));
    }

    @Test public void aLaggingLogNeverLowersOrInflates() { installed(); t.counted(52_000, 7, MON, 12); t.logged(MON, 1_400, MON); assertEquals(2_000, t.shown(MON)); t.logged(MON, 2_012, MON); assertEquals(2_000, t.shown(MON)); }

    @Test public void logFillsTimeTheChipWasOff() { installed(); t.logged(MON, 2_500, MON); assertEquals(2_500, t.shown(MON)); t.counted(50_003, 7, MON, 12); assertEquals(2_503, t.shown(MON)); }

    @Test public void restoredBackupContinues() { installed(); t.known(MON, 4_000); t.counted(50_001, 7, MON, 12); assertEquals(4_001, t.shown(MON)); t.known(MON, 4_001); assertEquals(4_001, t.shown(MON)); }

    @Test public void savesAndLoads() {
        installed();
        t.counted(53_000, 7, MON, 12);
        StepTally u = StepTally.load(t.save());
        assertEquals(3_000, u.shown(MON));
        u.counted(53_005, 7, MON, 13);
        assertEquals(3_005, u.shown(MON));
        assertEquals(3_000, u.day(MON).hours[12]);
        assertEquals(0, StepTally.load("garbage;x").shown(MON));
    }
}
