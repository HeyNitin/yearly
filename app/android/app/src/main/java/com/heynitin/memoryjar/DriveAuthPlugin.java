package com.heynitin.memoryjar;

import android.accounts.Account;
import android.app.Activity;
import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.ClearTokenRequest;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;
import java.util.Collections;

/**
 * Asks Google for a short-lived key to Yearly's hidden folder in the person's
 * Drive. It can't open any of their other files.
 */
@CapacitorPlugin(name = "DriveAuth")
public class DriveAuthPlugin extends Plugin {

    private static final String FOLDER = "https://www.googleapis.com/auth/drive.appdata";

    private ActivityResultLauncher<IntentSenderRequest> window;
    // The call waiting for Google's window to close
    private PluginCall waiting;

    @Override
    public void load() {
        window = bridge.registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), this::closed);
    }

    /**
     * With interactive, Google asks which account to use. Without it, the
     * account in email is used, and this fails if Google would have to ask.
     */
    @PluginMethod
    public void token(PluginCall call) {
        boolean interactive = Boolean.TRUE.equals(call.getBoolean("interactive", false));
        String email = call.getString("email");
        AuthorizationRequest.Builder request = AuthorizationRequest.builder()
            .setRequestedScopes(Collections.singletonList(new Scope(FOLDER)));
        if (interactive) request.setPrompt(AuthorizationRequest.Prompt.SELECT_ACCOUNT);
        else if (email != null) request.setAccount(new Account(email, "com.google"));
        Identity.getAuthorizationClient(getActivity())
            .authorize(request.build())
            .addOnSuccessListener(result -> {
                if (!result.hasResolution()) {
                    answer(call, result);
                } else if (!interactive || result.getPendingIntent() == null) {
                    call.reject("Not signed in");
                } else if (waiting != null) {
                    call.reject("Google sign-in is already open");
                } else {
                    waiting = call;
                    window.launch(new IntentSenderRequest.Builder(result.getPendingIntent().getIntentSender()).build());
                }
            })
            .addOnFailureListener(error -> call.reject("Google sign-in failed: " + error.getMessage()));
    }

    /** Drops a key Google no longer accepts, so the next one is new. */
    @PluginMethod
    public void forget(PluginCall call) {
        String token = call.getString("token");
        if (token == null) {
            call.resolve();
            return;
        }
        Identity.getAuthorizationClient(getActivity())
            .clearToken(ClearTokenRequest.builder().setToken(token).build())
            .addOnCompleteListener(done -> call.resolve());
    }

    private void closed(ActivityResult result) {
        PluginCall call = waiting;
        waiting = null;
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK) {
            call.reject("Google sign-in was closed");
            return;
        }
        try {
            answer(call, Identity.getAuthorizationClient(getActivity()).getAuthorizationResultFromIntent(result.getData()));
        } catch (ApiException error) {
            call.reject("Google sign-in failed: " + error.getMessage());
        }
    }

    private void answer(PluginCall call, AuthorizationResult result) {
        if (result.getAccessToken() == null) {
            call.reject("Not signed in");
            return;
        }
        JSObject found = new JSObject();
        found.put("token", result.getAccessToken());
        call.resolve(found);
    }
}
