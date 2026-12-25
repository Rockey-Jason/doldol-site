package com.rockey.doldolsite;

import android.app.Activity;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.os.Build;
import android.widget.Toast;

/** Requests system-approved placement of the built-in home-screen widgets. */
final class WidgetPinCoordinator {
    static final String ACTION_CALENDAR_PINNED =
            "com.rockey.doldolsite.action.CALENDAR_WIDGET_PINNED";
    static final String ACTION_WIDGETS_PINNED =
            "com.rockey.doldolsite.action.WIDGETS_PINNED";

    private static final int REQUEST_CALENDAR_WIDGET = 7101;
    private static final int REQUEST_NEWS_WIDGET = 7102;

    private WidgetPinCoordinator() {}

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

        boolean accepted = AppWidgetManager.getInstance(activity).requestPinAppWidget(
                new ComponentName(activity, provider),
                null,
                callback
        );
        if (accepted) {
            Toast.makeText(activity, "화면에 나타나는 위젯 추가 확인을 눌러 주세요.", Toast.LENGTH_LONG).show();
        } else {
            Toast.makeText(activity, "위젯을 바로 추가할 수 없어요. 홈 화면의 위젯 메뉴를 이용해 주세요.", Toast.LENGTH_LONG).show();
        }
    }
}
