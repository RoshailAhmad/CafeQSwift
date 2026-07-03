package com.smartcafe.model;


public class TableFloor {

    private String id;

    private String status = "Available";

    private String assignedWaiter;

    public TableFloor() {}

    public TableFloor(String id, String status, String assignedWaiter) {
        this.id = id;
        this.status = status;
        this.assignedWaiter = assignedWaiter;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getAssignedWaiter() { return assignedWaiter; }
    public void setAssignedWaiter(String assignedWaiter) { this.assignedWaiter = assignedWaiter; }
}
