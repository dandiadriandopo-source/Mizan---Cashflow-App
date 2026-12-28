package com.dompetku.app;

import static org.junit.Assert.assertEquals;

import android.app.Notification;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Process;
import android.service.notification.StatusBarNotification;

import org.json.JSONArray;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

import java.util.Collections;

/** Alur di HP: notifikasi masuk, disaring, lalu masuk antrean usulan. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35)
public class MizanNotifServiceTest {
    private static final String BCA = "com.bca";
    private Context c;
    private SharedPreferences sp;
    private MizanNotifService service;

    @Before
    public void setUp() {
        c = RuntimeEnvironment.getApplication();
        MizanNotifStore.drain(c);
        sp = c.getSharedPreferences("mizan_notif", Context.MODE_PRIVATE);
        sp.edit().clear().putBoolean("on", true).putStringSet("pkgs", Collections.singleton(BCA)).commit();
        service = Robolectric.buildService(MizanNotifService.class).create().get();
    }

    private Notification.Builder note(String title, String text) {
        return new Notification.Builder(c, "x").setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle(title).setContentText(text);
    }

    private StatusBarNotification post(String pkg, Notification n, long at) {
        return new StatusBarNotification(pkg, pkg, 1, null, 10001, 1, n, Process.myUserHandle(), null, at);
    }

    private void arrive(String pkg, Notification.Builder n) {
        service.onNotificationPosted(post(pkg, n.build(), System.currentTimeMillis()));
    }

    private String texts() {
        JSONArray a = MizanNotifStore.drain(c);
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < a.length(); i++) b.append(i > 0 ? "|" : "").append(a.optJSONObject(i).optString("text"));
        return b.toString();
    }

    @Test
    public void onlyRealTransactionsFromChosenAppsAreQueued() {
        arrive(BCA, note("BCA", "Transfer Rp50.000 ke BUDI berhasil"));
        arrive("com.lain", note("Lain", "Transfer Rp60.000 ke BUDI berhasil"));
        arrive(BCA, note("BCA", "Kode OTP 123456 untuk transfer Rp70.000"));
        arrive(BCA, note("BCA", "Pembayaran Rp80.000 gagal"));
        arrive(BCA, note("BCA", "Halo, cek fitur baru"));
        assertEquals("Transfer Rp50.000 ke BUDI berhasil", texts());
        sp.edit().putBoolean("on", false).commit();
        arrive(BCA, note("BCA", "Transfer Rp90.000 ke BUDI berhasil"));
        assertEquals("", texts());
    }

    @Test
    public void amountIsFoundInShortTextOrLines() {
        arrive(BCA, note("BCA", "Transfer Rp50.000 berhasil").setStyle(new Notification.BigTextStyle().bigText("Ketuk untuk melihat detail")));
        arrive(BCA, note("BCA", "2 pesan").setStyle(new Notification.InboxStyle().addLine("Uang masuk Rp75.000")));
        assertEquals("Transfer Rp50.000 berhasil|Uang masuk Rp75.000", texts());
    }

    @Test
    public void reconnectReadsOnlyWhatWasMissed() {
        long now = System.currentTimeMillis();
        StatusBarNotification old = post(BCA, note("BCA", "Transfer Rp10.000 ke A berhasil").build(), now - 5000);
        StatusBarNotification missed = post(BCA, note("BCA", "Transfer Rp20.000 ke B berhasil").build(), now + 5000);
        service.catchUp(new StatusBarNotification[]{old});   // pertama kali: belum ada penanda, jadi yang lama tidak dibaca
        assertEquals("", texts());
        service.catchUp(new StatusBarNotification[]{old, missed});
        assertEquals("Transfer Rp20.000 ke B berhasil", texts());
        service.catchUp(new StatusBarNotification[]{old, missed});
        assertEquals("", texts());
    }
}
