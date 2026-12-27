package com.rockey.doldolsite;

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
        long sessionRevision = WidgetSessionStore.getRevision(context);

        try {
            WidgetDataRepository.Snapshot snapshot = WidgetDataRepository.load(context, sessionRevision);
            boolean published = WidgetSessionStore.publishIfCurrent(
                    context,
                    sessionRevision,
                    () -> WidgetUiUpdater.updateAll(context, snapshot)
            );
            if (!published) {
                // Login/logout changed while the request was in flight. Never render
                // the old response; redraw the current auth state and queue one fresh pass.
                WidgetUiUpdater.showCurrentState(context);
            }
            return Result.success();
        } catch (IOException exception) {
            boolean published = WidgetSessionStore.publishIfCurrent(
                    context,
                    sessionRevision,
                    () -> WidgetUiUpdater.updateAll(
                            context,
                            WidgetUiUpdater.failureSnapshot(context)
                    )
            );
            if (!published) {
                WidgetUiUpdater.showCurrentState(context);
            }
            return Result.retry();
        } catch (RuntimeException exception) {
            boolean published = WidgetSessionStore.publishIfCurrent(
                    context,
                    sessionRevision,
                    () -> WidgetUiUpdater.updateAll(
                            context,
                            WidgetUiUpdater.failureSnapshot(context)
                    )
            );
            if (!published) {
                WidgetUiUpdater.showCurrentState(context);
            }
            return Result.failure();
        }
    }
}
