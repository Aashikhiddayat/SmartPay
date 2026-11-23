package com.smartbank.model;

import com.smartbank.exception.AccountOperationException;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Objects;

/**
 * Abstraction: every account has common data, but each child class supplies its
 * own withdrawal rule. Amounts are BigDecimal so floating-point rounding is avoided.
 */
public abstract class BankAccount {
    private final long id;
    private final String accountNumber;
    private final long customerId;
    private final AccountType accountType;
    private BigDecimal balance;
    private AccountStatus status;
    private final LocalDateTime createdAt;

    protected BankAccount(long id, String accountNumber, long customerId, AccountType accountType,
                          BigDecimal balance, AccountStatus status, LocalDateTime createdAt) {
        this.id = id;
        this.accountNumber = Objects.requireNonNull(accountNumber);
        this.customerId = customerId;
        this.accountType = Objects.requireNonNull(accountType);
        this.balance = positiveOrZero(balance);
        this.status = Objects.requireNonNull(status);
        this.createdAt = Objects.requireNonNull(createdAt);
    }

    public void deposit(BigDecimal amount) {
        requireActive();
        balance = balance.add(positive(amount));
    }

    public abstract void withdraw(BigDecimal amount);
    protected abstract BigDecimal minimumBalance();

    protected final void withdrawWithMinimumBalance(BigDecimal amount) {
        requireActive();
        BigDecimal validAmount = positive(amount);
        if (balance.subtract(validAmount).compareTo(minimumBalance()) < 0) {
            throw new AccountOperationException("Withdrawal would violate the minimum balance of ₹" + minimumBalance());
        }
        balance = balance.subtract(validAmount);
    }

    protected final void requireActive() {
        if (status != AccountStatus.ACTIVE) throw new AccountOperationException("Account is not active.");
    }
    protected static BigDecimal positive(BigDecimal amount) {
        if (amount == null || amount.signum() <= 0) throw new AccountOperationException("Amount must be greater than zero.");
        return amount;
    }
    private static BigDecimal positiveOrZero(BigDecimal amount) {
        if (amount == null || amount.signum() < 0) throw new IllegalArgumentException("Balance cannot be negative.");
        return amount;
    }
    public long id() { return id; }
    public String accountNumber() { return accountNumber; }
    public long customerId() { return customerId; }
    public AccountType accountType() { return accountType; }
    public BigDecimal balance() { return balance; }
    public AccountStatus status() { return status; }
    public LocalDateTime createdAt() { return createdAt; }
    public void changeStatus(AccountStatus newStatus) { status = Objects.requireNonNull(newStatus); }
}
