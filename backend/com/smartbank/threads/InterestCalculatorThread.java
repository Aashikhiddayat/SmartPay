package com.smartbank.threads;

import com.smartbank.models.Account;
import com.smartbank.models.SavingsAccount;
import com.smartbank.models.FixedDepositAccount;
import java.util.Map;

// Concept 2.4: Threading
// Background thread that calculates and credits interest periodically
public class InterestCalculatorThread extends Thread {
    private Map<String, Account> accounts;
    private volatile boolean running = true;

    public InterestCalculatorThread(Map<String, Account> accounts) {
        this.accounts = accounts;
        setName("InterestCalculator-Thread");
    }

    @Override
    public void run() {
        System.out.println("[Thread Started]: " + getName() + " running in background...");
        while (running) {
            try {
                // Sleep for 30 seconds between calculations
                Thread.sleep(30000);

                synchronized (accounts) {
                    for (Account acc : accounts.values()) {
                        if (acc instanceof SavingsAccount) {
                            SavingsAccount sa = (SavingsAccount) acc;
                            double interest = (sa.getBalance() * (sa.getInterestRate() / 100)) / 12; // Monthly portion
                            if (interest > 0) {
                                sa.deposit(interest);
                                System.out.println("[Interest Added]: Rs." + String.format("%.2f", interest) + " credited to Savings " + sa.getAccountNumber());
                            }
                        }
                    }
                }
            } catch (InterruptedException e) {
                System.out.println("[Thread Interrupted]: Interest calculator stopped.");
                break;
            }
        }
    }

    public void stopThread() {
        this.running = false;
        this.interrupt();
    }
}
