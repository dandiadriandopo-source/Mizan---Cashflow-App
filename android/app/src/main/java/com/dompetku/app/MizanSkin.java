package com.dompetku.app;

import android.content.Context;
import android.os.Build;
import android.widget.RemoteViews;

/**
 * Tema widget. Layout memakai warna yang mengikuti HP (values / values-night). Kalau user memilih Terang atau Gelap di Mizan,
 * warna tetapnya dipasang ulang di sini ke semua id yang dikenal; id yang tidak ada di sebuah layout dilewati oleh RemoteViews.
 */
final class MizanSkin {
    enum Tone { TEXT, MUTED, LINK, IN, OUT, WARN }

    private static final int[] TEXT = {
        R.id.w_value, R.id.w_title, R.id.w_pct, R.id.w_v1, R.id.w_v2, R.id.w_t1, R.id.w_t2, R.id.w_t3, R.id.w_t4,
        R.id.w_name1, R.id.w_name2, R.id.w_name3, R.id.w_name4, R.id.w_name5, R.id.w_amt1, R.id.w_amt2, R.id.w_amt3, R.id.w_amt4, R.id.w_amt5,
    };
    private static final int[] MUTED = {
        R.id.w_label, R.id.w_label2, R.id.w_sub, R.id.w_k1, R.id.w_k2, R.id.w_info1, R.id.w_info2, R.id.w_info3, R.id.w_info4, R.id.w_info5,
    };
    private static final int[] LINK_ICONS = { R.id.w_logo, R.id.w_icon, R.id.w_i1, R.id.w_i3, R.id.w_i4 };
    private static final int[] MUTED_ICONS = { R.id.w_eye, R.id.w_chev };
    private static final int[] ROUND = { R.id.w_i1, R.id.w_i3, R.id.w_i4 };

    private final Context c;
    private final boolean fixed, dark;

    MizanSkin(Context c, String theme) {
        this.c = c;
        this.dark = "dark".equals(theme);
        this.fixed = dark || "light".equals(theme);
    }

    private int res(Tone t) {
        switch (t) {
            case MUTED: return fixed ? dark ? R.color.w_muted_dark : R.color.w_muted_light : R.color.w_muted;
            case LINK: return fixed ? dark ? R.color.w_link_dark : R.color.w_link_light : R.color.w_link;
            case IN: return fixed ? dark ? R.color.w_in_dark : R.color.w_in_light : R.color.w_in;
            case OUT: return fixed ? dark ? R.color.w_out_dark : R.color.w_out_light : R.color.w_out;
            case WARN: return fixed ? dark ? R.color.w_warn_dark : R.color.w_warn_light : R.color.w_warn;
            default: return fixed ? dark ? R.color.w_text_dark : R.color.w_text_light : R.color.w_text;
        }
    }

    void text(RemoteViews r, int id, Tone t) {
        // Android 12+: warna ikut berubah saat HP berganti tema, tanpa menunggu pembaruan widget
        if (!fixed && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) r.setColor(id, "setTextColor", res(t));
        else r.setTextColor(id, c.getColor(res(t)));
    }

    /** Latar merah lembut saat arus kas minus. */
    void minusPanel(RemoteViews r) {
        r.setInt(R.id.w_panel, "setBackgroundResource", fixed ? dark ? R.drawable.w_panel_red_dark : R.drawable.w_panel_red_light : R.drawable.w_panel_red);
    }

    /** Dipanggil pertama; warna khusus (peringatan, arus kas) dipasang setelahnya. */
    void apply(RemoteViews r, int layout) {
        if (!fixed) return;
        r.setInt(android.R.id.background, "setBackgroundResource", dark ? R.drawable.w_card_dark : R.drawable.w_card_light);
        for (int id : TEXT) text(r, id, Tone.TEXT);
        for (int id : MUTED) text(r, id, Tone.MUTED);
        for (int id : LINK_ICONS) r.setInt(id, "setColorFilter", c.getColor(res(Tone.LINK)));
        for (int id : MUTED_ICONS) r.setInt(id, "setColorFilter", c.getColor(res(Tone.MUTED)));
        r.setInt(R.id.w_i2, "setColorFilter", c.getColor(res(Tone.OUT)));
        int round = dark ? R.drawable.w_round_dark : R.drawable.w_round_light;
        for (int id : ROUND) r.setInt(id, "setBackgroundResource", round);
        if (layout == R.layout.w_action) r.setInt(R.id.w_icon, "setBackgroundResource", round);
        r.setInt(R.id.w_i2, "setBackgroundResource", dark ? R.drawable.w_round_red_dark : R.drawable.w_round_red_light);
        r.setInt(R.id.w_track, "setBackgroundResource", dark ? R.drawable.w_track_dark : R.drawable.w_track_light);
        r.setInt(R.id.w_ring_track, "setColorFilter", c.getColor(dark ? R.color.w_soft_dark : R.color.w_soft_light));
        r.setInt(R.id.w_div, "setBackgroundResource", dark ? R.color.w_line_dark : R.color.w_line_light);
        r.setInt(R.id.w_panel, "setBackgroundResource", dark ? R.drawable.w_panel_dark : R.drawable.w_panel_light);
        if (layout == R.layout.w_empty) text(r, R.id.w_sub, Tone.LINK);
    }
}
