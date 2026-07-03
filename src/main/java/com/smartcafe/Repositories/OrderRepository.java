package com.smartcafe.repository;

import com.smartcafe.db.Database;
import com.smartcafe.model.Order;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;

public class OrderRepository extends JdbcRepositorySupport {
    public OrderRepository(Database database) {
        super(database);
    }

    public Optional<Order> findById(String id) {
        return queryOne("""
                SELECT id, table_id, customer_id, status, subtotal, discount, total, special_requests,
                       paid, created_at, served_at, discount_type, coupon_used, points_credited, special_request_status
                FROM orders WHERE id = ?
                """, this::mapOrder, id);
    }

    public List<Order> findAll() {
        return query("""
                SELECT id, table_id, customer_id, status, subtotal, discount, total, special_requests,
                       paid, created_at, served_at, discount_type, coupon_used, points_credited, special_request_status
                FROM orders
                """, this::mapOrder);
    }

    public List<Order> findByCustomerIdOrderByCreatedAtDesc(String customerId) {
        return query("""
                SELECT id, table_id, customer_id, status, subtotal, discount, total, special_requests,
                       paid, created_at, served_at, discount_type, coupon_used, points_credited, special_request_status
                FROM orders WHERE customer_id = ? ORDER BY created_at DESC
                """, this::mapOrder, customerId);
    }

    public List<Order> findByTableIdAndPaidFalse(String tableId) {
        return query("""
                SELECT id, table_id, customer_id, status, subtotal, discount, total, special_requests,
                       paid, created_at, served_at, discount_type, coupon_used, points_credited, special_request_status
                FROM orders WHERE table_id = ? AND paid = 0
                """, this::mapOrder, tableId);
    }

    public void save(Order order) {
        int updated = update("""
                UPDATE orders SET table_id = ?, customer_id = ?, status = ?, subtotal = ?, discount = ?, total = ?,
                    special_requests = ?, paid = ?, created_at = ?, served_at = ?, discount_type = ?,
                    coupon_used = ?, points_credited = ?, special_request_status = ?
                WHERE id = ?
                """, order.getTableId(), order.getCustomerId(), order.getStatus(), order.getSubtotal(),
                order.getDiscount(), order.getTotal(), order.getSpecialRequests(), order.isPaid(),
                order.getCreatedAt(), order.getServedAt(), order.getDiscountType(), order.getCouponUsed(),
                order.isPointsCredited(), order.getSpecialRequestStatus(), order.getId());
        if (updated == 0) {
            update("""
                    INSERT INTO orders (id, table_id, customer_id, status, subtotal, discount, total, special_requests,
                        paid, created_at, served_at, discount_type, coupon_used, points_credited, special_request_status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, order.getId(), order.getTableId(), order.getCustomerId(), order.getStatus(),
                    order.getSubtotal(), order.getDiscount(), order.getTotal(), order.getSpecialRequests(),
                    order.isPaid(), order.getCreatedAt(), order.getServedAt(), order.getDiscountType(),
                    order.getCouponUsed(), order.isPointsCredited(), order.getSpecialRequestStatus());
        }
    }

    public void updateStatus(String id, String status) {
        update("UPDATE orders SET status = ? WHERE id = ?", status, id);
    }

    public void markPaid(String id) {
        update("UPDATE orders SET paid = 1 WHERE id = ?", id);
    }

    public void applyDiscount(String id, double discount, double total, String type) {
        update("UPDATE orders SET discount = ?, total = ?, discount_type = ? WHERE id = ?",
                discount, total, type, id);
    }

    private Order mapOrder(ResultSet rs) throws SQLException {
        Order order = new Order();
        order.setId(rs.getString("id"));
        order.setTableId(rs.getString("table_id"));
        order.setCustomerId(rs.getString("customer_id"));
        order.setStatus(rs.getString("status"));
        order.setSubtotal(rs.getDouble("subtotal"));
        order.setDiscount(rs.getDouble("discount"));
        order.setTotal(rs.getDouble("total"));
        order.setSpecialRequests(rs.getString("special_requests"));
        order.setPaid(rs.getBoolean("paid"));
        order.setCreatedAt(localDateTime(rs, "created_at"));
        order.setServedAt(localDateTime(rs, "served_at"));
        order.setDiscountType(rs.getString("discount_type"));
        order.setCouponUsed(rs.getString("coupon_used"));
        order.setPointsCredited(rs.getBoolean("points_credited"));
        order.setSpecialRequestStatus(rs.getString("special_request_status"));
        return order;
    }
}
