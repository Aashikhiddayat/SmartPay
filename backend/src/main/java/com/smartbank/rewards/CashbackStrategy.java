package com.smartbank.rewards;

import java.math.BigDecimal;

/** Strategy interface: each purchase category can calculate rewards independently. */
public interface CashbackStrategy {
    String category();
    long calculatePoints(BigDecimal purchaseAmount, long pointsPerHundred);
}
