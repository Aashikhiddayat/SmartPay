package com.smartbank.controller;

import com.smartbank.config.AppConfig;
import io.javalin.Javalin;
import java.util.Map;

/** A small unauthenticated endpoint used by Render/Railway health checks. */
public final class HealthController {
    private HealthController() { }

    public static void register(Javalin app, AppConfig config) {
        app.get("/api/health", context -> context.json(Map.of(
                "status", "UP", "service", "smartbank-api", "port", config.port())));
    }
}
