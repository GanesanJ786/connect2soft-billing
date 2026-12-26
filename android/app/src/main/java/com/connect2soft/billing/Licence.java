package com.connect2soft.billing;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.Calendar;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Sign-up, trial and licence of this phone. It only collects facts; src/licence/policy.ts
 * decides what they mean. Shop data is never read here.
 *
 * The phone's key is made in Android's key store and cannot be copied off the phone, so
 * copied app data is not a licensed phone. Every answer is signed by the server and names
 * this key, and is checked again each time it is read.
 */
class Licence {

    static class LicenceException extends Exception {

        LicenceException(String code) {
            super(code);
        }
    }

    private static final String ALIAS = "licence";
    private static final long CHECK_EVERY = 6 * 3600 * 1000L;
    private static final TimeZone INDIA = TimeZone.getTimeZone("Asia/Kolkata");

    private final Context context;
    /** Left out of Android's own backup, see res/xml. */
    private final SharedPreferences prefs;

    Licence(Context context) {
        this.context = context.getApplicationContext();
        prefs = this.context.getSharedPreferences("licence", Context.MODE_PRIVATE);
    }

    // ---------------------------------------------------------------- start

    /** Called at every start of the app, before anything else. `hasBills`: the shop on this phone is already in use. */
    synchronized JSObject begin(boolean hasBills) {
        if (!prefs.getString("answer", "").isEmpty() && answer() == null && !prefs.getString("kind", "").equals("copied")) {
            // The answer is about a key that this phone does not have: the app's files came from another
            // phone, or this phone lost its key. It gets a short time to ask for a code. Nothing is
            // deleted: should the key work again, so does the licence.
            prefs.edit().putString("kind", "copied").putLong("start", now()).commit();
        }
        // This small file does go into Android's backup: data that comes with it is a copy, not an old shop.
        SharedPreferences origin = context.getSharedPreferences("origin", Context.MODE_PRIVATE);
        if (!prefs.contains("kind")) {
            String kind = !hasBills ? "trial" : origin.contains("licences") ? "copied" : "old";
            SharedPreferences.Editor e = prefs.edit().putString("kind", kind);
            // The trial itself starts with the sign-up.
            if (!kind.equals("trial")) e.putLong("start", now());
            e.commit();
        }
        if (!origin.contains("licences")) origin.edit().putBoolean("licences", true).commit();
        return facts();
    }

    synchronized JSObject facts() {
        long now = now();
        JSONObject answer = answer();
        JSONObject trial = answer == null ? null : answer.optJSONObject("trial");
        JSONObject licence = answer == null ? null : answer.optJSONObject("licence");
        JSObject facts = new JSObject()
            .put("now", now)
            .put("signedUp", prefs.contains("form") || (answer != null && answer.optBoolean("signedUp")))
            .put("kind", trial == null ? prefs.getString("kind", "trial") : trial.optString("kind"))
            .put("start", trial == null ? prefs.getLong("start", 0) : trial.optLong("start"))
            .put("bills", prefs.getInt("bills", 0) + (trial == null ? 0 : trial.optInt("billsBefore")))
            .put("limitedToday", today(now).equals(prefs.getString("day", "")) ? prefs.getInt("dayBills", 0) : 0)
            .put("lastCheck", answer == null ? 0 : answer.optLong("now"));
        if (licence != null) {
            facts.put(
                "licence",
                new JSObject()
                    .put("shop", licence.optString("shop"))
                    .put("plan", licence.optString("plan"))
                    .put("expires", licence.optLong("expires"))
                    .put("status", licence.optString("status"))
            );
        }
        return facts;
    }

    /** Only bills made in limited mode count for the day, so that a shop that has just reached it gets all of them. */
    synchronized JSObject billSaved(boolean limited) {
        SharedPreferences.Editor e = prefs.edit().putInt("bills", prefs.getInt("bills", 0) + 1);
        if (limited) {
            String day = today(now());
            int before = day.equals(prefs.getString("day", "")) ? prefs.getInt("dayBills", 0) : 0;
            e.putString("day", day).putInt("dayBills", before + 1);
        }
        e.commit();
        return facts();
    }

    // ---------------------------------------------------------------- time

    /**
     * The latest time that is certain. Turning the phone's date back changes nothing: the
     * app remembers the latest time it saw, and counts on from there while the phone is on.
     * The server's time corrects a date that was wrongly set ahead.
     */
    private synchronized long now() {
        long running = SystemClock.elapsedRealtime();
        long passed = Math.max(0, running - prefs.getLong("seenRunning", running));
        long counted = prefs.getLong("seen", 0) + passed;
        long now = Math.max(System.currentTimeMillis() - prefs.getLong("ahead", 0), counted);
        // Saved each time, so that the count goes on after the phone restarts.
        prefs.edit().putLong("seen", now).putLong("seenRunning", running).apply();
        return now;
    }

    private void setTime(SharedPreferences.Editor e, long server) {
        long ahead = System.currentTimeMillis() - server;
        e.putLong("seen", server).putLong("seenRunning", SystemClock.elapsedRealtime()).putLong("ahead", ahead > 60000 ? ahead : 0);
    }

    private static String today(long now) {
        Calendar c = Calendar.getInstance(INDIA);
        c.setTimeInMillis(now);
        return String.format(Locale.ROOT, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DATE));
    }

    // ---------------------------------------------------------------- questions to the server

    /** The form is kept first: when the problem is on our side, the person goes on and it is sent later. */
    JSObject signUp(JSONObject form) throws LicenceException {
        try {
            ask(json("action", "signup", "form", form));
            prefs.edit().remove("form").commit();
        } catch (LicenceException e) {
            if (!e.getMessage().equals("SERVER") && !e.getMessage().equals("KEY")) throw e;
            SharedPreferences.Editor later = prefs.edit().putString("form", form.toString());
            if (!prefs.contains("start")) later.putLong("start", now());
            later.commit();
        }
        return facts();
    }

    JSObject activate(String code) throws LicenceException {
        ask(json("action", "activate", "code", code));
        return facts();
    }

    String cloudCode(String consent) throws LicenceException {
        return ask(json("action", "cloud-code", "consent", consent)).optString("code");
    }

    JSObject check(boolean force) throws LicenceException {
        String form = prefs.getString("form", "");
        long since = SystemClock.elapsedRealtime() - prefs.getLong("asked", -CHECK_EVERY);
        // After a restart the count begins again, and is then smaller than before.
        if (!force && form.isEmpty() && since >= 0 && since < CHECK_EVERY && prefs.contains("asked")) return facts();
        if (!form.isEmpty()) {
            try {
                signUp(new JSONObject(form));
            } catch (JSONException e) {
                prefs.edit().remove("form").commit();
            }
        }
        // A phone that has not signed up sends nothing at all.
        if (prefs.getString("kind", "trial").equals("trial") && !prefs.contains("start") && answer() == null) return facts();
        ask(json("action", "check"));
        prefs.edit().putLong("asked", SystemClock.elapsedRealtime()).commit();
        return facts();
    }

    private JSONObject ask(JSONObject question) throws LicenceException {
        byte[] raw = new byte[16];
        new SecureRandom().nextBytes(raw);
        String nonce = hex(raw);
        byte[] body;
        String signature;
        try {
            long now = now();
            long start = prefs.getLong("start", now);
            question
                .put("key", Base64.encodeToString(phoneKey(true).getEncoded(), Base64.NO_WRAP))
                .put("nonce", nonce)
                .put(
                    "phone",
                    json(
                        "device", deviceHash(),
                        "kind", prefs.getString("kind", "trial"),
                        "bills", prefs.getInt("bills", 0),
                        "age", Math.max(0, now - start),
                        "model", cut(Build.MANUFACTURER + " " + Build.MODEL, 80),
                        "app", BuildConfig.VERSION_NAME,
                        "backupAt", prefs.contains("backupAt") ? prefs.getLong("backupAt", 0) : JSONObject.NULL
                    )
                );
            body = question.toString().getBytes(StandardCharsets.UTF_8);
            Signature s = Signature.getInstance("SHA256withECDSA");
            s.initSign((PrivateKey) keyStore().getKey(ALIAS, null));
            s.update(body);
            signature = Base64.encodeToString(s.sign(), Base64.NO_WRAP);
        } catch (GeneralSecurityException | IOException | JSONException | RuntimeException e) {
            throw new LicenceException("KEY");
        }
        JSONObject got = post(body, signature);
        String text = got.optString("answer");
        String proof = got.optString("signature");
        JSONObject answer = open(text, proof);
        if (answer == null || !nonce.equals(answer.optString("nonce"))) throw new LicenceException("SERVER");
        // An answer about a cloud code says nothing about the licence.
        if (answer.has("signedUp")) {
            synchronized (this) {
                SharedPreferences.Editor e = prefs.edit().putString("answer", text).putString("proof", proof);
                setTime(e, answer.optLong("now"));
                e.commit();
            }
        }
        return answer;
    }

    private static JSONObject post(byte[] body, String signature) throws LicenceException {
        if (BuildConfig.CLOUD_URL.isEmpty()) throw new LicenceException("SERVER");
        HttpURLConnection c = null;
        int status;
        try {
            c = (HttpURLConnection) new URL(BuildConfig.CLOUD_URL + "/functions/v1/billing-licence").openConnection();
            c.setConnectTimeout(10000);
            c.setReadTimeout(20000);
            c.setInstanceFollowRedirects(false);
            c.setRequestMethod("POST");
            c.setRequestProperty("Content-Type", "application/json");
            c.setRequestProperty("X-Signature", signature);
            c.setDoOutput(true);
            c.setFixedLengthStreamingMode(body.length);
            try (OutputStream out = c.getOutputStream()) {
                out.write(body);
            }
            status = c.getResponseCode();
            InputStream in = status == 200 ? c.getInputStream() : c.getErrorStream();
            JSONObject answer = new JSONObject(in == null ? "{}" : read(in));
            if (status == 200) return answer;
            String error = answer.optString("error", "SERVER");
            throw new LicenceException(status >= 500 || error.equals("BUSY") || error.equals("BAD_REQUEST") ? "SERVER" : error);
        } catch (IOException e) {
            // Is it the phone's internet, or only our server?
            throw new LicenceException(online() ? "SERVER" : "NO_INTERNET");
        } catch (JSONException e) {
            // Not our server, for example the sign-in page of a shop's Wi-Fi, or a paused project.
            throw new LicenceException(online() ? "SERVER" : "NO_INTERNET");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** Our website is on other computers than our server. The file is known, so a Wi-Fi sign-in page does not count. */
    private static boolean online() {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL("https://connect2soft.com/app/version.json").openConnection();
            c.setConnectTimeout(8000);
            c.setReadTimeout(8000);
            c.setInstanceFollowRedirects(false);
            return c.getResponseCode() == 200 && new JSONObject(read(c.getInputStream())).has("latestVersionCode");
        } catch (IOException | JSONException e) {
            return false;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    // ---------------------------------------------------------------- keys

    private JSONObject answer() {
        String text = prefs.getString("answer", "");
        return text.isEmpty() ? null : open(text, prefs.getString("proof", ""));
    }

    /** The answer, only if our server signed it and it is about this phone's key. */
    private static JSONObject open(String text, String proof) {
        try {
            PublicKey server = KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(Base64.decode(BuildConfig.LICENCE_KEY, Base64.DEFAULT)));
            Signature s = Signature.getInstance("SHA256withECDSA");
            s.initVerify(server);
            s.update(text.getBytes(StandardCharsets.UTF_8));
            PublicKey mine = phoneKey(false);
            if (mine == null || !s.verify(Base64.decode(proof, Base64.DEFAULT))) return null;
            JSONObject answer = new JSONObject(text);
            return hash(mine.getEncoded()).equals(answer.optString("key")) ? answer : null;
        } catch (GeneralSecurityException | IOException | JSONException | RuntimeException e) {
            return null;
        }
    }

    private static KeyStore keyStore() throws GeneralSecurityException, IOException {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        return store;
    }

    private static synchronized PublicKey phoneKey(boolean make) throws GeneralSecurityException, IOException {
        KeyStore store = keyStore();
        if (store.getCertificate(ALIAS) == null) {
            if (!make) return null;
            KeyPairGenerator g = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, "AndroidKeyStore");
            g.initialize(
                new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_SIGN)
                    .setAlgorithmParameterSpec(new ECGenParameterSpec("secp256r1"))
                    .setDigests(KeyProperties.DIGEST_SHA256)
                    .build()
            );
            g.generateKeyPair();
        }
        return store.getCertificate(ALIAS).getPublicKey();
    }

    // ---------------------------------------------------------------- helpers

    void backedUp() {
        prefs.edit().putLong("backupAt", now()).commit();
    }

    /** Android gives every app its own ID per phone. It stays the same when the app is installed again. */
    private String deviceHash() throws GeneralSecurityException {
        String id = Settings.Secure.getString(context.getContentResolver(), Settings.Secure.ANDROID_ID);
        return hash(("connect2soft-trial:" + id).getBytes(StandardCharsets.UTF_8));
    }

    private static String hash(byte[] data) throws GeneralSecurityException {
        return hex(MessageDigest.getInstance("SHA-256").digest(data));
    }

    private static String hex(byte[] raw) {
        StringBuilder s = new StringBuilder();
        for (byte b : raw) s.append(String.format(Locale.ROOT, "%02x", b));
        return s.toString();
    }

    private static String cut(String text, int max) {
        return text.length() > max ? text.substring(0, max) : text;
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

    private static String read(InputStream in) throws IOException {
        try (InputStream source = in) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int n;
            while ((n = source.read(buffer)) != -1 && out.size() < 100000) out.write(buffer, 0, n);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }
}
