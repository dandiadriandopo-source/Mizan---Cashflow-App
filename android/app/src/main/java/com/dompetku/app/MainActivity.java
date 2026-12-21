package com.dompetku.app;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    public static final String ACTION_VOICE = "com.dompetku.app.ACTION_VOICE";
    /** Aksi dari widget / pintasan ikon yang menunggu diambil oleh JS ("voice"). */
    public static volatile String pendingAction = "";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugin lokal harus didaftarkan sebelum super.onCreate.
        registerPlugin(MizanSpeechPlugin.class);
        registerPlugin(MizanSecurityPlugin.class);
        registerPlugin(MizanBackupPlugin.class);
        registerPlugin(MizanNotifPlugin.class);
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
        if (intent != null && ACTION_VOICE.equals(intent.getAction())) {
            pendingAction = "voice";
            intent.setAction(Intent.ACTION_MAIN); // supaya tidak terpicu lagi saat Activity dibuat ulang
        }
    }
}
