package com.dompetku.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;

/** Perilaku bersama semua widget. Setiap jenis hanya menyebutkan jenisnya. */
abstract class MizanWidgetBase extends AppWidgetProvider {
    abstract MizanWidgets.Kind kind();

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        MizanWidgets.update(context, manager, kind(), ids);
        MizanAlerts.scheduleMidnight(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        MizanWidgets.update(context, manager, kind(), new int[] { id });
    }
}
