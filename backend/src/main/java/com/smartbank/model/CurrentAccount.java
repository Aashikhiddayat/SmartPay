package com.smartbank.model;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public final class CurrentAccount extends BankAccount {
    public static final BigDecimal MINIMUM_BALANCE = new BigDecimal("1000.00");
    public CurrentAccount(long id, String number, long customerId, BigDecimal balance,
                          AccountStatus status, LocalDateTime createdAt) {
        super(id, number, customerId, AccountType.CURRENT, balance, status, createdAt);
    }
    @Override public void withdraw(BigDecimal amount) { withdrawWithMinimumBalance(amount); }
    @Override protected BigDecimal minimumBalance() { return MINIMUM_BALANCE; }
}
