package com.smartbank.events;

import java.util.EventObject;

// Concept 2.7: Event Handling
// Custom Event class representing a banking transaction event
public class TransactionEvent extends EventObject {
    private String accountNumber;
    private String type;
    private double amount;
    private String details;

    public TransactionEvent(Object source, String accountNumber, String type, double amount, String details) {
        super(source);
        this.accountNumber = accountNumber;
        this.type = type;
        this.amount = amount;
        this.details = details;
    }

    public String getAccountNumber() {
        return accountNumber;
    }

    public String getType() {
        return type;
    }

    public double getAmount() {
        return amount;
    }

    public String getDetails() {
        return details;
    }
}
