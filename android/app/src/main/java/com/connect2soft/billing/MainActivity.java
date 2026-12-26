package com.connect2soft.billing;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(UpdaterPlugin.class);
        registerPlugin(SyncPlugin.class);
        registerPlugin(LicencePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
