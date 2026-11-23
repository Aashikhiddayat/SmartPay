package com.smartbank.database;

import com.smartbank.config.AppConfig;
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import javax.sql.DataSource;

/** Owns the JDBC connection pool. Repositories receive this as a DataSource. */
public final class DatabaseConnection implements AutoCloseable {
    private final HikariDataSource dataSource;

    public DatabaseConnection(AppConfig config) {
        HikariConfig pool = new HikariConfig();
        pool.setJdbcUrl(config.databaseUrl());
        pool.setUsername(config.databaseUsername());
        pool.setPassword(config.databasePassword());
        pool.setMaximumPoolSize(10);
        pool.setMinimumIdle(2);
        pool.setPoolName("SmartBankPool");
        this.dataSource = new HikariDataSource(pool);
    }

    public DataSource dataSource() { return dataSource; }
    @Override public void close() { dataSource.close(); }
}
