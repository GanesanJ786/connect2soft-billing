package com.connect2soft.billing;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.ConnectivityManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.HashSet;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Downloads a newer APK of this same app and hands it to Android's installer.
 * Only the app's cache folder is touched; the shop database is never opened here.
 */
@CapacitorPlugin(name = "Updater")
public class UpdaterPlugin extends Plugin {

    /** One thread: a second tap waits and then finds the finished file. */
    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    private static class UpdateException extends Exception {

        final String code;

        UpdateException(String code, String message) {
            super(message);
            this.code = code;
        }
    }

    @Override
    protected void handleOnDestroy() {
        worker.shutdownNow();
    }

    @PluginMethod
    public void canInstall(PluginCall call) {
        call.resolve(new JSObject().put("allowed", isInstallAllowed()));
    }

    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        Intent intent = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()))
            : new Intent(Settings.ACTION_SECURITY_SETTINGS);
        getActivity().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String url = call.getString("url", "");
        long versionCode = call.getInt("versionCode", 0);
        worker.execute(() -> {
            try {
                if (!url.startsWith("https://")) throw new UpdateException("DOWNLOAD_FAILED", "APK address must be https");
                if (!isInstallAllowed()) throw new UpdateException("NEED_PERMISSION", "Install permission is off");
                File apk = fetch(url, versionCode);
                openInstaller(apk);
                call.resolve();
            } catch (UpdateException e) {
                call.reject(e.getMessage(), e.code);
            } catch (Exception e) {
                call.reject(e.getMessage(), isOnline() ? "DOWNLOAD_FAILED" : "NO_INTERNET");
            }
        });
    }

    private File fetch(String url, long versionCode) throws IOException, UpdateException {
        File dir = new File(getContext().getCacheDir(), "updates");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("Cannot create " + dir);
        File apk = new File(dir, "connect2soft-billing-" + versionCode + ".apk");
        // Reuse a finished download, for example when the installer was cancelled.
        if (apk.exists() && isOurUpdate(apk, versionCode)) return apk;
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();

        File part = new File(dir, apk.getName() + ".part");
        try {
            download(url, part, dir);
            if (!isOurUpdate(part, versionCode)) {
                throw new UpdateException("INVALID_APK", "Not a valid update of this app");
            }
            if (!part.renameTo(apk)) throw new IOException("Cannot save the download");
            return apk;
        } finally {
            part.delete();
        }
    }

    private void download(String url, File target, File dir) throws IOException, UpdateException {
        HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
        connection.setConnectTimeout(15000);
        connection.setReadTimeout(30000);
        connection.setRequestProperty("Accept-Encoding", "identity");
        try {
            int status = connection.getResponseCode();
            if (status != HttpURLConnection.HTTP_OK) throw new IOException("HTTP " + status);
            long total = connection.getContentLengthLong();
            // Android needs room for the download and for installing it.
            if (total > 0 && dir.getUsableSpace() < total * 3) throw new UpdateException("NO_SPACE", "Not enough free space");
            long done = 0;
            int lastPercent = -1;
            try (InputStream in = connection.getInputStream(); OutputStream out = new FileOutputStream(target)) {
                byte[] buffer = new byte[64 * 1024];
                int n;
                while ((n = in.read(buffer)) != -1) {
                    out.write(buffer, 0, n);
                    done += n;
                    int percent = total > 0 ? (int) ((done * 100) / total) : 0;
                    if (percent != lastPercent) {
                        lastPercent = percent;
                        notifyListeners("progress", new JSObject().put("percent", percent));
                    }
                }
            }
            if (total > 0 && done != total) throw new IOException("Download was cut off");
        } finally {
            connection.disconnect();
        }
    }

    /**
     * Same app, exactly the announced version, same signing key. Android also
     * refuses a different key, but its message would only confuse shop staff.
     */
    private boolean isOurUpdate(File apk, long versionCode) {
        PackageManager pm = getContext().getPackageManager();
        // Android 9 and 10 read a file's signature only when the old GET_SIGNATURES flag is also given.
        int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
            ? PackageManager.GET_SIGNING_CERTIFICATES | PackageManager.GET_SIGNATURES
            : 0;
        PackageInfo update = pm.getPackageArchiveInfo(apk.getPath(), flags);
        if (update == null || !getContext().getPackageName().equals(update.packageName)) return false;
        if (PackageInfoCompat.getLongVersionCode(update) != versionCode) return false;
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return true;
        try {
            PackageInfo installed = pm.getPackageInfo(getContext().getPackageName(), flags);
            // Unreadable is not the same as wrong: Android's installer still refuses a different key.
            if (update.signingInfo == null || installed.signingInfo == null) return true;
            return signers(update).equals(signers(installed));
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    private static HashSet<Signature> signers(PackageInfo info) {
        return new HashSet<>(Arrays.asList(info.signingInfo.getApkContentsSigners()));
    }

    private void openInstaller(File apk) {
        Context context = getContext();
        Uri uri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", apk);
        Intent intent = new Intent(Intent.ACTION_VIEW)
            .setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        getActivity().startActivity(intent);
    }

    private boolean isInstallAllowed() {
        // Before Android 8 this is one phone-wide switch, and the installer itself asks for it.
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getContext().getPackageManager().canRequestPackageInstalls();
    }

    private boolean isOnline() {
        ConnectivityManager cm = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
        return cm != null && cm.getActiveNetworkInfo() != null && cm.getActiveNetworkInfo().isConnected();
    }
}
