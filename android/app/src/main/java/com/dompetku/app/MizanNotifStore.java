package com.dompetku.app;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

/**
 * Antrean notifikasi bernominal dari aplikasi yang dipilih user. Disimpan di noBackupFilesDir
 * (tidak ikut Auto Backup), maksimal 60 item, kedaluwarsa 7 hari, dikosongkan saat diambil JS.
 */
final class MizanNotifStore {
    private static final Object LOCK = new Object();
    private static final int MAX = 60;
    static final long TTL = 7L * 24 * 3600 * 1000;

    private MizanNotifStore() {}

    private static File file(Context c) {
        return new File(c.getNoBackupFilesDir(), "notif-queue.json");
    }

    private static JSONArray read(Context c) {
        File f = file(c);
        if (!f.exists()) return new JSONArray();
        try {
            FileInputStream in = new FileInputStream(f);
            byte[] buf = new byte[(int) f.length()];
            int n = 0;
            while (n < buf.length) {
                int r = in.read(buf, n, buf.length - n);
                if (r < 0) break;
                n += r;
            }
            in.close();
            return new JSONArray(new String(buf, 0, n, StandardCharsets.UTF_8));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    private static void write(Context c, JSONArray a) {
        try {
            FileOutputStream out = new FileOutputStream(file(c));
            out.write(a.toString().getBytes(StandardCharsets.UTF_8));
            out.close();
        } catch (Exception ignored) {
        }
    }

    private static JSONArray prune(JSONArray a) {
        JSONArray out = new JSONArray();
        long now = System.currentTimeMillis();
        int start = Math.max(0, a.length() - MAX);
        for (int i = start; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && now - o.optLong("at", 0) < TTL) out.put(o);
        }
        return out;
    }

    /** Mengembalikan item yang baru disimpan, atau null kalau duplikat / gagal. */
    static JSONObject append(Context c, String pkg, String title, String text, long at) {
        synchronized (LOCK) {
            try {
                JSONArray a = prune(read(c));
                // abaikan pengiriman ulang notifikasi yang sama (aplikasi sering memperbarui notifikasinya)
                for (int i = 0; i < a.length(); i++) {
                    JSONObject o = a.optJSONObject(i);
                    if (o != null && pkg.equals(o.optString("pkg")) && title.equals(o.optString("title")) && text.equals(o.optString("text")) && Math.abs(at - o.optLong("at")) < 60000) return null;
                }
                JSONObject o = new JSONObject();
                o.put("nid", "n" + UUID.randomUUID().toString().replace("-", ""));
                o.put("pkg", pkg);
                o.put("title", title);
                o.put("text", text);
                o.put("at", at);
                a.put(o);
                write(c, prune(a));
                return o;
            } catch (Exception ignored) {
                return null;
            }
        }
    }

    /** Isi antrean tanpa mengosongkannya (untuk widget). */
    static JSONArray peek(Context c) {
        synchronized (LOCK) {
            return prune(read(c));
        }
    }

    static JSONArray drain(Context c) {
        synchronized (LOCK) {
            JSONArray a = prune(read(c));
            File f = file(c);
            if (f.exists()) f.delete();
            return a;
        }
    }
}
