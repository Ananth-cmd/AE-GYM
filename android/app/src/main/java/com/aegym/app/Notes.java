package com.aegym.app;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;

/** All notifications the app can show. */
final class Notes {
    static final int WATER = 11, MORNING = 12, REST = 13, TIMER = 14, REPORT = 15, MONTH = 16;

    private Notes() {}

    static NotificationManager manager(Context c) {
        NotificationManager m = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        m.createNotificationChannel(new NotificationChannel("water", "Water and morning", NotificationManager.IMPORTANCE_DEFAULT));
        NotificationChannel rest = new NotificationChannel("rest", "Rest finished", NotificationManager.IMPORTANCE_HIGH);
        rest.enableVibration(true);
        rest.setVibrationPattern(new long[] { 0, 250, 120, 250 });
        m.createNotificationChannel(rest);
        // Late at night, so it only appears and never makes a sound.
        NotificationChannel report = new NotificationChannel("report", "Daily and monthly report", NotificationManager.IMPORTANCE_DEFAULT);
        report.setSound(null, null);
        report.enableVibration(false);
        m.createNotificationChannel(report);
        m.createNotificationChannel(new NotificationChannel("timer", "Rest countdown", NotificationManager.IMPORTANCE_LOW));
        return m;
    }

    static boolean allowed(Context c) {
        return Build.VERSION.SDK_INT < 33 || c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    private static PendingIntent open(Context c) {
        Intent i = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static NotificationCompat.Builder base(Context c, String channel, String title, String text) {
        return new NotificationCompat.Builder(c, channel).setSmallIcon(R.drawable.ic_stat).setColor(0xFFFF6B45).setContentTitle(title).setContentText(text).setStyle(new NotificationCompat.BigTextStyle().bigText(text)).setContentIntent(open(c)).setAutoCancel(true);
    }

    static void water(Context c, int id, String title, String text, int cup) {
        if (!allowed(c)) return;
        Intent i = new Intent(c, SipReceiver.class).putExtra("ml", cup).putExtra("id", id);
        PendingIntent p = PendingIntent.getBroadcast(c, id, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        manager(c).notify(id, base(c, "water", title, text).addAction(0, "Drank " + cup + " ml", p).build());
    }

    /** to: which report the tap opens, like "day:2026-01-31". */
    static void report(Context c, int id, String title, String text, String to) {
        if (!allowed(c)) return;
        Intent i = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra("open", to);
        PendingIntent p = PendingIntent.getActivity(c, id, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        manager(c).notify(id, base(c, "report", title, text).setContentIntent(p).build());
    }

    static void timer(Context c, long until, String title, String next) {
        if (!allowed(c)) return;
        Notification n = base(c, "timer", title, next).setWhen(until).setUsesChronometer(true).setChronometerCountDown(true).setOngoing(true).setOnlyAlertOnce(true).setAutoCancel(false).setTimeoutAfter(Math.max(1000, until - System.currentTimeMillis() + 1500)).build();
        manager(c).notify(TIMER, n);
    }

    static void restOver(Context c, String next) {
        if (!allowed(c)) return;
        manager(c).notify(REST, base(c, "rest", "Rest is over", next).setPriority(NotificationCompat.PRIORITY_HIGH).setCategory(NotificationCompat.CATEGORY_ALARM).setTimeoutAfter(120_000).build());
    }
}
