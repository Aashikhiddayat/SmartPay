package com.smartbank.models;

import java.io.Serializable;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

// Transaction Model representing single transaction record
public class Transaction implements Serializable {
    private String transactionId;
    private String type; // Deposit, Withdraw, Transfer
    private double amount;
    private String timestamp;
    private String description;

    public Transaction(String transactionId, String type, double amount, String description) {
        this.transactionId = transactionId;
        this.type = type;
        this.amount = amount;
        this.description = description;
        DateTimeFormatter dtf = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
        this.timestamp = dtf.format(LocalDateTime.now());
    }

    public Transaction(String transactionId, String type, double amount, String timestamp, String description) {
        this.transactionId = transactionId;
        this.type = type;
        this.amount = amount;
        this.timestamp = timestamp;
        this.description = description;
    }

    public String getTransactionId() {
        return transactionId;
    }

    public String getType() {
        return type;
    }

    public double getAmount() {
        return amount;
    }

    public String getTimestamp() {
        return timestamp;
    }

    public String getDescription() {
        return description;
    }

    @Override
    public String toString() {
        return timestamp + " | " + transactionId + " | " + type + " | Rs." + amount + " | " + description;
    }
}
