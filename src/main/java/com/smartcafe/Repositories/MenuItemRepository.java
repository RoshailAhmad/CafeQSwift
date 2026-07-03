package com.smartcafe.repository;

import com.smartcafe.db.Database;
import com.smartcafe.model.MenuItem;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;

public class MenuItemRepository extends JdbcRepositorySupport {
    public MenuItemRepository(Database database) {
        super(database);
    }

    public Optional<MenuItem> findById(String id) {
        return queryOne("SELECT id, name, price, category, available, allergens FROM menu_items WHERE id = ?",
                this::mapMenuItem, id);
    }

    public List<MenuItem> findAll() {
        return query("SELECT id, name, price, category, available, allergens FROM menu_items", this::mapMenuItem);
    }

    public List<MenuItem> findByAvailableTrue() {
        return query("SELECT id, name, price, category, available, allergens FROM menu_items WHERE available = 1",
                this::mapMenuItem);
    }

    public void save(MenuItem item) {
        int updated = update("UPDATE menu_items SET name = ?, price = ?, category = ?, available = ?, allergens = ? WHERE id = ?",
                item.getName(), item.getPrice(), item.getCategory(), item.isAvailable(), item.getAllergens(), item.getId());
        if (updated == 0) {
            update("INSERT INTO menu_items (id, name, price, category, available, allergens) VALUES (?, ?, ?, ?, ?, ?)",
                    item.getId(), item.getName(), item.getPrice(), item.getCategory(), item.isAvailable(), item.getAllergens());
        }
    }

    private MenuItem mapMenuItem(ResultSet rs) throws SQLException {
        return new MenuItem(rs.getString("id"), rs.getString("name"), rs.getDouble("price"),
                rs.getString("category"), rs.getBoolean("available"), rs.getString("allergens"));
    }
}
