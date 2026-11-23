package com.smartbank.config;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Map;

/** Loads backend/.env for local development only. Operating-system variables still take priority. */
final class LocalEnvironment {
    private LocalEnvironment() { }
    static Map<String, String> load() {
        Map<String, String> values = new HashMap<>();
        Path file = Path.of(".env");
        if (!Files.exists(file)) return values;
        try {
            for (String line : Files.readAllLines(file)) {
                String trimmed = line.trim();
                if (trimmed.isEmpty() || trimmed.startsWith("#") || !trimmed.contains("=")) continue;
                String[] pair = trimmed.split("=", 2);
                values.put(pair[0].trim(), pair[1].trim());
            }
        } catch (IOException exception) { throw new IllegalStateException("Could not read backend/.env", exception); }
        return values;
    }
}
