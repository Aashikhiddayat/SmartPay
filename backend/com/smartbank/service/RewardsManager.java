package com.smartbank.service;

import java.io.Serializable;
import java.util.HashMap;
import java.util.Map;

// Rewards System managing coins and cashback for customer transactions
// Demonstrates Collections (HashMap) and OOP principles
public class RewardsManager implements Serializable {
    // Map of Account Number -> Reward Coins
    private Map<String, Integer> accountCoins;
    private Map<String, Double> accountCashback;

    public RewardsManager() {
        this.accountCoins = new HashMap<>();
        this.accountCashback = new HashMap<>();
    }

    // Award rewards based on transaction amount
    public int awardTransactionReward(String accountNumber, double amount) {
        if (amount <= 0) return 0;

        // Earn 2 coins for every ₹100 spent (e.g., ₹1000 = 20 coins)
        int earnedCoins = (int) (amount / 100) * 2;
        if (earnedCoins < 5) earnedCoins = 5; // Minimum 5 coins per transaction

        int current = accountCoins.getOrDefault(accountNumber, 50); // Welcome bonus 50 coins
        int updated = current + earnedCoins;
        accountCoins.put(accountNumber, updated);

        // Convert coins to cash value (10 coins = ₹1)
        accountCashback.put(accountNumber, updated / 10.0);
        return earnedCoins;
    }

    public int getCoins(String accountNumber) {
        return accountCoins.getOrDefault(accountNumber, 50);
    }

    public synchronized boolean redeemCoins(String accountNumber, int coins) {
        if (coins <= 0) return false;
        int current = getCoins(accountNumber);
        if (current < coins) return false;
        int updated = current - coins;
        accountCoins.put(accountNumber, updated);
        accountCashback.put(accountNumber, updated / 10.0);
        return true;
    }

    public double getCashbackValue(String accountNumber) {
        return getCoins(accountNumber) / 10.0;
    }
}
