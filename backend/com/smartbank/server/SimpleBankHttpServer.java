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

// Standard built-in HTTP server provided directly by Java (com.sun.net.httpserver.HttpServer)
// No Spring, Maven, or external libraries required!
public class SimpleBankHttpServer {
    private static final int PORT = 8080;
    private static BankService bankService = new BankService();

    public static void main(String[] args) throws IOException {
        HttpServer server = HttpServer.create(new InetSocketAddress(PORT), 0);
        System.out.println("==================================================");
        System.out.println(" Smart Banking & Account Management System Server");
        System.out.println(" Built using Core Java (OOPS, Threads, Files, Events)");
        System.out.println(" Server running at: http://localhost:" + PORT);
        System.out.println("==================================================");

        // API Endpoints
        server.createContext("/api/accounts", new AccountsHandler());
        server.createContext("/api/deposit", new DepositHandler());
        server.createContext("/api/withdraw", new WithdrawHandler());
        server.createContext("/api/transfer", new TransferHandler());
        server.createContext("/api/create-account", new CreateAccountHandler());

        // Static Frontend file handler
        server.createContext("/", new StaticFileHandler());

        server.setExecutor(null); // default executor
        server.start();
    }

    // Handler to list all accounts and their transactions
    static class AccountsHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            setCORSHeaders(exchange);
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }

            Collection<Account> accounts = bankService.getAllAccounts();
            StringBuilder json = new StringBuilder("[");
            int i = 0;
            for (Account acc : accounts) {
                if (i > 0) json.append(",");
                json.append("{")
                        .append("\"accountNumber\":\"").append(acc.getAccountNumber()).append("\",")
                        .append("\"customerName\":\"").append(acc.getCustomerName()).append("\",")
                        .append("\"accountType\":\"").append(acc.getAccountType()).append("\",")
                        .append("\"balance\":").append(String.format(Locale.US, "%.2f", acc.getBalance())).append(",")
                        .append("\"transactions\":[");

                List<Transaction> txns = acc.getTransactions();
                for (int j = 0; j < txns.size(); j++) {
                    Transaction t = txns.get(j);
                    if (j > 0) json.append(",");
                    json.append("{")
                            .append("\"transactionId\":\"").append(t.getTransactionId()).append("\",")
                            .append("\"type\":\"").append(t.getType()).append("\",")
                            .append("\"amount\":").append(String.format(Locale.US, "%.2f", t.getAmount())).append(",")
                            .append("\"timestamp\":\"").append(t.getTimestamp()).append("\",")
                            .append("\"description\":\"").append(escapeJson(t.getDescription())).append("\"")
                            .append("}");
                }
                json.append("]}");
                i++;
            }
            json.append("]");

            sendResponse(exchange, 200, json.toString(), "application/json");
        }
    }

    // Handler to process Deposits
    static class DepositHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            setCORSHeaders(exchange);
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }
            if (!"POST".equalsIgnoreCase(exchange.getRequestMethod())) {
                sendResponse(exchange, 405, "{\"success\":false,\"message\":\"Method not allowed\"}", "application/json");
                return;
            }

            Map<String, String> params = parseRequestBody(exchange);
            String accNo = params.get("accountNumber");
            String amtStr = params.get("amount");

            try {
                double amount = Double.parseDouble(amtStr);
                bankService.deposit(accNo, amount);
                sendResponse(exchange, 200, "{\"success\":true,\"message\":\"Successfully deposited Rs. " + amount + "\"}", "application/json");
            } catch (Exception e) {
                sendResponse(exchange, 400, "{\"success\":false,\"message\":\"" + escapeJson(e.getMessage()) + "\"}", "application/json");
            }
        }
    }

    // Handler to process Withdrawals
    static class WithdrawHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            setCORSHeaders(exchange);
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }
            if (!"POST".equalsIgnoreCase(exchange.getRequestMethod())) {
                sendResponse(exchange, 405, "{\"success\":false,\"message\":\"Method not allowed\"}", "application/json");
                return;
            }

            Map<String, String> params = parseRequestBody(exchange);
            String accNo = params.get("accountNumber");
            String amtStr = params.get("amount");

            try {
                double amount = Double.parseDouble(amtStr);
                bankService.withdraw(accNo, amount);
                sendResponse(exchange, 200, "{\"success\":true,\"message\":\"Successfully withdrawn Rs. " + amount + "\"}", "application/json");
            } catch (Exception e) {
                sendResponse(exchange, 400, "{\"success\":false,\"message\":\"" + escapeJson(e.getMessage()) + "\"}", "application/json");
            }
        }
    }

    // Handler to process Transfers
    static class TransferHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            setCORSHeaders(exchange);
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }
            if (!"POST".equalsIgnoreCase(exchange.getRequestMethod())) {
                sendResponse(exchange, 405, "{\"success\":false,\"message\":\"Method not allowed\"}", "application/json");
                return;
            }

            Map<String, String> params = parseRequestBody(exchange);
            String fromAcc = params.get("fromAccount");
            String toAcc = params.get("toAccount");
            String amtStr = params.get("amount");

            try {
                double amount = Double.parseDouble(amtStr);
                bankService.transfer(fromAcc, toAcc, amount);
                sendResponse(exchange, 200, "{\"success\":true,\"message\":\"Successfully transferred Rs. " + amount + " to " + toAcc + "\"}", "application/json");
            } catch (Exception e) {
                sendResponse(exchange, 400, "{\"success\":false,\"message\":\"" + escapeJson(e.getMessage()) + "\"}", "application/json");
            }
        }
    }

    // Handler to Create a new Account
    static class CreateAccountHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            setCORSHeaders(exchange);
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }
            if (!"POST".equalsIgnoreCase(exchange.getRequestMethod())) {
                sendResponse(exchange, 405, "{\"success\":false,\"message\":\"Method not allowed\"}", "application/json");
                return;
            }

            Map<String, String> params = parseRequestBody(exchange);
            String type = params.get("accountType");
            String accNo = params.get("accountNumber");
            String name = params.get("customerName");
            String balanceStr = params.get("initialBalance");
            String tenureStr = params.get("tenureMonths");

            try {
                double balance = Double.parseDouble(balanceStr);
                int tenure = tenureStr != null && !tenureStr.isEmpty() ? Integer.parseInt(tenureStr) : 12;
                bankService.createAccount(type, accNo, name, balance, tenure);
                sendResponse(exchange, 200, "{\"success\":true,\"message\":\"Account " + accNo + " created successfully!\"}", "application/json");
            } catch (Exception e) {
                sendResponse(exchange, 400, "{\"success\":false,\"message\":\"" + escapeJson(e.getMessage()) + "\"}", "application/json");
            }
        }
    }

    // Static file handler to serve frontend files (index.html, css, js)
    static class StaticFileHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            String path = exchange.getRequestURI().getPath();
            if (path.equals("/") || path.isEmpty()) {
                path = "/index.html";
            }

            File baseDir = new File("./frontend");
            File file = new File(baseDir, path.replaceFirst("^/", ""));

            if (!file.exists() || file.isDirectory()) {
                sendResponse(exchange, 404, "File Not Found: " + path, "text/plain");
                return;
            }

            String contentType = "text/html";
            if (path.endsWith(".css")) contentType = "text/css";
            else if (path.endsWith(".js")) contentType = "application/javascript";
            else if (path.endsWith(".json")) contentType = "application/json";

            byte[] bytes = new byte[(int) file.length()];
            try (FileInputStream fis = new FileInputStream(file)) {
                fis.read(bytes);
            }
            exchange.getResponseHeaders().set("Content-Type", contentType);
            exchange.sendResponseHeaders(200, bytes.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(bytes);
            }
        }
    }

    private static void setCORSHeaders(HttpExchange exchange) {
        exchange.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
        exchange.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        exchange.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type");
    }

    private static void sendResponse(HttpExchange exchange, int status, String response, String contentType) throws IOException {
        byte[] bytes = response.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", contentType + "; charset=UTF-8");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }

    private static Map<String, String> parseRequestBody(HttpExchange exchange) throws IOException {
        Map<String, String> map = new HashMap<>();
        try (InputStream is = exchange.getRequestBody();
             BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = br.readLine()) != null) {
                sb.append(line);
            }
            String body = sb.toString();
            if (body.startsWith("{") && body.endsWith("}")) {
                // Simple JSON parser without external libraries
                body = body.substring(1, body.length() - 1);
                String[] pairs = body.split(",(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)");
                for (String pair : pairs) {
                    String[] kv = pair.split(":(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)", 2);
                    if (kv.length == 2) {
                        String key = kv[0].trim().replaceAll("^\"|\"$", "");
                        String val = kv[1].trim().replaceAll("^\"|\"$", "");
                        map.put(key, val);
                    }
                }
            } else {
                // URL encoded
                String[] pairs = body.split("&");
                for (String pair : pairs) {
                    String[] kv = pair.split("=");
                    if (kv.length == 2) {
                        String key = URLDecoder.decode(kv[0], "UTF-8");
                        String val = URLDecoder.decode(kv[1], "UTF-8");
                        map.put(key, val);
                    }
                }
            }
        }
        return map;
    }

    private static String escapeJson(String str) {
        if (str == null) return "";
        return str.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", " ").replace("\r", "");
    }
}
