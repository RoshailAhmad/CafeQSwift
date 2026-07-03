package com.smartcafe.model;


public class Customer {

    private String id;

    private String name;

    private String email;

    private String password;

    private int loyaltyPoints = 0;

    private Double spendingLimit;

    private double sessionTotal = 0;

    public Customer() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }

    public int getLoyaltyPoints() { return loyaltyPoints; }
    public void setLoyaltyPoints(int loyaltyPoints) { this.loyaltyPoints = loyaltyPoints; }

    public Double getSpendingLimit() { return spendingLimit; }
    public void setSpendingLimit(Double spendingLimit) { this.spendingLimit = spendingLimit; }

    public double getSessionTotal() { return sessionTotal; }
    public void setSessionTotal(double sessionTotal) { this.sessionTotal = sessionTotal; }
}
