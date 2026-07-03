package com.smartcafe.repository;

import com.smartcafe.db.Database;
import com.smartcafe.model.OrderItem;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;

public class OrderItemRepository extends JdbcRepositorySupport {
    public OrderItemRepository(Database database) {
        super(database);
    }

    public List<OrderItem> findByOrderId(String orderId) {
        return query("SELECT id, order_id, menu_item_id, name, qty, price, special_note FROM order_items WHERE order_id = ?",
                this::mapOrderItem, orderId);
    }

    public void save(OrderItem item) {
        if (item.getId() != null) {
            int updated = update("""
                    UPDATE order_items SET order_id = ?, menu_item_id = ?, name = ?, qty = ?, price = ?, special_note = ?
                    WHERE id = ?
                    """, item.getOrderId(), item.getMenuItemId(), item.getName(), item.getQty(),
                    item.getPrice(), item.getSpecialNote(), item.getId());
            if (updated > 0) return;
        }

        try (Connection connection = database.getConnection();
             PreparedStatement statement = connection.prepareStatement("""
                     INSERT INTO order_items (order_id, menu_item_id, name, qty, price, special_note)
                     VALUES (?, ?, ?, ?, ?, ?)
                     """, Statement.RETURN_GENERATED_KEYS)) {
            statement.setString(1, item.getOrderId());
            statement.setString(2, item.getMenuItemId());
            statement.setString(3, item.getName());
            statement.setInt(4, item.getQty());
            statement.setDouble(5, item.getPrice());
            statement.setString(6, item.getSpecialNote());
            statement.executeUpdate();
            try (ResultSet keys = statement.getGeneratedKeys()) {
                if (keys.next()) item.setId(keys.getLong(1));
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Database insert failed for order item", e);
        }
    }

    private OrderItem mapOrderItem(ResultSet rs) throws SQLException {
        OrderItem item = new OrderItem();
        item.setId(rs.getLong("id"));
        item.setOrderId(rs.getString("order_id"));
        item.setMenuItemId(rs.getString("menu_item_id"));
        item.setName(rs.getString("name"));
        item.setQty(rs.getInt("qty"));
        item.setPrice(rs.getDouble("price"));
        item.setSpecialNote(rs.getString("special_note"));
        return item;
    }
}
