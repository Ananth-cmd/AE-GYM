package com.aegym.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

/** "Drank it" button on a water notification. The app collects these the next time it opens. */
public class SipReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        int ml = i.getIntExtra("ml", 0);
        long now = System.currentTimeMillis();
        SharedPreferences p = Store.prefs(c);
        if (ml > 0) {
            String day = Store.day(now), old = p.getString("sips", "");
            int logged = day.equals(p.getString("day", "")) ? p.getInt("loggedMl", 0) : 0;
            p.edit().putString("sips", (old.isEmpty() ? "" : old + ";") + now + "," + ml).putString("day", day).putInt("loggedMl", logged + ml).putLong("lastSipAt", now).apply();
        }
        Notes.manager(c).cancel(i.getIntExtra("id", Notes.WATER));
    }
}
