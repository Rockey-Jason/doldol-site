package com.rockey.doldolsite;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONException;
import org.json.JSONObject;

/**
 * Handles structured messages received through an origin-restricted WebMessageListener.
 * This class is deliberately not exposed with WebView.addJavascriptInterface.
 */
final class WidgetAuthBridge {
    private static final String PREFS = "dori_widget_settings";

    private WidgetAuthBridge() {}

    static JSONObject handleMessage(Context context, JSONObject request) {
        Context appContext = context.getApplicationContext();
        JSONObject response = new JSONObject();
        try {
            String method = request.optString("method", "");
            JSONObject payload = request.optJSONObject("payload");
            if (payload == null) payload = new JSONObject();

            switch (method) {
                case "getSession": {
                    String value = WidgetSessionStore.read(appContext);
                    response.put("ok", true);
                    response.put("value", value == null ? "" : value);
                    break;
                }
                case "updateSession": {
                    String rawSession = payload.optString("session", "");
                    JSONObject session = new JSONObject(rawSession);
                    if (session.optString("access_token").isEmpty()
                            || session.optString("refresh_token").isEmpty()) {
                        throw new JSONException("Incomplete session");
                    }
                    WidgetSessionStore.save(appContext, session.toString());
                    String persisted = WidgetSessionStore.read(appContext);
                    if (!session.toString().equals(persisted)) {
                        throw new JSONException("Session persistence failed");
                    }
                    WidgetWorkScheduler.enqueueNow(appContext);
                    response.put("ok", true);
                    response.put("value", true);
                    break;
                }
                case "clearSession":
                    WidgetSessionStore.clear(appContext);
                    WidgetWorkScheduler.enqueueNow(appContext);
                    response.put("ok", true);
                    response.put("value", true);
                    break;
                case "setCalendarRoom": {
                    String roomId = payload.optString("roomId", "");
                    if (!roomId.matches(
                            "(?i)[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")) {
                        throw new JSONException("Invalid calendar room ID");
                    }
                    String roomName = payload.optString("roomName", "로키 캘린더").trim();
                    if (roomName.isEmpty()) roomName = "로키 캘린더";
                    if (roomName.length() > 48) roomName = roomName.substring(0, 48);
                    SharedPreferences prefs = appContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                    prefs.edit()
                            .putString("selected_room_id", roomId)
                            .putString("selected_room_name", roomName)
                            .apply();
                    WidgetWorkScheduler.enqueueNow(appContext);
                    response.put("ok", true);
                    response.put("value", true);
                    break;
                }
                default:
                    response.put("ok", false);
                    response.put("error", "unsupported_method");
                    break;
            }
        } catch (Exception ignored) {
            // Do not log request contents: an updateSession message may contain credentials.
            try {
                response.put("ok", false);
                response.put("error", "invalid_request");
            } catch (JSONException alsoIgnored) {
                // JSONObject.put only fails for invalid JSON values; all values here are strings.
            }
        }
        return response;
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