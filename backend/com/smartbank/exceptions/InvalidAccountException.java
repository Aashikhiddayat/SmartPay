package com.smartbank.exceptions;

// Custom Exception for Invalid Account operations
public class InvalidAccountException extends Exception {
    public InvalidAccountException(String message) {
        super(message);
    }
}
