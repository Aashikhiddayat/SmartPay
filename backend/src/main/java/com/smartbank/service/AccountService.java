package com.smartbank.service;

import com.smartbank.model.BankAccount;
import java.math.BigDecimal;

/** Business rules are readable here and persistence will remain in repositories. */
public final class AccountService {
    public void deposit(BankAccount account, BigDecimal amount) { account.deposit(amount); }
    public void withdraw(BankAccount account, BigDecimal amount) { account.withdraw(amount); }
}
