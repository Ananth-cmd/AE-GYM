package com.aegym.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

/** Shows the report of the day at 23:59. One alarm a day, which then sets the next one. Nothing runs in between. */
public class ReportReceiver extends BroadcastReceiver {
    static void arm(Context c) {
        SharedPreferences p = Store.prefs(c);
        AlarmManager a = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        long t = Report.next(System.currentTimeMillis(), p.getString("reportShown", ""));
        PendingIntent i = PendingIntent.getBroadcast(c, Notes.REPORT, new Intent(c, ReportReceiver.class).putExtra("day", Store.day(t)), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        if (!p.getBoolean("report", false)) { a.cancel(i); return; }
        if (Build.VERSION.SDK_INT < 31 || a.canScheduleExactAlarms()) a.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, i);
        else a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, i);
    }

    @Override
    public void onReceive(Context c, Intent i) {
        // The phone was restarted, the app was updated, or the clock was changed: the alarm has to be set again.
        if (i.getAction() != null) { arm(c); return; }
        String day = i.getStringExtra("day");
        if (day == null) return;
        PendingResult r = goAsync();
        // The last steps of the day belong in the report.
        StepSensor.read(c, chip -> {
            try { show(c, day, chip); } finally { arm(c); r.finish(); }
        });
    }

    private static void show(Context c, String day, boolean chip) {
        SharedPreferences p = Store.prefs(c);
        if (!p.getBoolean("report", false) || day.equals(p.getString("reportShown", ""))) return;
        p.edit().putString("reportShown", day).apply();
        String made = p.getString("reportDay", "");
        boolean fresh = day.equals(made);
        // After a few days without the app, it leaves you alone.
        if (Report.age(made, day) > Report.QUIET_AFTER) return;
        int steps = Math.max(fresh ? p.getInt("steps", 0) : 0, chip ? StepSensor.shown(c, day) + (fresh ? p.getInt("stepsFixed", 0) : 0) : 0);
        int water = day.equals(p.getString("day", "")) ? p.getInt("loggedMl", 0) : 0;
        String title = fresh ? p.getString("reportTitle", "") : "How was today, " + p.getString("name", "you") + "?";
        String text = fresh ? p.getString("reportText", "") : (steps + water > 0 ? "%steps% steps, %water% L of water. " : "") + "Add what you ate and you get the full report. A quiet day is fine too.";
        if (!title.isEmpty()) Notes.report(c, Notes.REPORT, title, Report.fill(text, steps, water), "day:" + day);
        if (day.equals(p.getString("monthDay", ""))) Notes.report(c, Notes.MONTH, p.getString("monthTitle", ""), p.getString("monthText", ""), "month:" + day.substring(0, 7));
    }
}
