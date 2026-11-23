package com.smartbank.exception;

/** A clear business exception sent as a 400-level response by later controllers. */
public class AccountOperationException extends RuntimeException {
    public AccountOperationException(String message) { super(message); }
}
