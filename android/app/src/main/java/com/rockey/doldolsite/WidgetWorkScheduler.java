package com.rockey.doldolsite;

import android.content.Context;

import androidx.work.BackoffPolicy;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;

import java.util.concurrent.TimeUnit;

final class WidgetWorkScheduler {
    static final String ACTION_REFRESH = "com.rockey.doldolsite.action.REFRESH_WIDGETS";
    private static final String PERIODIC_NAME = "dori-widgets-periodic-refresh";
    private static final String IMMEDIATE_NAME = "dori-widgets-immediate-refresh";
    private static final String FOLLOW_UP_NAME = "dori-widgets-follow-up-refresh";

    private WidgetWorkScheduler() {}

    static void ensurePeriodic(Context context) {
        Constraints constraints = new Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build();
        PeriodicWorkRequest request = new PeriodicWorkRequest.Builder(
                WidgetRefreshWorker.class,
                30,
                TimeUnit.MINUTES
        )
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
                .build();
        WorkManager.getInstance(context.getApplicationContext()).enqueueUniquePeriodicWork(
                PERIODIC_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                request
        );
    }

    static void enqueueNow(Context context) {
        enqueueUnique(context, IMMEDIATE_NAME);
    }

    /** One coalesced second pass after a running worker notices a session change. */
    static void enqueueFollowUp(Context context) {
        enqueueUnique(context, FOLLOW_UP_NAME);
    }

    private static void enqueueUnique(Context context, String name) {
        Constraints constraints = new Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build();
        OneTimeWorkRequest request = new OneTimeWorkRequest.Builder(WidgetRefreshWorker.class)
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 20, TimeUnit.SECONDS)
                .build();
        WorkManager.getInstance(context.getApplicationContext()).enqueueUniqueWork(
                name,
                ExistingWorkPolicy.KEEP,
                request
        );
    }
}
