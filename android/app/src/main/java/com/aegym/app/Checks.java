package com.aegym.app;

/** Works out when a background check could matter, so the phone can sleep the rest of the time. */
final class Checks {
    static final long MIN = 60_000L, DAY = 24 * 60 * MIN, NEVER = Long.MAX_VALUE;

    /** wake and bed are the usual times today. woke is when the phone saw you get up, 0 if it has not yet. */
    long now, wake, bed, woke, lastSip, reminded, beforeMidnight;
    /** spots: screen times may be read, so waking up can be noticed. */
    boolean spots, morning, water;
    int target, cup, logged;

    private long start() { return woke > 0 ? woke : wake; }

    /** The first moment you are nearly a full cup behind, or NEVER if that will not happen today. */
    long due() {
        double share = target > 0 ? (logged + cup * 0.9) / target : 2;
        if (!water || share > 1) return NEVER;
        long end = Math.max(bed - 90 * MIN, start() + 240 * MIN);
        long t = Math.max(start() + (long) Math.ceil(share * (end - start())), start() + 45 * MIN);
        t = Math.max(t, Math.max(lastSip, reminded) + 60 * MIN);
        return t > end || now > end ? NEVER : t;
    }

    /** Without a spotted wake-up, wait two hours past the usual time before assuming you are up. */
    private boolean up() { return woke > 0 || now >= wake + (spots ? 120 * MIN : 0); }

    boolean nudge() { return up() && now >= due(); }

    /** True when a check that is already planned is good enough. Opening the app must not keep pushing a late reminder back. */
    boolean keeps(long planned) {
        long n = next();
        return planned > now && (Math.abs(planned - n) < MIN || (planned < n && due() <= now));
    }

    long next() {
        long t = NEVER;
        boolean looking = spots && (morning || water);
        if (looking && woke == 0) {
            if (now < wake - 120 * MIN) t = wake - 120 * MIN;
            else if (now < wake + 120 * MIN) t = now + 15 * MIN;
            else if (now < wake + 360 * MIN) t = now + 30 * MIN;
        }
        if (up() || !spots) t = Math.min(t, due());
        if (looking) t = Math.min(t, wake + DAY - 120 * MIN);
        else if (water) t = Math.min(t, wake + DAY + 45 * MIN);
        // Steps: a look every few hours by day, and one before midnight so each day keeps its own.
        if (now >= wake && now < bed) t = Math.min(t, now + 180 * MIN);
        if (now < beforeMidnight - 5 * MIN) t = Math.min(t, beforeMidnight);
        return Math.max(Math.min(t, now + 12 * 60 * MIN), now + 15 * MIN);
    }
}
