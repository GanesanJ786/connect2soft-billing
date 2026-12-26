package com.connect2soft.billing;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Sign-up, trial and licence for the screens. The work is in Licence. */
@CapacitorPlugin(name = "Licence")
public class LicencePlugin extends Plugin {

    /** Questions to the server may be slow. The other calls do not wait for them. */
    private final ExecutorService network = Executors.newSingleThreadExecutor();
    private final ExecutorService local = Executors.newSingleThreadExecutor();
    private Licence licence;

    private interface Action {
        JSObject run() throws Licence.LicenceException;
    }

    @Override
    public void load() {
        licence = new Licence(getContext());
    }

    @Override
    protected void handleOnDestroy() {
        network.shutdown();
        local.shutdown();
    }

    private void go(ExecutorService worker, PluginCall call, Action action) {
        worker.execute(() -> {
            try {
                call.resolve(action.run());
            } catch (Licence.LicenceException e) {
                call.reject(e.getMessage(), e.getMessage());
            } catch (RuntimeException e) {
                call.reject("SERVER", "SERVER");
            }
        });
    }

    @PluginMethod
    public void begin(PluginCall call) {
        go(local, call, () -> licence.begin(call.getBoolean("hasBills", false)));
    }

    @PluginMethod
    public void facts(PluginCall call) {
        go(local, call, () -> licence.facts());
    }

    @PluginMethod
    public void billSaved(PluginCall call) {
        go(local, call, () -> licence.billSaved(call.getBoolean("limited", false)));
    }

    @PluginMethod
    public void backedUp(PluginCall call) {
        go(local, call, () -> {
            licence.backedUp();
            return new JSObject();
        });
    }

    @PluginMethod
    public void signUp(PluginCall call) {
        go(network, call, () -> licence.signUp(call.getObject("form", new JSObject())));
    }

    @PluginMethod
    public void activate(PluginCall call) {
        go(network, call, () -> licence.activate(call.getString("code", "")));
    }

    @PluginMethod
    public void check(PluginCall call) {
        go(network, call, () -> licence.check(call.getBoolean("force", false)));
    }

    @PluginMethod
    public void cloudCode(PluginCall call) {
        go(network, call, () -> new JSObject().put("code", licence.cloudCode(call.getString("consent", ""))));
    }
}
