package com.smartbank.model;

import com.smartbank.exception.AccountOperationException;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Fixed deposits cannot be used as ordinary transaction accounts. */
public final class FixedDepositAccount extends BankAccount {
    public FixedDepositAccount(long id, String number, long customerId, BigDecimal principal,
                               AccountStatus status, LocalDateTime createdAt) {
        super(id, number, customerId, AccountType.FIXED_DEPOSIT, principal, status, createdAt);
    }
    @Override public void withdraw(BigDecimal amount) {
        throw new AccountOperationException("Use the fixed-deposit closure process; direct withdrawal is not allowed.");
    }
    @Override protected BigDecimal minimumBalance() { return balance(); }
}
