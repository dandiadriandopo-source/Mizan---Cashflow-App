package com.dompetku.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;

/**
 * Widget "Catat suara". Android tidak mengizinkan widget merekam sendiri, jadi satu ketukan membuka Mizan langsung mendengarkan
 * (setelah kunci PIN/sidik jari bila aktif). Nama kelas dipertahankan supaya widget yang sudah terpasang tetap hidup.
 */
public class MizanWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        MizanWidgets.update(context, manager, MizanWidgets.Kind.VOICE, ids);
        MizanAlerts.scheduleMidnight(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        MizanWidgets.update(context, manager, MizanWidgets.Kind.VOICE, new int[] { id });
    }
}
