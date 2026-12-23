package com.dompetku.app;

/**
 * Widget "Catat suara". Android tidak mengizinkan widget merekam sendiri, jadi satu ketukan membuka Mizan langsung mendengarkan
 * (setelah kunci PIN/sidik jari bila aktif). Nama kelas dipertahankan supaya widget yang sudah terpasang tetap hidup.
 */
public class MizanWidgetProvider extends MizanWidgetBase {
    @Override
    MizanWidgets.Kind kind() {
        return MizanWidgets.Kind.VOICE;
    }
}
