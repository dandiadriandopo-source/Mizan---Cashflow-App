package com.dompetku.app;

import android.os.Bundle;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugin lokal harus didaftarkan sebelum super.onCreate.
        registerPlugin(MizanSpeechPlugin.class);
        registerPlugin(MizanSecurityPlugin.class);
        registerPlugin(MizanBackupPlugin.class);
        registerPlugin(MizanNotifPlugin.class);
        super.onCreate(savedInstanceState);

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
}
