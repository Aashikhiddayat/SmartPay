package com.smartbank.models;

import com.smartbank.exceptions.InsufficientFundsException;

// Concept 2.1: Inheritance (FixedDepositAccount extends Account)
// Concept 2.2: Polymorphism (Overrides withdraw and getAccountType)
public class FixedDepositAccount extends Account {
    private int tenureMonths;
    private double interestRate;
    private boolean isMatured;

    public FixedDepositAccount(String accountNumber, String customerName, String pin, double initialBalance, int tenureMonths) {
        super(accountNumber, customerName, pin, initialBalance);
        this.tenureMonths = tenureMonths;
        this.interestRate = 7.5; // 7.5% per annum
        this.isMatured = false;
    }

    // Concept 2.2: Polymorphism (Method Overriding)
    // Concept 2.3: Exception Handling
    @Override
    public void withdraw(double amount) throws InsufficientFundsException {
        if (!isMatured) {
            // Premature withdrawal carries penalty and condition
            throw new InsufficientFundsException("Fixed Deposit is locked for " + tenureMonths + " months. Premature withdrawal not permitted directly.");
        }
        if (amount > balance) {
            throw new InsufficientFundsException("Withdrawal amount exceeds matured fixed deposit balance.");
        }
        balance -= amount;
        String txId = "TXN" + (int)(Math.random() * 90000 + 10000);
        transactions.add(new Transaction(txId, "WITHDRAW", amount, "FD matured withdrawal"));
    }

    @Override
    public String getAccountType() {
        return "FIXED_DEPOSIT";
    }

    public int getTenureMonths() {
        return tenureMonths;
    }

    public double getInterestRate() {
        return interestRate;
    }

    public boolean isMatured() {
        return isMatured;
    }

    public void setMatured(boolean matured) {
        this.isMatured = matured;
    }
}
