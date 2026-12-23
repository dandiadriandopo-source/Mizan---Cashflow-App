package com.dompetku.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import org.junit.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

public class MizanBackupWriterTest {
    private static final String TODAY = "mizan-auto-2026-12-23.json";

    /** Folder di memori: nama file menjadi id-nya. failAt = penulisan ke berapa yang gagal. */
    private static class Fake implements MizanBackupWriter.Folder {
        final Map<String, String> files = new TreeMap<>();
        boolean canRename = true, canDelete = true;
        int failAt = -1, writes = 0;

        public List<String[]> list() {
            List<String[]> l = new ArrayList<>();
            for (String k : files.keySet()) l.add(new String[] { k, k });
            return l;
        }
        public String create(String name) {
            files.put(name, "");
            return name;
        }
        public void write(String id, byte[] data) throws Exception {
            if (++writes == failAt) {
                files.put(id, "rusak");
                throw new Exception("penuh");
            }
            files.put(id, new String(data));
        }
        public boolean rename(String id, String name) {
            if (!canRename) return false;
            files.put(name, files.remove(id));
            return true;
        }
        public boolean delete(String id) {
            if (!canDelete && !id.startsWith(MizanBackupWriter.TEMP)) return false;
            return files.remove(id) != null;
        }
    }

    @Test
    public void replacesTodaysFileOnEveryKindOfFolder() throws Exception {
        for (int i = 0; i < 3; i++) {
            Fake f = new Fake();
            f.canRename = i != 1;
            f.canDelete = i != 2;
            f.files.put(TODAY, "lama");
            MizanBackupWriter.save(f, TODAY, "baru".getBytes(), 7);
            assertEquals("{" + TODAY + "=baru}", f.files.toString());
        }
    }

    @Test
    public void failedWriteAlwaysLeavesACompleteCopy() {
        for (int at = 1; at <= 2; at++) {
            Fake f = new Fake();
            f.canRename = false;
            f.failAt = at;
            f.files.put(TODAY, "lama");
            try {
                MizanBackupWriter.save(f, TODAY, "baru".getBytes(), 7);
                fail();
            } catch (Exception e) {
                assertEquals("penuh", e.getMessage());
            }
            assertTrue(f.files.toString(), f.files.containsValue(at == 1 ? "lama" : "baru"));
            assertTrue(f.files.toString(), !f.files.containsValue("rusak"));
        }
    }

    @Test
    public void rotatesOnlyItsOwnSeriesAndCleansLeftovers() throws Exception {
        Fake f = new Fake();
        for (int d = 10; d < 20; d++) f.files.put("mizan-auto-2026-12-" + d + "-abc.json", "x");
        f.files.put("mizan-auto-2026-12-01.json", "sebelum lupa PIN");
        f.files.put("foto.jpg", "x");
        f.files.put(MizanBackupWriter.TEMP + "mizan-auto-2026-12-19-abc.json", "sisa");
        MizanBackupWriter.save(f, "mizan-auto-2026-12-23-abc.json", "baru".getBytes(), 7);
        assertEquals(7 + 2, f.files.size());
        assertTrue(f.files.containsKey("mizan-auto-2026-12-01.json"));
        assertTrue(f.files.containsKey("mizan-auto-2026-12-14-abc.json"));
        assertTrue(!f.files.containsKey("mizan-auto-2026-12-13-abc.json"));
    }
}
