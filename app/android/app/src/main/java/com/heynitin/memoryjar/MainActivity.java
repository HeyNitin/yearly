package com.heynitin.memoryjar;

import android.os.Bundle;
import android.os.SystemClock;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.splashscreen.SplashScreenViewProvider;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    // Never hold the opening screen longer than this, whatever goes wrong
    private static final long LONGEST_SPLASH = 3000;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        SplashPlugin.ready = false;
        long until = SystemClock.uptimeMillis() + LONGEST_SPLASH;
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        splash.setKeepOnScreenCondition(() -> !SplashPlugin.ready && SystemClock.uptimeMillis() < until);
        // No fade: the page has the same jar in the same place, and takes it from there
        splash.setOnExitAnimationListener(SplashScreenViewProvider::remove);
        registerPlugin(DriveAuthPlugin.class);
        registerPlugin(SplashPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
