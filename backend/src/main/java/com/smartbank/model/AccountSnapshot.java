package com.smartbank.model;

import java.math.BigDecimal;

/**
 * A small immutable value object used while a JDBC transaction locks an account row.
 * It is not an entity and contains only the fields needed by transaction rules.
 */
public record AccountSnapshot(long id, long customerId, AccountType accountType, BigDecimal balance) {
}
