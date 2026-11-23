package com.smartbank.transaction;

import java.util.UUID;

/** Generates a readable unique reference for a transaction receipt. */
public final class TransactionReferenceGenerator {
    public String nextReference() {
        String randomPart = UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        return "TXN-" + randomPart;
    }
}
