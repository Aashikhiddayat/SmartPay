package com.smartbank.model;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public final class SavingsAccount extends BankAccount {
    public static final BigDecimal MINIMUM_BALANCE = new BigDecimal("500.00");
    public SavingsAccount(long id, String number, long customerId, BigDecimal balance,
                          AccountStatus status, LocalDateTime createdAt) {
        super(id, number, customerId, AccountType.SAVINGS, balance, status, createdAt);
    }
    @Override public void withdraw(BigDecimal amount) { withdrawWithMinimumBalance(amount); }
    @Override protected BigDecimal minimumBalance() { return MINIMUM_BALANCE; }
}
