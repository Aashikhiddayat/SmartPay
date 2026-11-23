package com.smartbank.rewards;

import java.math.BigDecimal;

/** Service selects a strategy and applies the current administrator-configured rate. */
public final class RewardService {
    public long pointsFor(String category, BigDecimal purchaseAmount, long pointsPerHundred) {
        return RewardStrategyFactory.forCategory(category).calculatePoints(purchaseAmount, pointsPerHundred);
    }
}
