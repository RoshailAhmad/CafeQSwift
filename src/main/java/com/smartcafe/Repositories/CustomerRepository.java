package com.smartcafe.repository;

import com.smartcafe.db.Database;
import com.smartcafe.model.Customer;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;

public class CustomerRepository extends JdbcRepositorySupport {
    public CustomerRepository(Database database) {
        super(database);
    }

    public Optional<Customer> findById(String id) {
        return queryOne("SELECT id, name, email, password, loyalty_points, spending_limit, session_total FROM customers WHERE id = ?",
                this::mapCustomer, id);
    }

    public Optional<Customer> findByEmail(String email) {
        return queryOne("SELECT id, name, email, password, loyalty_points, spending_limit, session_total FROM customers WHERE email = ?",
                this::mapCustomer, email);
    }

    public long count() {
        return queryOne("SELECT COUNT(*) AS total FROM customers", rs -> rs.getLong("total")).orElse(0L);
    }

    public List<Customer> findAll() {
        return query("SELECT id, name, email, password, loyalty_points, spending_limit, session_total FROM customers", this::mapCustomer);
    }

    public void save(Customer customer) {
        int updated = update("""
                UPDATE customers SET name = ?, email = ?, password = ?, loyalty_points = ?, spending_limit = ?, session_total = ?
                WHERE id = ?
                """, customer.getName(), customer.getEmail(), customer.getPassword(), customer.getLoyaltyPoints(),
                customer.getSpendingLimit(), customer.getSessionTotal(), customer.getId());
        if (updated == 0) {
            update("""
                    INSERT INTO customers (id, name, email, password, loyalty_points, spending_limit, session_total)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    """, customer.getId(), customer.getName(), customer.getEmail(), customer.getPassword(),
                    customer.getLoyaltyPoints(), customer.getSpendingLimit(), customer.getSessionTotal());
        }
    }

    private Customer mapCustomer(ResultSet rs) throws SQLException {
        Customer customer = new Customer();
        customer.setId(rs.getString("id"));
        customer.setName(rs.getString("name"));
        customer.setEmail(rs.getString("email"));
        customer.setPassword(rs.getString("password"));
        customer.setLoyaltyPoints(rs.getInt("loyalty_points"));
        double spendingLimit = rs.getDouble("spending_limit");
        customer.setSpendingLimit(rs.wasNull() ? null : spendingLimit);
        customer.setSessionTotal(rs.getDouble("session_total"));
        return customer;
    }
}
