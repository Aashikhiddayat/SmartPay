-- SmartBank schema for MySQL 8.0+
-- Import this file before sample_data.sql.

CREATE DATABASE IF NOT EXISTS smartbank
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE smartbank;

CREATE TABLE users (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    email VARCHAR(254) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('CUSTOMER', 'ADMIN') NOT NULL DEFAULT 'CUSTOMER',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE customers (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL,
    customer_number VARCHAR(24) NOT NULL,
    first_name VARCHAR(80) NOT NULL,
    last_name VARCHAR(80) NOT NULL,
    phone VARCHAR(25) NULL,
    date_of_birth DATE NULL,
    address_line1 VARCHAR(160) NULL,
    address_line2 VARCHAR(160) NULL,
    city VARCHAR(80) NULL,
    state VARCHAR(80) NULL,
    postal_code VARCHAR(20) NULL,
    status ENUM('PENDING', 'ACTIVE', 'SUSPENDED') NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_customers_user (user_id),
    UNIQUE KEY uk_customers_number (customer_number),
    CONSTRAINT fk_customers_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE account_applications (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    customer_id BIGINT UNSIGNED NOT NULL,
    requested_type ENUM('SAVINGS', 'CURRENT', 'FIXED_DEPOSIT') NOT NULL,
    status ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    reviewer_user_id BIGINT UNSIGNED NULL,
    review_note VARCHAR(500) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TIMESTAMP NULL,
    PRIMARY KEY (id),
    KEY idx_applications_customer_status (customer_id, status),
    CONSTRAINT fk_applications_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
    CONSTRAINT fk_applications_reviewer FOREIGN KEY (reviewer_user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE accounts (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    account_number VARCHAR(32) NOT NULL,
    customer_id BIGINT UNSIGNED NOT NULL,
    account_type ENUM('SAVINGS', 'CURRENT') NOT NULL,
    balance DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    status ENUM('PENDING', 'ACTIVE', 'FROZEN', 'CLOSED') NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    version BIGINT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    UNIQUE KEY uk_accounts_number (account_number),
    KEY idx_accounts_customer_status (customer_id, status),
    CONSTRAINT chk_accounts_balance CHECK (balance >= 0),
    CONSTRAINT fk_accounts_customer FOREIGN KEY (customer_id) REFERENCES customers(id)
) ENGINE=InnoDB;

CREATE TABLE transactions (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    transaction_reference VARCHAR(48) NOT NULL,
    idempotency_key VARCHAR(100) NULL,
    transaction_type ENUM('DEPOSIT', 'WITHDRAWAL', 'TRANSFER', 'PURCHASE', 'REWARD_REDEMPTION', 'FD_OPENING', 'FD_PAYOUT', 'FD_PREMATURE_CLOSE') NOT NULL,
    source_account_id BIGINT UNSIGNED NULL,
    destination_account_id BIGINT UNSIGNED NULL,
    amount DECIMAL(15,2) NOT NULL,
    status ENUM('PENDING', 'SUCCESS', 'FAILED', 'REVERSED') NOT NULL DEFAULT 'PENDING',
    description VARCHAR(500) NULL,
    merchant_name VARCHAR(160) NULL,
    spending_category VARCHAR(40) NULL,
    failure_reason VARCHAR(500) NULL,
    occurred_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_transactions_reference (transaction_reference),
    UNIQUE KEY uk_transactions_idempotency (idempotency_key),
    KEY idx_transactions_source_date (source_account_id, occurred_at),
    KEY idx_transactions_destination_date (destination_account_id, occurred_at),
    KEY idx_transactions_status_date (status, occurred_at),
    CONSTRAINT chk_transactions_amount CHECK (amount > 0),
    CONSTRAINT fk_transactions_source FOREIGN KEY (source_account_id) REFERENCES accounts(id),
    CONSTRAINT fk_transactions_destination FOREIGN KEY (destination_account_id) REFERENCES accounts(id)
) ENGINE=InnoDB;

CREATE TABLE transaction_entries (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    transaction_id BIGINT UNSIGNED NOT NULL,
    account_id BIGINT UNSIGNED NOT NULL,
    entry_type ENUM('DEBIT', 'CREDIT') NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    balance_after DECIMAL(15,2) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_entries_transaction_account_type (transaction_id, account_id, entry_type),
    KEY idx_entries_account_created (account_id, created_at),
    CONSTRAINT chk_entries_amount CHECK (amount > 0),
    CONSTRAINT chk_entries_balance CHECK (balance_after >= 0),
    CONSTRAINT fk_entries_transaction FOREIGN KEY (transaction_id) REFERENCES transactions(id),
    CONSTRAINT fk_entries_account FOREIGN KEY (account_id) REFERENCES accounts(id)
) ENGINE=InnoDB;

CREATE TABLE fixed_deposits (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    fixed_deposit_number VARCHAR(32) NOT NULL,
    customer_id BIGINT UNSIGNED NOT NULL,
    funding_account_id BIGINT UNSIGNED NOT NULL,
    payout_account_id BIGINT UNSIGNED NOT NULL,
    opening_transaction_id BIGINT UNSIGNED NULL,
    principal_amount DECIMAL(15,2) NOT NULL,
    annual_interest_rate DECIMAL(6,3) NOT NULL,
    duration_months INT UNSIGNED NOT NULL,
    opened_on DATE NOT NULL,
    maturity_date DATE NOT NULL,
    estimated_maturity_amount DECIMAL(15,2) NOT NULL,
    status ENUM('ACTIVE', 'MATURED', 'PREMATURELY_CLOSED', 'CLOSED') NOT NULL DEFAULT 'ACTIVE',
    closed_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_fd_number (fixed_deposit_number),
    KEY idx_fd_customer_status (customer_id, status),
    KEY idx_fd_maturity_status (maturity_date, status),
    CONSTRAINT chk_fd_principal CHECK (principal_amount > 0),
    CONSTRAINT chk_fd_rate CHECK (annual_interest_rate >= 0),
    CONSTRAINT chk_fd_duration CHECK (duration_months > 0),
    CONSTRAINT fk_fd_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
    CONSTRAINT fk_fd_funding FOREIGN KEY (funding_account_id) REFERENCES accounts(id),
    CONSTRAINT fk_fd_payout FOREIGN KEY (payout_account_id) REFERENCES accounts(id),
    CONSTRAINT fk_fd_opening_tx FOREIGN KEY (opening_transaction_id) REFERENCES transactions(id)
) ENGINE=InnoDB;

CREATE TABLE reward_rules (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    category VARCHAR(40) NOT NULL,
    points_per_hundred INT UNSIGNED NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by_user_id BIGINT UNSIGNED NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_reward_rules_category (category),
    CONSTRAINT chk_reward_rate CHECK (points_per_hundred >= 0),
    CONSTRAINT fk_reward_rules_editor FOREIGN KEY (updated_by_user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE rewards_wallet (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    customer_id BIGINT UNSIGNED NOT NULL,
    available_points BIGINT NOT NULL DEFAULT 0,
    total_earned BIGINT NOT NULL DEFAULT 0,
    total_redeemed BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_wallet_customer (customer_id),
    CONSTRAINT chk_wallet_points CHECK (available_points >= 0 AND total_earned >= 0 AND total_redeemed >= 0),
    CONSTRAINT fk_wallet_customer FOREIGN KEY (customer_id) REFERENCES customers(id)
) ENGINE=InnoDB;

CREATE TABLE reward_history (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    wallet_id BIGINT UNSIGNED NOT NULL,
    transaction_id BIGINT UNSIGNED NULL,
    event_type ENUM('EARNED', 'REDEEMED', 'ADJUSTED') NOT NULL,
    points BIGINT NOT NULL,
    balance_after BIGINT NOT NULL,
    description VARCHAR(500) NULL,
    idempotency_key VARCHAR(100) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_reward_history_idempotency (idempotency_key),
    KEY idx_reward_history_wallet_date (wallet_id, created_at),
    CONSTRAINT chk_reward_history_balance CHECK (balance_after >= 0),
    CONSTRAINT fk_reward_history_wallet FOREIGN KEY (wallet_id) REFERENCES rewards_wallet(id),
    CONSTRAINT fk_reward_history_transaction FOREIGN KEY (transaction_id) REFERENCES transactions(id)
) ENGINE=InnoDB;

CREATE TABLE notifications (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    customer_id BIGINT UNSIGNED NOT NULL,
    notification_type VARCHAR(50) NOT NULL,
    title VARCHAR(160) NOT NULL,
    message VARCHAR(1000) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    read_at TIMESTAMP NULL,
    PRIMARY KEY (id),
    KEY idx_notifications_customer_read_date (customer_id, is_read, created_at),
    CONSTRAINT fk_notifications_customer FOREIGN KEY (customer_id) REFERENCES customers(id)
) ENGINE=InnoDB;

CREATE TABLE audit_logs (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    actor_user_id BIGINT UNSIGNED NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(80) NOT NULL,
    entity_id VARCHAR(80) NULL,
    details JSON NULL,
    ip_address VARCHAR(45) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_audit_actor_date (actor_user_id, created_at),
    KEY idx_audit_entity (entity_type, entity_id),
    CONSTRAINT fk_audit_actor FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE system_settings (
    setting_key VARCHAR(100) NOT NULL,
    setting_value VARCHAR(500) NOT NULL,
    description VARCHAR(500) NOT NULL,
    updated_by_user_id BIGINT UNSIGNED NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (setting_key),
    CONSTRAINT fk_settings_editor FOREIGN KEY (updated_by_user_id) REFERENCES users(id)
) ENGINE=InnoDB;
