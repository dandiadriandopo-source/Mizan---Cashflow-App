package com.dompetku.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;

import java.util.Calendar;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Menggambar semua widget Mizan. Setiap jenis punya beberapa tata letak; yang dipakai adalah yang terbesar yang masih muat. */
final class MizanWidgets {
    enum Kind { VOICE, SUMMARY, SUGGEST }

    /** Tata letak dan ukuran minimum (dp) yang dibutuhkannya. Urut dari kecil ke besar. */
    static final class Variant {
        final int layout, w, h, rows;

        Variant(int layout, int w, int h, int rows) {
            this.layout = layout;
            this.w = w;
            this.h = h;
            this.rows = rows;
        }
    }

    /** Lebar minimum supaya tombol "Catat" muat di samping nominal. Di bawah ini seluruh baris tetap bisa diketuk. */
    private static final int WITH_BUTTON = 204;

    static final Variant[] VOICE = {
        new Variant(R.layout.widget_voice_icon, 40, 40, 0),
        new Variant(R.layout.widget_voice, 120, 40, 0),
        new Variant(R.layout.widget_voice_square, 110, 110, 0),
        new Variant(R.layout.widget_voice_wide, 220, 56, 0),
    };
    static final Variant[] SUMMARY = {
        new Variant(R.layout.widget_sum_icon, 40, 40, 0),
        new Variant(R.layout.widget_sum_row, 120, 48, 0),
        new Variant(R.layout.widget_sum_square, 120, 120, 0),
        new Variant(R.layout.widget_sum_wide, 280, 56, 0),
        new Variant(R.layout.widget_sum_card, 230, 148, 0),
        new Variant(R.layout.widget_sum_large, 230, 206, 1),
        new Variant(R.layout.widget_sum_large, 230, 262, 2),
        new Variant(R.layout.widget_sum_large, 230, 318, 3),
    };
    static final Variant[] SUGGEST = {
        new Variant(R.layout.widget_sug_icon, 40, 40, 0),
        new Variant(R.layout.widget_sug_row, 120, 48, 0),
        new Variant(R.layout.widget_sug_row, WITH_BUTTON, 48, 0),
        new Variant(R.layout.widget_sug_list, 130, 110, 1),
        new Variant(R.layout.widget_sug_list, 130, 166, 2),
        new Variant(R.layout.widget_sug_list, 130, 222, 3),
        new Variant(R.layout.widget_sug_list, WITH_BUTTON, 110, 1),
        new Variant(R.layout.widget_sug_list, WITH_BUTTON, 166, 2),
        new Variant(R.layout.widget_sug_list, WITH_BUTTON, 222, 3),
        new Variant(R.layout.widget_sug_list, WITH_BUTTON, 278, 4),
    };

    private static final String[] MONTHS = { "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember" };

    private MizanWidgets() {}

    static Variant[] variants(Kind k) {
        return k == Kind.VOICE ? VOICE : k == Kind.SUMMARY ? SUMMARY : SUGGEST;
    }

    private static Class<?> provider(Kind k) {
        return k == Kind.VOICE ? MizanWidgetProvider.class : k == Kind.SUMMARY ? MizanSummaryWidget.class : MizanSuggestWidget.class;
    }

    static Variant pick(Kind k, int w, int h) {
        Variant best = null;
        for (Variant v : variants(k)) {
            if (v.w <= w && v.h <= h && (best == null || v.w * v.h >= best.w * best.h)) best = v;
        }
        return best == null ? variants(k)[0] : best;
    }

    static boolean any(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        if (m == null) return false;
        for (Kind k : Kind.values()) if (m.getAppWidgetIds(new ComponentName(c, provider(k))).length > 0) return true;
        return false;
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        if (m == null) return;
        for (Kind k : Kind.values()) update(c, m, k, m.getAppWidgetIds(new ComponentName(c, provider(k))));
    }

    static void update(Context c, AppWidgetManager m, Kind k, int[] ids) {
        if (ids == null || ids.length == 0) return;
        MizanWidgetStore.State s = MizanWidgetStore.load(c);
        for (int id : ids) m.updateAppWidget(id, views(c, k, s, m.getAppWidgetOptions(id)));
    }

    private static RemoteViews views(Context c, Kind k, MizanWidgetStore.State s, Bundle o) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            // Launcher memilih sendiri saat ukuran berubah, tanpa menunggu Mizan.
            Map<SizeF, RemoteViews> map = new LinkedHashMap<>();
            for (Variant v : variants(k)) map.put(new SizeF(v.w, v.h), build(c, k, v, s));
            return new RemoteViews(map);
        }
        int minW = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), maxW = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH);
        int minH = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT), maxH = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
        if (minW <= 0 || maxH <= 0) return build(c, k, variants(k)[1], s);
        return new RemoteViews(build(c, k, pick(k, maxW, minH), s), build(c, k, pick(k, minW, maxH), s));
    }

    static PendingIntent open(Context c, String action, String id) {
        Intent i = new Intent(c, MainActivity.class).setAction(action).putExtra(MainActivity.EXTRA_ID, id);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, id.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static RemoteViews build(Context c, Kind k, Variant v, MizanWidgetStore.State s) {
        RemoteViews r = new RemoteViews(c.getPackageName(), v.layout);
        if (k == Kind.VOICE) voice(c, r, v);
        else if (k == Kind.SUMMARY) summary(c, r, v, s);
        else suggest(c, r, v, s);
        return r;
    }

    private static void voice(Context c, RemoteViews r, Variant v) {
        r.setOnClickPendingIntent(android.R.id.background, open(c, MainActivity.ACTION_VOICE, ""));
        if (v.layout == R.layout.widget_voice_wide) r.setOnClickPendingIntent(R.id.w_add, open(c, MainActivity.ACTION_ADD, ""));
    }

    private static void summary(Context c, RemoteViews r, Variant v, MizanWidgetStore.State s) {
        r.setOnClickPendingIntent(android.R.id.background, open(c, Intent.ACTION_MAIN, ""));
        boolean show = s.ready && !s.hide;
        if (v.layout == R.layout.widget_sum_icon) {
            r.setTextViewText(R.id.w_out, show ? MizanText.compact(s.dayOut) : "•••");
            return;
        }
        boolean small = v.layout == R.layout.widget_sum_row || v.layout == R.layout.widget_sum_wide;
        r.setTextViewText(R.id.w_in, amount(s.monthIn, show, small));
        r.setTextViewText(R.id.w_out, amount(s.monthOut, show, small));
        if (v.layout == R.layout.widget_sum_row) return;
        r.setTextViewText(R.id.w_month, MONTHS[Calendar.getInstance().get(Calendar.MONTH)]);
        if (v.layout == R.layout.widget_sum_square) return;
        r.setOnClickPendingIntent(R.id.w_add, open(c, MainActivity.ACTION_ADD, ""));
        if (v.layout == R.layout.widget_sum_wide) return;
        r.setOnClickPendingIntent(R.id.w_voice, open(c, MainActivity.ACTION_VOICE, ""));
        r.setTextViewText(R.id.w_day, !s.ready ? "Buka Mizan sekali"
            : MizanWidgetStore.today().equals(s.notedOn) ? "Hari ini " + (show ? "-" : "") + amount(s.dayOut, show, false)
            : "Belum ada catatan");
        if (v.rows > 0) rows(c, r, v, s);
    }

    private static void suggest(Context c, RemoteViews r, Variant v, MizanWidgetStore.State s) {
        int n = s.suggestions.size();
        r.setOnClickPendingIntent(android.R.id.background, open(c, s.ready && !s.listening ? MainActivity.ACTION_SETTINGS : MainActivity.ACTION_INBOX, ""));
        if (v.layout == R.layout.widget_sug_icon) {
            r.setTextViewText(R.id.w_count, n > 99 ? "99+" : String.valueOf(n));
            return;
        }
        if (v.layout == R.layout.widget_sug_row) {
            boolean has = n > 0;
            r.setTextViewText(R.id.w_title, has ? title(s.suggestions.get(0), s) : emptyTitle(s));
            r.setTextViewText(R.id.w_sub, has ? sub(s.suggestions.get(0)) : emptySub(s));
            r.setViewVisibility(R.id.w_go, has && v.w >= WITH_BUTTON ? View.VISIBLE : View.GONE);
            if (has) r.setOnClickPendingIntent(android.R.id.background, open(c, MainActivity.ACTION_INBOX, s.suggestions.get(0).id));
            return;
        }
        r.setTextViewText(R.id.w_count, n > 99 ? "99+" : String.valueOf(n));
        r.setViewVisibility(R.id.w_count, n > 0 && v.w >= WITH_BUTTON ? View.VISIBLE : View.GONE);
        rows(c, r, v, s);
    }

    private static void rows(Context c, RemoteViews r, Variant v, MizanWidgetStore.State s) {
        List<MizanWidgetStore.Suggestion> l = s.suggestions;
        r.removeAllViews(R.id.w_list);
        r.setViewVisibility(R.id.w_list, l.isEmpty() ? View.GONE : View.VISIBLE);
        r.setViewVisibility(R.id.w_empty, l.isEmpty() ? View.VISIBLE : View.GONE);
        r.setTextViewText(R.id.w_empty_title, emptyTitle(s));
        r.setTextViewText(R.id.w_empty_sub, emptySub(s));
        r.setOnClickPendingIntent(R.id.w_empty, open(c, s.ready && !s.listening ? MainActivity.ACTION_SETTINGS : MainActivity.ACTION_INBOX, ""));
        for (int i = 0; i < Math.min(v.rows, l.size()); i++) {
            MizanWidgetStore.Suggestion x = l.get(i);
            RemoteViews row = new RemoteViews(c.getPackageName(), R.layout.widget_item);
            row.setTextViewText(R.id.w_title, title(x, s));
            row.setTextViewText(R.id.w_sub, v.w >= WITH_BUTTON ? sub(x) : x.source);
            row.setViewVisibility(R.id.w_go, v.w >= WITH_BUTTON ? View.VISIBLE : View.GONE);
            row.setOnClickPendingIntent(R.id.w_item, open(c, MainActivity.ACTION_INBOX, x.id));
            r.addView(R.id.w_list, row);
        }
    }

    private static String amount(long n, boolean show, boolean small) {
        return !show ? "Rp•••" : small ? "Rp" + MizanText.compact(n) : MizanText.rupiah(n);
    }

    private static String title(MizanWidgetStore.Suggestion x, MizanWidgetStore.State s) {
        boolean in = MizanText.INCOME.equals(x.type), out = MizanText.EXPENSE.equals(x.type);
        if (s.hide || x.amount <= 0) return in ? "Uang masuk" : out ? "Pengeluaran" : "Transaksi";
        return (in ? "+" : out ? "-" : "") + MizanText.rupiah(x.amount);
    }

    private static String sub(MizanWidgetStore.Suggestion x) {
        Calendar a = Calendar.getInstance(), now = Calendar.getInstance();
        a.setTimeInMillis(x.at);
        boolean today = a.get(Calendar.YEAR) == now.get(Calendar.YEAR) && a.get(Calendar.DAY_OF_YEAR) == now.get(Calendar.DAY_OF_YEAR);
        String when = today
            ? String.format(java.util.Locale.US, "%02d.%02d", a.get(Calendar.HOUR_OF_DAY), a.get(Calendar.MINUTE))
            : a.get(Calendar.DAY_OF_MONTH) + " " + MONTHS[a.get(Calendar.MONTH)].substring(0, 3);
        return x.source + " · " + when;
    }

    private static String emptyTitle(MizanWidgetStore.State s) {
        return !s.ready ? "Buka Mizan" : s.listening ? "Tidak ada saran" : "Saran belum aktif";
    }

    private static String emptySub(MizanWidgetStore.State s) {
        return !s.ready ? "untuk mulai" : s.listening ? "Sudah dicek" : "Ketuk untuk atur";
    }
}
