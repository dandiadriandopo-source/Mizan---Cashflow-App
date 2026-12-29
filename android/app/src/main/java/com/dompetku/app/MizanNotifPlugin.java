package com.dompetku.app;

import android.content.Intent;
import android.content.SharedPreferences;
import android.provider.Settings;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.HashSet;
import java.util.Set;

/** Jembatan JS untuk pembacaan notifikasi: status izin, buka layar izin, konfigurasi paket, ambil antrean. */
@CapacitorPlugin(name = "MizanNotif")
public class MizanNotifPlugin extends Plugin {

    @PluginMethod
    public void status(PluginCall call) {
        String flat = Settings.Secure.getString(getContext().getContentResolver(), "enabled_notification_listeners");
        boolean on = flat != null && flat.contains(getContext().getPackageName());
        if (on && !MizanNotifService.connected) MizanNotifService.rebind(getContext());
        JSObject r = new JSObject();
        r.put("listener", on);
        call.resolve(r);
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Layar izin tidak bisa dibuka: " + e.getMessage(), "error");
        }
    }

    @PluginMethod
    public void configure(PluginCall call) {
        boolean on = call.getBoolean("on", false);
        Set<String> pkgs = new HashSet<String>();
        try {
            JSArray arr = call.getArray("packages");
            if (arr != null) {
                for (int i = 0; i < arr.length(); i++) {
                    String p = arr.getString(i);
                    if (p != null && p.length() > 0) pkgs.add(p);
                }
            }
        } catch (Exception ignored) {
        }
        SharedPreferences sp = getContext().getSharedPreferences("mizan_notif", android.content.Context.MODE_PRIVATE);
        SharedPreferences.Editor ed = sp.edit().putBoolean("on", on).putStringSet("pkgs", pkgs);
        // Notifikasi dari sebelum fitur ini dinyalakan tidak pernah dibaca.
        if (on && !sp.getBoolean("on", false)) ed.putLong(MizanNotifService.SEEN, System.currentTimeMillis());
        ed.apply();
        call.resolve();
    }

    @PluginMethod
    public void drain(PluginCall call) {
        JSObject r = new JSObject();
        r.put("items", MizanNotifStore.drain(getContext()));
        // usulannya sekarang tampil di dalam Mizan, jadi notifikasi sarannya tidak diperlukan lagi
        MizanAlerts.clearSuggestions(getContext());
        call.resolve(r);
    }
}
