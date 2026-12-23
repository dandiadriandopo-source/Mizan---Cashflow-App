package com.dompetku.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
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
import java.util.Calendar;
import java.util.List;
import java.util.Locale;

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

    private static String day(int offset) {
        Calendar t = Calendar.getInstance();
        t.add(Calendar.DATE, offset);
        return String.format(Locale.US, "%04d-%02d-%02d", t.get(Calendar.YEAR), t.get(Calendar.MONTH) + 1, t.get(Calendar.DAY_OF_MONTH));
    }

    private static JSONObject part(boolean hide, long cap, long used, int pct) throws Exception {
        JSONObject o = new JSONObject().put("pct", pct);
        return hide ? o : o.put("cap", cap).put("used", used);
    }

    private static JSONObject bill(boolean hide, String name, int in, long amt) throws Exception {
        JSONObject o = new JSONObject().put("name", name).put("due", day(in)).put("late", in < 0);
        return hide ? o : o.put("amt", amt);
    }

    private JSONObject month(JSONObject state) throws Exception {
        return state.getJSONObject("months").getJSONObject(MizanWidgetStore.today().substring(0, 7));
    }

    private JSONObject state(boolean hide) throws Exception {
        JSONObject o = new JSONObject().put("day", MizanWidgetStore.today()).put("notedOn", MizanWidgetStore.today()).put("hide", hide)
            .put("remind", true).put("remindAt", "21:00").put("suggest", true).put("listening", true)
            .put("names", new JSONObject().put("com.bca", "BCA"));
        o.put("theme", "system").put("hasWallet", true).put("limit", part(hide, 100000, 85000, 85))
            .put("payday", new JSONObject().put("start", day(-10)).put("dates", new JSONArray().put(day(19)).put(day(49))).put("left", 2850000))
            .put("bills", new JSONArray().put(bill(hide, "Kartu kredit BCA", -2, 1250000)).put(bill(hide, "Listrik", 0, 350000)).put(bill(hide, "Internet rumah", 2, 275000))
                .put(bill(hide, "Netflix", 9, 65000)).put(bill(hide, "Cicilan motor", 40, 1100000)));
        JSONObject m = new JSONObject().put("budget", part(hide, 5000000, 2700000, 54).put("total", true)).put("goal", part(hide, 25000000, 12500000, 50));
        if (!hide) {
            m.put("in", 17500000).put("out", 14310000).put("net", 3190000);
            m.put("weeks", new JSONArray("[[12500000,2300000],[0,4100000],[5000000,3000000],[0,4910000],[0,0]]"));
            o.put("balance", 128450000).put("dayOut", 85000);
        }
        o.put("months", new JSONObject().put(MizanWidgetStore.today().substring(0, 7), m));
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
            // nama tagihan ditulis user, panjangnya bebas: boleh diakhiri titik-titik
            boolean named = t.getText().toString().matches("Kartu kredit BCA|Internet rumah");
            if (!named && t.getLayout().getEllipsisCount(0) > 0) bad.add(label + " terpotong");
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
            for (MizanWidgets.Variant v : k.variants) {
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
        for (MizanWidgets.Kind k : MizanWidgets.Kind.values()) for (MizanWidgets.Variant v : k.variants) show(k, v);
    }

    @Test
    public void emptyStatesFit() throws Exception {
        new File(c.getNoBackupFilesDir(), "widget-state.json").delete();
        all("-baru");
        JSONObject none = new JSONObject().put("budget", JSONObject.NULL).put("goal", JSONObject.NULL).put("in", 0).put("out", 0).put("net", 0);
        JSONObject o = state(false).put("inbox", new JSONArray()).put("hasWallet", false).put("limit", JSONObject.NULL).put("payday", JSONObject.NULL).put("bills", new JSONArray());
        o.getJSONObject("months").put(MizanWidgetStore.today().substring(0, 7), none);
        MizanWidgetStore.save(c, o);
        all("-kosong");
        MizanWidgetStore.save(c, state(false).put("inbox", new JSONArray()).put("listening", false));
        assertTrue(widget(MizanWidgets.Kind.SUGGEST, 0).contains("Saran belum aktif"));
        assertTrue(widget(MizanWidgets.Kind.PAYDAY, 0).contains("hari lagi"));
    }

    /** Angka besar, minus, dan anggaran lewat batas. */
    @Test
    public void extremeNumbersFit() throws Exception {
        JSONObject o = state(false).put("balance", -12345678901L).put("limit", part(false, 100000, 1250000, 1250));
        month(o).put("in", 9876543210L).put("out", 9876543210L).put("net", -8888888890L)
            .put("budget", part(false, 5000000, 5450000, 109)).put("goal", part(false, 25000000000L, 21500000000L, 86));
        MizanWidgetStore.save(c, o);
        assertTrue(widget(MizanWidgets.Kind.BUDGET, 1).contains("Lewat anggaran"));
        all("-ekstrem");
    }

    private String widget(MizanWidgets.Kind k, int i) {
        return texts(show(k, k.variants[i]));
    }

    private int brightness(View root) {
        Bitmap b = Bitmap.createBitmap(root.getWidth(), root.getHeight(), Bitmap.Config.ARGB_8888);
        root.draw(new Canvas(b));
        return Color.red(b.getPixel(root.getWidth() / 2, 4));
    }

    @Test
    public void themeFollowsMizanNotPhone() throws Exception {
        MizanWidgetStore.save(c, state(false).put("theme", "dark")); // HP terang
        all("-app-gelap");
        for (MizanWidgets.Kind k : MizanWidgets.Kind.values()) assertTrue(k.name(), brightness(show(k, k.variants[1])) < 60);
        MizanWidgetStore.save(c, state(false).put("theme", "light"));
        for (MizanWidgets.Kind k : MizanWidgets.Kind.values()) assertTrue(k.name(), brightness(show(k, k.variants[1])) > 240);
    }

    @Test
    @Config(qualifiers = "+night")
    public void lightThemeOnDarkPhone() throws Exception {
        MizanWidgetStore.save(c, state(false).put("theme", "light"));
        all("-app-terang");
        for (MizanWidgets.Kind k : MizanWidgets.Kind.values()) assertTrue(k.name(), brightness(show(k, k.variants[1])) > 240);
        MizanWidgetStore.save(c, state(false));
        for (MizanWidgets.Kind k : MizanWidgets.Kind.values()) assertTrue(k.name(), brightness(show(k, k.variants[1])) < 60);
    }

    @Test
    public void eyeMasksEveryWidgetAndBack() throws Exception {
        MizanWidgetStore.save(c, state(false));
        Intent toggle = new Intent(c, MizanAlarmReceiver.class).setAction(MizanAlarmReceiver.ACTION_TOGGLE);
        new MizanAlarmReceiver().onReceive(c, toggle);
        for (MizanWidgets.Kind k : MizanWidgets.Kind.values()) for (MizanWidgets.Variant v : k.variants) assertFalse(texts(show(k, v)).matches("(?s).*Rp[\\d-].*"));
        new MizanAlarmReceiver().onReceive(c, toggle);
        assertTrue(widget(MizanWidgets.Kind.BALANCE, 0).contains("Rp128.450.000"));
    }

    @Test
    public void paydayRollsOverWithoutOpeningMizan() throws Exception {
        MizanWidgetStore.save(c, state(false).put("payday", new JSONObject().put("start", day(-32)).put("dates", new JSONArray().put(day(-2)).put(day(28))).put("left", 999000)));
        String t = widget(MizanWidgets.Kind.PAYDAY, 3);
        assertTrue(t, t.contains("28 hari lagi"));
        assertFalse(t, t.contains("999"));
        MizanWidgetStore.save(c, state(false).put("payday", new JSONObject().put("start", day(-30)).put("dates", new JSONArray().put(day(0)).put(day(30))).put("left", 999000)));
        assertTrue(widget(MizanWidgets.Kind.PAYDAY, 0).contains("Hari ini"));
    }

    @Test
    public void billsShowNearestAndLate() throws Exception {
        MizanWidgetStore.save(c, state(false));
        String t = texts(show(MizanWidgets.Kind.BILLS, MizanWidgets.pick(MizanWidgets.Kind.BILLS, 320, 190)));
        assertTrue(t, t.contains("Terlambat 2 hari") && t.contains("Hari ini") && t.contains("Rp1,3"));
        assertFalse(t, t.contains("Netflix"));
    }

    @Test
    public void staleMonthAsksToOpenMizan() throws Exception {
        MizanWidgetStore.save(c, state(false).put("months", new JSONObject().put("2020-01", new JSONObject().put("in", 5))));
        for (MizanWidgets.Kind k : new MizanWidgets.Kind[] { MizanWidgets.Kind.BALANCE, MizanWidgets.Kind.BUDGET, MizanWidgets.Kind.CASH, MizanWidgets.Kind.GOAL })
            assertTrue(widget(k, 0).contains("Data sudah lama"));
    }

    /** Semua jenis terdaftar di manifest dengan info widget yang bisa dibaca. */
    @Test
    public void everyKindIsRegistered() throws Exception {
        for (MizanWidgets.Kind k : MizanWidgets.Kind.values())
            assertTrue(k.name(), c.getPackageManager().getReceiverInfo(new ComponentName(c, k.provider), PackageManager.GET_META_DATA).metaData.getInt("android.appwidget.provider") != 0);
    }

    /** Teks yang benar-benar terlihat. */
    private String texts(View v) {
        if (v.getVisibility() != View.VISIBLE) return "";
        if (v instanceof TextView) return ((TextView) v).getText() + "\n";
        StringBuilder s = new StringBuilder();
        if (v instanceof ViewGroup) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) s.append(texts(((ViewGroup) v).getChildAt(i)));
        return s.toString();
    }

    @Test
    public void hiddenAmountsNeverShowDigits() throws Exception {
        MizanWidgetStore.save(c, state(true));
        MizanNotifStore.append(c, "com.bca", "Transfer masuk", "Anda menerima Rp777.000", System.currentTimeMillis());
        for (MizanWidgets.Kind k : MizanWidgets.Kind.values()) for (MizanWidgets.Variant v : k.variants) {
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
        assertEquals(0, s.limit.optLong("used"));
        assertEquals(100000, s.limit.optLong("cap"));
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
