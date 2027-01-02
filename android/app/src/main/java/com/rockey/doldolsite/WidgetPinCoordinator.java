package com.rockey.doldolsite;

import android.app.Activity;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Bundle;
import android.widget.RemoteViews;
import android.widget.Toast;

/** Registers polished picker previews and requests system-approved widget placement. */
final class WidgetPinCoordinator {
    static final String ACTION_CALENDAR_PINNED =
            "com.rockey.doldolsite.action.CALENDAR_WIDGET_PINNED";
    static final String ACTION_WIDGETS_PINNED =
            "com.rockey.doldolsite.action.WIDGETS_PINNED";

    private static final int REQUEST_CALENDAR_WIDGET = 7101;
    private static final int REQUEST_NEWS_WIDGET = 7102;
    private static final String SETUP_PREFS = "doldol_widget_setup";
    private static final String PREVIEW_VERSION_KEY = "picker_preview_version";
    private static final String PREVIEW_ATTEMPT_KEY = "picker_preview_last_attempt";
    private static final long PREVIEW_RETRY_WINDOW_MS = 60L * 60L * 1000L;

    private WidgetPinCoordinator() {}

    static boolean hasMissingWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName calendar =
                new ComponentName(context, CalendarWidgetProvider.class);
        ComponentName news =
                new ComponentName(context, NewsWidgetProvider.class);
        return manager.getAppWidgetIds(calendar).length == 0
                || manager.getAppWidgetIds(news).length == 0;
    }

    /**
     * Android 15+ uses generated previews. Register both once per app version,
     * with a one-hour retry window because the platform rate-limits this API.
     */
    static void updatePickerPreviews(Context context) {
        if (Build.VERSION.SDK_INT < 35) return;

        SharedPreferences preferences =
                context.getSharedPreferences(SETUP_PREFS, Context.MODE_PRIVATE);
        int versionCode = currentVersionCode(context);
        if (preferences.getInt(PREVIEW_VERSION_KEY, -1) == versionCode) return;

        long now = System.currentTimeMillis();
        long lastAttempt = preferences.getLong(PREVIEW_ATTEMPT_KEY, 0L);
        if (lastAttempt > 0L && now - lastAttempt < PREVIEW_RETRY_WINDOW_MS) return;

        // Save before calling the rate-limited API so process recreation cannot
        // accidentally retry both previews repeatedly in the same hour.
        preferences.edit().putLong(PREVIEW_ATTEMPT_KEY, now).apply();

        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName calendar =
                new ComponentName(context, CalendarWidgetProvider.class);
        ComponentName news =
                new ComponentName(context, NewsWidgetProvider.class);

        boolean calendarReady = false;
        boolean newsReady = false;
        try {
            calendarReady = manager.setWidgetPreview(
                    calendar,
                    AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN,
                    new RemoteViews(context.getPackageName(), R.layout.widget_calendar_preview)
            );
            newsReady = manager.setWidgetPreview(
                    news,
                    AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN,
                    new RemoteViews(context.getPackageName(), R.layout.widget_news_preview)
            );
        } catch (RuntimeException ignored) {
            // The picker preview is an enhancement; never let it prevent app startup.
        }

        if (calendarReady && newsReady) {
            preferences.edit()
                    .putInt(PREVIEW_VERSION_KEY, versionCode)
                    .remove(PREVIEW_ATTEMPT_KEY)
                    .apply();
        }
    }

    private static int currentVersionCode(Context context) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                return (int) context.getPackageManager()
                        .getPackageInfo(context.getPackageName(), 0)
                        .getLongVersionCode();
            }
            //noinspection deprecation
            return context.getPackageManager()
                    .getPackageInfo(context.getPackageName(), 0).versionCode;
        } catch (Exception ignored) {
            return 1;
        }
    }

    static void requestMissingWidgets(Activity activity) {
        if (!canRequestPin(activity)) return;

        AppWidgetManager manager = AppWidgetManager.getInstance(activity);
        ComponentName calendar = new ComponentName(activity, CalendarWidgetProvider.class);
        if (manager.getAppWidgetIds(calendar).length == 0) {
            requestPin(
                    activity,
                    CalendarWidgetProvider.class,
                    ACTION_CALENDAR_PINNED,
                    REQUEST_CALENDAR_WIDGET
            );
            return;
        }
        requestNewsIfMissing(activity);
    }

    static void requestNewsIfMissing(Activity activity) {
        if (!canRequestPin(activity)) return;

        AppWidgetManager manager = AppWidgetManager.getInstance(activity);
        ComponentName news = new ComponentName(activity, NewsWidgetProvider.class);
        if (manager.getAppWidgetIds(news).length > 0) {
            Toast.makeText(activity, "돌이사이트 위젯이 홈 화면에 준비되어 있어요.", Toast.LENGTH_LONG).show();
            return;
        }

        requestPin(
                activity,
                NewsWidgetProvider.class,
                ACTION_WIDGETS_PINNED,
                REQUEST_NEWS_WIDGET
        );
    }

    private static boolean canRequestPin(Activity activity) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            Toast.makeText(
                    activity,
                    "이 Android 버전에서는 자동 추가 요청을 지원하지 않아요. 홈 화면의 위젯 메뉴에서 추가해 주세요.",
                    Toast.LENGTH_LONG
            ).show();
            return false;
        }

        AppWidgetManager manager = AppWidgetManager.getInstance(activity);
        if (!manager.isRequestPinAppWidgetSupported()) {
            Toast.makeText(
                    activity,
                    "현재 홈 화면 앱이 빠른 위젯 추가를 지원하지 않아요. 홈 화면의 위젯 메뉴에서 추가해 주세요.",
                    Toast.LENGTH_LONG
            ).show();
            return false;
        }
        return true;
    }

    private static int previewLayoutFor(Class<?> provider) {
        return provider == CalendarWidgetProvider.class
                ? R.layout.widget_calendar_preview
                : R.layout.widget_news_preview;
    }

    private static void requestPin(
            Activity activity,
            Class<?> provider,
            String callbackAction,
            int requestCode
    ) {
        Intent callbackIntent = new Intent(activity, MainActivity.class)
                .setAction(callbackAction)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                        | Intent.FLAG_ACTIVITY_CLEAR_TOP
                        | Intent.FLAG_ACTIVITY_SINGLE_TOP);

        int pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            // The launcher supplies the newly allocated app-widget ID in the callback.
            pendingFlags |= PendingIntent.FLAG_MUTABLE;
        }
        PendingIntent callback = PendingIntent.getActivity(
                activity,
                requestCode,
                callbackIntent,
                pendingFlags
        );

        Bundle previewExtras = new Bundle();
        previewExtras.putParcelable(
                AppWidgetManager.EXTRA_APPWIDGET_PREVIEW,
                new RemoteViews(activity.getPackageName(), previewLayoutFor(provider))
        );

        final boolean accepted;
        try {
            accepted = AppWidgetManager.getInstance(activity).requestPinAppWidget(
                    new ComponentName(activity, provider),
                    previewExtras,
                    callback
            );
        } catch (IllegalStateException exception) {
            // Android rejects pin requests when the activity is not foreground
            // or the user profile is locked. Keep the app open and allow the
            // user to add either provider later from the launcher widget picker.
            Toast.makeText(
                    activity,
                    "지금은 위젯 추가 창을 열 수 없어요. 홈 화면의 위젯 메뉴에서 돌이사이트를 선택해 주세요.",
                    Toast.LENGTH_LONG
            ).show();
            return;
        } catch (RuntimeException exception) {
            // Launcher-specific failures must not crash the main app.
            Toast.makeText(
                    activity,
                    "위젯 추가를 시작하지 못했어요. 홈 화면의 위젯 메뉴를 이용해 주세요.",
                    Toast.LENGTH_LONG
            ).show();
            return;
        }

        if (accepted) {
            Toast.makeText(activity, "화면에 나타나는 위젯 추가 확인을 눌러 주세요.", Toast.LENGTH_LONG).show();
        } else {
            Toast.makeText(activity, "위젯을 바로 추가할 수 없어요. 홈 화면의 위젯 메뉴를 이용해 주세요.", Toast.LENGTH_LONG).show();
        }
    }
}
