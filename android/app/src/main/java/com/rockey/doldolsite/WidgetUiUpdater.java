package com.rockey.doldolsite;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;

/** Renders immediate loading/offline/auth states without waiting for network work. */
final class WidgetUiUpdater {
    private WidgetUiUpdater() {}

    static void showSignedOut(Context context) {
        WidgetDataRepository.Snapshot snapshot = new WidgetDataRepository.Snapshot();
        snapshot.calendarMessage = "돌이사이트 앱에서 로그인해 주세요.";
        snapshot.newsMessage = "로그인 후 최신 기사를 확인할 수 있어요.";
        snapshot.refreshedLabel = "로그아웃됨";
        updateAll(context, snapshot);
    }

    static void requestRefresh(Context context) {
        boolean signedIn = WidgetSessionStore.read(context) != null;
        boolean connected = hasValidatedNetwork(context);
        WidgetDataRepository.Snapshot snapshot = statusSnapshot(signedIn, connected);
        updateAll(context, snapshot);
        if (signedIn && connected) {
            WidgetWorkScheduler.enqueueNow(context);
        }
    }

    /** Used when a worker discovers that the login state changed while it was fetching data. */
    static void showCurrentState(Context context) {
        boolean signedIn = WidgetSessionStore.read(context) != null;
        boolean connected = hasValidatedNetwork(context);
        WidgetDataRepository.Snapshot snapshot = statusSnapshot(signedIn, connected);
        updateAll(context, snapshot);
        if (signedIn && connected) {
            WidgetWorkScheduler.enqueueFollowUp(context);
        }
    }

    static WidgetDataRepository.Snapshot failureSnapshot(Context context) {
        boolean signedIn = WidgetSessionStore.read(context) != null;
        boolean connected = hasValidatedNetwork(context);
        WidgetDataRepository.Snapshot snapshot = new WidgetDataRepository.Snapshot();
        snapshot.signedIn = signedIn;
        if (!signedIn) {
            snapshot.calendarMessage = "돌이사이트 앱에서 로그인해 주세요.";
            snapshot.newsMessage = "로그인 후 최신 기사를 확인할 수 있어요.";
            snapshot.refreshedLabel = "로그아웃됨";
        } else if (!connected) {
            snapshot.calendarMessage = "인터넷 연결을 확인한 뒤 새로고침해 주세요.";
            snapshot.newsMessage = "인터넷 연결을 확인한 뒤 새로고침해 주세요.";
            snapshot.refreshedLabel = "오프라인";
        } else {
            snapshot.calendarMessage = "일정을 불러오지 못했어요. 다시 새로고침해 주세요.";
            snapshot.newsMessage = "기사를 불러오지 못했어요. 다시 새로고침해 주세요.";
            snapshot.refreshedLabel = "업데이트 실패";
        }
        return snapshot;
    }

    private static WidgetDataRepository.Snapshot statusSnapshot(boolean signedIn, boolean connected) {
        WidgetDataRepository.Snapshot snapshot = new WidgetDataRepository.Snapshot();
        snapshot.signedIn = signedIn;
        if (!signedIn) {
            snapshot.calendarMessage = "돌이사이트 앱에서 로그인해 주세요.";
            snapshot.newsMessage = "로그인 후 최신 기사를 확인할 수 있어요.";
            snapshot.refreshedLabel = "로그인 필요";
        } else if (!connected) {
            snapshot.calendarMessage = "인터넷 연결을 확인한 뒤 새로고침해 주세요.";
            snapshot.newsMessage = "인터넷 연결을 확인한 뒤 새로고침해 주세요.";
            snapshot.refreshedLabel = "오프라인";
        } else {
            snapshot.calendarMessage = "최신 일정을 불러오고 있어요.";
            snapshot.newsMessage = "최신 기사를 불러오고 있어요.";
            snapshot.refreshedLabel = "새로고침 중";
        }
        return snapshot;
    }

    private static boolean hasValidatedNetwork(Context context) {
        ConnectivityManager manager =
                (ConnectivityManager) context.getSystemService(Context.CONNECTIVITY_SERVICE);
        if (manager == null) return false;
        Network network = manager.getActiveNetwork();
        if (network == null) return false;
        NetworkCapabilities capabilities = manager.getNetworkCapabilities(network);
        return capabilities != null
                && capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                && capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
    }

    static void updateAll(Context context, WidgetDataRepository.Snapshot snapshot) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] calendarIds = manager.getAppWidgetIds(
                new ComponentName(context, CalendarWidgetProvider.class));
        int[] newsIds = manager.getAppWidgetIds(
                new ComponentName(context, NewsWidgetProvider.class));
        CalendarWidgetProvider.updateAll(context, calendarIds, snapshot);
        NewsWidgetProvider.updateAll(context, newsIds, snapshot);
    }
}
