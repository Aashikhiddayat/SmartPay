# SmartPay - Authenticated Digital Banking & Instant Payments

A clean, modern fintech banking and instant payments web application built on a pure Core Java backend with individual user authentication, cookie sessions, and persistent file storage.

---

## 🔒 Secure Individual Account Access
- **No Shared Access**: Each customer has their own account number and security PIN.
- **Session Management**: Built-in HTTP Cookie session handling (`SMART_SESSION`). When a user logs in, they only see their own balance, their own passbook, and their own actions.
- **Inter-Account Transfers**: Users can transfer funds directly to any other customer by selecting their account from the beneficiary list.
- **Zero JS Dependencies**: Dynamic server-side HTML rendering handled entirely by standard Java HTTP handlers.

---

## 🔑 Demo Login Credentials
The system initializes with sample accounts (saved in `bank_data.txt`):
| Account Number | Customer Name | Account Type | Security PIN | Initial Balance |
| :--- | :--- | :--- | :--- | :--- |
| **`SB-1001`** | Rahul Sharma | Savings (Min ₹500) | `1234` | ₹25,000.00 |
| **`CA-2001`** | Priya Verma | Current (₹20k Overdraft) | `5678` | ₹65,000.00 |

*Users can also click **"Create Account"** on the login page to register a new account with their own PIN and initial balance.*

---

## 🚀 How to Run

### Step 1: Start the Java Server
From the project root folder:
```bash
java -cp backend/bin com.smartbank.server.SimpleBankHttpServer
```
*Server starts at `http://localhost:8080`.*

### Step 2: Open in Browser
Visit **`http://localhost:8080`**:
1. Sign in using `SB-1001` and PIN `1234`.
2. View your private dashboard, deposit, withdraw, or transfer to `CA-2001`.
3. Sign out and sign in as `CA-2001` (PIN `5678`) to verify the received transfer in Priya's passbook!

---

## 🎓 Mapping of Core OOPS Concepts

| No. | Required Concept | Implementation in Code |
| :--- | :--- | :--- |
| **2.1** | **INHERITANCE** | `SavingsAccount`, `CurrentAccount`, and `FixedDepositAccount` inherit from the abstract base class `Account`. |
| **2.2** | **POLYMORPHISM** | Method overriding: Each child account overrides `withdraw(double amount)` and `getAccountType()` to enforce account-specific rules (overdraft vs minimum balance vs locked deposit). Dynamic method dispatch is used throughout `BankService`. |
| **2.3** | **EXCEPTION HANDLING** | Custom exceptions `InsufficientFundsException` and `InvalidAccountException` alongside standard exceptions (`IllegalArgumentException`, `IOException`). Checked exceptions are thrown and caught cleanly with `try-catch-finally` blocks. |
| **2.4** | **THREADING** | 1. `InterestCalculatorThread` (extends `Thread`): Runs in the background to calculate and credit interest to savings accounts periodically.<br>2. `AuditLoggerThread` (implements `Runnable`): Asynchronously logs transactions into a file without blocking main operations. |
| **2.5** | **FILE HANDLING** | `BankFileManager` uses `FileReader`, `BufferedReader`, `FileWriter`, and `BufferedWriter` to persist account balances and records into `bank_data.txt`. Also appends audit records to `transaction_audit.log`. |
| **2.6** | **COLLECTIONS** | 1. `HashMap<String, Account>` for instant $O(1)$ account lookups by account number.<br>2. `ArrayList<Transaction>` for storing sequential transaction history.<br>3. `ArrayList<TransactionListener>` for managing registered event observers. |
| **2.7** | **EVENT HANDLING** | Custom Observer Pattern using `TransactionEvent` (extends `EventObject`) and `TransactionListener` (extends `EventListener`). Whenever an account is credited, debited, or transferred, an event is fired and handled by registered listeners. |

---

## 📂 Project Directory Structure

```text
javaproject/
│
├── backend/
│   ├── com/smartbank/
│   │   ├── MainConsoleApp.java                 # Interactive Console Application
│   │   ├── events/
│   │   │   ├── TransactionEvent.java           # 2.7 Event Object
│   │   │   └── TransactionListener.java        # 2.7 Event Listener Interface
│   │   ├── exceptions/
│   │   │   ├── InsufficientFundsException.java # 2.3 Custom Exception
│   │   │   └── InvalidAccountException.java    # 2.3 Custom Exception
│   │   ├── models/
│   │   │   ├── Account.java                    # 2.1 Base Abstract Class & 2.6 Collections
│   │   │   ├── SavingsAccount.java             # 2.1 Inheritance & 2.2 Polymorphism
│   │   │   ├── CurrentAccount.java             # 2.1 Inheritance & 2.2 Polymorphism
│   │   │   ├── FixedDepositAccount.java        # 2.1 Inheritance & 2.2 Polymorphism
│   │   │   └── Transaction.java                # Transaction Data Model
│   │   ├── server/
│   │   │   └── SimpleBankHttpServer.java       # Built-in lightweight Java HTTP Server
│   │   ├── service/
│   │   │   └── BankService.java                # Core Banking Service Logic
│   │   ├── storage/
│   │   │   └── BankFileManager.java            # 2.5 File Handling (bank_data.txt)
│   │   └── threads/
│   │       ├── AuditLoggerThread.java          # 2.4 Threading & 2.7 Event Handling
│   │       └── InterestCalculatorThread.java   # 2.4 Background Threading
│   └── bin/                                    # Compiled .class files
│
├── frontend/
│   ├── index.html                              # Web Dashboard UI
│   ├── style.css                               # Clean modern styling
│   └── script.js                               # Frontend logic + Embedded Sample Data
│
└── README.md                                   # Documentation & Viva Guide
```

---

## 🚀 How to Run the Project

### Option 1: Web Frontend Only (Instant / Direct Web Deployment)
The frontend is completely **self-contained**:
- It runs with initial **sample customer data** (`Rahul Sharma`, `Priya Verma`, `Amit Patel`).
- It has **client-side OOPS simulation and business logic**:
  - Minimum balance check for Savings (₹500).
  - Overdraft limit check for Current Account (₹20,000).
  - Fixed Deposit lock-in exception handling.
  - Full inter-account fund transfers and transaction logs.
  - **Local Persistence (`localStorage`)**: Any deposits, withdrawals, transfers, or newly opened accounts stay saved even if you refresh or reopen the website!
- You can deploy the `frontend/` directory directly to **GitHub Pages**, **Netlify**, or **Vercel** with zero backend setup. All banking features will work seamlessly for anyone opening the website.

---

### Option 2: Running with Java Backend Server (HTTP REST API)
If you wish to run the full stack connected to the Java backend:

1. **Compile the Java Backend:**
   Open a terminal in the project root directory and run:
   ```bash
   javac -d backend/bin backend/com/smartbank/models/*.java backend/com/smartbank/exceptions/*.java backend/com/smartbank/events/*.java backend/com/smartbank/threads/*.java backend/com/smartbank/storage/*.java backend/com/smartbank/service/*.java backend/com/smartbank/server/*.java backend/com/smartbank/MainConsoleApp.java
   ```

2. **Start the Java HTTP Server:**
   ```bash
   java -cp backend/bin com.smartbank.server.SimpleBankHttpServer
   ```
   *The server starts at `http://localhost:8080` (uses standard Java library, no Spring or Maven needed!)*

3. **Open the Web UI:**
   Open `http://localhost:8080/` or `frontend/index.html` in your browser. The status badge will display **"Java Backend Live (Port 8080)"**.

---

### Option 3: Running the Interactive Console CLI (Ideal for Lab Evaluation / Viva)
To demonstrate the Java OOP concepts directly in the terminal:
```bash
java -cp backend/bin com.smartbank.MainConsoleApp
```

**Console Menu Options:**
1. View All Accounts & Balances
2. Deposit Money
3. Withdraw Money (*demonstrating Polymorphic checks & InsufficientFundsException*)
4. Transfer Funds
5. View Transaction History
6. Create New Account
7. Exit
