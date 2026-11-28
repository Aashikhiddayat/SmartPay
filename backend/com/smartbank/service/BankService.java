package com.smartbank.service;

import com.smartbank.events.TransactionEvent;
import com.smartbank.events.TransactionListener;
import com.smartbank.exceptions.InsufficientFundsException;
import com.smartbank.exceptions.InvalidAccountException;
import com.smartbank.models.*;
import com.smartbank.storage.BankFileManager;
import com.smartbank.threads.AuditLoggerThread;
import com.smartbank.threads.InterestCalculatorThread;

import java.util.*;

// Central Bank Service orchestrating all operations
// Uses Collections, Exception Handling, Event Handling, File Handling & Threading
public class BankService {
    // Concept 2.6: Collections (HashMap for storing accounts and ArrayList for listeners)
    private Map<String, Account> accounts;
    private List<TransactionListener> listeners;
    private InterestCalculatorThread interestThread;
    private RewardsManager rewardsManager;

    public BankService() {
        this.accounts = new HashMap<>();
        this.listeners = new ArrayList<>();
        this.rewardsManager = new RewardsManager();

        // Register default audit logger listener (Concept 2.7: Event Handling)
        registerListener(new AuditLoggerThread());

        // Initialize default accounts in memory
        initSampleData();

        // Overlay any persisted accounts/balances from file
        Map<String, Account> loaded = BankFileManager.loadAccountsFromFile();
        if (!loaded.isEmpty()) {
            this.accounts.putAll(loaded);
        }
        BankFileManager.saveAccountsToFile(accounts);

        // Start background interest thread (Concept 2.4: Threading)
        this.interestThread = new InterestCalculatorThread(this.accounts);
        this.interestThread.setDaemon(true);
        this.interestThread.start();
    }

    // Concept 2.6: Collections - Sample Data creation (2 default accounts; users can create more)
    private void initSampleData() {
        // Sample Savings Account (Default PIN: 1234)
        SavingsAccount sa = new SavingsAccount("SB-1001", "Rahul Sharma", "1234", 25000.00);
        sa.addTransaction(new Transaction("TXN10001", "DEPOSIT", 25000.00, "2026-11-20 10:15:00", "Initial Account Opening Balance"));
        accounts.put(sa.getAccountNumber(), sa);

        // Sample Current Account (Default PIN: 2708)
        CurrentAccount ca = new CurrentAccount("SB-1005", "Sheru Bhai", "2708", 65000.00);
        ca.addTransaction(new Transaction("TXN10002", "DEPOSIT", 65000.00, "2026-11-21 11:30:00", "Initial Business Current Balance"));
        accounts.put(ca.getAccountNumber(), ca);
    }

    // Authenticate user login
    public Account login(String accountNumber, String pin) throws InvalidAccountException {
        Account acc = getAccount(accountNumber);
        if (!acc.validatePin(pin)) {
            throw new InvalidAccountException("Invalid PIN/Password for account " + accountNumber);
        }
        return acc;
    }

    // Concept 2.7: Event Handling - Register listeners
    public void registerListener(TransactionListener listener) {
        listeners.add(listener);
    }

    // Concept 2.7: Event Handling - Fire Event
    private void notifyListeners(String accNo, String type, double amount, String details) {
        TransactionEvent event = new TransactionEvent(this, accNo, type, amount, details);
        for (TransactionListener listener : listeners) {
            listener.onTransactionOccurred(event);
        }
    }

    public RewardsManager getRewardsManager() {
        return rewardsManager;
    }

    // Concept 2.6: Collections - get all accounts
    public Collection<Account> getAllAccounts() {
        return accounts.values();
    }

    // Concept 2.3: Exception Handling - check account exists
    public Account getAccount(String accountNumber) throws InvalidAccountException {
        Account acc = accounts.get(accountNumber);
        if (acc == null) {
            throw new InvalidAccountException("Account number " + accountNumber + " not found!");
        }
        return acc;
    }

    // Deposit Money
    public void deposit(String accountNumber, double amount) throws InvalidAccountException {
        if (amount <= 0) {
            throw new IllegalArgumentException("Deposit amount must be positive.");
        }
        Account acc = getAccount(accountNumber);
        acc.deposit(amount);
        BankFileManager.saveAccountsToFile(accounts);
        notifyListeners(accountNumber, "DEPOSIT", amount, "Deposited Rs. " + amount);
    }

    // Withdraw Money (demonstrating Polymorphism & Exceptions)
    public void withdraw(String accountNumber, double amount) throws InvalidAccountException, InsufficientFundsException {
        Account acc = getAccount(accountNumber);
        // Polymorphic call: executes SavingsAccount/CurrentAccount/FD specific logic
        acc.withdraw(amount);
        BankFileManager.saveAccountsToFile(accounts);
        notifyListeners(accountNumber, "WITHDRAW", amount, "Withdrawn Rs. " + amount);
    }

    // Transfer Funds between two accounts
    public void transfer(String fromAccNo, String toAccNo, double amount) throws InvalidAccountException, InsufficientFundsException {
        if (fromAccNo.equalsIgnoreCase(toAccNo)) {
            throw new IllegalArgumentException("Source and destination accounts cannot be the same.");
        }
        if (amount <= 0) {
            throw new IllegalArgumentException("Transfer amount must be positive.");
        }

        Account source = getAccount(fromAccNo);
        Account dest = getAccount(toAccNo);

        // Withdraw from sender (polymorphic check)
        source.withdraw(amount);

        // Deposit to receiver
        dest.deposit(amount);

        // Replace generic withdraw log with transfer log on sender
        String txId = "TRF" + (int)(Math.random() * 90000 + 10000);
        java.util.List<Transaction> srcTxns = source.getTransactions();
        if (!srcTxns.isEmpty()) {
            srcTxns.set(srcTxns.size() - 1, new Transaction(txId, "TRANSFER_OUT", amount, "Transferred to " + dest.getAccountNumber() + " (" + dest.getCustomerName() + ")"));
        } else {
            source.addTransaction(new Transaction(txId, "TRANSFER_OUT", amount, "Transferred to " + dest.getAccountNumber() + " (" + dest.getCustomerName() + ")"));
        }
        java.util.List<Transaction> dstTxns = dest.getTransactions();
        if (!dstTxns.isEmpty()) {
            dstTxns.set(dstTxns.size() - 1, new Transaction(txId, "TRANSFER_IN", amount, "Received from " + source.getAccountNumber() + " (" + source.getCustomerName() + ")"));
        } else {
            dest.addTransaction(new Transaction(txId, "TRANSFER_IN", amount, "Received from " + source.getAccountNumber() + " (" + source.getCustomerName() + ")"));
        }

        // Award reward coins on transfers
        rewardsManager.awardTransactionReward(fromAccNo, amount);

        BankFileManager.saveAccountsToFile(accounts);
        notifyListeners(fromAccNo, "TRANSFER", amount, "Transferred Rs. " + amount + " to " + toAccNo);
    }

    // Transfer Funds to any Mobile Number / External Bank Holder
    public String transferToExternal(String fromAccNo, String recipientMobile, String recipientName, String bankName, double amount, String note)
            throws InvalidAccountException, InsufficientFundsException {
        if (recipientMobile == null || !recipientMobile.trim().matches("\\d{10}")) {
            throw new IllegalArgumentException("Please enter a valid 10-digit mobile number.");
        }
        if (amount <= 0) {
            throw new IllegalArgumentException("Transfer amount must be positive.");
        }

        Account source = getAccount(fromAccNo);
        source.withdraw(amount);

        String cleanMobile = recipientMobile.trim();
        String cleanName = (recipientName != null && !recipientName.trim().isEmpty()) ? recipientName.trim() : "Mobile Holder";
        String cleanBank = (bankName != null && !bankName.trim().isEmpty()) ? bankName.trim() : "Other Bank";
        String cleanNote = (note != null && !note.trim().isEmpty()) ? " - " + note.trim() : "";
        String txId = "TRF" + (int)(Math.random() * 90000 + 10000);

        java.util.List<Transaction> srcTxns = source.getTransactions();
        String desc = "Paid to " + cleanName + " (" + cleanMobile + " • " + cleanBank + ")" + cleanNote;
        if (!srcTxns.isEmpty()) {
            srcTxns.set(srcTxns.size() - 1, new Transaction(txId, "TRANSFER_OUT", amount, desc));
        } else {
            source.addTransaction(new Transaction(txId, "TRANSFER_OUT", amount, desc));
        }

        rewardsManager.awardTransactionReward(fromAccNo, amount);
        BankFileManager.saveAccountsToFile(accounts);
        notifyListeners(fromAccNo, "TRANSFER", amount, "Transferred Rs. " + amount + " to " + cleanName + " (" + cleanMobile + " - " + cleanBank + ")");
        return txId;
    }

    // Create New Account
    public void createAccount(String type, String accNo, String name, String pin, double initialBalance, int tenure) {
        if (accNo == null || accNo.trim().isEmpty()) {
            throw new IllegalArgumentException("Account number is required.");
        }
        String normalizedAccNo = accNo.trim();
        if (accounts.containsKey(normalizedAccNo)) {
            throw new IllegalArgumentException("Account number " + normalizedAccNo + " already exists.");
        }
        if (name == null || name.trim().isEmpty()) {
            throw new IllegalArgumentException("Customer name is required.");
        }
        if (pin == null || pin.trim().length() < 4) {
            throw new IllegalArgumentException("Security PIN must be at least 4 characters.");
        }
        if (initialBalance < 0) {
            throw new IllegalArgumentException("Initial balance cannot be negative.");
        }

        Account acc;
        if ("SAVINGS".equalsIgnoreCase(type)) {
            acc = new SavingsAccount(normalizedAccNo, name.trim(), pin.trim(), initialBalance);
        } else if ("CURRENT".equalsIgnoreCase(type)) {
            acc = new CurrentAccount(normalizedAccNo, name.trim(), pin.trim(), initialBalance);
        } else {
            acc = new FixedDepositAccount(normalizedAccNo, name.trim(), pin.trim(), initialBalance, tenure > 0 ? tenure : 12);
        }
        String txId = "TXN" + (int)(Math.random() * 90000 + 10000);
        acc.addTransaction(new Transaction(txId, "OPENING_BALANCE", initialBalance, "Account opening balance"));
        accounts.put(normalizedAccNo, acc);
        BankFileManager.saveAccountsToFile(accounts);
        notifyListeners(normalizedAccNo, "CREATE_ACCOUNT", initialBalance, "New " + type + " Account created for " + name.trim());
    }
}
