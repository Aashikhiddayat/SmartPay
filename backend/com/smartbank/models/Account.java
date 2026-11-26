package com.smartbank.models;

import com.smartbank.exceptions.InsufficientFundsException;
import java.io.Serializable;
import java.util.ArrayList;
import java.util.List;

// Concept 2.1: Inheritance (Base Class)
// Abstract Account Class
public abstract class Account implements Serializable {
    protected String accountNumber;
    protected String customerName;
    protected String pin; // 4-digit security PIN / password
    protected double balance;
    // Concept 2.6: Collections (ArrayList storing transactions)
    protected List<Transaction> transactions;

    public Account(String accountNumber, String customerName, String pin, double initialBalance) {
        this.accountNumber = accountNumber;
        this.customerName = customerName;
        this.pin = pin;
        this.balance = initialBalance;
        this.transactions = new ArrayList<>();
    }

    public String getAccountNumber() {
        return accountNumber;
    }

    public String getCustomerName() {
        return customerName;
    }

    public String getPin() {
        return pin;
    }

    public boolean validatePin(String inputPin) {
        return this.pin != null && this.pin.equals(inputPin);
    }

    public double getBalance() {
        return balance;
    }

    public List<Transaction> getTransactions() {
        return transactions;
    }

    public void deposit(double amount) {
        if (amount > 0) {
            this.balance += amount;
            String txId = "TXN" + (int)(Math.random() * 90000 + 10000);
            transactions.add(new Transaction(txId, "DEPOSIT", amount, "Cash deposit into account"));
        }
    }

    // Concept 2.2: Polymorphism (Abstract method implemented differently in derived classes)
    // Concept 2.3: Exception Handling (Throws InsufficientFundsException)
    public abstract void withdraw(double amount) throws InsufficientFundsException;

    // Abstract method to get account type name
    public abstract String getAccountType();

    public void addTransaction(Transaction txn) {
        transactions.add(txn);
    }
}
