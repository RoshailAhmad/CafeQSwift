package com.smartcafe.model;

import java.time.LocalDateTime;
import java.util.List;

public class Order {

    private String id;

    private String tableId;

    private String customerId;

    private String status = "Pending";

    private double subtotal;

    private double discount = 0;

    private double total;

    private String specialRequests;

    private boolean paid = false;

    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime servedAt;

    private String discountType;

    private String couponUsed;

    private boolean pointsCredited = false;

    private String specialRequestStatus;

    private List<OrderItem> items;

    public Order() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getTableId() { return tableId; }
    public void setTableId(String tableId) { this.tableId = tableId; }

    public String getCustomerId() { return customerId; }
    public void setCustomerId(String customerId) { this.customerId = customerId; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public double getSubtotal() { return subtotal; }
    public void setSubtotal(double subtotal) { this.subtotal = subtotal; }

    public double getDiscount() { return discount; }
    public void setDiscount(double discount) { this.discount = discount; }

    public double getTotal() { return total; }
    public void setTotal(double total) { this.total = total; }

    public String getSpecialRequests() { return specialRequests; }
    public void setSpecialRequests(String specialRequests) { this.specialRequests = specialRequests; }

    public boolean isPaid() { return paid; }
    public void setPaid(boolean paid) { this.paid = paid; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getServedAt() { return servedAt; }
    public void setServedAt(LocalDateTime servedAt) { this.servedAt = servedAt; }

    public String getDiscountType() { return discountType; }
    public void setDiscountType(String discountType) { this.discountType = discountType; }

    public String getCouponUsed() { return couponUsed; }
    public void setCouponUsed(String couponUsed) { this.couponUsed = couponUsed; }

    public boolean isPointsCredited() { return pointsCredited; }
    public void setPointsCredited(boolean pointsCredited) { this.pointsCredited = pointsCredited; }

    public String getSpecialRequestStatus() { return specialRequestStatus; }
    public void setSpecialRequestStatus(String s) { this.specialRequestStatus = s; }

    public List<OrderItem> getItems() { return items; }
    public void setItems(List<OrderItem> items) { this.items = items; }
}
