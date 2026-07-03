package com.smartcafe.repository;

import com.smartcafe.db.Database;
import com.smartcafe.model.Campaign;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;

public class CampaignRepository extends JdbcRepositorySupport {
    public CampaignRepository(Database database) {
        super(database);
    }

    public Optional<Campaign> findByCouponCodeAndStatus(String couponCode, String status) {
        return queryOne("""
                SELECT id, name, discount_type, discount_value, coupon_code, start_date, end_date, status
                FROM campaigns WHERE coupon_code = ? AND status = ?
                """, this::mapCampaign, couponCode, status);
    }

    public Optional<Campaign> findById(String id) {
        return queryOne("""
                SELECT id, name, discount_type, discount_value, coupon_code, start_date, end_date, status
                FROM campaigns WHERE id = ?
                """, this::mapCampaign, id);
    }

    public boolean existsByCouponCode(String couponCode) {
        return queryOne("SELECT id, name, discount_type, discount_value, coupon_code, start_date, end_date, status FROM campaigns WHERE coupon_code = ?",
                this::mapCampaign, couponCode).isPresent();
    }

    public List<Campaign> findAll() {
        return query("SELECT id, name, discount_type, discount_value, coupon_code, start_date, end_date, status FROM campaigns",
                this::mapCampaign);
    }

    public void updateStatus(String id, String status) {
        update("UPDATE campaigns SET status = ? WHERE id = ?", status, id);
    }

    public void save(Campaign campaign) {
        int updated = update("""
                UPDATE campaigns SET name = ?, discount_type = ?, discount_value = ?, coupon_code = ?, start_date = ?, end_date = ?, status = ?
                WHERE id = ?
                """, campaign.getName(), campaign.getDiscountType(), campaign.getDiscountValue(),
                campaign.getCouponCode(), campaign.getStartDate(), campaign.getEndDate(), campaign.getStatus(), campaign.getId());
        if (updated == 0) {
            update("""
                    INSERT INTO campaigns (id, name, discount_type, discount_value, coupon_code, start_date, end_date, status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """, campaign.getId(), campaign.getName(), campaign.getDiscountType(), campaign.getDiscountValue(),
                    campaign.getCouponCode(), campaign.getStartDate(), campaign.getEndDate(), campaign.getStatus());
        }
    }

    private Campaign mapCampaign(ResultSet rs) throws SQLException {
        return new Campaign(rs.getString("id"), rs.getString("name"), rs.getString("discount_type"),
                rs.getDouble("discount_value"), rs.getString("coupon_code"), localDate(rs, "start_date"),
                localDate(rs, "end_date"), rs.getString("status"));
    }
}
