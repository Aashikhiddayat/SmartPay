package com.smartbank.rewards;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** Shared algorithm; concrete strategies only identify their category. */
abstract class CategoryRewardStrategy implements CashbackStrategy {
    @Override public long calculatePoints(BigDecimal amount, long pointsPerHundred) {
        if (amount == null || amount.signum() <= 0 || pointsPerHundred <= 0) return 0;
        return amount.divide(new BigDecimal("100"), 0, RoundingMode.DOWN).longValue() * pointsPerHundred;
    }
}
