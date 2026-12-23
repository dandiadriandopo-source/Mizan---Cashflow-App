package com.dompetku.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;

/**
 * Widget ringkasan pemasukan dan pengeluaran, dari seukuran ikon sampai kartu besar.
 */
public class MizanSummaryWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        MizanWidgets.update(context, manager, MizanWidgets.Kind.SUMMARY, ids);
        MizanAlerts.scheduleMidnight(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        MizanWidgets.update(context, manager, MizanWidgets.Kind.SUMMARY, new int[] { id });
    }
}
