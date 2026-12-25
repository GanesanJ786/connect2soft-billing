package com.connect2soft.billing;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Lets the Settings screen join, send now and restore. The work is in CloudSync. */
@CapacitorPlugin(name = "Sync")
public class SyncPlugin extends Plugin {

    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private CloudSync cloud;

    private interface Action {
        JSObject run() throws CloudSync.CloudException;
    }

    @Override
    public void load() {
        cloud = new CloudSync(getContext());
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (!cloud.isReady()) return;
        worker.execute(() -> {
            SyncWorker.schedule(getContext());
            // The phone was off or offline at the last sending time.
            if (cloud.isDue()) {
                try {
                    cloud.run(() -> false);
                } catch (CloudSync.CloudException e) {
                    // Kept for the Settings screen; billing goes on.
                }
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        worker.shutdown();
    }

    private void go(PluginCall call, Action action) {
        worker.execute(() -> {
            try {
                call.resolve(action.run());
            } catch (CloudSync.CloudException e) {
                call.reject(e.getMessage(), e.getMessage());
            } catch (RuntimeException | OutOfMemoryError e) {
                call.reject("FAILED", "FAILED");
            }
        });
    }

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(cloud.status());
    }

    @PluginMethod
    public void join(PluginCall call) {
        go(call, () -> cloud.join(call.getString("code", "")));
    }

    @PluginMethod
    public void openBackup(PluginCall call) {
        go(call, () -> new JSObject().put("text", cloud.openBackup(call.getString("recovery", ""))));
    }

    /** The shop's data is ready on this phone: from now on it is sent. */
    @PluginMethod
    public void start(PluginCall call) {
        go(call, () -> {
            String code = cloud.start();
            SyncWorker.schedule(getContext());
            return new JSObject().put("recovery", code);
        });
    }

    @PluginMethod
    public void recovery(PluginCall call) {
        call.resolve(new JSObject().put("recovery", cloud.recovery()));
    }

    @PluginMethod
    public void sendNow(PluginCall call) {
        go(call, () -> {
            cloud.run(() -> false);
            return cloud.status();
        });
    }

    @PluginMethod
    public void resetPin(PluginCall call) {
        go(call, () -> {
            cloud.resetPin(call.getString("code", ""));
            return new JSObject();
        });
    }

    /** Works offline too: the phone forgets its key, so it can no longer send. */
    @PluginMethod
    public void leave(PluginCall call) {
        go(call, () -> {
            SyncWorker.cancel(getContext());
            cloud.leave();
            return new JSObject();
        });
    }
}
