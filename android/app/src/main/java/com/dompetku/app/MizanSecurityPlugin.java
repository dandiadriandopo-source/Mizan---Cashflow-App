package com.dompetku.app;

import android.content.pm.PackageManager;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.CancellationSignal;
import android.view.Window;
import android.view.WindowManager;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.concurrent.Executor;

/**
 * Keamanan Mizan: sidik jari/biometrik (framework BiometricPrompt, Android 9+) dan FLAG_SECURE.
 * Biometrik hanya membuktikan "pemilik HP ada di sini"; PIN tetap menjadi kunci utama di sisi web.
 * Metode JS: biometricStatus, authenticate, setSecure.
 */
@CapacitorPlugin(name = "MizanSecurity")
public class MizanSecurityPlugin extends Plugin {

    private CancellationSignal cancelSignal;

    @PluginMethod
    public void biometricStatus(PluginCall call) {
        String status = "unavailable";
        if (Build.VERSION.SDK_INT >= 29) {
            BiometricManager bm = getContext().getSystemService(BiometricManager.class);
            if (bm != null) {
                int r = bm.canAuthenticate(); // 0 = sukses, 11 = belum ada sidik jari terdaftar, 12 = tidak ada hardware
                if (r == 0) status = "available";
                else if (r == 11) status = "not_enrolled";
                else status = "unavailable";
            }
        } else if (Build.VERSION.SDK_INT == 28) {
            // Android 9: tidak ada BiometricManager. Kalau ada sensor sidik jari, anggap tersedia; error ditangani saat authenticate.
            if (getContext().getPackageManager().hasSystemFeature(PackageManager.FEATURE_FINGERPRINT)) status = "available";
        }
        JSObject r = new JSObject();
        r.put("status", status);
        call.resolve(r);
    }

    @PluginMethod
    public void authenticate(final PluginCall call) {
        if (Build.VERSION.SDK_INT < 28) {
            call.reject("Biometrik butuh Android 9 atau lebih baru", "unavailable");
            return;
        }
        final String title = call.getString("title", "Buka Mizan");
        final String subtitle = call.getString("subtitle", "");
        final String negative = call.getString("negative", "Pakai PIN");
        final boolean[] done = new boolean[] { false };
        getActivity().runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    Executor executor = getContext().getMainExecutor();
                    BiometricPrompt.Builder builder = new BiometricPrompt.Builder(getContext())
                        .setTitle(title)
                        .setNegativeButton(negative, executor, new android.content.DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(android.content.DialogInterface dialog, int which) {
                                if (!done[0]) {
                                    done[0] = true;
                                    call.reject("Dibatalkan", "cancelled");
                                }
                            }
                        });
                    if (subtitle != null && subtitle.length() > 0) builder.setSubtitle(subtitle);
                    BiometricPrompt prompt = builder.build();
                    cancelSignal = new CancellationSignal();
                    prompt.authenticate(cancelSignal, executor, new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                            if (done[0]) return;
                            done[0] = true;
                            call.resolve();
                        }

                        @Override
                        public void onAuthenticationError(int errorCode, CharSequence errString) {
                            if (done[0]) return;
                            done[0] = true;
                            String code;
                            switch (errorCode) {
                                case 5:  // ERROR_CANCELED
                                case 10: // ERROR_USER_CANCELED
                                case 13: // ERROR_NEGATIVE_BUTTON
                                    code = "cancelled";
                                    break;
                                case 7:  // ERROR_LOCKOUT
                                case 9:  // ERROR_LOCKOUT_PERMANENT
                                    code = "lockout";
                                    break;
                                case 11: // ERROR_NO_BIOMETRICS
                                    code = "not_enrolled";
                                    break;
                                case 1:  // ERROR_HW_UNAVAILABLE
                                case 12: // ERROR_HW_NOT_PRESENT
                                    code = "unavailable";
                                    break;
                                default:
                                    code = "error";
                            }
                            call.reject(errString == null ? "Biometrik gagal" : errString.toString(), code);
                        }

                        @Override
                        public void onAuthenticationFailed() {
                            // satu percobaan salah; dialog sistem tetap terbuka untuk mencoba lagi
                        }
                    });
                } catch (Exception e) {
                    if (!done[0]) {
                        done[0] = true;
                        call.reject("Biometrik gagal dimulai: " + e.getMessage(), "error");
                    }
                }
            }
        });
    }

    @PluginMethod
    public void setSecure(final PluginCall call) {
        final boolean on = call.getBoolean("secure", false);
        getActivity().runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Window w = getActivity().getWindow();
                if (on) w.addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                else w.clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
                call.resolve();
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        if (cancelSignal != null) {
            try {
                cancelSignal.cancel();
            } catch (Exception ignored) {
            }
        }
    }
}
