package com.dompetku.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.service.notification.StatusBarNotification;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import org.json.JSONObject;

import java.util.Calendar;

/**
 * Dua notifikasi otomatis: pengingat bila seharian belum mencatat, dan saran catat setelah notifikasi uang masuk/keluar.
 * Di layar kunci, nominal dan nama bank diganti teks umum (VISIBILITY_PRIVATE + versi publik).
 */
final class MizanAlerts {
    private static final String CH_DAILY = "mizan-harian";
    private static final String CH_SUGGEST = "mizan-saran";
    private static final String TAG_DAILY = "mizan-harian";
    private static final String TAG_SUGGEST = "mizan-saran";
    private static final int ID_DAILY = 7001;
    private static final int ID_SUGGEST = 8000;

    private MizanAlerts() {}

    /* ---------- saran dari notifikasi bank ---------- */

    static void suggest(Context c, JSONObject item) {
        MizanWidgetStore.State s = MizanWidgetStore.load(c);
        if (!s.suggest) return;
        String all = item.optString("title") + ". " + item.optString("text");
        MizanWidgetStore.Suggestion x = MizanWidgetStore.fromQueue(item, MizanWidgetStore.names(c));
        // Hanya mengganggu user kalau uangnya jelas bergerak. Yang meragukan tetap masuk daftar usulan tanpa bunyi.
        if (x.type.isEmpty() || x.amount <= 0 || MizanText.isNoise(all)) return;
        channel(c, CH_SUGGEST, "Saran catat transaksi", "Muncul setelah ada notifikasi uang masuk atau keluar dari aplikasi yang kamu pilih");
        String title = MizanText.INCOME.equals(x.type) ? "Ada uang masuk, catat?" : "Ada pengeluaran, catat?";
        String body = s.hide ? x.source + ". Ketuk untuk cek dan simpan." : x.source + " · " + MizanText.rupiah(x.amount) + ". Ketuk untuk cek dan simpan.";
        PendingIntent open = MizanWidgets.open(c, MainActivity.ACTION_INBOX, x.id);
        NotificationCompat.Builder b = base(c, CH_SUGGEST, title, body, open)
            .setWhen(x.at)
            .setShowWhen(true)
            .setTimeoutAfter(MizanNotifStore.TTL)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setPublicVersion(base(c, CH_SUGGEST, "Mizan", "Ada saran catatan baru", open).build());
        post(c, TAG_SUGGEST, ID_SUGGEST + Math.floorMod(x.id.hashCode(), 1000), b);
    }

    static void clearSuggestions(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        for (StatusBarNotification n : nm.getActiveNotifications()) {
            if (TAG_SUGGEST.equals(n.getTag())) nm.cancel(TAG_SUGGEST, n.getId());
        }
    }

    /* ---------- pengingat harian ---------- */

    /** Dipanggil saat alarm berbunyi. Tidak mengirim apa pun kalau hari ini user sudah mencatat. */
    static void daily(Context c) {
        MizanWidgetStore.State s = MizanWidgetStore.load(c);
        if (!s.remind || MizanWidgetStore.today().equals(s.notedOn)) return;
        channel(c, CH_DAILY, "Pengingat belum mencatat", "Muncul hanya kalau seharian belum ada catatan");
        int n = s.suggestions.size();
        String body = n > 0
            ? "Ada " + n + " saran dari notifikasi yang bisa langsung kamu cek."
            : "Ada uang masuk atau keluar hari ini? Catat sebentar yuk.";
        post(c, TAG_DAILY, ID_DAILY, base(c, CH_DAILY, "Hari ini belum ada catatan", body,
            MizanWidgets.open(c, n > 0 ? MainActivity.ACTION_INBOX : MainActivity.ACTION_ADD, "")));
    }

    static void clearDaily(Context c) {
        NotificationManagerCompat.from(c).cancel(TAG_DAILY, ID_DAILY);
    }

    /** Alarm tidak presisi (tidak butuh izin alarm tepat waktu); Android bisa menggesernya beberapa menit. */
    static void schedule(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        MizanWidgetStore.State s = MizanWidgetStore.load(c);
        PendingIntent remind = alarm(c, MizanAlarmReceiver.ACTION_REMIND, 1);
        if (s.remind) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next(s.remindAt), remind);
        else am.cancel(remind);
        scheduleMidnight(c);
    }

    /**
     * Lewat tengah malam angka "hari ini" di widget harus kembali nol. Tidak membangunkan HP.
     * Terpisah dari pengingat, supaya pembaruan widget berkala tidak menggeser pengingat yang sedang tertunda ke besok.
     */
    static void scheduleMidnight(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent midnight = alarm(c, MizanAlarmReceiver.ACTION_NEW_DAY, 2);
        if (MizanWidgets.any(c)) am.set(AlarmManager.RTC, next("00:01"), midnight);
        else am.cancel(midnight);
    }

    private static PendingIntent alarm(Context c, String action, int code) {
        return PendingIntent.getBroadcast(c, code, new Intent(c, MizanAlarmReceiver.class).setAction(action),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static long next(String hhmm) {
        int h = 21, m = 0;
        if (hhmm.matches("([01]\\d|2[0-3]):[0-5]\\d")) {
            h = Integer.parseInt(hhmm.substring(0, 2));
            m = Integer.parseInt(hhmm.substring(3));
        }
        Calendar t = Calendar.getInstance();
        t.set(Calendar.HOUR_OF_DAY, h);
        t.set(Calendar.MINUTE, m);
        t.set(Calendar.SECOND, 0);
        t.set(Calendar.MILLISECOND, 0);
        if (t.getTimeInMillis() <= System.currentTimeMillis()) t.add(Calendar.DAY_OF_MONTH, 1);
        return t.getTimeInMillis();
    }

    /* ---------- umum ---------- */

    private static NotificationCompat.Builder base(Context c, String channel, String title, String body, PendingIntent open) {
        return new NotificationCompat.Builder(c, channel)
            .setSmallIcon(R.drawable.ic_stat_icon_config_sample)
            .setColor(0xFF2563EB)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setContentIntent(open)
            .setAutoCancel(true);
    }

    private static void channel(Context c, String id, String name, String desc) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        NotificationChannel ch = new NotificationChannel(id, name, NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription(desc);
        nm.createNotificationChannel(ch);
    }

    private static void post(Context c, String tag, int id, NotificationCompat.Builder b) {
        NotificationManagerCompat nm = NotificationManagerCompat.from(c);
        if (!nm.areNotificationsEnabled()) return;
        try {
            nm.notify(tag, id, b.build());
        } catch (SecurityException ignored) {
            // izin notifikasi dicabut
        }
    }
}
