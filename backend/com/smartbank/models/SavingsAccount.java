package com.smartbank.models;

import com.smartbank.exceptions.InsufficientFundsException;

// Concept 2.1: Inheritance (SavingsAccount extends Account)
// Concept 2.2: Polymorphism (Overrides withdraw and getAccountType)
public class SavingsAccount extends Account {
    private static final double MIN_BALANCE = 500.0;
    private double interestRate = 4.0; // 4% annual interest

    public SavingsAccount(String accountNumber, String customerName, String pin, double initialBalance) {
        super(accountNumber, customerName, pin, initialBalance);
    }

    // Concept 2.2: Polymorphism (Method Overriding)
    // Concept 2.3: Exception Handling
    @Override
    public void withdraw(double amount) throws InsufficientFundsException {
        if (amount <= 0) {
            throw new IllegalArgumentException("Withdrawal amount must be greater than zero.");
        }
        if (balance - amount < MIN_BALANCE) {
            throw new InsufficientFundsException("Savings account minimum balance of Rs. " + MIN_BALANCE + " must be maintained.");
        }
        balance -= amount;
        String txId = "TXN" + (int)(Math.random() * 90000 + 10000);
        transactions.add(new Transaction(txId, "WITHDRAW", amount, "Cash withdrawal from Savings"));
    }

    @Override
    public String getAccountType() {
        return "SAVINGS";
    }

    public double getInterestRate() {
        return interestRate;
    }
}
