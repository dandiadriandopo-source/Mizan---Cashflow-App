package com.dompetku.app;

import android.app.Notification;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import java.util.HashSet;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Pendengar notifikasi (opt-in, perlu izin "Akses notifikasi" dari user di Pengaturan Android).
 * Privasi: hanya paket yang dipilih user; hanya notifikasi yang memuat nominal Rp/IDR; OTP / kode rahasia dibuang;
 * isi tidak pernah dicatat ke log dan tidak dikirim ke mana pun.
 */
public class MizanNotifService extends NotificationListenerService {
    private static final Pattern MONEY = Pattern.compile("(?i)(rp\\.?|idr)\\s?\\d");
    private static final Pattern SECRET = Pattern.compile("(?i)(\\botp\\b|kode (verifikasi|rahasia|keamanan|otp)|jangan (berikan|bagikan|beri tahu)|\\bpin\\b|password|kata sandi)");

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
            CharSequence x = e.getCharSequence(Notification.EXTRA_BIG_TEXT);
            if (x == null) x = e.getCharSequence(Notification.EXTRA_TEXT);
            String title = t == null ? "" : t.toString();
            String text = x == null ? "" : x.toString();
            String all = title + " " + text;
            if (!MONEY.matcher(all).find() || SECRET.matcher(all).find()) return;
            if (title.length() > 200) title = title.substring(0, 200);
            if (text.length() > 600) text = text.substring(0, 600);
            MizanNotifStore.append(getApplicationContext(), pkg, title, text, sbn.getPostTime());
        } catch (Exception ignored) {
        }
    }
}
