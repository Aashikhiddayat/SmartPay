package com.smartbank.transaction;

import java.math.BigDecimal;

/** Validates a monetary request before any balance is changed. */
public final class MoneyValidator {
    public void requirePositive(BigDecimal amount) {
        if (amount == null || amount.signum() <= 0) {
            throw new IllegalArgumentException("Amount must be greater than zero.");
        }
    }
}
