package com.rockey.doldolsite;

import android.content.Context;
import android.content.SharedPreferences;
import android.webkit.JavascriptInterface;

import org.json.JSONObject;

/** Narrow bridge exposed only to the first-party HTTPS site loaded by MainActivity. */
final class WidgetAuthBridge {
    private static final String PREFS = "dori_widget_settings";
    private final Context appContext;

    WidgetAuthBridge(Context context) {
        appContext = context.getApplicationContext();
    }

    @JavascriptInterface
    public void updateSession(String rawSession) {
        try {
            JSONObject session = new JSONObject(rawSession);
            if (session.optString("access_token").isEmpty()
                    || session.optString("refresh_token").isEmpty()) return;
            WidgetSessionStore.save(appContext, session.toString());
            WidgetWorkScheduler.enqueueNow(appContext);
        } catch (Exception ignored) {
            // Invalid page data is never persisted.
        }
    }

    @JavascriptInterface
    public void clearSession() {
        WidgetSessionStore.clear(appContext);
        WidgetWorkScheduler.enqueueNow(appContext);
    }

    @JavascriptInterface
    public String getSession() {
        String value = WidgetSessionStore.read(appContext);
        return value == null ? "" : value;
    }

    @JavascriptInterface
    public void setCalendarRoom(String roomId, String roomName) {
        if (roomId == null || !roomId.matches(
                "(?i)[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")) return;
        String safeName = roomName == null ? "로키 캘린더" : roomName.trim();
        if (safeName.length() > 48) safeName = safeName.substring(0, 48);
        SharedPreferences prefs = appContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit()
                .putString("selected_room_id", roomId)
                .putString("selected_room_name", safeName)
                .apply();
        WidgetWorkScheduler.enqueueNow(appContext);
    }

    static String selectedRoomId(Context context) {
        return context.getApplicationContext()
                .getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .getString("selected_room_id", "");
    }

    static void saveSelectedRoom(Context context, String roomId, String roomName) {
        SharedPreferences prefs = context.getApplicationContext()
                .getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit()
                .putString("selected_room_id", roomId == null ? "" : roomId)
                .putString("selected_room_name", roomName == null ? "로키 캘린더" : roomName)
                .apply();
    }
}
