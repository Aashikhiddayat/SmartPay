package com.smartbank.repository;

import com.smartbank.model.BankAccount;
import java.sql.Connection;
import java.util.Optional;

/** Repository interface keeps SQL separate from business rules. */
public interface AccountRepository {
    Optional<BankAccount> findByIdForUpdate(Connection connection, long accountId);
    void updateBalance(Connection connection, BankAccount account);
}
