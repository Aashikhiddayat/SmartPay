package com.smartbank.model;

import com.smartbank.exception.AccountOperationException;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class BankAccountTest {
    @Test
    void savingsAccountKeepsMinimumBalance() {
        BankAccount account = new SavingsAccount(1, "SB1001", 10, new BigDecimal("1000.00"),
                AccountStatus.ACTIVE, LocalDateTime.now());
        account.withdraw(new BigDecimal("500.00"));
        assertEquals(new BigDecimal("500.00"), account.balance());
        assertThrows(AccountOperationException.class, () -> account.withdraw(new BigDecimal("0.01")));
    }

    @Test
    void fixedDepositRejectsOrdinaryWithdrawal() {
        BankAccount account = new FixedDepositAccount(2, "FD1001", 10, new BigDecimal("10000.00"),
                AccountStatus.ACTIVE, LocalDateTime.now());
        assertThrows(AccountOperationException.class, () -> account.withdraw(new BigDecimal("1.00")));
    }
}
