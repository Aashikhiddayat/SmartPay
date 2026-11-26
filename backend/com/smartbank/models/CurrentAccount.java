package com.smartbank.models;

import com.smartbank.exceptions.InsufficientFundsException;

// Concept 2.1: Inheritance (CurrentAccount extends Account)
// Concept 2.2: Polymorphism (Overrides withdraw and getAccountType)
public class CurrentAccount extends Account {
    private double overdraftLimit = 20000.0; // Overdraft facility up to 20,000

    public CurrentAccount(String accountNumber, String customerName, String pin, double initialBalance) {
        super(accountNumber, customerName, pin, initialBalance);
    }

    // Concept 2.2: Polymorphism (Method Overriding)
    // Concept 2.3: Exception Handling
    @Override
    public void withdraw(double amount) throws InsufficientFundsException {
        if (amount <= 0) {
            throw new IllegalArgumentException("Withdrawal amount must be greater than zero.");
        }
        if (balance + overdraftLimit < amount) {
            throw new InsufficientFundsException("Overdraft limit of Rs. " + overdraftLimit + " exceeded!");
        }
        balance -= amount;
        String txId = "TXN" + (int)(Math.random() * 90000 + 10000);
        transactions.add(new Transaction(txId, "WITHDRAW", amount, "Current account withdrawal / Overdraft used"));
    }

    @Override
    public String getAccountType() {
        return "CURRENT";
    }

    public double getOverdraftLimit() {
        return overdraftLimit;
    }
}
