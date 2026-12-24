package com.dompetku.app;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    public static final String ACTION_VOICE = "com.dompetku.app.ACTION_VOICE";
    /** Dari widget dan notifikasi: buka halaman/form di EXTRA_TO (lihat Auto.go di www/widget.js). */
    public static final String ACTION_OPEN = "com.dompetku.app.ACTION_OPEN";
    public static final String EXTRA_TO = "to";
    /** Ikon kedua "Catat Suara" (activity-alias, mati secara bawaan) supaya asisten suara bisa membukanya sebagai aplikasi. */
    public static final String VOICE_ALIAS = "com.dompetku.app.CatatSuara";
    /** Aksi dari widget / notifikasi / pintasan ikon yang menunggu diambil JS, misalnya "voice", "expense", "inbox:<id>". */
    public static volatile String pendingAction = "";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugin lokal harus didaftarkan sebelum super.onCreate.
        registerPlugin(MizanSpeechPlugin.class);
        registerPlugin(MizanSecurityPlugin.class);
        registerPlugin(MizanBackupPlugin.class);
        registerPlugin(MizanNotifPlugin.class);
        registerPlugin(MizanWidgetPlugin.class);
        super.onCreate(savedInstanceState);
        captureIntent(getIntent());

        // Tombol back: web layer (window.__mizanBack) menutup dialog/menu/suara lebih dulu.
        // Kalau tidak ada yang perlu ditutup, perilaku bawaan Android/Capacitor dijalankan.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                final OnBackPressedCallback self = this;
                WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                if (wv == null) {
                    passBack(self);
                    return;
                }
                wv.evaluateJavascript(
                    "(function(){try{return window.__mizanBack?window.__mizanBack():false}catch(e){return false}})()",
                    value -> {
                        if (!"true".equals(value)) passBack(self);
                    }
                );
            }
        });
    }

    private void passBack(OnBackPressedCallback cb) {
        cb.setEnabled(false);
        getOnBackPressedDispatcher().onBackPressed();
        cb.setEnabled(true);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        captureIntent(intent);
    }

    private void captureIntent(Intent intent) {
        String to = actionOf(intent);
        if (to.isEmpty()) return;
        pendingAction = to;
        // supaya tidak terpicu lagi saat Activity dibuat ulang
        intent.setAction(Intent.ACTION_MAIN);
        intent.setClass(this, MainActivity.class);
    }

    /** Tujuan yang diminta intent, atau "" kalau Mizan dibuka biasa. */
    static String actionOf(Intent intent) {
        // Dibuka lagi dari daftar aplikasi terakhir: Android mengirim ulang intent lama, bukan permintaan baru.
        if (intent == null || (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return "";
        String to = "";
        if (ACTION_VOICE.equals(intent.getAction())) to = "voice";
        else if (ACTION_OPEN.equals(intent.getAction())) to = intent.getStringExtra(EXTRA_TO);
        else if (intent.getComponent() != null && VOICE_ALIAS.equals(intent.getComponent().getClassName())) to = "voice";
        return to != null && to.matches("[a-z]{1,16}(:\\w{1,64})?") ? to : "";
    }
}
