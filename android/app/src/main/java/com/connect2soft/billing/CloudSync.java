package com.connect2soft.billing;

import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.os.Build;
import android.util.JsonWriter;
import com.getcapacitor.JSObject;
import java.io.BufferedOutputStream;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import java.util.TreeMap;
import java.util.UUID;
import java.util.zip.GZIPInputStream;
import java.util.zip.GZIPOutputStream;
import javax.crypto.Cipher;
import javax.crypto.CipherOutputStream;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import net.zetetic.database.sqlcipher.SQLiteDatabase;
import net.zetetic.database.sqlcipher.SQLiteStatement;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Copies the shop's changes to the Connect2Soft cloud. The phone's database stays the
 * main copy: this class only reads it, and removes entries from sync_queue once the
 * server has confirmed them. It never holds the database while waiting for the internet.
 *
 * What is sent is exactly the fields in public/sync-spec.json, which has no customer
 * names or phones. Those are only in the locked backup, which needs the owner's code.
 */
class CloudSync {

    static class CloudException extends Exception {

        final boolean temporary;

        CloudException(String code, boolean temporary) {
            super(code);
            this.temporary = temporary;
        }
    }

    interface Stop {
        boolean now();
    }

    private static final String DATABASE = "muse_billingSQLite.db";
    private static final int PARCEL = 400;
    private static final long BACKUP_EVERY = 20 * 3600 * 1000L;
    private static final byte[] MAGIC = "C2S1".getBytes(StandardCharsets.US_ASCII);
    /** 32 letters, without I, O, 0 and 1. */
    private static final String LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final int RECOVERY_LENGTH = 20;
    /** The evening worker and "Send now" must not run together. */
    private static final Object ONE_AT_A_TIME = new Object();

    private final Context context;
    private final SharedPreferences prefs;

    CloudSync(Context context) {
        this.context = context.getApplicationContext();
        prefs = this.context.getSharedPreferences("cloud", Context.MODE_PRIVATE);
    }

    // ---------------------------------------------------------------- state

    boolean isReady() {
        return prefs.getBoolean("ready", false);
    }

    /** True also when the phone's clock was once ahead and the saved time lies in the future. */
    boolean isDue() {
        return isBefore("lastSync", SyncWorker.lastTime());
    }

    private boolean isBefore(String key, long time) {
        long at = prefs.getLong(key, 0);
        return at < time || at > System.currentTimeMillis();
    }

    String recovery() {
        return prefs.getString("recovery", "");
    }

    JSObject status() {
        return new JSObject()
            .put("available", !BuildConfig.CLOUD_URL.isEmpty())
            .put("joined", prefs.getBoolean("joined", false))
            .put("ready", isReady())
            .put("shop", prefs.getString("shop", ""))
            .put("oldBackup", prefs.getString("oldBackup", ""))
            .put("lastSync", prefs.getLong("lastSync", 0))
            .put("lastBackup", prefs.getLong("lastBackup", 0))
            .put("error", prefs.getString("error", ""));
    }

    // ---------------------------------------------------------------- joining

    JSObject join(String code) throws CloudException {
        // The key is saved before it is used: if the answer is lost, trying again with the same code still works.
        String key = prefs.getString("key", "");
        if (key.isEmpty()) {
            byte[] raw = new byte[32];
            new SecureRandom().nextBytes(raw);
            key = hex(raw);
            prefs.edit().putString("key", key).commit();
        }
        JSONObject answer;
        try {
            answer = post(json("action", "join", "code", code, "model", Build.MANUFACTURER + " " + Build.MODEL));
        } catch (CloudException e) {
            // The next code needs a new key, in case an earlier answer was lost after all.
            if (!e.temporary) prefs.edit().remove("key").commit();
            throw e;
        }
        prefs
            .edit()
            .putBoolean("joined", true)
            .putString("shop", answer.optString("shop"))
            .putString("oldBackup", answer.isNull("backupAt") ? "" : answer.optString("backupAt"))
            .commit();
        return status();
    }

    /** Returns the recovery code, making one if the owner did not bring one from the old phone. */
    String start() throws CloudException {
        if (!prefs.getBoolean("joined", false)) throw new CloudException("UNKNOWN_PHONE", false);
        if (recovery().isEmpty()) {
            SecureRandom random = new SecureRandom();
            StringBuilder code = new StringBuilder();
            for (int i = 0; i < RECOVERY_LENGTH; i++) code.append(LETTERS.charAt(random.nextInt(LETTERS.length())));
            prefs.edit().putString("recovery", code.toString()).commit();
        }
        prefs.edit().putBoolean("ready", true).putString("oldBackup", "").commit();
        return recovery();
    }

    void leave() {
        try {
            if (prefs.getBoolean("joined", false)) post(json("action", "leave"));
        } catch (CloudException e) {
            // Without its key this phone cannot send anything anyway.
        }
        forget();
    }

    private void forget() {
        synchronized (ONE_AT_A_TIME) {
            prefs.edit().clear().commit();
        }
    }

    void resetPin(String code) throws CloudException {
        if (!prefs.getBoolean("joined", false)) throw new CloudException("BAD_CODE", false);
        post(json("action", "pin-reset", "code", code));
    }

    // ---------------------------------------------------------------- sending

    void run(Stop stop) throws CloudException {
        synchronized (ONE_AT_A_TIME) {
            if (!isReady()) return;
            try {
                try (SQLiteDatabase db = open()) {
                    if (count(db, "SELECT COUNT(*) FROM sync_state") == 0) return;
                    sendChanges(db, stop);
                    if (isBefore("lastBackup", System.currentTimeMillis() - BACKUP_EVERY)) sendBackup(db, stop);
                }
                prefs.edit().remove("error").commit();
            } catch (CloudException e) {
                prefs.edit().putString("error", e.getMessage()).commit();
                throw e;
            } catch (RuntimeException | IOException | JSONException | GeneralSecurityException e) {
                // For example, the database was busy with a bill. Nothing is lost; it is sent next time.
                prefs.edit().putString("error", "FAILED").commit();
                throw new CloudException("FAILED", true);
            }
        }
    }

    private SQLiteDatabase open() throws IOException {
        System.loadLibrary("sqlcipher");
        File file = context.getDatabasePath(DATABASE);
        if (!file.exists()) throw new IOException("No database");
        // The handler replaces the default one, which deletes a database it believes is damaged.
        return SQLiteDatabase.openDatabase(file.getPath(), "", null, SQLiteDatabase.OPEN_READWRITE | SQLiteDatabase.NO_LOCALIZED_COLLATORS, (db, error) -> {}, null);
    }

    private static class Entry {

        String id;
        String mark;
    }

    private void sendChanges(SQLiteDatabase db, Stop stop) throws CloudException, IOException, JSONException {
        JSONObject spec = new JSONObject(new String(readAll(context.getAssets().open("public/sync-spec.json")), StandardCharsets.UTF_8));
        String run = UUID.randomUUID().toString();
        boolean done = false;
        while (!done) {
            if (stop.now()) throw new CloudException("FAILED", true);
            List<Entry> entries = new ArrayList<>();
            Map<String, List<String>> ids = new TreeMap<>();
            try (Cursor c = db.rawQuery("SELECT id, table_name, row_id, payload FROM sync_queue ORDER BY rowid LIMIT " + PARCEL, new String[0])) {
                while (c.moveToNext()) {
                    Entry e = new Entry();
                    e.id = c.getString(0);
                    e.mark = c.getString(3);
                    entries.add(e);
                    ids.computeIfAbsent(c.getString(1), (t) -> new ArrayList<>()).add(c.getString(2));
                }
            }
            done = entries.size() < PARCEL;
            JSONObject rows = new JSONObject();
            for (Map.Entry<String, List<String>> e : ids.entrySet()) {
                if (spec.has(e.getKey())) rows.put(e.getKey(), read(db, e.getKey(), spec.getJSONObject(e.getKey()), e.getValue()));
            }
            // An empty parcel is sent too: it tells the dashboard that this phone is well.
            post(json("action", "sync", "run", run, "rows", rows, "done", done, "app", BuildConfig.VERSION_NAME));
            confirm(db, entries);
        }
        prefs.edit().putLong("lastSync", System.currentTimeMillis()).commit();
    }

    private static JSONArray read(SQLiteDatabase db, String table, JSONObject columns, List<String> ids) throws JSONException {
        List<String> names = new ArrayList<>();
        for (Iterator<String> i = columns.keys(); i.hasNext();) names.add(i.next());
        String sql = "SELECT " + String.join(", ", names) + " FROM " + table + " WHERE id IN (" + String.join(",", Collections.nCopies(ids.size(), "?")) + ")";
        JSONArray rows = new JSONArray();
        try (Cursor c = db.rawQuery(sql, ids.toArray(new String[0]))) {
            while (c.moveToNext()) {
                JSONObject row = new JSONObject();
                for (int i = 0; i < names.size(); i++) row.put(names.get(i), value(c, i));
                rows.put(row);
            }
        }
        return rows;
    }

    private static Object value(Cursor c, int i) {
        switch (c.getType(i)) {
            case Cursor.FIELD_TYPE_NULL:
                return JSONObject.NULL;
            case Cursor.FIELD_TYPE_INTEGER:
                return c.getLong(i);
            default:
                return c.getString(i);
        }
    }

    /** An entry whose row changed again while it was being sent has a new mark, and stays. */
    private static void confirm(SQLiteDatabase db, List<Entry> entries) {
        db.beginTransaction();
        try (SQLiteStatement delete = db.compileStatement("DELETE FROM sync_queue WHERE id = ? AND payload = ?")) {
            for (Entry e : entries) {
                delete.bindString(1, e.id);
                delete.bindString(2, e.mark);
                delete.executeUpdateDelete();
            }
            db.setTransactionSuccessful();
        } finally {
            db.endTransaction();
        }
    }

    // ---------------------------------------------------------------- locked backup

    private void sendBackup(SQLiteDatabase db, Stop stop) throws CloudException, IOException, JSONException, GeneralSecurityException {
        File file = new File(context.getCacheDir(), "locked-backup.bin");
        try {
            writeBackup(db, file, stop);
            JSONObject place = post(json("action", "backup-start"));
            HttpURLConnection c = connect("/storage/v1/object/upload/sign/locked-backups/" + place.getString("path") + "?token=" + place.getString("token"));
            try {
                c.setRequestMethod("PUT");
                c.setRequestProperty("Content-Type", "application/octet-stream");
                c.setDoOutput(true);
                c.setFixedLengthStreamingMode(file.length());
                try (InputStream in = new FileInputStream(file); OutputStream out = c.getOutputStream()) {
                    copy(in, out);
                }
                if (c.getResponseCode() != 200) throw new CloudException("SERVER", true);
            } catch (IOException e) {
                throw new CloudException("NO_INTERNET", true);
            } finally {
                c.disconnect();
            }
            post(json("action", "backup-done", "path", place.getString("path")));
            prefs.edit().putLong("lastBackup", System.currentTimeMillis()).commit();
        } finally {
            file.delete();
        }
    }

    /**
     * The same content as createBackup() in src/db/backup.ts, locked while it is written,
     * so that readable data never lands in a file.
     *
     * It reads a little at a time, so that a bill can be saved in between. The last row
     * of every table is noted first, in one step: rows are only ever added, so together
     * they are the shop exactly as it was at that moment.
     */
    private void writeBackup(SQLiteDatabase db, File file, Stop stop) throws CloudException, IOException, GeneralSecurityException {
        String[] tables = { "shops", "items", "stock_entries", "daily_prices", "customers", "bills", "bill_items", "payments", "credit_payments", "loyalty_entries" };
        List<String> last = new ArrayList<>();
        for (String t : tables) last.add("(SELECT COALESCE(MAX(rowid), 0) FROM " + t + ")");
        long[] end = new long[tables.length];
        try (Cursor c = db.rawQuery("SELECT " + String.join(", ", last), new String[0])) {
            c.moveToFirst();
            for (int i = 0; i < end.length; i++) end[i] = c.getLong(i);
        }
        long shape = count(db, "PRAGMA schema_version");
        long version = count(db, "SELECT MAX(version) FROM schema_migrations");

        byte[] iv = new byte[12];
        new SecureRandom().nextBytes(iv);
        try (FileOutputStream raw = new FileOutputStream(file)) {
            raw.write(MAGIC);
            raw.write(iv);
            OutputStream locked = new CipherOutputStream(new BufferedOutputStream(raw), cipher(Cipher.ENCRYPT_MODE, recovery(), iv));
            try (JsonWriter w = new JsonWriter(new OutputStreamWriter(new GZIPOutputStream(locked, 65536), StandardCharsets.UTF_8))) {
                w.beginObject();
                w.name("app").value("connect2soft-billing").name("schemaVersion").value(version).name("createdAt").value(now()).name("tables").beginObject();
                for (int t = 0; t < tables.length; t++) {
                    w.name(tables[t]).beginArray();
                    long from = 0;
                    while (from < end[t]) {
                        if (stop.now()) throw new CloudException("FAILED", true);
                        String sql = "SELECT rowid AS rowid_, * FROM " + tables[t] + " WHERE rowid > " + from + " AND rowid <= " + end[t] + " ORDER BY rowid LIMIT 300";
                        long before = from;
                        try (Cursor c = db.rawQuery(sql, new String[0])) {
                            while (c.moveToNext()) {
                                from = c.getLong(0);
                                w.beginObject();
                                for (int i = 1; i < c.getColumnCount(); i++) {
                                    Object v = value(c, i);
                                    w.name(c.getColumnName(i));
                                    if (v instanceof Long) w.value((Long) v);
                                    else if (v instanceof String) w.value((String) v);
                                    else w.nullValue();
                                }
                                w.endObject();
                            }
                        }
                        if (from == before) break;
                    }
                    w.endArray();
                }
                w.endObject().endObject();
            }
        }
        // A restore replaced the tables while they were being read.
        if (count(db, "PRAGMA schema_version") != shape) throw new CloudException("FAILED", true);
    }

    /** Fetches the old phone's newest backup and opens it with the owner's code, which this phone then keeps using. */
    String openBackup(String typed) throws CloudException {
        String code = typed.toUpperCase(Locale.ROOT).replaceAll("[\\s-]", "");
        if (code.length() != RECOVERY_LENGTH) throw new CloudException("BAD_RECOVERY", false);
        try {
            JSONObject place = post(json("action", "backup-latest"));
            byte[] file;
            HttpURLConnection c = connect("/storage/v1" + place.getString("path"));
            try {
                if (c.getResponseCode() != 200) throw new CloudException("SERVER", true);
                file = readAll(c.getInputStream());
            } catch (IOException e) {
                throw new CloudException("NO_INTERNET", true);
            } finally {
                c.disconnect();
            }
            if (file.length < 32 || !new String(file, 0, 4, StandardCharsets.US_ASCII).equals("C2S1")) throw new CloudException("SERVER", false);
            byte[] iv = new byte[12];
            System.arraycopy(file, 4, iv, 0, 12);
            byte[] open;
            try {
                // doFinal checks the whole file first: a wrong code never gives half an answer.
                open = cipher(Cipher.DECRYPT_MODE, code, iv).doFinal(file, 16, file.length - 16);
            } catch (GeneralSecurityException e) {
                throw new CloudException("BAD_RECOVERY", false);
            }
            String text = new String(readAll(new GZIPInputStream(new ByteArrayInputStream(open))), StandardCharsets.UTF_8);
            prefs.edit().putString("recovery", code).commit();
            return text;
        } catch (IOException | JSONException e) {
            throw new CloudException("FAILED", true);
        }
    }

    /** The code is 100 random bits, so one hash is enough to turn it into a key. */
    private static Cipher cipher(int mode, String code, byte[] iv) throws GeneralSecurityException {
        byte[] key = MessageDigest.getInstance("SHA-256").digest(("connect2soft-locked-backup-1:" + code).getBytes(StandardCharsets.UTF_8));
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(mode, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, iv));
        cipher.updateAAD(MAGIC);
        return cipher;
    }

    // ---------------------------------------------------------------- helpers

    private HttpURLConnection connect(String path) throws CloudException {
        if (BuildConfig.CLOUD_URL.isEmpty()) throw new CloudException("SERVER", false);
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(BuildConfig.CLOUD_URL + path).openConnection();
            c.setConnectTimeout(15000);
            c.setReadTimeout(60000);
            c.setInstanceFollowRedirects(false);
            return c;
        } catch (IOException e) {
            throw new CloudException("NO_INTERNET", true);
        }
    }

    private JSONObject post(JSONObject body) throws CloudException {
        HttpURLConnection c = connect("/functions/v1/billing-device");
        try {
            byte[] data = body.toString().getBytes(StandardCharsets.UTF_8);
            c.setRequestMethod("POST");
            c.setRequestProperty("Content-Type", "application/json");
            c.setRequestProperty("X-Device-Key", prefs.getString("key", ""));
            c.setDoOutput(true);
            c.setFixedLengthStreamingMode(data.length);
            try (OutputStream out = c.getOutputStream()) {
                out.write(data);
            }
            int status = c.getResponseCode();
            InputStream in = status == 200 ? c.getInputStream() : c.getErrorStream();
            String text = in == null ? "" : new String(readAll(in), StandardCharsets.UTF_8);
            if (status == 200) return new JSONObject(text);
            if (status >= 500) throw new CloudException("SERVER", true);
            throw new CloudException(new JSONObject(text).optString("error", "SERVER"), false);
        } catch (IOException e) {
            throw new CloudException("NO_INTERNET", true);
        } catch (JSONException e) {
            // Not our server, for example the sign-in page of a shop's Wi-Fi.
            throw new CloudException("SERVER", true);
        } finally {
            c.disconnect();
        }
    }

    private static JSONObject json(Object... pairs) {
        try {
            JSONObject o = new JSONObject();
            for (int i = 0; i < pairs.length; i += 2) o.put((String) pairs[i], pairs[i + 1]);
            return o;
        } catch (JSONException e) {
            throw new IllegalArgumentException(e);
        }
    }

    private static long count(SQLiteDatabase db, String sql) {
        try (Cursor c = db.rawQuery(sql, new String[0])) {
            return c.moveToFirst() ? c.getLong(0) : 0;
        }
    }

    private static byte[] readAll(InputStream in) throws IOException {
        try (InputStream source = in) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            copy(source, out);
            return out.toByteArray();
        }
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buffer = new byte[65536];
        int n;
        while ((n = in.read(buffer)) != -1) out.write(buffer, 0, n);
    }

    private static String hex(byte[] raw) {
        StringBuilder s = new StringBuilder();
        for (byte b : raw) s.append(String.format(Locale.ROOT, "%02x", b));
        return s.toString();
    }

    private static String now() {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.ROOT);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        return f.format(new Date());
    }
}
