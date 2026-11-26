package com.smartbank.exceptions;

// Custom Exception for Banking operations
public class InsufficientFundsException extends Exception {
    public InsufficientFundsException(String message) {
        super(message);
    }
}
