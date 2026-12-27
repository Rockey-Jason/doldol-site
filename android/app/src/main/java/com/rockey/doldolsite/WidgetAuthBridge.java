package com.rockey.doldolsite;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONObject;

/** Narrow bridge exposed only to the first-party HTTPS site loaded by MainActivity. */
final class WidgetAuthBridge {
    private static final String PREFS = "dori_widget_settings";
    private final Context appContext;

    WidgetAuthBridge(Context context) {
        appContext = context.getApplicationContext();
    }

    void updateSession(String rawSession) {
        if (rawSession == null || rawSession.length() > 32768) return;
        try {
            JSONObject session = new JSONObject(rawSession);
            String accessToken = session.optString("access_token");
            String refreshToken = session.optString("refresh_token");
            if (accessToken.isEmpty() || refreshToken.isEmpty()
                    || accessToken.length() > 8192 || refreshToken.length() > 8192) return;
            WidgetSessionStore.save(appContext, session.toString());
            WidgetWorkScheduler.enqueueNow(appContext);
        } catch (Exception ignored) {
            // Invalid page data is never persisted.
        }
    }

    void clearSession() {
        // Clear encrypted credentials first, then immediately redact both widgets.
        // WidgetRefreshWorker uses the session revision to reject any older in-flight response.
        WidgetSessionStore.clearAndRun(appContext, () -> {
            appContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                    .edit()
                    .remove("selected_room_id")
                    .remove("selected_room_name")
                    .commit();
            WidgetUiUpdater.showSignedOut(appContext);
        });
    }

    String getSession() {
        String value = WidgetSessionStore.read(appContext);
        return value == null ? "" : value;
    }

    void setCalendarRoom(String roomId, String roomName) {
        if (roomId == null || !roomId.matches(
                "(?i)[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")) return;
        String safeName = roomName == null ? "로키 캘린더" : roomName.trim();
        safeName = safeName.replaceAll("[\\p{Cntrl}]", "");
        if (safeName.length() > 48) safeName = safeName.substring(0, 48);
        final String selectedRoomName = safeName;
        long expectedRevision = WidgetSessionStore.getRevision(appContext);
        if (WidgetSessionStore.read(appContext) == null) return;
        boolean saved = WidgetSessionStore.publishIfCurrent(appContext, expectedRevision, () -> {
            SharedPreferences prefs = appContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            prefs.edit()
                    .putString("selected_room_id", roomId)
                    .putString("selected_room_name", selectedRoomName)
                    .apply();
        });
        if (saved) WidgetWorkScheduler.enqueueNow(appContext);
    }

    static String selectedRoomId(Context context) {
        return context.getApplicationContext()
                .getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .getString("selected_room_id", "");
    }

    static void saveSelectedRoom(
            Context context,
            String roomId,
            String roomName,
            long expectedSessionRevision
    ) {
        if (roomId == null || roomId.isEmpty()) return;
        WidgetSessionStore.publishIfCurrent(context, expectedSessionRevision, () -> {
            SharedPreferences prefs = context.getApplicationContext()
                    .getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            prefs.edit()
                    .putString("selected_room_id", roomId)
                    .putString("selected_room_name", roomName == null ? "로키 캘린더" : roomName)
                    .apply();
        });
    }
}
