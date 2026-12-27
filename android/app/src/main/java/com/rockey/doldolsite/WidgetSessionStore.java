package com.rockey.doldolsite;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Encrypts the Supabase session with a non-exportable Android Keystore key. */
final class WidgetSessionStore {
    private static final String PREFS = "dori_widget_secure";
    private static final String VALUE = "encrypted_session_v1";
    private static final String SESSION_REVISION = "session_revision";
    private static final String KEY_ALIAS = "dori_widget_session_aes_v1";
    private static final String ANDROID_KEYSTORE = "AndroidKeyStore";
    private static final int IV_LENGTH = 12;

    private WidgetSessionStore() {}

    static synchronized void save(Context context, String sessionJson) {
        saveInternal(context, sessionJson, true);
    }

    /** Stores a token refresh only while the originating session is still current. */
    static synchronized boolean saveRefreshedSession(
            Context context,
            String sessionJson,
            long expectedRevision
    ) {
        if (getRevision(context) != expectedRevision) return false;
        return saveInternal(context, sessionJson, false);
    }

    private static boolean saveInternal(Context context, String sessionJson, boolean advanceRevision) {
        if (sessionJson == null || sessionJson.trim().isEmpty()) {
            clear(context);
            return false;
        }
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey());
            byte[] encrypted = cipher.doFinal(sessionJson.getBytes(StandardCharsets.UTF_8));
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            output.write(cipher.getIV());
            output.write(encrypted);
            String encoded = Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP);
            SharedPreferences preferences = prefs(context);
            SharedPreferences.Editor editor = preferences.edit().putString(VALUE, encoded);
            if (advanceRevision) {
                editor.putLong(SESSION_REVISION, preferences.getLong(SESSION_REVISION, 0L) + 1L);
            }
            return editor.commit();
        } catch (Exception ignored) {
            clear(context);
            return false;
        }
    }

    static synchronized long getRevision(Context context) {
        return prefs(context).getLong(SESSION_REVISION, 0L);
    }

    /**
     * Serializes widget publication with login/logout changes. A worker started
     * before logout cannot overwrite the signed-out widgets after logout.
     */
    static synchronized boolean publishIfCurrent(
            Context context,
            long expectedRevision,
            Runnable publication
    ) {
        if (getRevision(context) != expectedRevision) return false;
        publication.run();
        return true;
    }

    static synchronized String read(Context context) {
        String encoded = prefs(context).getString(VALUE, null);
        if (encoded == null || encoded.isEmpty()) return null;
        try {
            byte[] payload = Base64.decode(encoded, Base64.NO_WRAP);
            if (payload.length <= IV_LENGTH) {
                clear(context);
                return null;
            }
            byte[] iv = new byte[IV_LENGTH];
            byte[] ciphertext = new byte[payload.length - IV_LENGTH];
            System.arraycopy(payload, 0, iv, 0, IV_LENGTH);
            System.arraycopy(payload, IV_LENGTH, ciphertext, 0, ciphertext.length);

            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), new GCMParameterSpec(128, iv));
            return new String(cipher.doFinal(ciphertext), StandardCharsets.UTF_8);
        } catch (Exception ignored) {
            clear(context);
            return null;
        }
    }

    static synchronized void clear(Context context) {
        SharedPreferences preferences = prefs(context);
        preferences.edit()
                .remove(VALUE)
                .putLong(SESSION_REVISION, preferences.getLong(SESSION_REVISION, 0L) + 1L)
                .commit();
    }

    /** Atomically invalidates the old session and applies its redacted UI. */
    static synchronized void clearAndRun(Context context, Runnable action) {
        SharedPreferences preferences = prefs(context);
        preferences.edit()
                .remove(VALUE)
                .putLong(SESSION_REVISION, preferences.getLong(SESSION_REVISION, 0L) + 1L)
                .commit();
        action.run();
    }

    private static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static SecretKey getOrCreateKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance(ANDROID_KEYSTORE);
        keyStore.load(null);
        if (keyStore.containsAlias(KEY_ALIAS)) {
            return (SecretKey) keyStore.getKey(KEY_ALIAS, null);
        }

        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE);
        KeyGenParameterSpec spec = new KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT
        )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .build();
        generator.init(spec);
        return generator.generateKey();
    }
}
