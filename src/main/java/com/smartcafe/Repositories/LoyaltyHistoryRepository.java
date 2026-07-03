package com.smartcafe.repository;

import com.smartcafe.db.Database;
import com.smartcafe.model.LoyaltyHistory;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Timestamp;
import java.util.List;

public class LoyaltyHistoryRepository extends JdbcRepositorySupport {
    public LoyaltyHistoryRepository(Database database) {
        super(database);
    }

    public List<LoyaltyHistory> findByCustomerIdOrderByCreditedAtDesc(String customerId) {
        return query("""
                SELECT id, customer_id, order_id, points_earned, new_balance, credited_at
                FROM loyalty_history WHERE customer_id = ? ORDER BY credited_at DESC
                """, this::mapHistory, customerId);
    }

    public int sumAllPoints() {
        return queryOne("SELECT COALESCE(SUM(points_earned), 0) AS points FROM loyalty_history",
                rs -> rs.getInt("points")).orElse(0);
    }

    public void save(LoyaltyHistory history) {
        try (Connection connection = database.getConnection();
             PreparedStatement statement = connection.prepareStatement("""
                     INSERT INTO loyalty_history (customer_id, order_id, points_earned, new_balance, credited_at)
                     VALUES (?, ?, ?, ?, ?)
                     """, Statement.RETURN_GENERATED_KEYS)) {
            statement.setString(1, history.getCustomerId());
            statement.setString(2, history.getOrderId());
            statement.setInt(3, history.getPointsEarned());
            statement.setInt(4, history.getNewBalance());
            statement.setTimestamp(5, Timestamp.valueOf(history.getCreditedAt()));
            statement.executeUpdate();
            try (ResultSet keys = statement.getGeneratedKeys()) {
                if (keys.next()) history.setId(keys.getLong(1));
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Database insert failed for loyalty history", e);
        }
    }

    private LoyaltyHistory mapHistory(ResultSet rs) throws SQLException {
        return new LoyaltyHistory(rs.getLong("id"), rs.getString("customer_id"), rs.getString("order_id"),
                rs.getInt("points_earned"), rs.getInt("new_balance"), localDateTime(rs, "credited_at"));
    }
}
