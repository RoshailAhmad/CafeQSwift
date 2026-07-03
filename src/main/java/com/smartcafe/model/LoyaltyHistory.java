package com.smartcafe.model;

import java.time.LocalDateTime;

public class LoyaltyHistory {

    private Long id;

    private String customerId;

    private String orderId;

    private int pointsEarned;

    private int newBalance;

    private LocalDateTime creditedAt = LocalDateTime.now();

    public LoyaltyHistory() {}

    public LoyaltyHistory(Long id, String customerId, String orderId,
                          int pointsEarned, int newBalance, LocalDateTime creditedAt) {
        this.id = id;
        this.customerId = customerId;
        this.orderId = orderId;
        this.pointsEarned = pointsEarned;
        this.newBalance = newBalance;
        this.creditedAt = creditedAt;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getCustomerId() { return customerId; }
    public void setCustomerId(String customerId) { this.customerId = customerId; }

    public String getOrderId() { return orderId; }
    public void setOrderId(String orderId) { this.orderId = orderId; }

    public int getPointsEarned() { return pointsEarned; }
    public void setPointsEarned(int pointsEarned) { this.pointsEarned = pointsEarned; }

    public int getNewBalance() { return newBalance; }
    public void setNewBalance(int newBalance) { this.newBalance = newBalance; }

    public LocalDateTime getCreditedAt() { return creditedAt; }
    public void setCreditedAt(LocalDateTime creditedAt) { this.creditedAt = creditedAt; }
}
