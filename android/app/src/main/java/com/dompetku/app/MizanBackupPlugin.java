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

                    byte[] bytes = data.getBytes(StandardCharsets.UTF_8);
                    MizanBackupWriter.save(new SafFolder(cr, tree, treeId, parent), name, bytes, keep);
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

    /** Folder pilihan user lewat Storage Access Framework. */
    private static final class SafFolder implements MizanBackupWriter.Folder {
        private final ContentResolver cr;
        private final Uri tree;
        private final String treeId;
        private final Uri parent;

        SafFolder(ContentResolver cr, Uri tree, String treeId, Uri parent) {
            this.cr = cr;
            this.tree = tree;
            this.treeId = treeId;
            this.parent = parent;
        }

        private Uri doc(String id) {
            return DocumentsContract.buildDocumentUriUsingTree(tree, id);
        }

        @Override
        public List<String[]> list() {
            List<String[]> out = new ArrayList<String[]>();
            Cursor c = cr.query(
                DocumentsContract.buildChildDocumentsUriUsingTree(tree, treeId),
                new String[] { DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME },
                null,
                null,
                null
            );
            if (c == null) return out;
            try {
                while (c.moveToNext()) if (c.getString(1) != null) out.add(new String[] { c.getString(0), c.getString(1) });
            } finally {
                c.close();
            }
            return out;
        }

        @Override
        public String create(String name) throws Exception {
            Uri u = DocumentsContract.createDocument(cr, parent, "application/json", name);
            if (u == null) throw new IllegalStateException("Folder tidak bisa dibuat file");
            return DocumentsContract.getDocumentId(u);
        }

        @Override
        public void write(String id, byte[] data) throws Exception {
            OutputStream os = cr.openOutputStream(doc(id), "wt");
            if (os == null) throw new IllegalStateException("File backup tidak bisa ditulis");
            try {
                os.write(data);
                os.flush();
            } finally {
                os.close();
            }
        }

        @Override
        public boolean rename(String id, String name) {
            try {
                return DocumentsContract.renameDocument(cr, doc(id), name) != null;
            } catch (Exception e) {
                return false; // tidak semua penyedia folder mendukung ganti nama
            }
        }

        @Override
        public boolean delete(String id) {
            try {
                return DocumentsContract.deleteDocument(cr, doc(id));
            } catch (Exception e) {
                return false;
            }
        }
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
