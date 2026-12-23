package com.dompetku.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Alarm pengingat harian dan pergantian hari, plus pemasangan ulang setelah HP menyala, aplikasi diperbarui, atau jam diubah. */
public class MizanAlarmReceiver extends BroadcastReceiver {
    static final String ACTION_REMIND = "com.dompetku.app.REMIND";
    /** Ikon mata di widget saldo. */
    static final String ACTION_TOGGLE = "com.dompetku.app.TOGGLE_AMOUNTS";
    static final String ACTION_NEW_DAY = "com.dompetku.app.NEW_DAY";

    @Override
    public void onReceive(Context context, Intent intent) {
        Context c = context.getApplicationContext();
        if (ACTION_TOGGLE.equals(intent.getAction())) {
            MizanWidgetStore.toggleMask(c);
            MizanWidgets.refresh(c);
            return;
        }
        if (ACTION_REMIND.equals(intent.getAction())) MizanAlerts.daily(c);
        MizanWidgets.refresh(c);
        MizanAlerts.schedule(c);
    }
}
