package com.connect2soft.billing;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.util.Calendar;
import java.util.concurrent.TimeUnit;

/**
 * Sends the shop's changes at 7:00 pm and 11:55 pm, also when the app is closed.
 * Android may start it later, to save battery or when there is no internet.
 */
public class SyncWorker extends Worker {

    private static final int[][] TIMES = { { 19, 0 }, { 23, 55 } };

    public SyncWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        try {
            new CloudSync(getApplicationContext()).run(this::isStopped);
            return Result.success();
        } catch (CloudSync.CloudException e) {
            // Trying again soon helps only when the internet or the server was the problem.
            return e.temporary ? Result.retry() : Result.success();
        }
    }

    /** Called whenever the app comes to the front, which also corrects any drift. */
    static void schedule(Context context) {
        Constraints online = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        for (int[] time : TIMES) {
            PeriodicWorkRequest work = new PeriodicWorkRequest.Builder(SyncWorker.class, 24, TimeUnit.HOURS)
                .setInitialDelay(next(time, true) - System.currentTimeMillis(), TimeUnit.MILLISECONDS)
                .setConstraints(online)
                .build();
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(name(time), ExistingPeriodicWorkPolicy.CANCEL_AND_REENQUEUE, work);
        }
    }

    static void cancel(Context context) {
        for (int[] time : TIMES) WorkManager.getInstance(context).cancelUniqueWork(name(time));
    }

    /** The latest sending time that has already passed. */
    static long lastTime() {
        long last = 0;
        for (int[] time : TIMES) last = Math.max(last, next(time, false));
        return last;
    }

    private static String name(int[] time) {
        return "cloud-" + time[0];
    }

    private static long next(int[] time, boolean future) {
        Calendar c = Calendar.getInstance();
        long now = c.getTimeInMillis();
        c.set(Calendar.HOUR_OF_DAY, time[0]);
        c.set(Calendar.MINUTE, time[1]);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        if (future && c.getTimeInMillis() <= now) c.add(Calendar.DATE, 1);
        if (!future && c.getTimeInMillis() > now) c.add(Calendar.DATE, -1);
        return c.getTimeInMillis();
    }
}
