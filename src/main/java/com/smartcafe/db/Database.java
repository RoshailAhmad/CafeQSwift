package com.smartcafe.db;

import com.smartcafe.config.AppConfig;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;

public class Database {
    private final String url;
    private final String username;
    private final String password;

    public Database(AppConfig config) {
        this.url = config.get("app.datasource.url",
                "jdbc:sqlserver://localhost\\SQLEXPRESS;databaseName=smartcafe;trustServerCertificate=true;");
        this.username = config.get("app.datasource.username", "sa");
        this.password = config.get("app.datasource.password", "");
        try {
            Class.forName(config.get("app.datasource.driver-class-name",
                    "com.microsoft.sqlserver.jdbc.SQLServerDriver"));
        } catch (ClassNotFoundException e) {
            throw new IllegalStateException("SQL Server JDBC driver not found", e);
        }
    }

    public Connection getConnection() throws SQLException {
        return DriverManager.getConnection(url, username, password);
    }
}
