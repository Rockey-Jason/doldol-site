package com.rockey.doldolsite;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import java.util.List;

public final class CalendarWidgetProvider extends AppWidgetProvider {
    private static final String CALENDAR_URL =
            "https://rockey-jason.github.io/doldol-site/rockey-calendar.html";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        WidgetWorkScheduler.ensurePeriodic(context);
        WidgetWorkScheduler.enqueueNow(context);
        super.onUpdate(context, manager, appWidgetIds);
    }

    @Override
    public void onEnabled(Context context) {
        WidgetWorkScheduler.ensurePeriodic(context);
        WidgetWorkScheduler.enqueueNow(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(
            Context context,
            AppWidgetManager manager,
            int appWidgetId,
            Bundle newOptions
    ) {
        WidgetWorkScheduler.enqueueNow(context);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (WidgetWorkScheduler.ACTION_REFRESH.equals(intent.getAction())) {
            WidgetWorkScheduler.enqueueNow(context);
            return;
        }
        super.onReceive(context, intent);
    }

    @Override
    public void onDeleted(Context context, int[] appWidgetIds) {
        WidgetWorkScheduler.enqueueNow(context);
        super.onDeleted(context, appWidgetIds);
    }

    static void updateAll(
            Context context,
            int[] widgetIds,
            WidgetDataRepository.Snapshot snapshot
    ) {
        if (widgetIds == null || widgetIds.length == 0) return;
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        for (int widgetId : widgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_calendar);
            views.setTextViewText(R.id.widgetDate, snapshot.dateLabel);
            views.setTextViewText(R.id.widgetRoomName, snapshot.roomName);
            views.setTextViewText(R.id.widgetUpdated, snapshot.refreshedLabel);
            views.removeAllViews(R.id.widgetEventList);

            int count = visibleEventCount(manager.getAppWidgetOptions(widgetId));
            List<WidgetDataRepository.CalendarItem> events = snapshot.events;
            if (!snapshot.signedIn || !snapshot.calendarMessage.isEmpty()) {
                addMessageRow(context, views, snapshot.calendarMessage);
            } else if (events.isEmpty()) {
                addMessageRow(context, views, "다가오는 일정이 없어요.");
            } else {
                int shown = Math.min(count, events.size());
                for (int i = 0; i < shown; i++) {
                    WidgetDataRepository.CalendarItem event = events.get(i);
                    RemoteViews row = new RemoteViews(
                            context.getPackageName(),
                            R.layout.widget_calendar_event_row
                    );
                    row.setTextViewText(R.id.eventDay, event.dayLabel);
                    row.setTextViewText(R.id.eventTime, event.timeLabel);
                    row.setTextViewText(R.id.eventTitle, event.title);
                    Intent open = openIntent(context, CALENDAR_URL);
                    row.setOnClickPendingIntent(
                            R.id.eventRow,
                            PendingIntent.getActivity(
                                    context,
                                    widgetId * 100 + i + 1,
                                    open,
                                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                            )
                    );
                    views.addView(R.id.widgetEventList, row);
                }
            }

            Intent openCalendar = openIntent(context, CALENDAR_URL);
            views.setOnClickPendingIntent(
                    R.id.widgetRoot,
                    PendingIntent.getActivity(
                            context,
                            widgetId * 100,
                            openCalendar,
                            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                    )
            );
            Intent refresh = new Intent(context, CalendarWidgetProvider.class)
                    .setAction(WidgetWorkScheduler.ACTION_REFRESH);
            views.setOnClickPendingIntent(
                    R.id.widgetRefresh,
                    PendingIntent.getBroadcast(
                            context,
                            widgetId * 100 + 90,
                            refresh,
                            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                    )
            );
            manager.updateAppWidget(widgetId, views);
        }
    }

    private static void addMessageRow(Context context, RemoteViews views, String message) {
        RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.widget_calendar_message_row);
        row.setTextViewText(R.id.eventMessage, message);
        views.addView(R.id.widgetEventList, row);
    }

    private static int visibleEventCount(Bundle options) {
        if (options == null) return 3;
        int height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 180);
        if (height < 135) return 1;
        if (height < 190) return 2;
        if (height < 250) return 3;
        return 5;
    }

    private static Intent openIntent(Context context, String url) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction(Intent.ACTION_VIEW);
        intent.setData(Uri.parse(url));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
                | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return intent;
    }
}
