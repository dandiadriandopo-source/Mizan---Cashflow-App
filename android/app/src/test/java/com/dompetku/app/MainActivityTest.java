package com.dompetku.app;

import static org.junit.Assert.assertEquals;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

/** Tujuan yang dibuka oleh pintasan ikon, widget, dan ikon "Catat Suara". */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35)
public class MainActivityTest {
    private final Context c = RuntimeEnvironment.getApplication();

    private Intent launch(String cls) {
        return new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setComponent(new ComponentName(c, cls));
    }

    @Test
    public void tujuanDariIntent() {
        assertEquals("", MainActivity.actionOf(null));
        assertEquals("", MainActivity.actionOf(launch(MainActivity.class.getName())));
        assertEquals("voice", MainActivity.actionOf(launch(MainActivity.VOICE_ALIAS)));
        assertEquals("voice", MainActivity.actionOf(new Intent(MainActivity.ACTION_VOICE)));
        assertEquals("expense", MainActivity.actionOf(new Intent(MainActivity.ACTION_OPEN).putExtra(MainActivity.EXTRA_TO, "expense")));
        assertEquals("", MainActivity.actionOf(new Intent(MainActivity.ACTION_OPEN).putExtra(MainActivity.EXTRA_TO, "x();")));
        assertEquals("", MainActivity.actionOf(new Intent(MainActivity.ACTION_OPEN)));
    }

    @Test
    public void bukaDariDaftarAplikasiTerakhirTidakMerekamLagi() {
        assertEquals("", MainActivity.actionOf(launch(MainActivity.VOICE_ALIAS).addFlags(Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY)));
    }

    @Test
    public void ikonCatatSuaraAdaTapiMatiSecaraBawaan() throws Exception {
        PackageManager pm = c.getPackageManager();
        ComponentName alias = new ComponentName(c, MainActivity.VOICE_ALIAS);
        assertEquals(false, pm.getActivityInfo(alias, PackageManager.MATCH_DISABLED_COMPONENTS).enabled);
        assertEquals(MainActivity.class.getName(), pm.getLaunchIntentForPackage(c.getPackageName()).getComponent().getClassName());
    }
}
