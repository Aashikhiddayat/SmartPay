# SmartPay - Digital Banking & Instant Payments

🌐 **Live App:** https://aashikhiddayat.github.io/SmartPay/

---

## ✨ App Functions

- **Account Sign In & Registration**
  - Sign in securely with your Account Number and PIN, or use **1-Tap Quick Sign In** (`SB-1001` — Rahul Sharma, PIN `1234`).
  - Open a new **Savings**, **Current**, or **Fixed Deposit** account directly from the **Create Account** tab.

- **Dashboard & Balance Privacy**
  - View your live account balance, account type, and recent activity in one place.
  - Toggle balance visibility anytime to hide or show amounts on screen.

- **Deposit & Withdraw Money**
  - Add money to your account or withdraw cash with built-in account rules:
    - **Savings Account**: Enforces a minimum balance of ₹500.
    - **Current Account**: Supports up to ₹20,000 overdraft.
    - **Fixed Deposit**: Enforces deposit lock-in rules.

- **Instant Fund Transfers**
  - Send money to other SmartPay accounts by selecting a beneficiary.
  - Pay external recipients using a 10-digit mobile number, recipient name, bank name, and optional note.

- **Bill Payments & Recharges**
  - Pay **Mobile Recharge**, **Electricity**, **Water**, **DTH**, **Broadband**, and **Credit Card** bills.

- **Passbook & Transaction History**
  - View a full passbook of deposits, withdrawals, transfers, and bill payments with category filters.

- **My Payment QR**
  - Access your personal payment QR code to share your account details for receiving payments.

- **Rewards Hub**
  - Earn reward coins on eligible transfers and redeem accumulated coins directly into your bank balance.

- **Global Quick Search & Settings**
  - Quickly search for services (transfers, bills, passbook, QR, rewards) and manage display preferences.

---

## ☕ Java Concepts Used

- **Inheritance**: `SavingsAccount`, `CurrentAccount`, and `FixedDepositAccount` extend the abstract base class `Account`.
- **Polymorphism**: Subclasses override `withdraw(double amount)` and `getAccountType()` to apply account-specific rules (minimum balance, overdraft limit, and lock-in).
- **Exception Handling**: Custom checked exceptions (`InsufficientFundsException`, `InvalidAccountException`) and standard exceptions (`IllegalArgumentException`, `IOException`) handled with `try-catch` blocks.
- **Multithreading**: `InterestCalculatorThread` (extends `Thread`) credits periodic savings interest in the background, and `AuditLoggerThread` (implements `Runnable`) logs transactions asynchronously.
- **File Handling**: `BankFileManager` uses `FileReader`, `BufferedReader`, `FileWriter`, and `BufferedWriter` to persist account data in `bank_data.txt`, and `AuditLoggerThread` writes audit logs to `transaction_audit.log`.
- **Collections**: `HashMap<String, Account>` for fast account lookup by account number, and `ArrayList<Transaction>` / `ArrayList<TransactionListener>` for transaction history and event listeners.
- **Event Handling**: Custom Observer Pattern using `TransactionEvent` (`EventObject`) and `TransactionListener` (`EventListener`) to notify listeners on deposits, withdrawals, transfers, and account creation.

