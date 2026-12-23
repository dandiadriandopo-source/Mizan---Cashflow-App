package com.dompetku.app;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/**
 * Ringkasan terakhir yang dikirim JS untuk widget dan pengingat. Hanya angka total dan pengaturan, bukan daftar transaksi.
 * Disimpan di noBackupFilesDir (tidak ikut Auto Backup). Kalau user menyembunyikan nominal, JS tidak mengirim angkanya sama sekali.
 */
final class MizanWidgetStore {
    private static final Object LOCK = new Object();

    /** Satu saran catatan yang siap ditampilkan. */
    static final class Suggestion {
        final String id, source, type;
        final long amount, at;

        Suggestion(String id, String source, String type, long amount, long at) {
            this.id = id;
            this.source = source;
            this.type = type;
            this.amount = amount;
            this.at = at;
        }
    }

    static final class State {
        /** false = Mizan belum pernah dibuka sejak widget ada, jadi belum ada angka. */
        boolean ready;
        boolean hide, listening, remind, suggest;
        /** true = disembunyikan lewat ikon mata; angkanya ada dan bisa ditampilkan lagi tanpa membuka Mizan. */
        boolean masked;
        /** "light", "dark", atau "system": pilihan Tampilan di aplikasi. */
        String theme = "system";
        boolean hasWallet;
        long balance;
        /** Data bulan berjalan, atau null kalau Mizan terlalu lama tidak dibuka. */
        JSONObject month;
        JSONObject limit, payday;
        JSONArray bills = new JSONArray();
        String remindAt = "21:00";
        String notedOn = "";
        long dayOut;
        List<Suggestion> suggestions = new ArrayList<>();
    }

    private MizanWidgetStore() {}

    private static File file(Context c) {
        return new File(c.getNoBackupFilesDir(), "widget-state.json");
    }

    static void save(Context c, JSONObject o) throws Exception {
        synchronized (LOCK) {
            File tmp = new File(c.getNoBackupFilesDir(), "widget-state.tmp");
            try (FileOutputStream out = new FileOutputStream(tmp)) {
                out.write(o.toString().getBytes(StandardCharsets.UTF_8));
            }
            if (!tmp.renameTo(file(c))) throw new java.io.IOException("Data widget gagal disimpan");
        }
    }

    private static JSONObject read(Context c) {
        synchronized (LOCK) {
            File f = file(c);
            if (!f.exists()) return null;
            try (FileInputStream in = new FileInputStream(f)) {
                byte[] buf = new byte[(int) f.length()];
                int n = 0, r;
                while (n < buf.length && (r = in.read(buf, n, buf.length - n)) > 0) n += r;
                return new JSONObject(new String(buf, 0, n, StandardCharsets.UTF_8));
            } catch (Exception e) {
                return null;
            }
        }
    }

    private static File maskFile(Context c) {
        return new File(c.getNoBackupFilesDir(), "widget-mask");
    }

    static void toggleMask(Context c) {
        File f = maskFile(c);
        try {
            if (!f.delete()) f.createNewFile();
        } catch (java.io.IOException ignored) {
            // gagal menyimpan: tampilan tidak berubah
        }
    }

    /** Hari baru: batas tetap, pemakaian kembali nol. */
    private static JSONObject emptied(JSONObject limit) {
        try {
            return new JSONObject(limit.toString()).put("used", 0).put("pct", 0);
        } catch (org.json.JSONException e) {
            return limit;
        }
    }

    static String today() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    static State load(Context c) {
        State s = new State();
        JSONObject o = read(c);
        if (o == null) return s;
        s.ready = true;
        s.hide = o.optBoolean("hide", true);
        s.listening = o.optBoolean("listening", false);
        s.remind = o.optBoolean("remind", false);
        s.suggest = o.optBoolean("suggest", false);
        s.remindAt = o.optString("remindAt", "21:00");
        s.notedOn = o.optString("notedOn", "");
        s.masked = !s.hide && maskFile(c).exists();
        if (s.masked) s.hide = true;
        s.theme = o.optString("theme", "system");
        s.hasWallet = o.optBoolean("hasWallet", false);
        s.balance = o.optLong("balance", 0);
        // Ganti hari/bulan tanpa membuka Mizan: angka lama tidak boleh tampil sebagai angka hari/bulan ini.
        String today = today();
        JSONObject months = o.optJSONObject("months");
        s.month = months == null ? null : months.optJSONObject(today.substring(0, 7));
        s.limit = o.optJSONObject("limit");
        s.payday = o.optJSONObject("payday");
        if (o.optJSONArray("bills") != null) s.bills = o.optJSONArray("bills");
        boolean sameDay = today.equals(o.optString("day", ""));
        if (sameDay) s.dayOut = o.optLong("dayOut", 0);
        if (!sameDay && s.limit != null) s.limit = emptied(s.limit);
        s.suggestions = suggestions(c, o);
        return s;
    }

    /** Gabungan usulan yang sudah diambil JS dan notifikasi yang masih menunggu di antrean native, terbaru dulu. */
    private static List<Suggestion> suggestions(Context c, JSONObject state) {
        List<Suggestion> out = new ArrayList<>();
        if (!state.optBoolean("listening", false)) return out;
        long oldest = System.currentTimeMillis() - MizanNotifStore.TTL;
        JSONArray saved = state.optJSONArray("inbox");
        for (int i = 0; saved != null && i < saved.length(); i++) {
            JSONObject x = saved.optJSONObject(i);
            if (x == null || x.optLong("at") < oldest) continue;
            out.add(new Suggestion(x.optString("id"), x.optString("src"), x.optString("type"), x.optLong("amt"), x.optLong("at")));
        }
        JSONObject names = state.optJSONObject("names");
        JSONArray queued = MizanNotifStore.peek(c);
        for (int i = 0; i < queued.length(); i++) {
            JSONObject x = queued.optJSONObject(i);
            if (x != null) out.add(fromQueue(x, names));
        }
        Collections.sort(out, (a, b) -> Long.compare(b.at, a.at));
        return out;
    }

    static Suggestion fromQueue(JSONObject x, JSONObject names) {
        String all = x.optString("title") + ". " + x.optString("text");
        String pkg = x.optString("pkg");
        String name = names == null ? "" : names.optString(pkg, "");
        return new Suggestion(x.optString("nid"), name.isEmpty() ? "Notifikasi" : name, MizanText.type(pkg, all), MizanText.amount(all), x.optLong("at"));
    }

    static JSONObject names(Context c) {
        JSONObject o = read(c);
        return o == null ? null : o.optJSONObject("names");
    }
}
