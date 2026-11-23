package com.smartbank;

import com.smartbank.config.AppConfig;
import com.smartbank.controller.HealthController;
import com.smartbank.controller.ApiController;
import com.smartbank.database.DatabaseConnection;
import com.smartbank.events.EventDispatcher;
import com.smartbank.events.NotificationListener;
import com.smartbank.util.BackgroundTaskManager;
import com.smartbank.security.JwtService;
import com.smartbank.service.AuthService;
import com.smartbank.service.BankingService;
import io.javalin.Javalin;

/** Starting point for the REST API. More routes are added in later phases. */
public final class SmartBankApplication {
    private SmartBankApplication() { }

    public static void main(String[] args) {
        AppConfig config = AppConfig.fromEnvironment();
        DatabaseConnection database = new DatabaseConnection(config);
        JwtService jwt = new JwtService(config);
        EventDispatcher events = new EventDispatcher();
        events.register(new NotificationListener());
        BackgroundTaskManager backgroundTasks = new BackgroundTaskManager();
        backgroundTasks.startMaturityCheck();

        Javalin app = Javalin.create(javalin ->
                javalin.bundledPlugins.enableCors(cors -> cors.addRule(rule -> rule.allowHost(config.clientOrigin()))));
        HealthController.register(app, config);
        new ApiController(new AuthService(database, jwt), new BankingService(database), jwt).registerRoutes(app);
        app.exception(IllegalArgumentException.class, (exception, context) -> context.status(400).json(java.util.Map.of("error", exception.getMessage())));
        app.exception(SecurityException.class, (exception, context) -> context.status(401).json(java.util.Map.of("error", exception.getMessage())));
        app.exception(Exception.class, (exception, context) -> { exception.printStackTrace(); context.status(500).json(java.util.Map.of("error", "Unexpected server error.")); });
        app.events(event -> event.serverStopping(() -> { backgroundTasks.close(); database.close(); }));
        app.start(config.port());
    }
}
