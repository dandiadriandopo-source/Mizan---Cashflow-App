package com.dompetku.app;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.os.Build;

import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Jembatan JS untuk widget dan pengingat otomatis: kirim ringkasan, cek izin, dan tawarkan pemasangan widget. */
@CapacitorPlugin(name = "MizanWidget")
public class MizanWidgetPlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        JSObject state = call.getObject("state");
        if (state == null) {
            call.reject("Data widget kosong");
            return;
        }
        Context c = getContext().getApplicationContext();
        try {
            MizanWidgetStore.save(c, state);
        } catch (Exception e) {
            call.reject("Data widget gagal disimpan");
            return;
        }
        MizanWidgets.refresh(c);
        MizanAlerts.schedule(c);
        if (MizanWidgetStore.today().equals(state.optString("notedOn"))) MizanAlerts.clearDaily(c);
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("notifications", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        r.put("canPin", Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && AppWidgetManager.getInstance(getContext()).isRequestPinAppWidgetSupported());
        call.resolve(r);
    }

    /** Membuka dialog bawaan launcher untuk menempelkan widget. */
    @PluginMethod
    public void pin(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            call.reject("Tidak didukung", "unsupported");
            return;
        }
        String kind = call.getString("kind", "");
        MizanWidgets.Kind k;
        try {
            k = MizanWidgets.Kind.valueOf(kind.toUpperCase(java.util.Locale.ROOT));
        } catch (IllegalArgumentException e) {
            call.reject("Widget tidak dikenal", "unknown");
            return;
        }
        boolean ok = AppWidgetManager.getInstance(getContext()).requestPinAppWidget(new ComponentName(getContext(), k.provider), null, null);
        if (ok) call.resolve();
        else call.reject("Launcher tidak mendukung", "unsupported");
    }
}
