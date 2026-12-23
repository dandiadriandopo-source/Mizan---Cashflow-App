package com.dompetku.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.os.Build;
import android.os.Bundle;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Menggambar semua widget Mizan dari ringkasan yang dikirim aplikasi (MizanWidgetStore). Tidak menghitung ulang aturan keuangan;
 * hanya hal yang bergantung pada tanggal hari ini (sisa hari, terlambat) dihitung di sini supaya benar tanpa membuka Mizan.
 */
final class MizanWidgets {
    /** Tata letak dan ukuran minimum (dp) yang dibutuhkannya. `n`: jumlah baris, atau 1 = tampilkan bagian tambahan. */
    static final class Variant {
        final int layout, w, h, n;

        Variant(int layout, int w, int h, int n) {
            this.layout = layout;
            this.w = w;
            this.h = h;
            this.n = n;
        }
    }

    private static Variant v(int layout, int w, int h, int n) {
        return new Variant(layout, w, h, n);
    }

    private static final Variant STAT = v(R.layout.w_stat, 110, 40, 0), STAT_SUB = v(R.layout.w_stat, 110, 64, 1);
    private static final Variant SQUARE = v(R.layout.w_square, 130, 116, 0), SQUARE_MORE = v(R.layout.w_square, 130, 152, 1);
    private static final Variant RING = v(R.layout.w_ring, 230, 144, 0), RING_BAR = v(R.layout.w_ring, 230, 164, 1);
    /** Lebar minimum supaya nominal atau tombol "Catat" muat di samping nama. */
    private static final int WIDE_ROW = 210;
    private static final Variant[] LIST = {
        STAT, STAT_SUB,
        v(R.layout.w_list, 130, 98, 1), v(R.layout.w_list, 130, 142, 2), v(R.layout.w_list, 130, 186, 3), v(R.layout.w_list, 130, 230, 4),
        v(R.layout.w_list, WIDE_ROW, 98, 1), v(R.layout.w_list, WIDE_ROW, 142, 2), v(R.layout.w_list, WIDE_ROW, 186, 3), v(R.layout.w_list, WIDE_ROW, 230, 4), v(R.layout.w_list, WIDE_ROW, 274, 5),
    };
    private static final Variant[] PROGRESS = { STAT, STAT_SUB, SQUARE, SQUARE_MORE, RING, RING_BAR };
    private static final Variant[] ACTION = { v(R.layout.w_tile, 40, 40, 0), v(R.layout.w_tile, 56, 56, 1), v(R.layout.w_action, 184, 56, 0) };

    enum Kind {
        BALANCE(MizanWidgetProviders.Balance.class, "home", STAT, STAT_SUB, SQUARE, SQUARE_MORE, v(R.layout.w_balance, 230, 138, 0), v(R.layout.w_balance, 230, 164, 1)),
        BUDGET(MizanWidgetProviders.Budget.class, "budget", PROGRESS),
        CASH(MizanWidgetProviders.Cash.class, "cash", STAT, STAT_SUB, SQUARE, SQUARE_MORE, v(R.layout.w_cash_mid, 230, 118, 0), v(R.layout.w_cash, 230, 210, 0)),
        GOAL(MizanWidgetProviders.Goal.class, "goal", PROGRESS),
        BILLS(MizanWidgetProviders.Bills.class, "bills", LIST),
        SCAN(MizanWidgetProviders.Scan.class, "scan", ACTION),
        QUICK(MizanWidgetProviders.Quick.class, "expense", v(R.layout.w_quick, 110, 52, 2), v(R.layout.w_quick, 140, 52, 3), v(R.layout.w_quick, 230, 72, 4), v(R.layout.w_quick_grid, 130, 144, 4)),
        VOICE(MizanWidgetProvider.class, "voice", ACTION),
        PAYDAY(MizanWidgetProviders.Payday.class, "payday", STAT, STAT_SUB, SQUARE, SQUARE_MORE),
        LIMIT(MizanWidgetProviders.Limit.class, "limit", PROGRESS),
        SUGGEST(MizanWidgetProviders.Suggest.class, "inbox", LIST);

        final Class<?> provider;
        final String to;
        final Variant[] variants;

        Kind(Class<?> provider, String to, Variant... variants) {
            this.provider = provider;
            this.to = to;
            this.variants = variants;
        }
    }

    private static final String[] MONTHS = { "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember" };
    private static final String[] DAYS = { "Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu" };
    private static final int[][] ROWS = {
        { R.id.w_row1, R.id.w_dot1, R.id.w_name1, R.id.w_info1, R.id.w_amt1, R.id.w_go1 },
        { R.id.w_row2, R.id.w_dot2, R.id.w_name2, R.id.w_info2, R.id.w_amt2, R.id.w_go2 },
        { R.id.w_row3, R.id.w_dot3, R.id.w_name3, R.id.w_info3, R.id.w_amt3, R.id.w_go3 },
        { R.id.w_row4, R.id.w_dot4, R.id.w_name4, R.id.w_info4, R.id.w_amt4, R.id.w_go4 },
        { R.id.w_row5, R.id.w_dot5, R.id.w_name5, R.id.w_info5, R.id.w_amt5, R.id.w_go5 },
    };

    private MizanWidgets() {}

    /* ---------- pembaruan ---------- */

    static Variant pick(Kind k, int w, int h) {
        Variant best = null;
        for (Variant v : k.variants) {
            if (v.w <= w && v.h <= h && (best == null || v.w * v.h >= best.w * best.h)) best = v;
        }
        return best == null ? k.variants[0] : best;
    }

    static boolean any(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        if (m == null) return false;
        for (Kind k : Kind.values()) if (m.getAppWidgetIds(new ComponentName(c, k.provider)).length > 0) return true;
        return false;
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        if (m == null) return;
        MizanWidgetStore.State s = null;
        for (Kind k : Kind.values()) {
            int[] ids = m.getAppWidgetIds(new ComponentName(c, k.provider));
            if (ids.length == 0) continue;
            if (s == null) s = MizanWidgetStore.load(c);
            update(c, m, k, ids, s);
        }
    }

    static void update(Context c, AppWidgetManager m, Kind k, int[] ids) {
        if (ids != null && ids.length > 0) update(c, m, k, ids, MizanWidgetStore.load(c));
    }

    private static void update(Context c, AppWidgetManager m, Kind k, int[] ids, MizanWidgetStore.State s) {
        RemoteViews all = null;
        for (int id : ids) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                // Launcher memilih sendiri saat ukuran berubah, jadi satu gambar cukup untuk semua widget sejenis.
                if (all == null) {
                    Map<SizeF, RemoteViews> map = new LinkedHashMap<>();
                    for (Variant v : k.variants) map.put(new SizeF(v.w, v.h), build(c, k, v, s));
                    all = new RemoteViews(map);
                }
                m.updateAppWidget(id, all);
            } else {
                m.updateAppWidget(id, sized(c, k, s, m.getAppWidgetOptions(id)));
            }
        }
    }

    private static RemoteViews sized(Context c, Kind k, MizanWidgetStore.State s, Bundle o) {
        int minW = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), maxW = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH);
        int minH = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT), maxH = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
        if (minW <= 0 || maxH <= 0) return build(c, k, k.variants[0], s);
        return new RemoteViews(build(c, k, pick(k, maxW, minH), s), build(c, k, pick(k, minW, maxH), s));
    }

    static PendingIntent open(Context c, String to) {
        Intent i = new Intent(c, MainActivity.class).setAction(MainActivity.ACTION_OPEN).putExtra(MainActivity.EXTRA_TO, to);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        // requestCode berbeda per tujuan: extra tidak ikut membedakan PendingIntent
        return PendingIntent.getActivity(c, to.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /* ---------- isi ---------- */

    static RemoteViews build(Context c, Kind k, Variant v, MizanWidgetStore.State s) {
        String[] empty = k == Kind.SCAN || k == Kind.QUICK || k == Kind.VOICE ? null : emptyState(k, s);
        int layout = empty == null ? v.layout : R.layout.w_empty;
        RemoteViews r = new RemoteViews(c.getPackageName(), layout);
        MizanSkin skin = new MizanSkin(c, s.theme);
        skin.apply(r, layout);
        r.setOnClickPendingIntent(android.R.id.background, open(c, empty == null ? k.to : empty[2]));
        if (empty != null) {
            r.setTextViewText(R.id.w_title, empty[0]);
            r.setTextViewText(R.id.w_sub, empty[1]);
            return r;
        }
        switch (k) {
            case BALANCE: balance(c, r, v, s, skin); break;
            case CASH: cash(c, r, v, s, skin); break;
            case BUDGET: {
                JSONObject b = s.month.optJSONObject("budget");
                progress(c, r, v, s, skin, b, "Anggaran " + month(v), "anggaran");
                break;
            }
            case GOAL: progress(c, r, v, s, skin, s.month.optJSONObject("goal"), "Target " + month(v), null); break;
            case LIMIT: progress(c, r, v, s, skin, s.limit, "Batas hari ini", "hari ini"); break;
            case PAYDAY: payday(r, v, s); break;
            case BILLS: bills(r, v, s, skin); break;
            case SUGGEST: suggest(c, r, v, s, skin); break;
            case QUICK: quick(c, r, v); break;
            default: action(r, v, k);
        }
        return r;
    }

    /** {judul, ajakan, tujuan} kalau belum ada yang bisa ditampilkan. */
    private static String[] emptyState(Kind k, MizanWidgetStore.State s) {
        String set = "Ketuk untuk atur";
        if (!s.ready) return new String[] { "Buka Mizan sekali", "untuk memuat data", "home" };
        if (s.month == null && (k == Kind.BALANCE || k == Kind.BUDGET || k == Kind.CASH || k == Kind.GOAL)) return new String[] { "Data sudah lama", "Ketuk untuk perbarui", "home" };
        switch (k) {
            case BUDGET: return s.month.isNull("budget") ? new String[] { "Belum ada anggaran", set, k.to } : null;
            case GOAL: return s.month.isNull("goal") ? new String[] { "Belum ada target", set, k.to } : null;
            case LIMIT: return s.limit == null ? new String[] { "Belum ada batas harian", set, k.to } : null;
            case PAYDAY: return s.payday == null || nextPayday(s) == null ? new String[] { "Hari gajian belum diatur", set, k.to } : null;
            case BILLS: return s.bills.length() == 0 ? new String[] { "Tidak ada tagihan", "Ketuk untuk tambah", k.to } : null;
            case SUGGEST:
                if (!s.listening) return new String[] { "Saran belum aktif", set, "settings" };
                return s.suggestions.isEmpty() ? new String[] { "Tidak ada saran", "Lihat daftar", k.to } : null;
            default: return null;
        }
    }

    private static void balance(Context c, RemoteViews r, Variant v, MizanWidgetStore.State s, MizanSkin skin) {
        long net = s.month.optLong("net");
        // Tanpa dompet, Dashboard juga menampilkan arus kas, bukan saldo.
        r.setTextViewText(R.id.w_label, s.hasWallet ? "Total saldo" : v.layout == R.layout.w_square ? "Arus kas" : "Arus kas " + month(v));
        r.setTextViewText(R.id.w_value, full(s.hasWallet ? s.balance : net, s));
        String in = brief(s.month.optLong("in"), s), out = brief(s.month.optLong("out"), s);
        boolean stat = v.layout == R.layout.w_stat;
        if (stat) {
            show(r, R.id.w_sub, v.n > 0);
            r.setTextViewText(R.id.w_sub, s.hasWallet ? net(net, s) + " bulan ini" : "Bulan ini");
            return;
        }
        show(r, R.id.w_sub, v.layout == R.layout.w_square || v.n > 0);
        r.setTextViewText(R.id.w_sub, s.hasWallet ? net(net, s) + " bulan ini" : "Pemasukan dikurangi pengeluaran");
        if (v.layout == R.layout.w_square) {
            show(r, R.id.w_track, false);
            show(r, R.id.w_more, v.n > 0);
            if (!s.hasWallet) r.setTextViewText(R.id.w_sub, "Bulan ini");
        } else show(r, R.id.w_div, v.n > 0);
        boolean roomy = v.layout == R.layout.w_balance || v.layout == R.layout.w_cash;
        pair(r, R.id.w_k1, R.id.w_v1, roomy ? "Pemasukan" : "Masuk", in);
        pair(r, R.id.w_k2, R.id.w_v2, roomy ? "Pengeluaran" : "Keluar", out);
        if (s.hasWallet && !s.hide && net != 0) skin.text(r, R.id.w_sub, net > 0 ? MizanSkin.Tone.IN : MizanSkin.Tone.OUT);
        eye(c, r, s);
    }

    private static void eye(Context c, RemoteViews r, MizanWidgetStore.State s) {
        r.setViewVisibility(R.id.w_eye, View.VISIBLE);
        r.setImageViewResource(R.id.w_eye, s.hide ? R.drawable.ic_w_eye_off : R.drawable.ic_w_eye);
        // Disembunyikan dari Setelan (misalnya karena kunci PIN): angkanya tidak ada di sini, jadi harus lewat Mizan dan PIN dulu.
        r.setOnClickPendingIntent(R.id.w_eye, s.hide && !s.masked ? open(c, "show") : PendingIntent.getBroadcast(c, 3,
            new Intent(c, MizanAlarmReceiver.class).setAction(MizanAlarmReceiver.ACTION_TOGGLE), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
    }

    private static void cash(Context c, RemoteViews r, Variant v, MizanWidgetStore.State s, MizanSkin skin) {
        long net = s.month.optLong("net");
        r.setTextViewText(R.id.w_label, "Arus kas " + month(v));
        r.setTextViewText(R.id.w_value, v.layout == R.layout.w_square ? (net > 0 && !s.hide ? "+" : "") + full(net, s) : net(net, s));
        if (!s.hide && net != 0) skin.text(r, R.id.w_value, net > 0 ? MizanSkin.Tone.IN : MizanSkin.Tone.OUT);
        String in = brief(s.month.optLong("in"), s), out = brief(s.month.optLong("out"), s);
        if (v.layout == R.layout.w_stat) {
            show(r, R.id.w_sub, v.n > 0);
            r.setTextViewText(R.id.w_sub, s.hide ? "Bulan ini" : "+" + MizanText.compact(s.month.optLong("in")) + "  -" + MizanText.compact(s.month.optLong("out")));
            return;
        }
        boolean roomy = v.layout == R.layout.w_balance || v.layout == R.layout.w_cash;
        pair(r, R.id.w_k1, R.id.w_v1, roomy ? "Pemasukan" : "Masuk", in);
        pair(r, R.id.w_k2, R.id.w_v2, roomy ? "Pengeluaran" : "Keluar", out);
        if (v.layout == R.layout.w_square) {
            show(r, R.id.w_eye, false);
            show(r, R.id.w_track, false);
            show(r, R.id.w_more, v.n > 0);
            r.setTextViewText(R.id.w_sub, "Bulan ini");
            return;
        }
        r.setTextViewText(R.id.w_label2, "Selisih");
        boolean large = v.layout == R.layout.w_cash;
        if (net < 0 && !s.hide) skin.minusPanel(r);
        r.setImageViewBitmap(R.id.w_chart, chart(c, s.month.optJSONArray("weeks"), large ? 220 : 110, large ? 64 : 76));
    }

    /** Anggaran, target tabungan, dan batas harian: angka utama, sisa, dan persentase. */
    private static void progress(Context c, RemoteViews r, Variant v, MizanWidgetStore.State s, MizanSkin skin, JSONObject o, String label, String what) {
        boolean spending = what != null;
        long cap = o.optLong("cap"), used = o.optLong("used"), left = cap - used;
        int pct = o.optInt("pct");
        boolean over = spending && pct >= 100, warn = spending && pct >= 80 && !over;
        MizanSkin.Tone tone = over ? MizanSkin.Tone.OUT : warn ? MizanSkin.Tone.WARN : MizanSkin.Tone.TEXT;
        String state = spending ? left < 0 ? "Terlewati" : "Tersisa" : left <= 0 ? "Tercapai" : "Terkumpul";
        String share = pct + (spending ? "% terpakai" : "% terkumpul");
        long main = spending ? Math.abs(left) : used;
        r.setTextViewText(R.id.w_label, label);
        if (v.layout == R.layout.w_ring) {
            r.setTextViewText(R.id.w_value, brief(main, s));
            r.setTextViewText(R.id.w_sub, state);
            r.setTextViewText(R.id.w_v1, spending ? brief(used, s) + " terpakai" : brief(cap, s));
            r.setTextViewText(R.id.w_k1, spending ? "dari " + brief(cap, s) : "Target");
            r.setTextViewText(R.id.w_pct, pct + "%");
            r.setImageViewBitmap(R.id.w_ring_track, ring(c, 100, 0xFFFFFFFF));
            r.setImageViewBitmap(R.id.w_ring, ring(c, pct, c.getColor(over ? R.color.w_bar_over : warn ? R.color.w_bar_warn : R.color.w_brand)));
            show(r, R.id.w_track, v.n > 0);
        } else if (v.layout == R.layout.w_stat) {
            r.setTextViewText(R.id.w_value, s.hide ? pct + "%" : brief(main, s));
            if (spending && !s.hide) r.setTextViewText(R.id.w_label, (left < 0 ? "Lewat " : "Sisa ") + what);
            r.setTextViewText(R.id.w_sub, s.hide ? spending ? "Terpakai" : "Terkumpul" : share);
            show(r, R.id.w_sub, v.n > 0);
        } else {
            show(r, R.id.w_eye, false);
            r.setTextViewText(R.id.w_value, full(main, s));
            if (spending) r.setTextViewText(R.id.w_label, (left < 0 ? "Lewat " : "Sisa ") + what);
            r.setTextViewText(R.id.w_sub, share);
            show(r, R.id.w_more, v.n > 0);
            pair(r, R.id.w_k1, R.id.w_v1, spending ? "Terpakai" : "Target", brief(spending ? used : cap, s));
            pair(r, R.id.w_k2, R.id.w_v2, spending ? "Batas" : "Kurang", brief(spending ? cap : Math.max(0, left), s));
        }
        if (over || warn) {
            skin.text(r, R.id.w_value, tone);
            skin.text(r, R.id.w_sub, tone);
        }
        fill(r, pct, over ? R.drawable.w_fill_over : warn ? R.drawable.w_fill_warn : R.drawable.w_fill_ok);
    }

    private static void fill(RemoteViews r, int pct, int drawable) {
        r.setImageViewResource(R.id.w_bar, drawable);
        r.setInt(R.id.w_bar, "setImageLevel", Math.max(0, Math.min(100, pct)) * 100);
    }

    private static String nextPayday(MizanWidgetStore.State s) {
        JSONArray l = s.payday.optJSONArray("dates");
        String today = MizanWidgetStore.today();
        if (today.equals(s.payday.optString("start"))) return today;
        for (int i = 0; l != null && i < l.length(); i++) if (l.optString(i).compareTo(today) >= 0) return l.optString(i);
        return null;
    }

    private static void payday(RemoteViews r, Variant v, MizanWidgetStore.State s) {
        String next = nextPayday(s), start = s.payday.optString("start");
        int days = daysUntil(next), length = Math.max(1, daysUntil(next) - daysUntil(start));
        // Lewat gajian tanpa membuka Mizan: sisa uang periode lama tidak berlaku lagi.
        boolean current = days > 0 && next.equals(s.payday.optJSONArray("dates").optString(0)) || days == 0 && next.equals(start);
        String left = current ? brief(s.payday.optLong("left"), s) : "Buka Mizan";
        r.setTextViewText(R.id.w_label, v.layout == R.layout.w_stat ? "Gajian " + date(next, false) : "Hari gajian");
        r.setTextViewText(R.id.w_value, days == 0 ? "Hari ini" : days == 1 ? "Besok" : days + " hari lagi");
        if (v.layout == R.layout.w_stat) {
            show(r, R.id.w_sub, v.n > 0);
            r.setTextViewText(R.id.w_sub, "Sisa " + left);
            return;
        }
        show(r, R.id.w_eye, false);
        r.setTextViewText(R.id.w_sub, DAYS[calendar(next).get(Calendar.DAY_OF_WEEK) - 1] + ", " + date(next, false));
        show(r, R.id.w_more, v.n > 0);
        pair(r, R.id.w_k1, R.id.w_v1, "Sisa uang", left);
        show(r, R.id.w_c2, false);
        r.setViewVisibility(R.id.w_k2, View.GONE);
        r.setViewVisibility(R.id.w_v2, View.GONE);
        fill(r, days == 0 ? 100 : 100 - days * 100 / length, R.drawable.w_fill_ok);
    }

    private static void bills(RemoteViews r, Variant v, MizanWidgetStore.State s, MizanSkin skin) {
        JSONObject first = s.bills.optJSONObject(0);
        if (v.layout == R.layout.w_stat) {
            r.setTextViewText(R.id.w_label, first.optString("name"));
            r.setTextViewText(R.id.w_value, brief(first.optLong("amt"), s));
            r.setTextViewText(R.id.w_sub, due(first.optString("due")));
            show(r, R.id.w_sub, v.n > 0);
            tone(r, skin, R.id.w_sub, first.optString("due"));
            return;
        }
        r.setTextViewText(R.id.w_label, "Tagihan");
        boolean wide = v.w >= WIDE_ROW;
        for (int i = 0; i < ROWS.length; i++) {
            JSONObject b = i < v.n ? s.bills.optJSONObject(i) : null;
            show(r, ROWS[i][0], b != null);
            if (b == null) continue;
            String day = b.optString("due"), amt = brief(b.optLong("amt"), s);
            r.setTextViewText(ROWS[i][2], b.optString("name"));
            r.setTextViewText(ROWS[i][3], wide ? daysUntil(day) < 0 ? due(day) : date(day, daysUntil(day) > 31) + (daysUntil(day) > 31 ? "" : " · " + due(day)) : daysUntil(day) < 0 ? amt + " · Telat" : amt + " · " + date(day, false));
            r.setTextViewText(ROWS[i][4], amt);
            show(r, ROWS[i][4], wide);
            int d = daysUntil(day);
            r.setImageViewResource(ROWS[i][1], d < 0 ? R.drawable.w_dot_late : d <= 3 ? R.drawable.w_dot_soon : R.drawable.w_dot_in);
            tone(r, skin, ROWS[i][3], day);
        }
    }

    private static void tone(RemoteViews r, MizanSkin skin, int id, String due) {
        int d = daysUntil(due);
        if (d <= 3) skin.text(r, id, d < 0 ? MizanSkin.Tone.OUT : MizanSkin.Tone.WARN);
    }

    private static void suggest(Context c, RemoteViews r, Variant v, MizanWidgetStore.State s, MizanSkin skin) {
        MizanWidgetStore.Suggestion first = s.suggestions.get(0);
        int n = s.suggestions.size();
        if (v.layout == R.layout.w_stat) {
            r.setTextViewText(R.id.w_label, n > 1 ? n + " saran catatan" : "Saran catatan");
            r.setTextViewText(R.id.w_value, title(first, s));
            r.setTextViewText(R.id.w_sub, first.source + " · " + when(first.at));
            show(r, R.id.w_sub, v.n > 0);
            r.setOnClickPendingIntent(android.R.id.background, open(c, "inbox:" + first.id));
            return;
        }
        boolean wide = v.w >= WIDE_ROW;
        r.setTextViewText(R.id.w_label, !wide ? n + " saran" : n > v.n ? "Saran catatan (" + n + ")" : "Saran catatan");
        for (int i = 0; i < ROWS.length; i++) {
            boolean has = i < v.n && i < n;
            show(r, ROWS[i][0], has);
            if (!has) continue;
            MizanWidgetStore.Suggestion x = s.suggestions.get(i);
            show(r, ROWS[i][1], false);
            show(r, ROWS[i][4], false);
            show(r, ROWS[i][5], wide);
            r.setTextViewText(ROWS[i][2], title(x, s));
            r.setTextViewText(ROWS[i][3], wide ? x.source + " · " + when(x.at) : x.source);
            r.setOnClickPendingIntent(ROWS[i][0], open(c, "inbox:" + x.id));
        }
    }

    private static void quick(Context c, RemoteViews r, Variant v) {
        String[] to = { "income", "expense", "transfer", "voice" };
        int[] box = { R.id.w_b1, R.id.w_b2, R.id.w_b3, R.id.w_b4 }, label = { R.id.w_t1, R.id.w_t2, R.id.w_t3, R.id.w_t4 };
        for (int i = 0; i < 4; i++) {
            r.setOnClickPendingIntent(box[i], open(c, to[i]));
            show(r, box[i], i < v.n);
            show(r, label[i], v.n == 4);
        }
    }

    private static void action(RemoteViews r, Variant v, Kind k) {
        boolean voice = k == Kind.VOICE;
        r.setImageViewResource(R.id.w_icon, voice ? R.drawable.ic_w_mic : R.drawable.ic_w_cam);
        r.setTextViewText(R.id.w_title, voice ? "Catat suara" : "Scan struk");
        if (v.layout == R.layout.w_action) r.setTextViewText(R.id.w_sub, voice ? "Ketuk, lalu bicara" : "Kamera atau galeri");
        else show(r, R.id.w_title, v.n > 0);
    }

    /* ---------- gambar ---------- */

    private static Bitmap ring(Context c, int pct, int color) {
        int px = Math.round(84 * Math.min(3f, c.getResources().getDisplayMetrics().density));
        Bitmap b = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeWidth(px * .1f);
        p.setColor(color);
        float in = px * .05f + 1;
        if (pct > 0) new Canvas(b).drawArc(new RectF(in, in, px - in, px - in), -90, 3.6f * Math.min(100, pct), false, p);
        return b;
    }

    /** Batang berpasangan per minggu (tanggal 1-7, 8-14, ...). Nominal disembunyikan = tanpa batang. */
    private static Bitmap chart(Context c, JSONArray weeks, int w, int h) {
        float d = Math.min(3f, c.getResources().getDisplayMetrics().density);
        Bitmap b = Bitmap.createBitmap(Math.round(w * d), Math.round(h * d), Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(b);
        canvas.scale(d, d);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        long max = 1;
        int n = weeks == null ? 0 : weeks.length();
        for (int i = 0; i < n; i++) max = Math.max(max, Math.max(weeks.optJSONArray(i).optLong(0), weeks.optJSONArray(i).optLong(1)));
        int slots = Math.max(4, n);
        float slot = (float) w / slots, bar = Math.min(12, slot * .3f);
        for (int i = 0; i < slots; i++) for (int j = 0; j < 2; j++) {
            long value = i < n ? weeks.optJSONArray(i).optLong(j) : 0;
            float x = slot * i + slot / 2 + (j == 0 ? -bar - 1 : 1), tall = value > 0 ? Math.max(4, (h - 2f) * value / max) : 2;
            p.setColor(value > 0 ? c.getColor(j == 0 ? R.color.w_brand : R.color.w_expense) : 0x33808A9A);
            canvas.drawRoundRect(new RectF(x, h - tall, x + bar, h), 2.5f, 2.5f, p);
        }
        return b;
    }

    /* ---------- teks ---------- */

    private static void show(RemoteViews r, int id, boolean visible) {
        r.setViewVisibility(id, visible ? View.VISIBLE : View.GONE);
    }

    private static void pair(RemoteViews r, int key, int value, String k, String v) {
        r.setTextViewText(key, k);
        r.setTextViewText(value, v);
    }

    private static String full(long n, MizanWidgetStore.State s) {
        return s.hide ? "Rp•••" : MizanText.rupiah(n);
    }

    private static String brief(long n, MizanWidgetStore.State s) {
        return s.hide ? "Rp•••" : (n < 0 ? "-Rp" : "Rp") + MizanText.compact(Math.abs(n));
    }

    private static String net(long n, MizanWidgetStore.State s) {
        return (n > 0 && !s.hide ? "+" : "") + brief(n, s);
    }

    /** Nama bulan berjalan, disingkat di widget yang sempit. */
    private static String month(Variant v) {
        String m = MONTHS[Calendar.getInstance().get(Calendar.MONTH)];
        return v.w < 200 || v.layout == R.layout.w_cash_mid ? m.substring(0, 3) : m;
    }

    private static Calendar calendar(String iso) {
        Calendar t = Calendar.getInstance();
        t.clear();
        t.set(Integer.parseInt(iso.substring(0, 4)), Integer.parseInt(iso.substring(5, 7)) - 1, Integer.parseInt(iso.substring(8, 10)), 12, 0);
        return t;
    }

    static int daysUntil(String iso) {
        return (int) Math.round((calendar(iso).getTimeInMillis() - calendar(MizanWidgetStore.today()).getTimeInMillis()) / 86400000.0);
    }

    private static String date(String iso, boolean year) {
        Calendar t = calendar(iso);
        boolean other = t.get(Calendar.YEAR) != Calendar.getInstance().get(Calendar.YEAR);
        return t.get(Calendar.DAY_OF_MONTH) + " " + MONTHS[t.get(Calendar.MONTH)].substring(0, 3) + (year && other ? " " + t.get(Calendar.YEAR) : "");
    }

    private static String due(String iso) {
        int d = daysUntil(iso);
        return d < 0 ? "Terlambat " + -d + " hari" : d == 0 ? "Hari ini" : d == 1 ? "Besok" : d + " hari lagi";
    }

    private static String title(MizanWidgetStore.Suggestion x, MizanWidgetStore.State s) {
        boolean in = MizanText.INCOME.equals(x.type), out = MizanText.EXPENSE.equals(x.type);
        if (s.hide || x.amount <= 0) return in ? "Uang masuk" : out ? "Pengeluaran" : "Transaksi";
        return (in ? "+" : out ? "-" : "") + MizanText.rupiah(x.amount);
    }

    private static String when(long at) {
        Calendar a = Calendar.getInstance(), now = Calendar.getInstance();
        a.setTimeInMillis(at);
        boolean today = a.get(Calendar.YEAR) == now.get(Calendar.YEAR) && a.get(Calendar.DAY_OF_YEAR) == now.get(Calendar.DAY_OF_YEAR);
        return today ? String.format(java.util.Locale.US, "%02d.%02d", a.get(Calendar.HOUR_OF_DAY), a.get(Calendar.MINUTE))
            : a.get(Calendar.DAY_OF_MONTH) + " " + MONTHS[a.get(Calendar.MONTH)].substring(0, 3);
    }
}
