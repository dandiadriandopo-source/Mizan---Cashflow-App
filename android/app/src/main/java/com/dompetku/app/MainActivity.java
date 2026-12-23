package com.dompetku.app;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    public static final String ACTION_VOICE = "com.dompetku.app.ACTION_VOICE";
    public static final String ACTION_ADD = "com.dompetku.app.ACTION_ADD";
    public static final String ACTION_INBOX = "com.dompetku.app.ACTION_INBOX";
    public static final String ACTION_SETTINGS = "com.dompetku.app.ACTION_SETTINGS";
    public static final String EXTRA_ID = "id";
    /** Aksi dari widget / notifikasi / pintasan ikon yang menunggu diambil JS: "voice", "add", "inbox", "inbox:<id>", "settings". */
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
        if (intent == null || intent.getAction() == null) return;
        switch (intent.getAction()) {
            case ACTION_VOICE:
                pendingAction = "voice";
                break;
            case ACTION_ADD:
                pendingAction = "add";
                break;
            case ACTION_SETTINGS:
                pendingAction = "settings";
                break;
            case ACTION_INBOX:
                String id = intent.getStringExtra(EXTRA_ID);
                pendingAction = id != null && id.matches("\\w{1,64}") ? "inbox:" + id : "inbox";
                break;
            default:
                return;
        }
        intent.setAction(Intent.ACTION_MAIN); // supaya tidak terpicu lagi saat Activity dibuat ulang
    }
}
