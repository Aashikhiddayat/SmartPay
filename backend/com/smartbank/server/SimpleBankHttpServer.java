package com.smartbank.server;

import com.smartbank.models.Account;
import com.smartbank.models.Transaction;
import com.smartbank.service.BankService;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpServer;

import java.io.*;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.*;

// Pure Java REST Backend Server
// Zero HTML inside Java - acts as a robust API for the frontend
public class SimpleBankHttpServer {
    private static BankService bankService = new BankService();

    private static int getPort() {
        String portEnv = System.getenv("PORT");
        if (portEnv != null && !portEnv.isEmpty()) {
            try {
                return Integer.parseInt(portEnv);
            } catch (NumberFormatException ignored) {}
        }
        return 8080;
    }

    public static void main(String[] args) throws IOException {
        int port = getPort();
        HttpServer server = HttpServer.create(new InetSocketAddress(port), 0);
        System.out.println("==================================================");
        System.out.println(" SmartPay - Core Java JSON API Server");
        System.out.println(" Server running on port: " + port);
        System.out.println(" Clean REST Endpoints (Pure Backend, No HTML)");
        System.out.println("==================================================");

        // REST API Endpoints with CORS support
        server.createContext("/api/login", new LoginApiHandler());
        server.createContext("/api/register", new RegisterApiHandler());
        server.createContext("/api/account", new AccountDetailApiHandler());
        server.createContext("/api/accounts", new AccountsListApiHandler());
        server.createContext("/api/transfer", new TransferApiHandler());
        server.createContext("/api/deposit", new DepositApiHandler());
        server.createContext("/api/withdraw", new WithdrawApiHandler());
        server.createContext("/api/rewards", new RewardsApiHandler());
        server.createContext("/api/redeem", new RedeemApiHandler());

        server.setExecutor(null);
        server.start();
    }

    // Login API
    static class LoginApiHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            setCORS(exchange);
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }

            Map<String, String> body = parseBody(exchange);
            String accNo = body.get("accountNumber");
            String pin = body.get("pin");

            try {
                Account acc = bankService.login(accNo, pin);
                int coins = bankService.getRewardsManager().getCoins(accNo);
                String json = String.format(Locale.US,
                        "{\"success\":true,\"accountNumber\":\"%s\",\"customerName\":\"%s\",\"accountType\":\"%s\",\"balance\":%.2f,\"coins\":%d}",
                        acc.getAccountNumber(), escape(acc.getCustomerName()), acc.getAccountType(), acc.getBalance(), coins);
                sendJson(exchange, 200, json);
            } catch (Exception e) {
                sendJson(exchange, 401, "{\"success\":false,\"message\":\"" + escape(e.getMessage()) + "\"}");
            }
        }
    }

    // Register API
    static class RegisterApiHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            setCORS(exchange);
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }

            Map<String, String> body = parseBody(exchange);
            try {
                String type = body.get("accountType");
                String accNo = body.get("accountNumber");
                String name = body.get("customerName");
                String pin = body.get("pin");
                double initBal = Double.parseDouble(body.get("initialBalance"));

                bankService.createAccount(type, accNo, name, pin, initBal, 0);
                int coins = bankService.getRewardsManager().getCoins(accNo);
                String json = String.format(Locale.US,
                        "{\"success\":true,\"accountNumber\":\"%s\",\"customerName\":\"%s\",\"accountType\":\"%s\",\"balance\":%.2f,\"coins\":%d}",
                        accNo, escape(name), type, initBal, coins);
                sendJson(exchange, 200, json);
            } catch (Exception e) {
                sendJson(exchange, 400, "{\"success\":false,\"message\":\"" + escape(e.getMessage()) + "\"}");
            }
        }
    }

    // Account Detail + Passbook API
    static class AccountDetailApiHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            setCORS(exchange);
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }

            String query = exchange.getRequestURI().getQuery();
            String accNo = getQueryParam(query, "accNo");

            try {
                Account acc = bankService.getAccount(accNo);
                int coins = bankService.getRewardsManager().getCoins(accNo);

                StringBuilder sb = new StringBuilder();
                sb.append(String.format(Locale.US,
                        "{\"accountNumber\":\"%s\",\"customerName\":\"%s\",\"accountType\":\"%s\",\"balance\":%.2f,\"coins\":%d,\"transactions\":[",
                        acc.getAccountNumber(), escape(acc.getCustomerName()), acc.getAccountType(), acc.getBalance(), coins));

                List<Transaction> txns = acc.getTransactions();
                for (int i = 0; i < txns.size(); i++) {
                    Transaction t = txns.get(i);
                    if (i > 0) sb.append(",");
                    sb.append(String.format(Locale.US,
                            "{\"id\":\"%s\",\"type\":\"%s\",\"amount\":%.2f,\"timestamp\":\"%s\",\"description\":\"%s\"}",
                            t.getTransactionId(), t.getType(), t.getAmount(), t.getTimestamp(), escape(t.getDescription())));
                }
                sb.append("]}");
                sendJson(exchange, 200, sb.toString());
            } catch (Exception e) {
                sendJson(exchange, 404, "{\"error\":\"" + escape(e.getMessage()) + "\"}");
            }
        }
    }

    // List all accounts (for beneficiary selection)
    static class AccountsListApiHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            setCORS(exchange);
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }

            Collection<Account> accounts = bankService.getAllAccounts();
            StringBuilder sb = new StringBuilder("[");
            int i = 0;
            for (Account a : accounts) {
                if (i > 0) sb.append(",");
                sb.append(String.format(Locale.US, "{\"accountNumber\":\"%s\",\"customerName\":\"%s\",\"accountType\":\"%s\"}",
                        a.getAccountNumber(), escape(a.getCustomerName()), a.getAccountType()));
                i++;
            }
            sb.append("]");
            sendJson(exchange, 200, sb.toString());
        }
    }

    // Fund Transfer API (Awards reward coins)
    static class TransferApiHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            setCORS(exchange);
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }

            Map<String, String> body = parseBody(exchange);
            try {
                String from = body.get("fromAccount");
                String to = body.get("toAccount");
                String recipientMobile = body.get("recipientMobile");
                String recipientName = body.get("recipientName");
                String bankName = body.get("bankName");
                String note = body.get("note");
                double amount = Double.parseDouble(body.get("amount"));

                if (recipientMobile != null && !recipientMobile.trim().isEmpty()) {
                    String txId = bankService.transferToExternal(from, recipientMobile, recipientName, bankName, amount, note);
                    int coins = bankService.getRewardsManager().getCoins(from);
                    String cleanName = (recipientName != null && !recipientName.trim().isEmpty()) ? recipientName.trim() : "Mobile Holder";
                    String cleanBank = (bankName != null && !bankName.trim().isEmpty()) ? bankName.trim() : "Other Bank";
                    sendJson(exchange, 200, String.format(Locale.US,
                            "{\"success\":true,\"txId\":\"%s\",\"amount\":%.2f,\"recipientMobile\":\"%s\",\"recipientName\":\"%s\",\"bankName\":\"%s\",\"coins\":%d,\"message\":\"Payment of ₹%.2f sent successfully!\"}",
                            txId, amount, escape(recipientMobile.trim()), escape(cleanName), escape(cleanBank), coins, amount));
                } else {
                    bankService.transfer(from, to, amount);
                    int coins = bankService.getRewardsManager().getCoins(from);
                    sendJson(exchange, 200, String.format(Locale.US,
                            "{\"success\":true,\"amount\":%.2f,\"coins\":%d,\"message\":\"Payment of ₹%.2f sent successfully!\"}", amount, coins, amount));
                }
            } catch (Exception e) {
                sendJson(exchange, 400, "{\"success\":false,\"message\":\"" + escape(e.getMessage()) + "\"}");
            }
        }
    }

    // Deposit API
    static class DepositApiHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            setCORS(exchange);
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }

            Map<String, String> body = parseBody(exchange);
            try {
                String accNo = body.get("accountNumber");
                double amount = Double.parseDouble(body.get("amount"));
                bankService.deposit(accNo, amount);
                sendJson(exchange, 200, String.format(Locale.US,
                        "{\"success\":true,\"message\":\"Added ₹%.2f to your account.\"}", amount));
            } catch (Exception e) {
                sendJson(exchange, 400, "{\"success\":false,\"message\":\"" + escape(e.getMessage()) + "\"}");
            }
        }
    }

    // Withdraw API
    static class WithdrawApiHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            setCORS(exchange);
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }

            Map<String, String> body = parseBody(exchange);
            try {
                String accNo = body.get("accountNumber");
                double amount = Double.parseDouble(body.get("amount"));
                bankService.withdraw(accNo, amount);
                sendJson(exchange, 200, String.format(Locale.US,
                        "{\"success\":true,\"message\":\"Withdrawn ₹%.2f successfully.\"}", amount));
            } catch (Exception e) {
                sendJson(exchange, 400, "{\"success\":false,\"message\":\"" + escape(e.getMessage()) + "\"}");
            }
        }
    }

    // Rewards API
    static class RewardsApiHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            setCORS(exchange);
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }

            String query = exchange.getRequestURI().getQuery();
            String accNo = getQueryParam(query, "accNo");
            int coins = bankService.getRewardsManager().getCoins(accNo);
            double cashback = bankService.getRewardsManager().getCashbackValue(accNo);

            sendJson(exchange, 200, String.format(Locale.US,
                    "{\"accountNumber\":\"%s\",\"coins\":%d,\"cashback\":%.2f}", accNo, coins, cashback));
        }
    }

    // Redeem Rewards to Bank Balance API
    static class RedeemApiHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            setCORS(exchange);
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }

            Map<String, String> body = parseBody(exchange);
            String accNo = body.get("accountNumber");
            try {
                int coins = Integer.parseInt(body.get("coins"));
                boolean success = bankService.getRewardsManager().redeemCoins(accNo, coins);
                if (success) {
                    double cash = coins / 10.0;
                    bankService.deposit(accNo, cash);
                    int remaining = bankService.getRewardsManager().getCoins(accNo);
                    double newBal = bankService.getAccount(accNo).getBalance();
                    sendJson(exchange, 200, String.format(Locale.US,
                            "{\"success\":true,\"redeemedCoins\":%d,\"cashCredited\":%.2f,\"coinsRemaining\":%d,\"newBalance\":%.2f}",
                            coins, cash, remaining, newBal));
                } else {
                    sendJson(exchange, 400, "{\"success\":false,\"message\":\"Insufficient coins to redeem.\"}");
                }
            } catch (Exception e) {
                sendJson(exchange, 400, "{\"success\":false,\"message\":\"" + escape(e.getMessage()) + "\"}");
            }
        }
    }

    // Helpers
    private static void setCORS(HttpExchange exchange) {
        exchange.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
        exchange.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        exchange.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type");
    }

    private static void sendJson(HttpExchange exchange, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=UTF-8");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }

    private static Map<String, String> parseBody(HttpExchange exchange) throws IOException {
        Map<String, String> map = new HashMap<>();
        try (InputStream is = exchange.getRequestBody();
             BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = br.readLine()) != null) sb.append(line);
            String body = sb.toString().trim();

            if (body.startsWith("{") && body.endsWith("}")) {
                body = body.substring(1, body.length() - 1);
                String[] pairs = body.split(",(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)");
                for (String p : pairs) {
                    String[] kv = p.split(":(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)", 2);
                    if (kv.length == 2) {
                        String k = kv[0].trim().replaceAll("^\"|\"$", "");
                        String v = kv[1].trim().replaceAll("^\"|\"$", "");
                        map.put(k, v);
                    }
                }
            } else {
                String[] pairs = body.split("&");
                for (String p : pairs) {
                    String[] kv = p.split("=");
                    if (kv.length == 2) {
                        map.put(URLDecoder.decode(kv[0], "UTF-8"), URLDecoder.decode(kv[1], "UTF-8"));
                    }
                }
            }
        }
        return map;
    }

    private static String getQueryParam(String query, String key) {
        if (query == null) return "";
        for (String param : query.split("&")) {
            String[] pair = param.split("=");
            if (pair.length == 2 && pair[0].equalsIgnoreCase(key)) {
                return pair[1];
            }
        }
        return "";
    }

    private static String escape(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", " ").replace("\r", "");
    }
}
