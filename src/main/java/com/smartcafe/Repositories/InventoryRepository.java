package com.smartcafe.repository;

import com.smartcafe.db.Database;
import com.smartcafe.model.Inventory;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;

public class InventoryRepository extends JdbcRepositorySupport {
    public InventoryRepository(Database database) {
        super(database);
    }

    public Optional<Inventory> findById(String itemId) {
        return queryOne("SELECT item_id, name, stock, threshold FROM inventory WHERE item_id = ?",
                this::mapInventory, itemId);
    }

    public boolean existsById(String itemId) {
        return findById(itemId).isPresent();
    }

    public List<Inventory> findAll() {
        return query("SELECT item_id, name, stock, threshold FROM inventory", this::mapInventory);
    }

    public void save(Inventory inventory) {
        int updated = update("UPDATE inventory SET name = ?, stock = ?, threshold = ? WHERE item_id = ?",
                inventory.getName(), inventory.getStock(), inventory.getThreshold(), inventory.getItemId());
        if (updated == 0) {
            update("INSERT INTO inventory (item_id, name, stock, threshold) VALUES (?, ?, ?, ?)",
                    inventory.getItemId(), inventory.getName(), inventory.getStock(), inventory.getThreshold());
        }
    }

    public void decrementStock(String itemId, int qty) {
        update("UPDATE inventory SET stock = stock - ? WHERE item_id = ?", qty, itemId);
    }

    public void updateStock(String itemId, int stock) {
        update("UPDATE inventory SET stock = ? WHERE item_id = ?", stock, itemId);
    }

    private Inventory mapInventory(ResultSet rs) throws SQLException {
        return new Inventory(rs.getString("item_id"), rs.getString("name"),
                rs.getInt("stock"), rs.getInt("threshold"));
    }
}
