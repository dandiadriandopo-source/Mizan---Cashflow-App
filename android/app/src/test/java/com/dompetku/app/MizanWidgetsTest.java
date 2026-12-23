package com.dompetku.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.Shadows;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.List;

/** Memasang setiap ukuran widget seperti yang dilakukan launcher, lalu memeriksa teksnya muat. Gambarnya disimpan di build/widget-preview. */
@RunWith(RobolectricTestRunner.class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = 35, qualifiers = "w411dp-h891dp-xhdpi")
public class MizanWidgetsTest {
    private Context c;

    @Before
    public void setUp() {
        c = RuntimeEnvironment.getApplication();
        MizanNotifStore.drain(c);
    }

    private JSONObject state(boolean hide) throws Exception {
        JSONObject o = new JSONObject().put("day", MizanWidgetStore.today()).put("notedOn", MizanWidgetStore.today()).put("hide", hide)
            .put("remind", true).put("remindAt", "21:00").put("suggest", true).put("listening", true)
            .put("names", new JSONObject().put("com.bca", "BCA"));
        if (!hide) o.put("monthIn", 17500000).put("monthOut", 14310000).put("dayOut", 185000);
        long now = System.currentTimeMillis();
        JSONArray inbox = new JSONArray();
        String[] src = { "GoPay", "BCA", "ShopeePay", "Mandiri" };
        for (int i = 0; i < src.length; i++) {
            JSONObject x = new JSONObject().put("id", "x" + i).put("src", src[i]).put("type", i == 1 ? "income" : "expense").put("at", now - i * 1000);
            if (!hide) x.put("amt", i == 1 ? 12500000 : 58000);
            inbox.put(x);
        }
        return o.put("inbox", inbox);
    }

    private View show(MizanWidgets.Kind k, MizanWidgets.Variant v) {
        FrameLayout host = new FrameLayout(c);
        View view = MizanWidgets.build(c, k, v, MizanWidgetStore.load(c)).apply(c, host);
        host.addView(view);
        float d = c.getResources().getDisplayMetrics().density;
        int w = Math.round(v.w * d), h = Math.round(v.h * d);
        for (int i = 0; i < 2; i++) { // autoSize baru pas setelah layout pertama
            host.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY));
            host.layout(0, 0, w, h);
        }
        return host;
    }

    /** Mengumpulkan semua teks yang terpotong atau keluar dari kotaknya. */
    private void checkFits(String where, View v, View root, List<String> bad) {
        if (v.getVisibility() != View.VISIBLE) return;
        if (v instanceof TextView) {
            TextView t = (TextView) v;
            String label = where + " \"" + t.getText() + "\"";
            if (t.getLayout().getEllipsisCount(0) > 0) bad.add(label + " terpotong");
            int room = t.getHeight() - t.getPaddingTop() - t.getPaddingBottom();
            if (t.getLayout().getHeight() > room) bad.add(label + " tinggi " + t.getLayout().getHeight() + " > " + room);
        }
        if (v != root) {
            View p = (View) v.getParent();
            if (v.getLeft() < 0 || v.getTop() < 0 || v.getRight() > p.getWidth() || v.getBottom() > p.getHeight()) bad.add(where + " " + v + " keluar dari wadahnya");
        }
        if (v instanceof ViewGroup) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) checkFits(where, ((ViewGroup) v).getChildAt(i), root, bad);
    }

    private void save(View v, String name) throws Exception {
        Bitmap b = Bitmap.createBitmap(v.getWidth(), v.getHeight(), Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(b);
        canvas.drawColor(Color.rgb(120, 110, 130));
        v.draw(canvas);
        File dir = new File("build/widget-preview");
        dir.mkdirs();
        try (FileOutputStream out = new FileOutputStream(new File(dir, name + ".png"))) {
            b.compress(Bitmap.CompressFormat.PNG, 100, out);
        }
    }

    private void all(String suffix) throws Exception {
        List<String> bad = new ArrayList<>();
        for (MizanWidgets.Kind k : MizanWidgets.Kind.values()) {
            for (MizanWidgets.Variant v : MizanWidgets.variants(k)) {
                String name = k.name().toLowerCase() + "-" + v.w + "x" + v.h + suffix;
                View view = show(k, v);
                save(view, name);
                checkFits(name, view, view, bad);
            }
        }
        assertTrue(String.join("\n", bad), bad.isEmpty());
    }

    @Test
    public void everySizeFits() throws Exception {
        MizanWidgetStore.save(c, state(false));
        all("");
    }

    @Test
    @Config(qualifiers = "+night")
    public void everySizeFitsDark() throws Exception {
        MizanWidgetStore.save(c, state(false));
        all("-gelap");
    }

    @Test
    @Config(sdk = 24)
    public void everySizeInflatesOnOldAndroid() throws Exception {
        MizanWidgetStore.save(c, state(false));
        for (MizanWidgets.Kind k : MizanWidgets.Kind.values()) for (MizanWidgets.Variant v : MizanWidgets.variants(k)) show(k, v);
    }

    @Test
    public void emptyStatesFit() throws Exception {
        new File(c.getNoBackupFilesDir(), "widget-state.json").delete();
        all("-baru");
        MizanWidgetStore.save(c, state(false).put("inbox", new JSONArray()).put("notedOn", ""));
        all("-kosong");
        MizanWidgetStore.save(c, state(false).put("inbox", new JSONArray()).put("listening", false));
        all("-nonaktif");
    }

    private String texts(View v) {
        if (v instanceof TextView) return ((TextView) v).getText() + "\n";
        StringBuilder s = new StringBuilder();
        if (v instanceof ViewGroup) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) s.append(texts(((ViewGroup) v).getChildAt(i)));
        return s.toString();
    }

    @Test
    public void hiddenAmountsNeverShowDigits() throws Exception {
        MizanWidgetStore.save(c, state(true));
        MizanNotifStore.append(c, "com.bca", "Transfer masuk", "Anda menerima Rp777.000", System.currentTimeMillis());
        for (MizanWidgets.Kind k : MizanWidgets.Kind.values()) for (MizanWidgets.Variant v : MizanWidgets.variants(k)) {
            String t = texts(show(k, v));
            assertFalse(t, t.matches("(?s).*Rp\\d.*") || t.contains("777"));
        }
        all("-sembunyi");
    }

    @Test
    public void yesterdaysNumbersAreNotShownAsToday() throws Exception {
        MizanWidgetStore.save(c, state(false).put("day", "2020-01-31"));
        MizanWidgetStore.State s = MizanWidgetStore.load(c);
        assertEquals(0, s.dayOut);
        assertEquals(0, s.monthOut);
    }

    private Notification only() {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        List<Notification> l = Shadows.shadowOf(nm).getAllNotifications();
        assertTrue(l.size() <= 1);
        return l.isEmpty() ? null : l.get(0);
    }

    private void incoming(String title, String text) throws Exception {
        MizanAlerts.suggest(c, MizanNotifStore.append(c, "com.bca", title, text, System.currentTimeMillis()));
    }

    @Test
    public void suggestionHidesDetailsOnLockScreen() throws Exception {
        MizanWidgetStore.save(c, state(false));
        incoming("Transfer masuk", "Anda menerima Rp777.000 dari BUDI. Saldo Rp9.000.000");
        Notification n = only();
        assertNotNull(n);
        assertTrue(n.extras.getCharSequence(Notification.EXTRA_TEXT).toString().contains("BCA · Rp777.000"));
        assertEquals(Notification.VISIBILITY_PRIVATE, n.visibility);
        String open = n.publicVersion.extras.getCharSequence(Notification.EXTRA_TITLE) + " " + n.publicVersion.extras.getCharSequence(Notification.EXTRA_TEXT);
        assertFalse(open, open.contains("777") || open.contains("BCA"));
        MizanAlerts.clearSuggestions(c);
        assertNull(only());
    }

    @Test
    public void promoDoesNotNotify() throws Exception {
        MizanWidgetStore.save(c, state(false));
        incoming("Promo", "Bayar pakai QRIS, cashback hingga Rp20.000");
        assertNull(only());
    }

    @Test
    public void suggestionRespectsSetting() throws Exception {
        MizanWidgetStore.save(c, state(false).put("suggest", false));
        incoming("Transfer masuk", "Anda menerima Rp777.000");
        assertNull(only());
    }

    @Test
    public void dailyReminderOnlyWhenNothingNoted() throws Exception {
        MizanWidgetStore.save(c, state(false));
        MizanAlerts.daily(c);
        assertNull(only());
        MizanWidgetStore.save(c, state(false).put("notedOn", ""));
        MizanAlerts.daily(c);
        assertNotNull(only());
    }

    @Test
    public void reminderAlarmFollowsSetting() throws Exception {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        MizanWidgetStore.save(c, state(false));
        MizanAlerts.schedule(c);
        assertEquals(1, Shadows.shadowOf(am).getScheduledAlarms().size());
        MizanWidgetStore.save(c, state(false).put("remind", false));
        MizanAlerts.schedule(c);
        assertEquals(0, Shadows.shadowOf(am).getScheduledAlarms().size());
    }
}
