package com.dompetku.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;

/**
 * Widget daftar saran catatan dari notifikasi bank / e-wallet.
 */
public class MizanSuggestWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        MizanWidgets.update(context, manager, MizanWidgets.Kind.SUGGEST, ids);
        MizanAlerts.scheduleMidnight(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        MizanWidgets.update(context, manager, MizanWidgets.Kind.SUGGEST, new int[] { id });
    }
}
