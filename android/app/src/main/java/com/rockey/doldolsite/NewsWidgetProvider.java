package com.rockey.doldolsite;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.RemoteViews;

import java.util.List;

public final class NewsWidgetProvider extends AppWidgetProvider {
    private static final String NEWS_URL =
            "https://rockey-jason.github.io/doldol-site/rockeynews.html";
    private static final String READER_URL =
            "https://rockey-jason.github.io/doldol-site/readingrockeynews.html";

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
        for (int widgetId : widgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_news);
            views.removeAllViews(R.id.widgetNewsList);
            int count = visibleArticleCount(manager.getAppWidgetOptions(widgetId));
            List<WidgetDataRepository.NewsItem> news = snapshot.news;

            if (!snapshot.signedIn || news.isEmpty()) {
                RemoteViews row = new RemoteViews(
                        context.getPackageName(),
                        R.layout.widget_news_message_row
                );
                row.setTextViewText(
                        R.id.newsMessage,
                        snapshot.newsMessage == null ? "기사를 불러올 수 없어요." : snapshot.newsMessage
                );
                views.addView(R.id.widgetNewsList, row);
            } else {
                int shown = Math.min(count, news.size());
                for (int i = 0; i < shown; i++) {
                    WidgetDataRepository.NewsItem item = news.get(i);
                    RemoteViews row = new RemoteViews(
                            context.getPackageName(),
                            R.layout.widget_news_row
                    );
                    row.setTextViewText(R.id.newsTitle, item.title);
                    row.setTextViewText(R.id.newsPreview, item.preview);
                    Intent openArticle = openIntent(
                            context,
                            READER_URL + "?news_number=" + item.number
                    );
                    row.setOnClickPendingIntent(
                            R.id.newsRow,
                            PendingIntent.getActivity(
                                    context,
                                    widgetId * 100 + item.number,
                                    openArticle,
                                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                            )
                    );
                    views.addView(R.id.widgetNewsList, row);
                }
            }

            views.setOnClickPendingIntent(
                    R.id.widgetNewsRoot,
                    PendingIntent.getActivity(
                            context,
                            widgetId * 100 + 91,
                            openIntent(context, NEWS_URL),
                            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                    )
            );
            Intent refresh = new Intent(context, NewsWidgetProvider.class)
                    .setAction(WidgetWorkScheduler.ACTION_REFRESH);
            views.setOnClickPendingIntent(
                    R.id.widgetNewsRefresh,
                    PendingIntent.getBroadcast(
                            context,
                            widgetId * 100 + 92,
                            refresh,
                            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                    )
            );
            manager.updateAppWidget(widgetId, views);
        }
    }

    private static int visibleArticleCount(Bundle options) {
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
