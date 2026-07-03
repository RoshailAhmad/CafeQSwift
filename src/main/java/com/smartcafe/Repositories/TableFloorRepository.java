package com.smartcafe.repository;

import com.smartcafe.db.Database;
import com.smartcafe.model.TableFloor;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;

public class TableFloorRepository extends JdbcRepositorySupport {
    public TableFloorRepository(Database database) {
        super(database);
    }

    public Optional<TableFloor> findById(String id) {
        return queryOne("SELECT id, status, assigned_waiter FROM tables_floor WHERE id = ?",
                this::mapTable, id);
    }

    public List<TableFloor> findAll() {
        return query("SELECT id, status, assigned_waiter FROM tables_floor", this::mapTable);
    }

    public void save(TableFloor table) {
        int updated = update("UPDATE tables_floor SET status = ?, assigned_waiter = ? WHERE id = ?",
                table.getStatus(), table.getAssignedWaiter(), table.getId());
        if (updated == 0) {
            update("INSERT INTO tables_floor (id, status, assigned_waiter) VALUES (?, ?, ?)",
                    table.getId(), table.getStatus(), table.getAssignedWaiter());
        }
    }

    public void updateStatus(String id, String status) {
        update("UPDATE tables_floor SET status = ? WHERE id = ?", status, id);
    }

    private TableFloor mapTable(ResultSet rs) throws SQLException {
        return new TableFloor(rs.getString("id"), rs.getString("status"), rs.getString("assigned_waiter"));
    }
}
