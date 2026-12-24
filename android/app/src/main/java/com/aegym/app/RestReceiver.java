package com.aegym.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Fires when a rest period ends. Stays silent if the app is open, because the app chimes itself. */
public class RestReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        Notes.manager(c).cancel(Notes.TIMER);
        if (!AePlugin.visible) Notes.restOver(c, i.getStringExtra("next"));
    }
}
