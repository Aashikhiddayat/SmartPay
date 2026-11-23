package com.smartbank.service;

import com.smartbank.database.DatabaseConnection;
import com.smartbank.security.JwtService;
import com.smartbank.security.PasswordHasher;
import java.sql.*;
import java.util.Map;

/** Handles registration and login. SQL parameters are always bound safely. */
public final class AuthService {
    private final DatabaseConnection database;
    private final JwtService jwt;
    public AuthService(DatabaseConnection database, JwtService jwt) { this.database = database; this.jwt = jwt; }

    public Map<String, Object> register(String firstName, String lastName, String email, String password) throws SQLException {
        if (firstName == null || lastName == null || email == null || password == null || password.length() < 8)
            throw new IllegalArgumentException("Enter name, email, and a password with at least 8 characters.");
        try (Connection connection = database.dataSource().getConnection()) {
            connection.setAutoCommit(false);
            try {
                long userId;
                try (PreparedStatement statement = connection.prepareStatement(
                        "INSERT INTO users(email,password_hash,role,is_active) VALUES (?,?, 'CUSTOMER', true)", Statement.RETURN_GENERATED_KEYS)) {
                    statement.setString(1, email.trim().toLowerCase()); statement.setString(2, PasswordHasher.hash(password)); statement.executeUpdate();
                    try (ResultSet keys = statement.getGeneratedKeys()) { keys.next(); userId = keys.getLong(1); }
                }
                long customerId;
                String number = "CUS" + String.format("%08d", userId);
                try (PreparedStatement statement = connection.prepareStatement(
                        "INSERT INTO customers(user_id,customer_number,first_name,last_name,status) VALUES (?,?,?,?, 'ACTIVE')", Statement.RETURN_GENERATED_KEYS)) {
                    statement.setLong(1, userId); statement.setString(2, number); statement.setString(3, firstName.trim()); statement.setString(4, lastName.trim()); statement.executeUpdate();
                    try (ResultSet keys = statement.getGeneratedKeys()) { keys.next(); customerId = keys.getLong(1); }
                }
                try (PreparedStatement statement = connection.prepareStatement("INSERT INTO rewards_wallet(customer_id) VALUES (?)")) { statement.setLong(1, customerId); statement.executeUpdate(); }
                connection.commit();
                return Map.of("token", jwt.create(userId, customerId, "CUSTOMER"), "role", "CUSTOMER", "customerId", customerId, "name", firstName.trim());
            } catch (SQLException exception) { connection.rollback(); throw exception; }
        }
    }

    public Map<String, Object> login(String email, String password) throws SQLException {
        try (Connection connection = database.dataSource().getConnection(); PreparedStatement statement = connection.prepareStatement(
                "SELECT u.id,u.password_hash,u.role,c.id AS customer_id,c.first_name FROM users u LEFT JOIN customers c ON c.user_id=u.id WHERE u.email=? AND u.is_active=true")) {
            statement.setString(1, email == null ? "" : email.trim().toLowerCase());
            try (ResultSet result = statement.executeQuery()) {
                if (!result.next() || !PasswordHasher.matches(password == null ? "" : password, result.getString("password_hash"))) throw new SecurityException("Incorrect email or password.");
                long customerId = result.getLong("customer_id"); String role = result.getString("role");
                return Map.of("token", jwt.create(result.getLong("id"), customerId, role), "role", role, "customerId", customerId, "name", result.getString("first_name") == null ? "Administrator" : result.getString("first_name"));
            }
        }
    }
}
