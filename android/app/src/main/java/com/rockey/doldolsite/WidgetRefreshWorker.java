package com.rockey.doldolsite;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;

import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import java.io.IOException;

public final class WidgetRefreshWorker extends Worker {
    public WidgetRefreshWorker(@NonNull Context context, @NonNull WorkerParameters parameters) {
        super(context, parameters);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] calendarIds = manager.getAppWidgetIds(new ComponentName(context, CalendarWidgetProvider.class));
        int[] newsIds = manager.getAppWidgetIds(new ComponentName(context, NewsWidgetProvider.class));
        if (calendarIds.length == 0 && newsIds.length == 0) return Result.success();

        try {
            WidgetDataRepository.Snapshot snapshot = WidgetDataRepository.load(context);
            CalendarWidgetProvider.updateAll(context, calendarIds, snapshot);
            NewsWidgetProvider.updateAll(context, newsIds, snapshot);
            return Result.success();
        } catch (IOException exception) {
            return Result.retry();
        } catch (RuntimeException exception) {
            return Result.failure();
        }
    }
}
