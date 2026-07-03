package com.smartcafe.repository;

import com.smartcafe.db.Database;
import com.smartcafe.model.Waiter;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;

public class WaiterRepository extends JdbcRepositorySupport {
    public WaiterRepository(Database database) {
        super(database);
    }

    public Optional<Waiter> findById(String id) {
        return queryOne("SELECT id, name, email, password FROM waiters WHERE id = ?", this::mapWaiter, id);
    }

    public Optional<Waiter> findByTableId(String tableId) {
        return queryOne("""
                SELECT w.id, w.name, w.email, w.password
                FROM waiters w
                JOIN tables_floor t ON w.id = t.assigned_waiter
                WHERE t.id = ?
                """, this::mapWaiter, tableId);
    }

    public List<Waiter> findAll() {
        return query("SELECT id, name, email, password FROM waiters", this::mapWaiter);
    }

    private Waiter mapWaiter(ResultSet rs) throws SQLException {
        return new Waiter(rs.getString("id"), rs.getString("name"),
                rs.getString("email"), rs.getString("password"));
    }
}
