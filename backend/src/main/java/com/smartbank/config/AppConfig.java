package com.smartbank.config;

/** Reads deployment values without placing passwords or secrets in source code. */
public record AppConfig(String databaseUrl, String databaseUsername, String databasePassword,
                        String jwtSecret, int port, String clientOrigin) {
    public static AppConfig fromEnvironment() {
        java.util.Map<String, String> local = LocalEnvironment.load();
        return new AppConfig(
                required("DB_URL", local), required("DB_USERNAME", local), required("DB_PASSWORD", local),
                required("JWT_SECRET", local), integerValue("PORT", 7000, local),
                value("CLIENT_ORIGIN", "http://localhost:5173", local));
    }

    private static String required(String name, java.util.Map<String, String> local) {
        String value = value(name, null, local);
        if (value == null || value.isBlank()) {
            throw new IllegalStateException(name + " environment variable is required.");
        }
        return value;
    }

    private static String value(String name, String defaultValue, java.util.Map<String, String> local) {
        String value = System.getenv(name);
        if (value == null || value.isBlank()) value = local.get(name);
        return value == null || value.isBlank() ? defaultValue : value;
    }

    private static int integerValue(String name, int defaultValue, java.util.Map<String, String> local) {
        try { return Integer.parseInt(value(name, String.valueOf(defaultValue), local)); }
        catch (NumberFormatException exception) { return defaultValue; }
    }
}
