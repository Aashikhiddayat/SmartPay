package com.smartbank.controller;

import com.smartbank.security.JwtService;
import com.smartbank.service.AuthService;
import com.smartbank.service.BankingService;
import io.javalin.Javalin;
import io.javalin.http.Context;
import java.math.BigDecimal;
import java.util.Map;

/** HTTP layer: reads requests, requires login, then delegates to services. */
public final class ApiController {
    private final AuthService auth;
    private final BankingService banking;
    private final JwtService jwt;
    public ApiController(AuthService auth, BankingService banking, JwtService jwt) {
        this.auth = auth;
        this.banking = banking;
        this.jwt = jwt;
    }

    public void registerRoutes(Javalin app) {
        app.post("/api/auth/register", context -> register(context));
        app.post("/api/auth/login", context -> login(context));
        app.get("/api/dashboard", c -> c.json(banking.dashboard(session(c).customerId())));
        app.get("/api/accounts", c -> c.json(banking.accounts(session(c).customerId())));
        app.post("/api/accounts", context -> createAccount(context));
        app.get("/api/transactions", c -> c.json(banking.transactions(session(c).customerId())));
        app.post("/api/transactions/deposit", context -> deposit(context));
        app.post("/api/transactions/withdraw", context -> withdraw(context));
        app.post("/api/transactions/transfer", context -> transfer(context));
        app.post("/api/transactions/purchase", context -> purchase(context));
        app.get("/api/rewards/wallet", c -> c.json(banking.rewards(session(c).customerId())));
    }

    private void register(Context context) throws Exception {
        Map<String, Object> request = body(context);
        context.status(201).json(auth.register(text(request, "firstName"), text(request, "lastName"),
                text(request, "email"), text(request, "password")));
    }

    private void login(Context context) throws Exception {
        Map<String, Object> request = body(context);
        context.json(auth.login(text(request, "email"), text(request, "password")));
    }

    private void createAccount(Context context) throws Exception {
        Map<String, Object> request = body(context);
        String accountType = text(request, "accountType").toUpperCase();
        context.status(201).json(banking.createAccount(session(context).customerId(), accountType));
    }

    private void deposit(Context context) throws Exception {
        Map<String, Object> request = body(context);
        context.json(banking.deposit(session(context).customerId(), number(request, "accountId"),
                amount(request), text(request, "description")));
    }

    private void withdraw(Context context) throws Exception {
        Map<String, Object> request = body(context);
        context.json(banking.withdraw(session(context).customerId(), number(request, "accountId"),
                amount(request), text(request, "description")));
    }

    private void transfer(Context context) throws Exception {
        Map<String, Object> request = body(context);
        context.json(banking.transfer(session(context).customerId(), number(request, "fromAccountId"),
                number(request, "toAccountId"), amount(request), text(request, "description")));
    }

    private void purchase(Context context) throws Exception {
        Map<String, Object> request = body(context);
        context.json(banking.purchase(session(context).customerId(), number(request, "accountId"), amount(request),
                text(request, "merchant"), text(request, "category")));
    }

    private JwtService.Session session(Context context) {
        String header = context.header("Authorization");
        if (header == null || !header.startsWith("Bearer ")) {
            throw new SecurityException("Please log in.");
        }
        return jwt.verify(header.substring(7));
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> body(Context context) {
        return context.bodyAsClass(Map.class);
    }

    private static String text(Map<String, Object> body, String key) {
        Object value = body.get(key);
        return value == null ? "" : value.toString();
    }

    private static long number(Map<String, Object> body, String key) {
        Object value = body.get(key);
        if (value instanceof Number number) {
            return number.longValue();
        }
        return Long.parseLong(text(body, key));
    }

    private static BigDecimal amount(Map<String, Object> body) {
        return new BigDecimal(text(body, "amount"));
    }
}
