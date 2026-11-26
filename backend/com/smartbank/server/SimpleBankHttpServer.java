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
// Authenticated banking server with individual user sessions (no shared accounts)
public class SimpleBankHttpServer {
    private static BankService bankService = new BankService();
    private static Map<String, String> sessionStore = new HashMap<>();
    private static String alertNotice = null;
    private static boolean alertSuccess = true;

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
        System.out.println(" SmartPay - Authenticated Core Banking Server");
        System.out.println(" Server running at port: " + port);
        System.out.println(" Secure individual login & private user dashboards");
        System.out.println("==================================================");

        server.createContext("/", new RootHandler());
        server.createContext("/login.html", new LoginFileHandler());
        server.createContext("/login", new LoginHandler());
        server.createContext("/register", new RegisterHandler());
        server.createContext("/logout", new LogoutHandler());
        server.createContext("/deposit", new DepositHandler());
        server.createContext("/withdraw", new WithdrawHandler());
        server.createContext("/transfer", new TransferHandler());

        server.setExecutor(null);
        server.start();
    }

    // Serves the standalone login.html file
    static class LoginFileHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            File loginFile = new File("frontend/login.html");
            if (loginFile.exists()) {
                byte[] bytes = new byte[(int) loginFile.length()];
                try (FileInputStream fis = new FileInputStream(loginFile)) {
                    fis.read(bytes);
                }
                exchange.getResponseHeaders().set("Content-Type", "text/html; charset=UTF-8");
                exchange.sendResponseHeaders(200, bytes.length);
                try (OutputStream os = exchange.getResponseBody()) {
                    os.write(bytes);
                }
            } else {
                renderAuthPortal(exchange);
            }
        }
    }

    // Root handler: If logged in, shows user's private dashboard. If not, shows login/register portal.
    static class RootHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            String loggedAccNo = getSessionUser(exchange);
            if (loggedAccNo == null) {
                renderAuthPortal(exchange);
            } else {
                renderUserDashboard(exchange, loggedAccNo);
            }
        }
    }

    // Login Handler
    static class LoginHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            if ("POST".equalsIgnoreCase(exchange.getRequestMethod())) {
                Map<String, String> form = parseFormData(exchange);
                String accNo = form.get("accountNumber");
                String pin = form.get("pin");

                try {
                    Account acc = bankService.login(accNo, pin);
                    String sessionId = UUID.randomUUID().toString();
                    sessionStore.put(sessionId, acc.getAccountNumber());
                    setCookie(exchange, "SMART_SESSION=" + sessionId + "; Path=/; HttpOnly");
                    alertNotice = "Welcome back, " + acc.getCustomerName() + "!";
                    alertSuccess = true;
                } catch (Exception e) {
                    alertNotice = "Login Failed: " + e.getMessage();
                    alertSuccess = false;
                }
            }
            redirect(exchange, "/");
        }
    }

    // Register / Create Account Handler
    static class RegisterHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            if ("POST".equalsIgnoreCase(exchange.getRequestMethod())) {
                Map<String, String> form = parseFormData(exchange);
                String type = form.get("accountType");
                String accNo = form.get("accountNumber");
                String name = form.get("customerName");
                String pin = form.get("pin");
                double initBal = Double.parseDouble(form.get("initialBalance"));

                try {
                    bankService.createAccount(type, accNo, name, pin, initBal, 0);
                    // Automatically log in newly created user
                    String sessionId = UUID.randomUUID().toString();
                    sessionStore.put(sessionId, accNo);
                    setCookie(exchange, "SMART_SESSION=" + sessionId + "; Path=/; HttpOnly");
                    alertNotice = "Account " + accNo + " created! Welcome to SmartPay, " + name + ".";
                    alertSuccess = true;
                } catch (Exception e) {
                    alertNotice = "Registration Failed: " + e.getMessage();
                    alertSuccess = false;
                }
            }
            redirect(exchange, "/");
        }
    }

    // Logout Handler
    static class LogoutHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            String cookie = exchange.getRequestHeaders().getFirst("Cookie");
            if (cookie != null) {
                String sessionId = extractSessionId(cookie);
                if (sessionId != null) {
                    sessionStore.remove(sessionId);
                }
            }
            setCookie(exchange, "SMART_SESSION=deleted; Path=/; Max-Age=0; HttpOnly");
            alertNotice = "You have been logged out securely.";
            alertSuccess = true;
            redirect(exchange, "/");
        }
    }

    // Deposit Money to Logged-in User
    static class DepositHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            String loggedAccNo = getSessionUser(exchange);
            if (loggedAccNo == null) {
                redirect(exchange, "/");
                return;
            }

            if ("POST".equalsIgnoreCase(exchange.getRequestMethod())) {
                Map<String, String> form = parseFormData(exchange);
                try {
                    double amount = Double.parseDouble(form.get("amount"));
                    bankService.deposit(loggedAccNo, amount);
                    alertNotice = "✓ Added ₹" + String.format(Locale.US, "%,.2f", amount) + " to your balance.";
                    alertSuccess = true;
                } catch (Exception e) {
                    alertNotice = "Deposit Failed: " + e.getMessage();
                    alertSuccess = false;
                }
            }
            redirect(exchange, "/");
        }
    }

    // Withdraw from Logged-in User
    static class WithdrawHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            String loggedAccNo = getSessionUser(exchange);
            if (loggedAccNo == null) {
                redirect(exchange, "/");
                return;
            }

            if ("POST".equalsIgnoreCase(exchange.getRequestMethod())) {
                Map<String, String> form = parseFormData(exchange);
                try {
                    double amount = Double.parseDouble(form.get("amount"));
                    bankService.withdraw(loggedAccNo, amount);
                    alertNotice = "✓ Successfully withdrawn ₹" + String.format(Locale.US, "%,.2f", amount);
                    alertSuccess = true;
                } catch (Exception e) {
                    alertNotice = "Withdrawal Declined: " + e.getMessage();
                    alertSuccess = false;
                }
            }
            redirect(exchange, "/");
        }
    }

    // Transfer Funds from Logged-in User to Another Account
    static class TransferHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            String loggedAccNo = getSessionUser(exchange);
            if (loggedAccNo == null) {
                redirect(exchange, "/");
                return;
            }

            if ("POST".equalsIgnoreCase(exchange.getRequestMethod())) {
                Map<String, String> form = parseFormData(exchange);
                try {
                    String toAcc = form.get("toAccount");
                    double amount = Double.parseDouble(form.get("amount"));
                    bankService.transfer(loggedAccNo, toAcc, amount);
                    alertNotice = "✓ Transferred ₹" + String.format(Locale.US, "%,.2f", amount) + " to " + toAcc + " successfully!";
                    alertSuccess = true;
                } catch (Exception e) {
                    alertNotice = "Transfer Declined: " + e.getMessage();
                    alertSuccess = false;
                }
            }
            redirect(exchange, "/");
        }
    }

    // Render Clean Login & Register Portal
    private static void renderAuthPortal(HttpExchange exchange) throws IOException {
        StringBuilder html = new StringBuilder();
        html.append("<!DOCTYPE html><html lang='en'><head><meta charset='UTF-8'><meta name='viewport' content='width=device-width, initial-scale=1.0'>")
            .append("<title>SmartPay - Secure Banking Login</title>")
            .append("<link href='https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap' rel='stylesheet'>")
            .append("<style>")
            .append("* { margin:0; padding:0; box-sizing:border-box; font-family:'Plus Jakarta Sans',sans-serif; }")
            .append("body { background:#f8fafc; color:#0f172a; min-height:100vh; display:flex; flex-direction:column; justify-content:center; align-items:center; padding:2rem 1rem; }")
            .append(".brand-logo { font-size:2.2rem; font-weight:800; letter-spacing:-1.2px; margin-bottom:1.5rem; text-align:center; }")
            .append(".highlight { background:linear-gradient(135deg,#4f46e5 0%,#06b6d4 100%); -webkit-background-clip:text; -webkit-text-fill-color:transparent; font-weight:900; }")
            .append(".brand-dot { width:8px; height:8px; border-radius:50%; background:#06b6d4; display:inline-block; margin-left:1px; }")
            .append(".auth-card { background:#ffffff; border:1px solid #e2e8f0; border-radius:24px; padding:2.5rem; width:100%; max-width:480px; box-shadow:0 10px 30px -5px rgba(0,0,0,0.06); }")
            .append(".alert { padding:12px 16px; border-radius:12px; margin-bottom:1.25rem; font-size:0.88rem; font-weight:600; }")
            .append(".alert-success { background:#ecfdf5; color:#065f46; border-left:4px solid #10b981; }")
            .append(".alert-error { background:#fef2f2; color:#991b1b; border-left:4px solid #ef4444; }")
            .append(".tab-header { display:flex; gap:8px; background:#f1f5f9; padding:4px; border-radius:30px; margin-bottom:1.5rem; }")
            .append(".tab-btn { flex:1; padding:8px; border:none; background:transparent; font-size:0.85rem; font-weight:700; color:#64748b; border-radius:20px; cursor:pointer; }")
            .append(".tab-btn.active { background:#fff; color:#4f46e5; box-shadow:0 2px 4px rgba(0,0,0,0.06); }")
            .append(".form-label { font-size:0.82rem; font-weight:700; margin-bottom:6px; display:block; }")
            .append(".form-input, .form-select { width:100%; padding:12px 14px; border:1.5px solid #e2e8f0; border-radius:12px; font-size:0.95rem; margin-bottom:14px; outline:none; background:#fff; }")
            .append(".form-input:focus, .form-select:focus { border-color:#4f46e5; }")
            .append(".btn-auth { width:100%; padding:13px; border-radius:12px; border:none; font-size:0.95rem; font-weight:700; color:#fff; cursor:pointer; background:linear-gradient(135deg,#4f46e5 0%,#3b82f6 100%); margin-top:6px; }")
            .append(".sample-creds { margin-top:1.5rem; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:14px; padding:12px 16px; font-size:0.78rem; color:#64748b; }")
            .append(".sample-creds strong { color:#0f172a; }")
            .append("</style></head><body>");

        html.append("<div class='brand-logo'>Smart<span class='highlight'>Pay</span><span class='brand-dot'></span></div>");
        html.append("<div class='auth-card'>");

        if (alertNotice != null) {
            html.append("<div class='alert ").append(alertSuccess ? "alert-success" : "alert-error").append("'>")
                .append(alertNotice).append("</div>");
            alertNotice = null;
        }

        html.append("<div class='tab-header'>")
            .append("<button type='button' class='tab-btn active' onclick=\"showTab('login')\">Sign In</button>")
            .append("<button type='button' class='tab-btn' onclick=\"showTab('register')\">Create Account</button>")
            .append("</div>");

        // Login Form
        html.append("<form id='form-login' action='/login' method='POST'>")
            .append("<label class='form-label'>Account Number</label>")
            .append("<input type='text' name='accountNumber' class='form-input' placeholder='e.g. SB-1001' required>")
            .append("<label class='form-label'>4-Digit Security PIN</label>")
            .append("<input type='password' name='pin' class='form-input' placeholder='••••' maxlength='6' required>")
            .append("<button type='submit' class='btn-auth'>Sign In to Account</button>")
            .append("</form>");

        // Register Form (Hidden by default)
        html.append("<form id='form-register' action='/register' method='POST' style='display:none;'>")
            .append("<label class='form-label'>Account Type</label>")
            .append("<select name='accountType' class='form-select' required>")
            .append("<option value='SAVINGS'>Savings Account (4% p.a.)</option>")
            .append("<option value='CURRENT'>Current Account (₹20,000 Overdraft)</option>")
            .append("</select>")
            .append("<label class='form-label'>Choose Account Number</label>")
            .append("<input type='text' name='accountNumber' class='form-input' placeholder='e.g. SB-1003' required>")
            .append("<label class='form-label'>Full Name</label>")
            .append("<input type='text' name='customerName' class='form-input' placeholder='e.g. Aashik Hiddayat' required>")
            .append("<label class='form-label'>Set 4-Digit Security PIN</label>")
            .append("<input type='password' name='pin' class='form-input' placeholder='••••' maxlength='6' required>")
            .append("<label class='form-label'>Initial Deposit Amount (₹)</label>")
            .append("<input type='number' name='initialBalance' class='form-input' placeholder='Min ₹500' min='500' step='any' required>")
            .append("<button type='submit' class='btn-auth'>Open New Account</button>")
            .append("</form>");

        html.append("<div class='sample-creds'>")
            .append("<div><strong>Demo Sample Accounts:</strong></div>")
            .append("<div>• Acc: <code>SB-1001</code> | PIN: <code>1234</code> (Rahul Sharma - Savings)</div>")
            .append("<div>• Acc: <code>CA-2001</code> | PIN: <code>5678</code> (Priya Verma - Current)</div>")
            .append("</div>");

        html.append("</div>");

        // Simple switch script (vanilla inline for authentication toggle only)
        html.append("<script>")
            .append("function showTab(t){")
            .append("document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));")
            .append("if(t==='login'){document.getElementById('form-login').style.display='block';document.getElementById('form-register').style.display='none';event.target.classList.add('active');}")
            .append("else{document.getElementById('form-login').style.display='none';document.getElementById('form-register').style.display='block';event.target.classList.add('active');}")
            .append("}")
            .append("</script></body></html>");

        sendHtml(exchange, 200, html.toString());
    }

    // Render Private User Dashboard (Only shows logged-in user's money and data!)
    private static void renderUserDashboard(HttpExchange exchange, String accountNumber) throws IOException {
        Account userAcc = null;
        try {
            userAcc = bankService.getAccount(accountNumber);
        } catch (Exception e) {
            redirect(exchange, "/logout");
            return;
        }

        Collection<Account> allAccounts = bankService.getAllAccounts();

        StringBuilder html = new StringBuilder();
        html.append("<!DOCTYPE html><html lang='en'><head><meta charset='UTF-8'><meta name='viewport' content='width=device-width, initial-scale=1.0'>")
            .append("<title>SmartPay - Dashboard</title>")
            .append("<link href='https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap' rel='stylesheet'>")
            .append("<style>")
            .append("* { margin:0; padding:0; box-sizing:border-box; font-family:'Plus Jakarta Sans',sans-serif; }")
            .append("body { background:#f8fafc; color:#0f172a; min-height:100vh; }")
            .append(".top-header { background:#fff; border-bottom:1px solid #e2e8f0; position:sticky; top:0; z-index:10; }")
            .append(".header-container { max-width:1200px; margin:0 auto; padding:0.9rem 1.5rem; display:flex; justify-content:space-between; align-items:center; }")
            .append(".brand-logo-text { font-size:1.85rem; font-weight:800; letter-spacing:-1.2px; color:#0f172a; }")
            .append(".highlight { background:linear-gradient(135deg,#4f46e5 0%,#06b6d4 100%); -webkit-background-clip:text; -webkit-text-fill-color:transparent; font-weight:900; }")
            .append(".brand-dot { width:7px; height:7px; border-radius:50%; background:#06b6d4; display:inline-block; margin-left:1px; }")
            .append(".header-right { display:flex; align-items:center; gap:16px; }")
            .append(".user-badge { display:flex; align-items:center; gap:8px; font-weight:700; font-size:0.85rem; background:#f1f5f9; padding:6px 14px; border-radius:20px; }")
            .append(".btn-logout { background:transparent; border:1px solid #cbd5e1; padding:6px 12px; border-radius:10px; font-weight:700; font-size:0.8rem; color:#dc2626; cursor:pointer; }")
            .append(".btn-logout:hover { background:#fee2e2; }")
            .append(".main-content { max-width:1200px; margin:1.75rem auto; padding:0 1.5rem; }")
            .append(".alert-bar { padding:14px 20px; border-radius:12px; margin-bottom:1.5rem; font-weight:600; font-size:0.92rem; }")
            .append(".alert-success { background:#ecfdf5; color:#065f46; border-left:5px solid #10b981; }")
            .append(".alert-error { background:#fef2f2; color:#991b1b; border-left:5px solid #ef4444; }")
            .append(".hero-card { background:linear-gradient(135deg, #ffffff 0%, #f0f4ff 50%, #e0e7ff 100%); border:1px solid rgba(79,70,229,0.15); border-radius:20px; padding:2.25rem 2.5rem; display:flex; justify-content:space-between; align-items:center; box-shadow:0 10px 25px -5px rgba(79,70,229,0.08); margin-bottom:2rem; }")
            .append(".balance-subtitle { font-size:0.85rem; color:#64748b; font-weight:700; text-transform:uppercase; letter-spacing:0.5px; }")
            .append(".balance-number { font-size:2.8rem; font-weight:800; color:#0f172a; margin:0.3rem 0; }")
            .append(".tag-pill { background:#fff; padding:6px 14px; border-radius:20px; font-size:0.8rem; font-weight:700; color:#4f46e5; border:1px solid rgba(79,70,229,0.2); display:inline-block; margin-right:8px; }")
            .append(".two-col { display:grid; grid-template-columns:1.1fr 1fr; gap:1.75rem; }")
            .append("@media (max-width:900px){ .two-col, .hero-card { grid-template-columns:1fr; flex-direction:column; align-items:flex-start; gap:1.5rem; } }")
            .append(".grid-card { background:#fff; border:1px solid #e2e8f0; border-radius:20px; padding:1.75rem; box-shadow:0 4px 6px rgba(0,0,0,0.03); }")
            .append(".card-title { font-size:1.1rem; font-weight:700; border-bottom:1px solid #e2e8f0; padding-bottom:0.75rem; margin-bottom:1.25rem; }")
            .append(".action-form { margin-bottom:1.5rem; padding-bottom:1.5rem; border-bottom:1px dashed #e2e8f0; }")
            .append(".action-form:last-child { border-bottom:none; margin-bottom:0; padding-bottom:0; }")
            .append(".form-label { font-size:0.82rem; font-weight:700; display:block; margin-bottom:6px; }")
            .append(".form-input, .form-select { width:100%; padding:11px 14px; border:1.5px solid #e2e8f0; border-radius:10px; font-size:0.92rem; margin-bottom:12px; outline:none; background:#fff; }")
            .append(".form-input:focus, .form-select:focus { border-color:#4f46e5; }")
            .append(".btn-pay { width:100%; padding:11px; border-radius:10px; border:none; font-size:0.92rem; font-weight:700; color:#fff; cursor:pointer; }")
            .append(".btn-primary { background:linear-gradient(135deg,#4f46e5,#3b82f6); }")
            .append(".btn-green { background:linear-gradient(135deg,#059669,#10b981); }")
            .append(".btn-orange { background:linear-gradient(135deg,#d97706,#f59e0b); }")
            .append(".timeline-item { display:flex; justify-content:space-between; align-items:center; padding:12px 14px; background:#f8fafc; border-radius:12px; margin-bottom:10px; }")
            .append(".tx-amount-credit { color:#16a34a; font-weight:800; font-size:0.95rem; }")
            .append(".tx-amount-debit { color:#dc2626; font-weight:800; font-size:0.95rem; }")
            .append(".footer { background:#fff; border-top:1px solid #e2e8f0; margin-top:3rem; padding:1.5rem 0; font-size:0.82rem; color:#64748b; text-align:center; }")
            .append("</style></head><body>");

        // Header with User Name & Logout
        html.append("<header class='top-header'><div class='header-container'>")
            .append("<div class='brand-logo-text'>Smart<span class='highlight'>Pay</span><span class='brand-dot'></span></div>")
            .append("<div class='header-right'>")
            .append("<div class='user-badge'>👤 ").append(userAcc.getCustomerName()).append(" (").append(userAcc.getAccountNumber()).append(")</div>")
            .append("<form action='/logout' method='POST' style='display:inline;'><button type='submit' class='btn-logout'>Sign Out</button></form>")
            .append("</div></div></header>");

        html.append("<main class='main-content'>");

        if (alertNotice != null) {
            html.append("<div class='alert-bar ").append(alertSuccess ? "alert-success" : "alert-error").append("'>")
                .append(alertNotice).append("</div>");
            alertNotice = null;
        }

        // User's Personal Account Hero Banner
        String ruleText = "SAVINGS".equalsIgnoreCase(userAcc.getAccountType()) ? "Minimum Balance Required: ₹500" : "Overdraft Limit Available: ₹20,000";
        html.append("<section class='hero-card'><div>")
            .append("<span class='balance-subtitle'>My Account Balance (").append(userAcc.getAccountType()).append(")</span>")
            .append("<div class='balance-number'>₹").append(String.format(Locale.US, "%,.2f", userAcc.getBalance())).append("</div>")
            .append("<div><span class='tag-pill'>Account: ").append(userAcc.getAccountNumber()).append("</span>")
            .append("<span class='tag-pill'>").append(ruleText).append("</span></div>")
            .append("</div></section>");

        html.append("<div class='two-col'>");

        // Left Col: Operations for Logged-in User
        html.append("<div class='grid-card'>")
            .append("<div class='card-title'>Fast Payment Actions</div>");

        // 1. Direct Transfer to Any Beneficiary
        html.append("<form action='/transfer' method='POST' class='action-form'>")
            .append("<label class='form-label'>Send Money to Beneficiary</label>")
            .append("<select name='toAccount' class='form-select' required>")
            .append("<option value=''>-- Select Payee Account --</option>");
        for (Account a : allAccounts) {
            if (!a.getAccountNumber().equalsIgnoreCase(userAcc.getAccountNumber())) {
                html.append("<option value='").append(a.getAccountNumber()).append("'>")
                    .append(a.getAccountNumber()).append(" - ").append(a.getCustomerName()).append(" (").append(a.getAccountType()).append(")")
                    .append("</option>");
            }
        }
        html.append("</select>")
            .append("<input type='number' name='amount' class='form-input' placeholder='Enter Transfer Amount (₹)' min='1' step='any' required>")
            .append("<button type='submit' class='btn-pay btn-primary'>Send Payment Now</button>")
            .append("</form>");

        // 2. Add Funds / Deposit
        html.append("<form action='/deposit' method='POST' class='action-form'>")
            .append("<label class='form-label'>Deposit / Top-up Money</label>")
            .append("<input type='number' name='amount' class='form-input' placeholder='Enter Deposit Amount (₹)' min='1' step='any' required>")
            .append("<button type='submit' class='btn-pay btn-green'>Add Money</button>")
            .append("</form>");

        // 3. Withdraw
        html.append("<form action='/withdraw' method='POST' class='action-form'>")
            .append("<label class='form-label'>Cash Withdrawal / Payout</label>")
            .append("<input type='number' name='amount' class='form-input' placeholder='Enter Withdrawal Amount (₹)' min='1' step='any' required>")
            .append("<button type='submit' class='btn-pay btn-orange'>Withdraw Funds</button>")
            .append("</form>");

        html.append("</div>");

        // Right Col: Logged-in User's Private Transaction Passbook
        html.append("<div class='grid-card'>")
            .append("<div class='card-title'>My Transaction Passbook</div>");

        List<Transaction> userTxns = new ArrayList<>(userAcc.getTransactions());
        userTxns.sort((a, b) -> b.getTimestamp().compareTo(a.getTimestamp()));

        if (userTxns.isEmpty()) {
            html.append("<p style='color:#64748b;font-size:0.85rem;'>No transactions recorded yet.</p>");
        } else {
            for (Transaction t : userTxns) {
                boolean isCredit = t.getType().contains("DEPOSIT") || t.getType().contains("TRANSFER_IN") || t.getType().contains("OPENING");
                html.append("<div class='timeline-item'>")
                    .append("<div><div style='font-size:0.88rem;font-weight:700;'>").append(t.getType().replace('_', ' ')).append("</div>")
                    .append("<div style='font-size:0.75rem;color:#64748b;'>").append(t.getTimestamp()).append(" • ").append(t.getDescription()).append("</div></div>")
                    .append("<div class='").append(isCredit ? "tx-amount-credit" : "tx-amount-debit").append("'>")
                    .append(isCredit ? "+" : "-").append("₹").append(String.format(Locale.US, "%,.2f", t.getAmount()))
                    .append("</div></div>");
            }
        }

        html.append("</div></div></main>");

        html.append("<footer class='footer'><p>© 2026 SmartPay Financial Technologies. All rights reserved.</p></footer>");
        html.append("</body></html>");

        sendHtml(exchange, 200, html.toString());
    }

    private static String getSessionUser(HttpExchange exchange) {
        String cookie = exchange.getRequestHeaders().getFirst("Cookie");
        if (cookie == null) return null;
        String sessionId = extractSessionId(cookie);
        if (sessionId == null) return null;
        return sessionStore.get(sessionId);
    }

    private static String extractSessionId(String cookieHeader) {
        String[] cookies = cookieHeader.split(";");
        for (String c : cookies) {
            String[] pair = c.trim().split("=");
            if (pair.length == 2 && "SMART_SESSION".equalsIgnoreCase(pair[0])) {
                return pair[1];
            }
        }
        return null;
    }

    private static void setCookie(HttpExchange exchange, String cookieValue) {
        exchange.getResponseHeaders().set("Set-Cookie", cookieValue);
    }

    private static String getBaseUrl() {
        String envUrl = System.getenv("RENDER_EXTERNAL_URL");
        if (envUrl != null && !envUrl.isEmpty()) {
            return envUrl.endsWith("/") ? envUrl.substring(0, envUrl.length() - 1) : envUrl;
        }
        return "https://smartpay-59lg.onrender.com";
    }

    private static void redirect(HttpExchange exchange, String location) throws IOException {
        String fullUrl = location.startsWith("http") ? location : (getBaseUrl() + location);
        exchange.getResponseHeaders().set("Location", fullUrl);
        exchange.sendResponseHeaders(303, -1);
    }

    private static void sendHtml(HttpExchange exchange, int status, String response) throws IOException {
        byte[] bytes = response.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "text/html; charset=UTF-8");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }

    private static Map<String, String> parseFormData(HttpExchange exchange) throws IOException {
        Map<String, String> map = new HashMap<>();
        try (InputStream is = exchange.getRequestBody();
             BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = br.readLine()) != null) {
                sb.append(line);
            }
            String body = sb.toString();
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
        return map;
    }
}
