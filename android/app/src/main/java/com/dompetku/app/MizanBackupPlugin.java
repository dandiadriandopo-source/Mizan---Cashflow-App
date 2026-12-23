package com.dompetku.app;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

/**
 * Backup otomatis ke folder pilihan user lewat Storage Access Framework (tanpa izin storage khusus).
 * User memilih folder sekali; izin disimpan permanen. File: mizan-auto-YYYY-MM-DD[-seri].json, hanya N terbaru
 * per seri disimpan. Seri berganti saat data dihapus/dipulihkan, jadi backup dari sebelumnya tidak ditimpa atau dirotasi.
 * Metode JS: pickFolder, writeBackup {uri,name,data,keep}, checkFolder {uri}.
 */
@CapacitorPlugin(name = "MizanBackup")
public class MizanBackupPlugin extends Plugin {

    @PluginMethod
    public void pickFolder(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        i.addFlags(
            Intent.FLAG_GRANT_READ_URI_PERMISSION
                | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
                | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION
        );
        startActivityForResult(call, i, "pickFolderResult");
    }

    @ActivityCallback
    private void pickFolderResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.reject("Dibatalkan", "cancelled");
            return;
        }
        Uri tree = result.getData().getData();
        try {
            getContext().getContentResolver().takePersistableUriPermission(
                tree,
                Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
            );
        } catch (Exception e) {
            call.reject("Izin folder tidak bisa disimpan: " + e.getMessage(), "permission");
            return;
        }
        JSObject r = new JSObject();
        r.put("uri", tree.toString());
        r.put("name", folderName(tree));
        call.resolve(r);
    }

    @PluginMethod
    public void checkFolder(PluginCall call) {
        String uri = call.getString("uri", "");
        boolean ok = false;
        try {
            for (android.content.UriPermission p : getContext().getContentResolver().getPersistedUriPermissions()) {
                if (p.getUri().toString().equals(uri) && p.isWritePermission()) ok = true;
            }
        } catch (Exception ignored) {
        }
        JSObject r = new JSObject();
        r.put("ok", ok);
        call.resolve(r);
    }

    @PluginMethod
    public void writeBackup(final PluginCall call) {
        final String uriStr = call.getString("uri", "");
        final String name = call.getString("name", "");
        final String data = call.getString("data", "");
        final int keep = Math.max(1, call.getInt("keep", 7));
        if (uriStr.isEmpty() || MizanText.backupSeries(name) == null || data.isEmpty()) {
            call.reject("Parameter backup tidak valid", "invalid");
            return;
        }
        getBridge().execute(new Runnable() {
            @Override
            public void run() {
                try {
                    ContentResolver cr = getContext().getContentResolver();
                    Uri tree = Uri.parse(uriStr);
                    String treeId = DocumentsContract.getTreeDocumentId(tree);
                    Uri parent = DocumentsContract.buildDocumentUriUsingTree(tree, treeId);

                    // Daftar file backup otomatis yang sudah ada
                    List<String[]> existing = new ArrayList<String[]>(); // {documentId, displayName}
                    Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, treeId);
                    Cursor c = cr.query(
                        children,
                        new String[] { DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME },
                        null,
                        null,
                        null
                    );
                    if (c != null) {
                        try {
                            while (c.moveToNext()) {
                                String id = c.getString(0);
                                String nm = c.getString(1);
                                if (nm != null && MizanText.backupSeries(name).equals(MizanText.backupSeries(nm))) existing.add(new String[] { id, nm });
                            }
                        } finally {
                            c.close();
                        }
                    }
                    // Backup hari yang sama ditimpa
                    for (String[] e : new ArrayList<String[]>(existing)) {
                        if (e[1].equals(name)) {
                            try {
                                DocumentsContract.deleteDocument(cr, DocumentsContract.buildDocumentUriUsingTree(tree, e[0]));
                            } catch (Exception ignored) {
                            }
                            existing.remove(e);
                        }
                    }
                    Uri created = DocumentsContract.createDocument(cr, parent, "application/json", name);
                    if (created == null) throw new IllegalStateException("Folder tidak bisa dibuat file");
                    byte[] bytes = data.getBytes(StandardCharsets.UTF_8);
                    OutputStream os = cr.openOutputStream(created, "wt");
                    if (os == null) throw new IllegalStateException("File backup tidak bisa ditulis");
                    try {
                        os.write(bytes);
                        os.flush();
                    } finally {
                        os.close();
                    }
                    // Hapus yang terlama, sisakan (keep - 1) lama + 1 baru
                    Collections.sort(existing, new Comparator<String[]>() {
                        @Override
                        public int compare(String[] a, String[] b) {
                            return b[1].compareTo(a[1]); // terbaru dulu
                        }
                    });
                    for (int i = Math.max(0, keep - 1); i < existing.size(); i++) {
                        try {
                            DocumentsContract.deleteDocument(cr, DocumentsContract.buildDocumentUriUsingTree(tree, existing.get(i)[0]));
                        } catch (Exception ignored) {
                        }
                    }
                    JSObject r = new JSObject();
                    r.put("name", name);
                    r.put("size", bytes.length);
                    call.resolve(r);
                } catch (SecurityException se) {
                    call.reject("Izin folder hilang. Pilih folder lagi.", "permission");
                } catch (Exception e) {
                    call.reject("Backup gagal: " + e.getMessage(), "error");
                }
            }
        });
    }

    private String folderName(Uri tree) {
        try {
            String id = DocumentsContract.getTreeDocumentId(tree); // contoh: primary:Documents/Mizan
            int colon = id.indexOf(':');
            String path = colon >= 0 ? id.substring(colon + 1) : id;
            if (path.isEmpty()) return "Penyimpanan utama";
            int slash = path.lastIndexOf('/');
            return slash >= 0 ? path.substring(slash + 1) : path;
        } catch (Exception e) {
            return "Folder backup";
        }
    }
}
