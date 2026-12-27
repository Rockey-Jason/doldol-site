package com.rockey.doldolsite;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.ForegroundColorSpan;
import android.widget.RemoteViews;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.TimeZone;

public final class CalendarWidgetProvider extends AppWidgetProvider {
    private static final String CALENDAR_URL =
            "https://rockey-jason.github.io/doldol-site/rockey-calendar.html";
    private static final TimeZone KST = TimeZone.getTimeZone("Asia/Seoul");
    private static final int[] DAY_CELL_IDS = {
        R.id.calendarDay0,
        R.id.calendarDay1,
        R.id.calendarDay2,
        R.id.calendarDay3,
        R.id.calendarDay4,
        R.id.calendarDay5,
        R.id.calendarDay6,
        R.id.calendarDay7,
        R.id.calendarDay8,
        R.id.calendarDay9,
        R.id.calendarDay10,
        R.id.calendarDay11,
        R.id.calendarDay12,
        R.id.calendarDay13,
        R.id.calendarDay14,
        R.id.calendarDay15,
        R.id.calendarDay16,
        R.id.calendarDay17,
        R.id.calendarDay18,
        R.id.calendarDay19,
        R.id.calendarDay20,
        R.id.calendarDay21,
        R.id.calendarDay22,
        R.id.calendarDay23,
        R.id.calendarDay24,
        R.id.calendarDay25,
        R.id.calendarDay26,
        R.id.calendarDay27,
        R.id.calendarDay28,
        R.id.calendarDay29,
        R.id.calendarDay30,
        R.id.calendarDay31,
        R.id.calendarDay32,
        R.id.calendarDay33,
        R.id.calendarDay34,
        R.id.calendarDay35,
        R.id.calendarDay36,
        R.id.calendarDay37,
        R.id.calendarDay38,
        R.id.calendarDay39,
        R.id.calendarDay40,
        R.id.calendarDay41
    };

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        WidgetWorkScheduler.ensurePeriodic(context);
        WidgetUiUpdater.requestRefresh(context);
        super.onUpdate(context, manager, appWidgetIds);
    }

    @Override
    public void onEnabled(Context context) {
        WidgetWorkScheduler.ensurePeriodic(context);
        WidgetUiUpdater.requestRefresh(context);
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
        if (intent != null && WidgetWorkScheduler.ACTION_REFRESH.equals(intent.getAction())) {
            WidgetUiUpdater.requestRefresh(context);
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
        Calendar today = Calendar.getInstance(KST, Locale.KOREA);
        String todayKey = formatDate(today);
        String monthLabel = new SimpleDateFormat("yyyy년 M월", Locale.KOREAN)
                .format(today.getTime());

        Set<String> eventDates = new HashSet<>();
        for (WidgetDataRepository.CalendarItem event : snapshot.events) {
            eventDates.add(event.dateKey);
        }

        Calendar gridDate = (Calendar) today.clone();
        gridDate.set(Calendar.DAY_OF_MONTH, 1);
        gridDate.set(Calendar.HOUR_OF_DAY, 0);
        gridDate.set(Calendar.MINUTE, 0);
        gridDate.set(Calendar.SECOND, 0);
        gridDate.set(Calendar.MILLISECOND, 0);
        gridDate.add(Calendar.DAY_OF_MONTH, -(gridDate.get(Calendar.DAY_OF_WEEK) - 1));

        for (int widgetId : widgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_calendar);
            views.setTextViewText(R.id.widgetDate, monthLabel);
            views.setTextViewText(R.id.widgetRoomName, snapshot.roomName);
            views.setTextViewText(R.id.widgetUpdated, snapshot.refreshedLabel);
            views.removeAllViews(R.id.widgetEventList);

            for (int i = 0; i < DAY_CELL_IDS.length; i++) {
                int cellId = DAY_CELL_IDS[i];
                String dateKey = formatDate(gridDate);
                int dayNumber = gridDate.get(Calendar.DAY_OF_MONTH);
                boolean inCurrentMonth = gridDate.get(Calendar.MONTH) == today.get(Calendar.MONTH)
                        && gridDate.get(Calendar.YEAR) == today.get(Calendar.YEAR);
                boolean hasEvents = eventDates.contains(dateKey);

                String label = Integer.toString(dayNumber) + (hasEvents ? "  •" : "");
                SpannableString styledLabel = new SpannableString(label);
                if (hasEvents) {
                    int dotIndex = label.length() - 1;
                    styledLabel.setSpan(
                            new ForegroundColorSpan(0xFFE9C879),
                            dotIndex,
                            dotIndex + 1,
                            Spanned.SPAN_EXCLUSIVE_EXCLUSIVE
                    );
                }
                views.setTextViewText(cellId, styledLabel);

                int weekday = gridDate.get(Calendar.DAY_OF_WEEK);
                int textColor;
                if (!inCurrentMonth) {
                    textColor = 0xFF637188;
                } else if (weekday == Calendar.SUNDAY) {
                    textColor = 0xFFE39A9A;
                } else if (weekday == Calendar.SATURDAY) {
                    textColor = 0xFF91BCE8;
                } else {
                    textColor = 0xFFE8EDF5;
                }
                if (dateKey.equals(todayKey)) {
                    textColor = 0xFFFFE5A5;
                    views.setInt(cellId, "setBackgroundResource",
                            R.drawable.widget_calendar_day_today);
                } else {
                    views.setInt(cellId, "setBackgroundResource",
                            R.drawable.widget_calendar_day_normal);
                }
                views.setTextColor(cellId, textColor);

                Intent openDate = openIntent(context, CALENDAR_URL + "?date=" + dateKey);
                views.setOnClickPendingIntent(
                        cellId,
                        PendingIntent.getActivity(
                                context,
                                widgetId * 1000 + i + 100,
                                openDate,
                                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                        )
                );
                gridDate.add(Calendar.DAY_OF_MONTH, 1);
            }

            int count = visibleEventCount(manager.getAppWidgetOptions(widgetId));
            List<WidgetDataRepository.CalendarItem> upcoming = upcomingEvents(snapshot.events, today);
            if (!snapshot.signedIn || !snapshot.calendarMessage.isEmpty()) {
                addMessageRow(context, views, snapshot.calendarMessage);
            } else if (upcoming.isEmpty()) {
                addMessageRow(context, views, "앞으로 7일간 예정된 일정이 없어요.");
            } else {
                int shown = Math.min(count, upcoming.size());
                for (int i = 0; i < shown; i++) {
                    WidgetDataRepository.CalendarItem event = upcoming.get(i);
                    RemoteViews row = new RemoteViews(
                            context.getPackageName(),
                            R.layout.widget_calendar_event_row
                    );
                    row.setTextViewText(R.id.eventDay, event.dayLabel);
                    row.setTextViewText(R.id.eventTime, event.timeLabel);
                    row.setTextViewText(R.id.eventTitle, event.title);
                    Intent open = openIntent(
                            context,
                            CALENDAR_URL + "?date=" + event.dateKey
                    );
                    row.setOnClickPendingIntent(
                            R.id.eventRow,
                            PendingIntent.getActivity(
                                    context,
                                    widgetId * 1000 + i + 500,
                                    open,
                                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                            )
                    );
                    views.addView(R.id.widgetEventList, row);
                }
            }

            Intent openCalendar = openIntent(context, CALENDAR_URL + "?date=" + todayKey);
            views.setOnClickPendingIntent(
                    R.id.widgetRoot,
                    PendingIntent.getActivity(
                            context,
                            widgetId * 1000,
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
                            widgetId * 1000 + 900,
                            refresh,
                            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                    )
            );
            manager.updateAppWidget(widgetId, views);
        }
    }

    private static List<WidgetDataRepository.CalendarItem> upcomingEvents(
            List<WidgetDataRepository.CalendarItem> events,
            Calendar today
    ) {
        Calendar start = (Calendar) today.clone();
        start.set(Calendar.HOUR_OF_DAY, 0);
        start.set(Calendar.MINUTE, 0);
        start.set(Calendar.SECOND, 0);
        start.set(Calendar.MILLISECOND, 0);
        long from = start.getTimeInMillis();
        start.add(Calendar.DAY_OF_MONTH, 7);
        long to = start.getTimeInMillis();

        ArrayList<WidgetDataRepository.CalendarItem> result = new ArrayList<>();
        for (WidgetDataRepository.CalendarItem event : events) {
            if (event.startsAt >= from && event.startsAt < to) result.add(event);
        }
        return result;
    }

    private static String formatDate(Calendar calendar) {
        SimpleDateFormat format = new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT);
        format.setTimeZone(KST);
        return format.format(calendar.getTime());
    }

    private static int visibleEventCount(Bundle options) {
        if (options == null) return 2;
        int height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 340);
        if (height < 375) return 1;
        if (height < 415) return 2;
        if (height < 465) return 3;
        return 5;
    }

    private static void addMessageRow(Context context, RemoteViews views, String message) {
        RemoteViews row = new RemoteViews(
                context.getPackageName(),
                R.layout.widget_calendar_message_row
        );
        row.setTextViewText(R.id.eventMessage, message);
        views.addView(R.id.widgetEventList, row);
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
