package com.aegym.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.fitness.FitnessLocal;
import com.google.android.gms.fitness.LocalRecordingClient;
import com.google.android.gms.fitness.data.LocalBucket;
import com.google.android.gms.fitness.data.LocalDataPoint;
import com.google.android.gms.fitness.data.LocalDataSet;
import com.google.android.gms.fitness.data.LocalDataType;
import com.google.android.gms.fitness.data.LocalField;
import com.google.android.gms.fitness.request.LocalDataReadRequest;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Arrays;
import java.util.Calendar;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "AE", permissions = {
    @Permission(alias = "activity", strings = { Manifest.permission.ACTIVITY_RECOGNITION }),
    @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
})
public class AePlugin extends Plugin {
    static volatile boolean visible = false;
    private boolean subscribed = false, live = false;
    /** The report a tapped notification asked for. */
    private String to = "";

    @Override
    public void load() {
        visible = true;
        Store.clearPhotos(getContext());
        ReminderWorker.schedule(getContext());
        ReportReceiver.arm(getContext());
        Notes.manager(getContext());
        tapped(getActivity().getIntent());
    }

    private boolean tapped(Intent i) {
        String x = i == null ? null : i.getStringExtra("open");
        // Coming back through the recent apps list repeats the old tap.
        if (x == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return false;
        i.removeExtra("open");
        to = x;
        return true;
    }

    @Override
    protected void handleOnNewIntent(Intent i) { if (tapped(i)) notifyListeners("open", new JSObject()); }

    @PluginMethod
    public void opened(PluginCall call) { call.resolve(new JSObject().put("to", to)); to = ""; }

    @Override
    protected void handleOnResume() {
        visible = true;
        Awake.touched();
        if (live) { StepSensor.start(getContext(), this::sendSteps); sendSteps(); }
    }

    @Override
    protected void handleOnPause() { visible = false; StepSensor.stop(getContext()); }

    // ---------- permissions ----------
    private boolean activityOk() { return Build.VERSION.SDK_INT < 29 || getPermissionState("activity") == PermissionState.GRANTED; }

    private JSObject state() {
        Context c = getContext();
        PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        JSObject o = new JSObject();
        o.put("activity", activityOk());
        o.put("usage", Store.usageAllowed(c));
        o.put("notifications", Notes.allowed(c));
        o.put("battery", pm.isIgnoringBatteryOptimizations(c.getPackageName()));
        return o;
    }

    @PluginMethod
    public void perms(PluginCall call) { call.resolve(state()); }

    @PluginMethod
    public void askActivity(PluginCall call) {
        if (activityOk()) call.resolve(state());
        else requestPermissionForAlias("activity", call, "asked");
    }

    @PluginMethod
    public void askNotifications(PluginCall call) {
        if (Notes.allowed(getContext())) call.resolve(state());
        else requestPermissionForAlias("notifications", call, "asked");
    }

    @PermissionCallback
    private void asked(PluginCall call) { call.resolve(state()); }

    @PluginMethod
    public void openUsage(PluginCall call) {
        Uri me = Uri.parse("package:" + getContext().getPackageName());
        try { getActivity().startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, me)); }
        catch (Exception e) { getActivity().startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)); }
        call.resolve();
    }

    @PluginMethod
    public void openBattery(PluginCall call) {
        // One yes/no question where the phone supports it, the settings list where it does not.
        try { getActivity().startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getContext().getPackageName()))); call.resolve(); }
        catch (Exception e) {
            try { getActivity().startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); call.resolve(); }
            catch (Exception e2) { call.reject("Could not open battery settings"); }
        }
    }

    // ---------- steps ----------
    /**
     * Steps per day since "start". The phone's step chip gives today's exact count, Google's log fills the holes.
     * "known" is what the app already shows for today. Afterwards every step is sent as a "steps" event.
     */
    @PluginMethod
    public void steps(PluginCall call) {
        if (!activityOk()) { call.reject("Steps are not allowed yet"); return; }
        long start = call.getLong("start", 0L);
        int known = call.getInt("known", 0);
        Context c = getContext();
        StepSensor.with(c, false, t -> t.known(Store.day(System.currentTimeMillis()), known));
        StepSensor.read(c, chip -> fromLog(c, start, log -> {
            String today = Store.day(System.currentTimeMillis());
            int[] hours = new int[24];
            JSArray days = new JSArray();
            StepSensor.with(c, true, t -> {
                if (log != null) {
                    for (Map.Entry<String, int[]> e : log.entrySet()) t.logged(e.getKey(), Arrays.stream(e.getValue()).sum(), today);
                    t.splitDone();
                }
                for (Map.Entry<String, StepTally.Day> e : t.all().entrySet()) days.put(new JSObject().put("day", e.getKey()).put("steps", e.getKey().equals(today) ? t.shown(today) : e.getValue().steps));
                int[] mine = t.day(today).hours, theirs = log == null || !log.containsKey(today) ? hours : log.get(today);
                for (int h = 0; h < 24; h++) hours[h] = Math.max(mine[h], theirs[h]);
            });
            JSArray byHour = new JSArray();
            for (int h : hours) byHour.put(h);
            call.resolve(new JSObject().put("days", days).put("hours", byHour).put("source", chip ? "chip" : log != null ? "log" : "none"));
            if (chip && !live && visible) { live = true; StepSensor.start(c, this::sendSteps); }
        }));
    }

    private void sendSteps() {
        notifyListeners("steps", new JSObject().put("day", Store.day(System.currentTimeMillis())).put("steps", StepSensor.shown(getContext())));
    }

    /** Google Play services keeps the step chip switched on in the background and remembers ten days, by hour. */
    private void fromLog(Context c, long start, Consumer<Map<String, int[]>> done) {
        if (GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(c, LocalRecordingClient.LOCAL_RECORDING_CLIENT_MIN_VERSION_CODE) != ConnectionResult.SUCCESS) { done.accept(null); return; }
        LocalRecordingClient client = FitnessLocal.getLocalRecordingClient(c);
        Runnable read = () -> {
            long end = System.currentTimeMillis();
            LocalDataReadRequest r = new LocalDataReadRequest.Builder().aggregate(LocalDataType.TYPE_STEP_COUNT_DELTA).bucketByTime(1, TimeUnit.HOURS).setTimeRange(start / 1000, Math.max(start / 1000 + 1, end / 1000), TimeUnit.SECONDS).build();
            client.readData(r).addOnSuccessListener(res -> {
                Map<String, int[]> out = new TreeMap<>();
                Calendar k = Calendar.getInstance();
                for (LocalBucket b : res.getBuckets()) {
                    int n = 0;
                    for (LocalDataSet s : b.getDataSets()) for (LocalDataPoint d : s.getDataPoints()) n += d.getValue(LocalField.FIELD_STEPS).asInt();
                    if (n == 0) continue;
                    long t = b.getStartTime(TimeUnit.MILLISECONDS);
                    k.setTimeInMillis(t);
                    out.computeIfAbsent(Store.day(t), x -> new int[24])[k.get(Calendar.HOUR_OF_DAY)] += n;
                }
                done.accept(out);
            }).addOnFailureListener(e -> done.accept(null));
        };
        if (subscribed) read.run();
        else client.subscribe(LocalDataType.TYPE_STEP_COUNT_DELTA).addOnSuccessListener(v -> { subscribed = true; read.run(); }).addOnFailureListener(e -> done.accept(null));
    }

    // ---------- sleep ----------
    @PluginMethod
    public void screenEvents(PluginCall call) {
        if (!Store.usageAllowed(getContext())) { call.reject("Usage access is not allowed yet"); return; }
        JSArray out = new JSArray();
        for (Store.Ev e : Store.screenEvents(getContext(), call.getLong("start", 0L), call.getLong("end", System.currentTimeMillis()))) out.put(new JSObject().put("t", e.t).put("k", e.k));
        call.resolve(new JSObject().put("events", out));
    }

    // ---------- reminders ----------
    @PluginMethod
    public void setReminders(PluginCall call) {
        SharedPreferences.Editor e = Store.prefs(getContext()).edit();
        for (String k : new String[] { "name", "day", "bed", "wake", "reportTitle", "reportText", "monthDay", "monthTitle", "monthText" }) e.putString(k, call.getString(k, ""));
        for (String k : new String[] { "targetMl", "cupMl", "loggedMl", "steps", "stepsFixed" }) e.putInt(k, (int) Math.round(call.getDouble(k, 0.0)));
        e.putLong("lastSipAt", call.getLong("lastSipAt", 0L));
        // "day" also moves on when a drink is tapped on a reminder. This one says when the report was written.
        e.putString("reportDay", call.getString("day", "")).putBoolean("report", call.getBoolean("report", false));
        e.putBoolean("water", call.getBoolean("water", true)).putBoolean("morning", call.getBoolean("morning", true)).apply();
        ReportReceiver.arm(getContext());
        if (call.getInt("loggedMl", 0) > 0) Notes.manager(getContext()).cancel(Notes.MORNING);
        ReminderWorker.schedule(getContext());
        call.resolve();
    }

    @PluginMethod
    public void drainSips(PluginCall call) {
        SharedPreferences p = Store.prefs(getContext());
        JSArray out = new JSArray();
        for (String s : p.getString("sips", "").split(";")) {
            String[] v = s.split(",");
            if (v.length == 2) out.put(new JSObject().put("t", Long.parseLong(v[0])).put("ml", Integer.parseInt(v[1])));
        }
        p.edit().remove("sips").apply();
        call.resolve(new JSObject().put("sips", out));
    }

    // ---------- rest timer ----------
    private PendingIntent restIntent(String next) {
        Intent i = new Intent(getContext(), RestReceiver.class).putExtra("next", next);
        return PendingIntent.getBroadcast(getContext(), Notes.REST, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    @PluginMethod
    public void startRest(PluginCall call) {
        String next = call.getString("next", "");
        long until = System.currentTimeMillis() + Math.round(call.getDouble("seconds", 90.0) * 1000);
        AlarmManager a = (AlarmManager) getContext().getSystemService(Context.ALARM_SERVICE);
        if (Build.VERSION.SDK_INT < 31 || a.canScheduleExactAlarms()) a.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, until, restIntent(next));
        else a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, until, restIntent(next));
        Notes.manager(getContext()).cancel(Notes.REST);
        Notes.timer(getContext(), until, call.getString("title", "Resting"), next);
        call.resolve();
    }

    @PluginMethod
    public void stopRest(PluginCall call) {
        ((AlarmManager) getContext().getSystemService(Context.ALARM_SERVICE)).cancel(restIntent(""));
        Notes.manager(getContext()).cancel(Notes.TIMER);
        Notes.manager(getContext()).cancel(Notes.REST);
        call.resolve();
    }

    @PluginMethod
    public void keepAwake(PluginCall call) {
        boolean on = call.getBoolean("on", false);
        long offAfter = Math.round(call.getDouble("offAfter", 0.0) * 1000);
        getActivity().runOnUiThread(() -> {
            if (on) Awake.on(getActivity().getWindow(), offAfter);
            else Awake.off();
        });
        call.resolve();
    }

    // ---------- files ----------
    private File dir() {
        File d = new File(getContext().getFilesDir(), "ae");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    @PluginMethod
    public void save(PluginCall call) {
        String key = call.getString("key", ""), json = call.getString("json", "");
        if (!key.matches("[a-z0-9-]+")) { call.reject("Bad file name"); return; }
        AtomicFile f = new AtomicFile(new File(dir(), key + ".json"));
        FileOutputStream o = null;
        try {
            o = f.startWrite();
            o.write(json.getBytes(StandardCharsets.UTF_8));
            f.finishWrite(o);
            call.resolve();
        } catch (IOException e) {
            f.failWrite(o);
            call.reject("Could not save", e);
        }
    }

    @PluginMethod
    public void load(PluginCall call) {
        JSObject docs = new JSObject();
        File[] files = dir().listFiles();
        if (files != null) for (File f : files) {
            String n = f.getName().replaceAll("\\.bak$|\\.new$", "");
            if (!n.endsWith(".json") || docs.has(n.replace(".json", ""))) continue;
            try { docs.put(n.replace(".json", ""), new String(new AtomicFile(new File(dir(), n)).readFully(), StandardCharsets.UTF_8)); }
            catch (IOException e) { call.reject("Could not read your saved data", e); return; }
        }
        call.resolve(new JSObject().put("docs", docs));
    }

    @PluginMethod
    public void wipe(PluginCall call) {
        File[] files = dir().listFiles();
        if (files != null) for (File f : files) f.delete();
        Store.prefs(getContext()).edit().clear().apply();
        StepSensor.forget();
        ReminderWorker.stop(getContext());
        ReportReceiver.arm(getContext());
        for (int id : new int[] { Notes.REPORT, Notes.MONTH }) Notes.manager(getContext()).cancel(id);
        call.resolve();
    }

    @PluginMethod
    public void exportFile(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, call.getString("name", "oxblood.json"));
        startActivityForResult(call, i, "exported");
    }

    @ActivityCallback
    private void exported(PluginCall call, ActivityResult r) {
        if (call == null) return;
        Uri to = r.getResultCode() == Activity.RESULT_OK && r.getData() != null ? r.getData().getData() : null;
        if (to == null) { call.resolve(new JSObject().put("saved", false)); return; }
        try (OutputStream o = getContext().getContentResolver().openOutputStream(to, "wt")) {
            o.write(call.getString("json", "").getBytes(StandardCharsets.UTF_8));
            call.resolve(new JSObject().put("saved", true));
        } catch (Exception e) { call.reject("Could not write the backup", e); }
    }

    // ---------- API key, encrypted with a key that never leaves the phone's secure hardware ----------
    private SecretKey master() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias("ae")) return (SecretKey) ks.getKey("ae", null);
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder("ae", KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return g.generateKey();
    }

    private SharedPreferences secrets() { return getContext().getSharedPreferences("ae_secret", Context.MODE_PRIVATE); }

    @PluginMethod
    public void setSecret(PluginCall call) {
        String k = call.getString("key", ""), v = call.getString("value", "");
        if (v.isEmpty()) { secrets().edit().remove(k).apply(); call.resolve(); return; }
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, master());
            byte[] out = c.doFinal(v.getBytes(StandardCharsets.UTF_8));
            secrets().edit().putString(k, Base64.encodeToString(c.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(out, Base64.NO_WRAP)).apply();
            call.resolve();
        } catch (Exception e) { call.reject("Could not store the key", e); }
    }

    @PluginMethod
    public void getSecret(PluginCall call) {
        JSObject r = new JSObject();
        String s = secrets().getString(call.getString("key", ""), null);
        try {
            if (s != null) {
                String[] p = s.split(":");
                Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
                c.init(Cipher.DECRYPT_MODE, master(), new GCMParameterSpec(128, Base64.decode(p[0], Base64.NO_WRAP)));
                r.put("value", new String(c.doFinal(Base64.decode(p[1], Base64.NO_WRAP)), StandardCharsets.UTF_8));
            }
        } catch (Exception e) { /* restored onto another phone: the key must be entered again */ }
        call.resolve(r);
    }
}
