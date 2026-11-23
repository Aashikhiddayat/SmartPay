package com.smartbank.util;

import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/** Demonstrates threading safely: scheduled work is separate from HTTP request threads. */
public final class BackgroundTaskManager implements AutoCloseable {
    private final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor();
    public void startMaturityCheck() {
        scheduler.scheduleAtFixedRate(() -> System.out.println("Fixed-deposit maturity check scheduled."),
                1, 24, TimeUnit.HOURS);
    }
    @Override public void close() { scheduler.shutdown(); }
}
