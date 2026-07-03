package com.smartcafe.model;


public class MenuItem {

    private String id;

    private String name;

    private double price;

    private String category;

    private boolean available = true;

    private String allergens;

    public MenuItem() {}

    public MenuItem(String id, String name, double price, String category,
                    boolean available, String allergens) {
        this.id = id;
        this.name = name;
        this.price = price;
        this.category = category;
        this.available = available;
        this.allergens = allergens;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public double getPrice() { return price; }
    public void setPrice(double price) { this.price = price; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public boolean isAvailable() { return available; }
    public void setAvailable(boolean available) { this.available = available; }

    public String getAllergens() { return allergens; }
    public void setAllergens(String allergens) { this.allergens = allergens; }
}
