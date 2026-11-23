package com.smartbank.transaction;

import com.smartbank.model.AccountType;
import java.math.BigDecimal;

/** One place for account minimum-balance rules. */
public final class AccountBalancePolicy {
    private static final BigDecimal SAVINGS_MINIMUM = new BigDecimal("500.00");
    private static final BigDecimal CURRENT_MINIMUM = new BigDecimal("1000.00");

    public BigDecimal minimumBalance(AccountType accountType) {
        return switch (accountType) {
            case SAVINGS -> SAVINGS_MINIMUM;
            case CURRENT -> CURRENT_MINIMUM;
            case FIXED_DEPOSIT -> BigDecimal.ZERO;
        };
    }

    public boolean canDebit(AccountType accountType, BigDecimal availableBalance, BigDecimal amount) {
        return availableBalance.subtract(amount).compareTo(minimumBalance(accountType)) >= 0;
    }
}
