package com.smartcafe.model;


public class Inventory {

    private String itemId;

    private String name;

    private int stock;

    private int threshold;

    public Inventory() {}

    public Inventory(String itemId, String name, int stock, int threshold) {
        this.itemId = itemId;
        this.name = name;
        this.stock = stock;
        this.threshold = threshold;
    }

    public String getItemId() { return itemId; }
    public void setItemId(String itemId) { this.itemId = itemId; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public int getStock() { return stock; }
    public void setStock(int stock) { this.stock = stock; }

    public int getThreshold() { return threshold; }
    public void setThreshold(int threshold) { this.threshold = threshold; }
}
