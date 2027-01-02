package com.heynitin.memoryjar;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Lets the page say when it has drawn the jar, so Android's opening screen can lift. */
@CapacitorPlugin(name = "Splash")
public class SplashPlugin extends Plugin {

    static volatile boolean ready = false;

    @PluginMethod
    public void ready(PluginCall call) {
        ready = true;
        // Android only looks again when it is about to draw
        getActivity().runOnUiThread(() -> getActivity().getWindow().getDecorView().invalidate());
        call.resolve();
    }
}
