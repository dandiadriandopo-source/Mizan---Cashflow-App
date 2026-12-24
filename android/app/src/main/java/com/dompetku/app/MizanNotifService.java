package com.dompetku.app;

import android.app.Notification;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.text.TextUtils;

import org.json.JSONObject;

import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Map;
import java.util.Set;

/**
 * Pendengar notifikasi (opt-in, perlu izin "Akses notifikasi" dari user di Pengaturan Android).
 * Privasi: hanya paket yang dipilih user; hanya notifikasi yang memuat nominal Rupiah (lihat MizanText.hasMoney); OTP / kode rahasia dibuang;
 * isi tidak pernah dicatat ke log dan tidak dikirim ke mana pun.
 */
public class MizanNotifService extends NotificationListenerService {
    private static final long REPEAT_MS = 10 * 60 * 1000;
    /** Saran yang baru dikirim, supaya notifikasi bank yang diperbarui berkali-kali tidak memunculkan saran berulang. */
    private final Map<String, Long> recent = new HashMap<>();

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            if (sbn == null) return;
            SharedPreferences sp = getSharedPreferences("mizan_notif", MODE_PRIVATE);
            if (!sp.getBoolean("on", false)) return;
            Set<String> pkgs = sp.getStringSet("pkgs", new HashSet<String>());
            String pkg = sbn.getPackageName();
            if (pkg == null || pkgs == null || !pkgs.contains(pkg)) return;
            Notification n = sbn.getNotification();
            if (n == null || (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
            Bundle e = n.extras;
            if (e == null) return;
            CharSequence t = e.getCharSequence(Notification.EXTRA_TITLE);
            CharSequence big = e.getCharSequence(Notification.EXTRA_BIG_TEXT);
            CharSequence small = e.getCharSequence(Notification.EXTRA_TEXT);
            CharSequence x = big == null ? small : big;
            String title = t == null ? "" : t.toString();
            String text = x == null ? "" : x.toString();
            // Rahasia dicari di SEMUA teks notifikasi, termasuk bagian yang tidak disimpan.
            String everything = TextUtils.join(" ", MizanText.nonEmpty(t, e.getCharSequence(Notification.EXTRA_TITLE_BIG), big, small,
                e.getCharSequence(Notification.EXTRA_SUB_TEXT), e.getCharSequence(Notification.EXTRA_SUMMARY_TEXT)));
            if (!MizanText.hasMoney(title + " " + text) || MizanText.isSecret(everything)) return;
            if (MizanText.isShopNoise(pkg, title + ". " + text)) return;
            if (title.length() > 200) title = title.substring(0, 200);
            if (text.length() > 600) text = text.substring(0, 600);
            JSONObject item = MizanNotifStore.append(getApplicationContext(), pkg, title, text, sbn.getPostTime());
            if (item == null) return;
            MizanWidgets.refresh(getApplicationContext());
            if (!isRepeat(pkg + "|" + title + "|" + text)) MizanAlerts.suggest(getApplicationContext(), item);
        } catch (Exception ignored) {
        }
    }

    private synchronized boolean isRepeat(String key) {
        long now = System.currentTimeMillis();
        for (Iterator<Long> it = recent.values().iterator(); it.hasNext(); ) if (now - it.next() > REPEAT_MS) it.remove();
        return recent.put(key, now) != null;
    }
}
