package com.dompetku.app;

import java.util.ArrayList;
import java.util.List;

/**
 * Urutan menulis backup yang aman: salinan baru ditulis utuh dulu dengan nama sementara, baru file lama diganti.
 * Kalau proses terhenti di titik mana pun, selalu ada minimal satu file lengkap di folder.
 */
final class MizanBackupWriter {
    static final String TEMP = "mizan-baru-";

    /** id = pengenal dokumen; list() berisi {id, nama}. */
    interface Folder {
        List<String[]> list() throws Exception;
        String create(String name) throws Exception;
        void write(String id, byte[] data) throws Exception;
        boolean rename(String id, String name);
        boolean delete(String id);
    }

    private MizanBackupWriter() {}

    static void save(Folder f, String name, byte[] data, int keep) throws Exception {
        String series = MizanText.backupSeries(name);
        List<String[]> same = new ArrayList<>(), older = new ArrayList<>(), stale = new ArrayList<>();
        for (String[] e : f.list()) {
            if (e[1].startsWith(TEMP)) stale.add(e);
            else if (e[1].equals(name)) same.add(e);
            else if (series != null && series.equals(MizanText.backupSeries(e[1]))) older.add(e);
        }
        String temp = create(f, TEMP + name, data);
        String stuck = null;
        for (String[] e : same) if (!f.delete(e[0])) stuck = e[0];
        if (stuck != null) {
            f.write(stuck, data); // tidak bisa dihapus: isi ulang, salinan sementara menjadi pengaman
            f.delete(temp);
        } else if (!f.rename(temp, name)) {
            create(f, name, data);
            f.delete(temp);
        }
        for (String[] e : stale) f.delete(e[0]);
        // Hapus yang terlama, sisakan (keep - 1) lama + 1 baru
        older.sort((a, b) -> b[1].compareTo(a[1]));
        for (int i = Math.max(0, keep - 1); i < older.size(); i++) f.delete(older.get(i)[0]);
    }

    private static String create(Folder f, String name, byte[] data) throws Exception {
        String id = f.create(name);
        try {
            f.write(id, data);
        } catch (Exception e) {
            f.delete(id); // jangan tinggalkan file setengah jadi
            throw e;
        }
        return id;
    }
}
