package com.dompetku.app;

import android.Manifest;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.ArrayList;

/**
 * Pengenalan suara untuk Mizan memakai android.speech.SpeechRecognizer (bahasa id-ID).
 * Tidak ada audio yang disimpan oleh aplikasi; sesi mikrofon selalu di-destroy setelah selesai,
 * dibatalkan, atau saat aplikasi masuk background.
 *
 * Metode JS: isAvailable, hasPermission, askPermission, start (resolve saat hasil akhir), stop, cancel.
 * Event: ready, partial {text}, level {value}.
 */
@CapacitorPlugin(
    name = "MizanSpeech",
    permissions = { @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO }) }
)
public class MizanSpeechPlugin extends Plugin {

    private SpeechRecognizer recognizer;
    private PluginCall activeCall;
    private boolean stopRequested = false;
    private boolean ready = false;
    private String lastPartial = "";
    private long lastLevelAt = 0;

    /** Mengambil (dan menghapus) aksi peluncuran dari widget / pintasan ikon. */
    @PluginMethod
    public void launchAction(PluginCall call) {
        JSObject r = new JSObject();
        r.put("action", MainActivity.pendingAction);
        MainActivity.pendingAction = "";
        call.resolve(r);
    }

    /** Menampilkan atau menyembunyikan ikon "Catat Suara". Tanpa parameter "on" hanya membaca keadaannya. */
    @PluginMethod
    public void voiceIcon(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        ComponentName alias = new ComponentName(getContext(), MainActivity.VOICE_ALIAS);
        Boolean on = call.getBoolean("on");
        try {
            if (on != null) {
                pm.setComponentEnabledSetting(alias,
                    on ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DEFAULT,
                    PackageManager.DONT_KILL_APP);
            }
            JSObject r = new JSObject();
            r.put("on", pm.getComponentEnabledSetting(alias) == PackageManager.COMPONENT_ENABLED_STATE_ENABLED);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Ikon tidak bisa diubah", "error");
        }
    }

    @PluginMethod
    public void isAvailable(PluginCall call) {
        JSObject r = new JSObject();
        r.put("available", SpeechRecognizer.isRecognitionAvailable(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void hasPermission(PluginCall call) {
        JSObject r = new JSObject();
        r.put("granted", getPermissionState("microphone") == PermissionState.GRANTED);
        call.resolve(r);
    }

    @PluginMethod
    public void askPermission(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            JSObject r = new JSObject();
            r.put("granted", true);
            call.resolve(r);
            return;
        }
        requestPermissionForAlias("microphone", call, "askPermissionResult");
    }

    @PermissionCallback
    private void askPermissionResult(PluginCall call) {
        JSObject r = new JSObject();
        r.put("granted", getPermissionState("microphone") == PermissionState.GRANTED);
        call.resolve(r);
    }

    @PluginMethod
    public void start(final PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            call.reject("Izin mikrofon belum diberikan", "permission_denied");
            return;
        }
        if (activeCall != null) {
            call.reject("Pengenalan suara sedang berjalan", "busy");
            return;
        }
        if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
            call.reject("Layanan pengenalan suara tidak tersedia di perangkat ini", "unavailable");
            return;
        }
        final String lang = call.getString("lang", "id-ID");
        final boolean offline = call.getBoolean("offline", true);
        activeCall = call;
        getBridge().saveCall(call);
        stopRequested = false;
        ready = false;
        lastPartial = "";
        getActivity().runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    beginRecognizer(lang, offline);
                } catch (Exception e) {
                    failActive("error", "Gagal memulai pengenalan suara: " + e.getMessage());
                }
            }
        });
    }

    @PluginMethod
    public void stop(final PluginCall call) {
        getActivity().runOnUiThread(new Runnable() {
            @Override
            public void run() {
                stopRequested = true;
                // Kalau belum siap merekam, stopListening dipanggil dari onReadyForSpeech.
                if (recognizer != null && ready) {
                    try {
                        recognizer.stopListening();
                    } catch (Exception ignored) {
                    }
                }
                call.resolve();
            }
        });
    }

    @PluginMethod
    public void cancel(final PluginCall call) {
        getActivity().runOnUiThread(new Runnable() {
            @Override
            public void run() {
                failActive("cancelled", "Dibatalkan");
                call.resolve();
            }
        });
    }

    @Override
    protected void handleOnPause() {
        // Aplikasi pindah ke background: matikan mikrofon.
        failActive("cancelled", "Aplikasi di background");
    }

    @Override
    protected void handleOnDestroy() {
        failActive("cancelled", "Aplikasi ditutup");
    }

    // ---- internal (selalu dipanggil di main thread) ----

    private void beginRecognizer(String lang, boolean offline) {
        releaseRecognizer();
        recognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
        recognizer.setRecognitionListener(listener);
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5);
        i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, offline);
        i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
        // Petunjuk jeda diam sebelum dianggap selesai (tidak semua mesin patuh).
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L);
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L);
        recognizer.startListening(i);
    }

    private void releaseRecognizer() {
        if (recognizer != null) {
            try {
                recognizer.setRecognitionListener(null);
            } catch (Exception ignored) {
            }
            try {
                recognizer.cancel();
            } catch (Exception ignored) {
            }
            try {
                recognizer.destroy();
            } catch (Exception ignored) {
            }
            recognizer = null;
        }
    }

    private void finishActive() {
        releaseRecognizer();
        PluginCall c = activeCall;
        activeCall = null;
        if (c != null) {
            getBridge().releaseCall(c);
        }
    }

    private void resolveActive(String text, ArrayList<String> alts) {
        PluginCall c = activeCall;
        if (c == null) return;
        JSObject r = new JSObject();
        r.put("text", text == null ? "" : text);
        JSArray arr = new JSArray();
        if (alts != null) {
            for (String a : alts) arr.put(a);
        }
        r.put("alternatives", arr);
        finishActive();
        c.resolve(r);
    }

    private void failActive(String code, String message) {
        PluginCall c = activeCall;
        if (c == null) {
            releaseRecognizer();
            return;
        }
        finishActive();
        c.reject(message, code);
    }

    private String mapError(int error) {
        switch (error) {
            case SpeechRecognizer.ERROR_AUDIO: return "audio";
            case SpeechRecognizer.ERROR_CLIENT: return "client";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "permission_denied";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: return "network";
            case SpeechRecognizer.ERROR_NO_MATCH: return "no_match";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: return "busy";
            case SpeechRecognizer.ERROR_SERVER: return "server";
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: return "no_speech";
            case 12: return "language_unsupported"; // ERROR_LANGUAGE_NOT_SUPPORTED (API 31+)
            case 13: return "language_unavailable"; // ERROR_LANGUAGE_UNAVAILABLE (API 31+)
            default: return "error";
        }
    }

    private final RecognitionListener listener = new RecognitionListener() {
        @Override
        public void onReadyForSpeech(Bundle params) {
            ready = true;
            notifyListeners("ready", new JSObject());
            if (stopRequested && recognizer != null) {
                try {
                    recognizer.stopListening();
                } catch (Exception ignored) {
                }
            }
        }

        @Override
        public void onBeginningOfSpeech() {}

        @Override
        public void onRmsChanged(float rmsdB) {
            long now = System.currentTimeMillis();
            if (now - lastLevelAt < 80) return;
            lastLevelAt = now;
            JSObject o = new JSObject();
            o.put("value", rmsdB);
            notifyListeners("level", o);
        }

        @Override
        public void onBufferReceived(byte[] buffer) {}

        @Override
        public void onEndOfSpeech() {}

        @Override
        public void onError(int error) {
            if (activeCall == null) return;
            // Beberapa mesin memberi NO_MATCH/timeout setelah stop padahal sudah ada hasil sebagian.
            if ((error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) && lastPartial.length() > 0) {
                ArrayList<String> one = new ArrayList<String>();
                one.add(lastPartial);
                resolveActive(lastPartial, one);
                return;
            }
            String code = mapError(error);
            failActive(code, "Pengenalan suara gagal (" + code + ")");
        }

        @Override
        public void onResults(Bundle results) {
            if (activeCall == null) return;
            ArrayList<String> list = results == null ? null : results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            String best = (list != null && !list.isEmpty()) ? list.get(0) : lastPartial;
            resolveActive(best, list);
        }

        @Override
        public void onPartialResults(Bundle partialResults) {
            ArrayList<String> list = partialResults == null ? null : partialResults.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            if (list != null && !list.isEmpty() && list.get(0) != null && list.get(0).length() > 0) {
                lastPartial = list.get(0);
                JSObject o = new JSObject();
                o.put("text", lastPartial);
                notifyListeners("partial", o);
            }
        }

        @Override
        public void onEvent(int eventType, Bundle params) {}
    };
}
