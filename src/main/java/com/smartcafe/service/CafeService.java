package com.smartcafe.service;

import com.smartcafe.model.*;
import com.smartcafe.repository.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

public class CafeService {

    private final UserRepository userRepo;
    private final CustomerRepository customerRepo;
    private final MenuItemRepository menuRepo;
    private final OrderRepository orderRepo;
    private final OrderItemRepository orderItemRepo;
    private final TableFloorRepository tableRepo;
    private final InventoryRepository inventoryRepo;
    private final CampaignRepository campaignRepo;
    private final WaiterRepository waiterRepo;
    private final LoyaltyHistoryRepository loyaltyHistRepo;

    public CafeService(UserRepository userRepo,
                       CustomerRepository customerRepo,
                       MenuItemRepository menuRepo,
                       OrderRepository orderRepo,
                       OrderItemRepository orderItemRepo,
                       TableFloorRepository tableRepo,
                       InventoryRepository inventoryRepo,
                       CampaignRepository campaignRepo,
                       WaiterRepository waiterRepo,
                       LoyaltyHistoryRepository loyaltyHistRepo) {
        this.userRepo = userRepo;
        this.customerRepo = customerRepo;
        this.menuRepo = menuRepo;
        this.orderRepo = orderRepo;
        this.orderItemRepo = orderItemRepo;
        this.tableRepo = tableRepo;
        this.inventoryRepo = inventoryRepo;
        this.campaignRepo = campaignRepo;
        this.waiterRepo = waiterRepo;
        this.loyaltyHistRepo = loyaltyHistRepo;
    }

    // In-memory notification store
    private final Map<String, List<Map<String, Object>>> waiterNotifications = new HashMap<>();

    private static final int EARN_RATE       = 1;  // 1 point per 10 Rs
    private static final int MIN_POINTS      = 50; // min points to redeem
    private static final int POINT_VALUE_PKR = 1;  // 1 point = Rs. 1

    // ════════════════════════════════════════════════════════════
    // AUTH
    // ════════════════════════════════════════════════════════════

    public Map<String, Object> login(String email, String password) {
        Optional<User> user = userRepo.findByEmailAndPassword(email, password);
        if (user.isEmpty())
            return error("Invalid email or password");
        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("id",    user.get().getId());
        res.put("name",  user.get().getName());
        res.put("email", user.get().getEmail());
        res.put("role",  user.get().getRole());
        return res;
    }

    public Map<String, Object> signup(String email, String username, String password, String role) {
        if (userRepo.existsByEmail(email))
            return error("Email already registered");

        String id = role.charAt(0) + String.valueOf(System.currentTimeMillis()).substring(8);

        User user = new User(id, username, email, password, role);
        userRepo.save(user);

        if ("customer".equals(role)) {
            Customer c = new Customer();
            c.setId(id); c.setName(username);
            c.setEmail(email); c.setPassword(password);
            customerRepo.save(c);
        }

        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("id", id); res.put("name", username);
        res.put("email", email); res.put("role", role);
        return res;
    }

    // ════════════════════════════════════════════════════════════
    // UC-01  Place Order via QR Code
    // ════════════════════════════════════════════════════════════

    public Map<String, Object> scanQRAndLoadMenu(String tableId) {
        Optional<TableFloor> table = tableRepo.findById(tableId);
        if (table.isEmpty()) return error("Table " + tableId + " not found");
        List<MenuItem> menu = menuRepo.findByAvailableTrue();
        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("table", table.get());
        res.put("menu", menu);
        return res;
    }

    public void ensureDefaultTables(int count) {
        String defaultWaiter = waiterRepo.findAll().stream()
                .findFirst()
                .map(Waiter::getId)
                .orElse(null);
        for (int i = 1; i <= count; i++) {
            String tableId = "T" + i;
            if (tableRepo.findById(tableId).isEmpty()) {
                tableRepo.save(new TableFloor(tableId, "Available", defaultWaiter));
            }
        }
    }

    public Map<String, Object> placeOrder(String tableId, String customerId,
                                          List<Map<String, Object>> rawItems,
                                          String specialRequests) {
        Optional<TableFloor> tableOpt = tableRepo.findById(tableId);
        if (tableOpt.isEmpty()) return error("Invalid table");

        Optional<Customer> customerOpt = customerRepo.findById(customerId);
        if (customerOpt.isEmpty()) return error("Customer not found");

        List<OrderItem> items = new ArrayList<>();
        double subtotal = 0;

        for (Map<String, Object> ri : rawItems) {
            String menuItemId = (String) ri.get("menuItemId");
            int qty = Integer.parseInt(ri.get("qty").toString());
            String specialNote = (String) ri.getOrDefault("specialNote", "");

            Optional<MenuItem> menuItemOpt = menuRepo.findById(menuItemId);
            if (menuItemOpt.isEmpty() || !menuItemOpt.get().isAvailable())
                return error("Item " + menuItemId + " is unavailable");

            Optional<Inventory> inv = inventoryRepo.findById(menuItemId);
            if (inv.isPresent() && inv.get().getStock() < qty)
                return error("Insufficient stock for " + menuItemOpt.get().getName());

            MenuItem menuItem = menuItemOpt.get();
            OrderItem item = new OrderItem();
            item.setMenuItemId(menuItemId);
            item.setName(menuItem.getName());
            item.setQty(qty);
            item.setPrice(menuItem.getPrice());
            item.setSpecialNote(specialNote);
            items.add(item);
            subtotal += menuItem.getPrice() * qty;
        }

        String orderId = generateOrderId();
        Order order = new Order();
        order.setId(orderId);
        order.setTableId(tableId);
        order.setCustomerId(customerId);
        order.setSubtotal(subtotal);
        order.setTotal(subtotal);
        order.setSpecialRequests(specialRequests);
        order.setStatus("Pending");
        order.setCreatedAt(LocalDateTime.now());
        orderRepo.save(order);

        for (OrderItem item : items) {
            item.setOrderId(orderId);
            orderItemRepo.save(item);
            inventoryRepo.decrementStock(item.getMenuItemId(), item.getQty());
        }

        tableRepo.updateStatus(tableId, "Occupied");

        // Notify ALL waiters assigned to this table
        Optional<Waiter> waiter = waiterRepo.findByTableId(tableId);
        String waiterName = "Staff";
        if (waiter.isPresent()) {
            waiterName = waiter.get().getName();
            Map<String, Object> notif = new HashMap<>();
            notif.put("type", "NEW_ORDER");
            notif.put("orderId", orderId);
            notif.put("tableId", tableId);
            // Convert items to serializable maps for notification
            List<Map<String, Object>> itemMaps = new ArrayList<>();
            for (OrderItem i : items) {
                Map<String, Object> im = new HashMap<>();
                im.put("name", i.getName());
                im.put("qty", i.getQty());
                im.put("specialNote", i.getSpecialNote() != null ? i.getSpecialNote() : "");
                itemMaps.add(im);
            }
            notif.put("items", itemMaps);
            notif.put("specialRequests", specialRequests != null ? specialRequests : "");
            notif.put("receivedAt", LocalDateTime.now().toString());
            notif.put("acknowledged", false);
            waiterNotifications
                    .computeIfAbsent(waiter.get().getId(), k -> new ArrayList<>())
                    .add(notif);
        }

        order.setItems(items);
        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("order", order);
        res.put("waiterNotified", waiterName);
        return res;
    }

    // ════════════════════════════════════════════════════════════
    // UC-02  Track Order Status
    // ════════════════════════════════════════════════════════════

    public Map<String, Object> trackOrder(String orderId) {
        Optional<Order> orderOpt = orderRepo.findById(orderId);
        if (orderOpt.isEmpty()) return error("Order not found");

        Order order = orderOpt.get();
        List<OrderItem> items = orderItemRepo.findByOrderId(orderId);
        order.setItems(items);

        List<String> stages = List.of("Pending","Acknowledged","Preparing","Ready","Served");
        int cur = stages.indexOf(order.getStatus());

        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("orderId", order.getId());
        res.put("tableId", order.getTableId());
        res.put("status",  order.getStatus());
        res.put("currentStageIndex", cur);
        res.put("stages", stages);
        res.put("items",  items);
        res.put("createdAt", order.getCreatedAt());
        return res;
    }

    // ════════════════════════════════════════════════════════════
    // UC-03  Earn Loyalty Points
    // FIX: was using integer division which gave 0 for orders < 100
    // ════════════════════════════════════════════════════════════

    public Map<String, Object> markOrderPaid(String orderId) {
        Optional<Order> orderOpt = orderRepo.findById(orderId);
        if (orderOpt.isEmpty()) return error("Order not found");
        if (orderOpt.get().isPaid()) return error("Order already paid");

        orderRepo.markPaid(orderId);

        Order order = orderOpt.get();
        customerRepo.findById(order.getCustomerId()).ifPresent(c -> {
            c.setSessionTotal(c.getSessionTotal() + order.getTotal());
            customerRepo.save(c);
        });

        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("order", orderRepo.findById(orderId).get());
        return res;
    }

    public Map<String, Object> earnLoyaltyPoints(String orderId) {
        Optional<Order> orderOpt = orderRepo.findById(orderId);
        if (orderOpt.isEmpty()) return error("Order not found");
        Order order = orderOpt.get();
        if (!order.isPaid()) return error("Payment must be completed first");
        if (order.isPointsCredited()) return error("Points already credited");

        Optional<Customer> customerOpt = customerRepo.findById(order.getCustomerId());
        if (customerOpt.isEmpty()) return error("Customer not found");

        Customer customer = customerOpt.get();

        // FIX: Use Math.round and cast to int AFTER division to avoid 0 points
        // Every Rs. 10 spent = 1 point (minimum 1 point per order)
        int pointsEarned = Math.max(1, (int) Math.floor(order.getTotal() / 10.0) * EARN_RATE);

        int newBalance = customer.getLoyaltyPoints() + pointsEarned;
        customer.setLoyaltyPoints(newBalance);
        customerRepo.save(customer);

        order.setPointsCredited(true);
        orderRepo.save(order);

        LoyaltyHistory hist = new LoyaltyHistory();
        hist.setCustomerId(customer.getId());
        hist.setOrderId(orderId);
        hist.setPointsEarned(pointsEarned);
        hist.setNewBalance(newBalance);
        hist.setCreditedAt(LocalDateTime.now());
        loyaltyHistRepo.save(hist);

        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("pointsEarned", pointsEarned);
        res.put("newBalance", newBalance);
        return res;
    }

    // ════════════════════════════════════════════════════════════
    // UC-04  Redeem Points / Apply Coupon
    // ════════════════════════════════════════════════════════════

    public Map<String, Object> applyDiscount(String orderId, String couponCode, boolean redeemPoints) {
        Optional<Order> orderOpt = orderRepo.findById(orderId);
        if (orderOpt.isEmpty()) return error("Order not found");
        Order order = orderOpt.get();
        if (order.isPaid()) return error("Order already paid");
        if (order.getDiscountType() != null) return error("Discount already applied");

        if (couponCode != null && !couponCode.isEmpty()) {
            Optional<Campaign> campOpt = campaignRepo.findByCouponCodeAndStatus(couponCode, "Active");
            if (campOpt.isEmpty()) return error("Invalid or expired coupon code");
            Campaign camp = campOpt.get();
            if (LocalDate.now().isAfter(camp.getEndDate())) return error("Coupon has expired");

            double discount = camp.getDiscountType().equals("percentage")
                    ? order.getSubtotal() * camp.getDiscountValue() / 100
                    : camp.getDiscountValue();
            double newTotal = Math.max(0, order.getSubtotal() - discount);
            orderRepo.applyDiscount(orderId, discount, newTotal, "coupon");

            Map<String, Object> res = new HashMap<>();
            res.put("success", true);
            res.put("discountAmount", discount);
            res.put("newTotal", newTotal);
            res.put("message", "Coupon applied! You saved Rs. " + (int)discount);
            return res;
        }

        if (redeemPoints) {
            Optional<Customer> custOpt = customerRepo.findById(order.getCustomerId());
            if (custOpt.isEmpty()) return error("Customer not found");
            Customer customer = custOpt.get();
            if (customer.getLoyaltyPoints() < MIN_POINTS)
                return error("Need at least " + MIN_POINTS + " points. You have " + customer.getLoyaltyPoints());

            int pointsToRedeem = Math.min(customer.getLoyaltyPoints(), (int)order.getSubtotal());
            double discount = pointsToRedeem * POINT_VALUE_PKR;
            double newTotal = Math.max(0, order.getSubtotal() - discount);

            customer.setLoyaltyPoints(customer.getLoyaltyPoints() - pointsToRedeem);
            customerRepo.save(customer);
            orderRepo.applyDiscount(orderId, discount, newTotal, "points");

            Map<String, Object> res = new HashMap<>();
            res.put("success", true);
            res.put("pointsUsed", pointsToRedeem);
            res.put("discountAmount", discount);
            res.put("newTotal", newTotal);
            res.put("remainingPoints", customer.getLoyaltyPoints());
            res.put("message", "Points redeemed! You saved Rs. " + (int)discount);
            return res;
        }

        return error("Provide coupon code or request points redemption");
    }

    // ════════════════════════════════════════════════════════════
    // UC-05  Set & Monitor Spending Limit
    // ════════════════════════════════════════════════════════════

    public Map<String, Object> setSpendingLimit(String customerId, double limit) {
        Optional<Customer> custOpt = customerRepo.findById(customerId);
        if (custOpt.isEmpty()) return error("Customer not found");
        if (limit <= 0) return error("Limit must be positive");

        Customer c = custOpt.get();
        c.setSpendingLimit(limit);
        c.setSessionTotal(0);
        customerRepo.save(c);

        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("message", "Spending limit set to Rs. " + (int)limit);
        return res;
    }

    public Map<String, Object> checkSpendingLimit(String customerId) {
        Optional<Customer> custOpt = customerRepo.findById(customerId);
        if (custOpt.isEmpty()) return error("Customer not found");
        Customer c = custOpt.get();

        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("sessionTotal", c.getSessionTotal());
        res.put("limit", c.getSpendingLimit());

        if (c.getSpendingLimit() != null && c.getSpendingLimit() > 0) {
            double pct = (c.getSessionTotal() / c.getSpendingLimit()) * 100;
            if (pct >= 100) {
                res.put("alert", Map.of(
                        "level", "EXCEEDED",
                        "message", "⛔ Limit EXCEEDED! Spent Rs. " + (int)c.getSessionTotal() + " of Rs. " + (int)(double)c.getSpendingLimit()
                ));
            } else if (pct >= 80) {
                res.put("alert", Map.of(
                        "level", "WARNING",
                        "message", "⚠️ Approaching limit: Rs. " + (int)c.getSessionTotal() + " of Rs. " + (int)(double)c.getSpendingLimit()
                ));
            }
        }
        return res;
    }

    // ════════════════════════════════════════════════════════════
    // UC-06  Receive Order Notifications (Waiter)
    // ════════════════════════════════════════════════════════════

    public Map<String, Object> getWaiterNotifications(String waiterId) {
        List<Map<String, Object>> notifs = waiterNotifications.getOrDefault(waiterId, new ArrayList<>());
        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("notifications", notifs);
        return res;
    }

    public Map<String, Object> acknowledgeOrder(String waiterId, String orderId) {
        List<Map<String, Object>> notifs = waiterNotifications.get(waiterId);
        if (notifs == null) return error("No notifications found");

        notifs.stream()
                .filter(n -> orderId.equals(n.get("orderId")))
                .findFirst()
                .ifPresent(n -> {
                    n.put("acknowledged", true);
                    n.put("acknowledgedAt", LocalDateTime.now().toString());
                });

        orderRepo.updateStatus(orderId, "Acknowledged");
        return Map.of("success", true, "message", "Order " + orderId + " acknowledged");
    }

    // ════════════════════════════════════════════════════════════
    // UC-07  Manage Table Status (Waiter)
    // ════════════════════════════════════════════════════════════

    private static final Map<String, List<String>> VALID_TRANSITIONS = Map.of(
            "Available",       List.of("Occupied"),
            "Occupied",        List.of("Served", "Pending Payment"),
            "Served",          List.of("Pending Payment"),
            "Pending Payment", List.of("Available")
    );

    public Map<String, Object> updateTableStatus(String waiterId, String tableId, String newStatus) {
        Optional<TableFloor> tableOpt = tableRepo.findById(tableId);
        if (tableOpt.isEmpty()) return error("Table not found");

        TableFloor table = tableOpt.get();
        if (!waiterId.equals(table.getAssignedWaiter()))
            return error("This table is not assigned to you");

        List<String> allowed = VALID_TRANSITIONS.get(table.getStatus());
        if (allowed == null || !allowed.contains(newStatus))
            return error("Invalid transition: " + table.getStatus() + " → " + newStatus);

        tableRepo.updateStatus(tableId, newStatus);

        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("tableId", tableId);
        res.put("previousStatus", table.getStatus());
        res.put("newStatus", newStatus);
        return res;
    }

    public Map<String, Object> getAllTableStatuses() {
        List<TableFloor> tables = tableRepo.findAll();
        List<Map<String, Object>> result = new ArrayList<>();
        for (TableFloor t : tables) {
            Map<String, Object> m = new HashMap<>();
            m.put("id", t.getId());
            m.put("status", t.getStatus());
            Optional<Waiter> w = waiterRepo.findById(t.getAssignedWaiter());
            m.put("assignedWaiter", w.map(Waiter::getName).orElse(t.getAssignedWaiter()));
            result.add(m);
        }
        return Map.of("success", true, "tables", result);
    }

    // ════════════════════════════════════════════════════════════
    // UC-08  Handle Special Requests (Waiter)
    // ════════════════════════════════════════════════════════════

    public Map<String, Object> getOrdersWithSpecialRequests(String waiterId) {
        Optional<Waiter> waiterOpt = waiterRepo.findById(waiterId);
        if (waiterOpt.isEmpty()) return error("Waiter not found");

        List<TableFloor> myTables = tableRepo.findAll().stream()
                .filter(t -> waiterId.equals(t.getAssignedWaiter()))
                .toList();

        List<Order> orders = new ArrayList<>();
        for (TableFloor t : myTables) {
            List<Order> tableOrders = orderRepo.findByTableIdAndPaidFalse(t.getId());
            for (Order o : tableOrders) {
                List<OrderItem> items = orderItemRepo.findByOrderId(o.getId());
                o.setItems(items);
                boolean hasSpecial = (o.getSpecialRequests() != null && !o.getSpecialRequests().isEmpty())
                        || items.stream().anyMatch(i -> i.getSpecialNote() != null && !i.getSpecialNote().isEmpty());
                if (hasSpecial) orders.add(o);
            }
        }
        return Map.of("success", true, "orders", orders);
    }

    public Map<String, Object> fulfillSpecialRequest(String orderId, String status) {
        Optional<Order> orderOpt = orderRepo.findById(orderId);
        if (orderOpt.isEmpty()) return error("Order not found");
        Order order = orderOpt.get();
        order.setSpecialRequestStatus(status);
        orderRepo.save(order);
        return Map.of("success", true, "orderId", orderId, "specialRequestStatus", status);
    }

    public Map<String, Object> updateOrderStage(String orderId, String status) {
        Optional<Order> orderOpt = orderRepo.findById(orderId);
        if (orderOpt.isEmpty()) return error("Order not found");
        orderRepo.updateStatus(orderId, status);
        if ("Served".equals(status)) {
            Order order = orderOpt.get();
            order.setServedAt(LocalDateTime.now());
            orderRepo.save(order);
        }
        return Map.of("success", true, "orderId", orderId, "status", status);
    }

    // ════════════════════════════════════════════════════════════
    // UC-09  Create Discount / Coupon Campaign (Admin)
    // FIX: Campaign now notifies all waiters when created
    // ════════════════════════════════════════════════════════════

    public Map<String, Object> createCampaign(Map<String, Object> body) {
        String name         = (String) body.get("name");
        String discountType = (String) body.get("discountType");
        double discountValue = Double.parseDouble(body.get("discountValue").toString());
        String couponCode   = (String) body.get("couponCode");
        String startDate    = (String) body.get("startDate");
        String endDate      = (String) body.get("endDate");

        if (name == null || discountType == null || couponCode == null)
            return error("Name, discountType, and couponCode are required");
        if (!List.of("percentage","fixed").contains(discountType))
            return error("discountType must be percentage or fixed");
        if ("percentage".equals(discountType) && discountValue > 100)
            return error("Percentage cannot exceed 100%");
        if (campaignRepo.existsByCouponCode(couponCode))
            return error("Coupon code already exists");

        Campaign campaign = new Campaign();
        campaign.setId("CP" + System.currentTimeMillis());
        campaign.setName(name);
        campaign.setDiscountType(discountType);
        campaign.setDiscountValue(discountValue);
        campaign.setCouponCode(couponCode);
        campaign.setStartDate(LocalDate.parse(startDate));
        campaign.setEndDate(LocalDate.parse(endDate));
        campaign.setStatus("Active");
        campaignRepo.save(campaign);

        // FIX: Notify all waiters about new campaign
        List<Waiter> allWaiters = waiterRepo.findAll();
        for (Waiter w : allWaiters) {
            Map<String, Object> notif = new HashMap<>();
            notif.put("type", "NEW_CAMPAIGN");
            notif.put("orderId", "CAMPAIGN");
            notif.put("tableId", "N/A");
            notif.put("items", List.of());
            notif.put("specialRequests", "🎟 New campaign: " + name + " | Code: " + couponCode
                    + " | " + discountValue + (discountType.equals("percentage") ? "%" : " Rs.") + " off");
            notif.put("receivedAt", LocalDateTime.now().toString());
            notif.put("acknowledged", false);
            waiterNotifications
                    .computeIfAbsent(w.getId(), k -> new ArrayList<>())
                    .add(notif);
        }

        return Map.of("success", true, "campaign", campaign);
    }

    public Map<String, Object> deactivateCampaign(String campaignId) {
        Optional<Campaign> campaignOpt = campaignRepo.findById(campaignId);
        if (campaignOpt.isEmpty()) return error("Campaign not found");
        Campaign campaign = campaignOpt.get();
        if (!"Active".equals(campaign.getStatus())) return error("Campaign is already inactive");

        campaign.setStatus("Inactive");
        campaignRepo.updateStatus(campaignId, "Inactive");
        return Map.of("success", true, "message", campaign.getName() + " deactivated", "campaign", campaign);
    }

    // ════════════════════════════════════════════════════════════
    // UC-10  Sales & Rewards Analytics (Admin)
    // ════════════════════════════════════════════════════════════

    public Map<String, Object> getSalesAnalytics() {
        List<Order> paidOrders = orderRepo.findAll().stream().filter(Order::isPaid).toList();
        double totalRevenue = paidOrders.stream().mapToDouble(Order::getTotal).sum();
        long totalOrders = paidOrders.size();

        Map<String, Integer> itemSales = new HashMap<>();
        for (Order o : paidOrders) {
            orderItemRepo.findByOrderId(o.getId()).forEach(i ->
                    itemSales.merge(i.getName(), i.getQty(), Integer::sum)
            );
        }
        String topItem = itemSales.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(e -> e.getKey() + " (" + e.getValue() + " sold)")
                .orElse("N/A");

        int totalPoints = loyaltyHistRepo.sumAllPoints();
        long members    = customerRepo.count();
        long campaigns  = campaignRepo.findAll().stream().filter(c -> "Active".equals(c.getStatus())).count();

        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("totalRevenue", totalRevenue);
        res.put("totalOrders", totalOrders);
        res.put("topSellingItem", topItem);
        res.put("activeLoyaltyMembers", members);
        res.put("totalPointsIssued", totalPoints);
        res.put("activeCampaigns", campaigns);
        return res;
    }

    // ════════════════════════════════════════════════════════════
    // Admin dashboard: today's sales, best sellers, live floor, recent orders
    // ════════════════════════════════════════════════════════════

    public Map<String, Object> getAdminOverview() {
        LocalDate today = LocalDate.now();
        List<Order> orders = orderRepo.findAll();

        double revenueToday = 0;
        double revenueYesterday = 0;
        double[] revenueByHour = new double[24];
        Map<String, Integer> sold = new HashMap<>();

        for (Order o : orders) {
            if (!o.isPaid() || o.getCreatedAt() == null) continue;
            LocalDate day = o.getCreatedAt().toLocalDate();
            if (day.equals(today)) {
                revenueToday += o.getTotal();
                revenueByHour[o.getCreatedAt().getHour()] += o.getTotal();
            } else if (day.equals(today.minusDays(1))) {
                revenueYesterday += o.getTotal();
            }
            orderItemRepo.findByOrderId(o.getId())
                    .forEach(i -> sold.merge(i.getName(), i.getQty(), Integer::sum));
        }

        List<Map<String, Object>> topItems = sold.entrySet().stream()
                .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
                .limit(4)
                .map(e -> Map.<String, Object>of("name", e.getKey(), "sold", e.getValue()))
                .toList();

        List<Order> recent = orders.stream()
                .filter(o -> o.getCreatedAt() != null)
                .sorted(Comparator.comparing(Order::getCreatedAt).reversed())
                .limit(10)
                .toList();
        recent.forEach(o -> o.setItems(orderItemRepo.findByOrderId(o.getId())));

        List<Double> hours = new ArrayList<>();
        for (double h : revenueByHour) hours.add(h);

        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("revenueToday", revenueToday);
        res.put("revenueYesterday", revenueYesterday);
        res.put("revenueByHour", hours);
        res.put("topItems", topItems);
        res.put("tables", getAllTableStatuses().get("tables"));
        res.put("recentOrders", recent);
        return res;
    }

    // ════════════════════════════════════════════════════════════
    // UC-12  Manage Menu & Inventory (Admin)
    // FIX: allergens now accepted as String OR List
    // ════════════════════════════════════════════════════════════

    public Map<String, Object> addMenuItem(Map<String, Object> body) {
        String name     = (String) body.get("name");
        double price    = Double.parseDouble(body.get("price").toString());
        String category = (String) body.get("category");
        int stock       = body.containsKey("initialStock") ? Integer.parseInt(body.get("initialStock").toString()) : 0;
        int threshold   = body.containsKey("stockThreshold") ? Integer.parseInt(body.get("stockThreshold").toString()) : 5;

        // FIX: Handle allergens as either String or List<String>
        String allergens = "";
        Object allergensRaw = body.get("allergens");
        if (allergensRaw instanceof String) {
            allergens = (String) allergensRaw;
        } else if (allergensRaw instanceof List) {
            @SuppressWarnings("unchecked")
            List<String> allergenList = (List<String>) allergensRaw;
            allergens = String.join(",", allergenList);
        }

        if (name == null || name.isEmpty()) return error("Name is required");
        if (price <= 0) return error("Price must be positive");

        String id = "M" + System.currentTimeMillis();
        MenuItem item = new MenuItem(id, name, price, category, true, allergens);
        menuRepo.save(item);

        Inventory inv = new Inventory(id, name, stock, threshold);
        inventoryRepo.save(inv);

        return Map.of("success", true, "item", item);
    }

    public Map<String, Object> updateMenuItem(String itemId, Map<String, Object> updates) {
        Optional<MenuItem> itemOpt = menuRepo.findById(itemId);
        if (itemOpt.isEmpty()) return error("Menu item not found");
        MenuItem item = itemOpt.get();
        if (updates.containsKey("name"))      item.setName((String) updates.get("name"));
        if (updates.containsKey("price"))     item.setPrice(Double.parseDouble(updates.get("price").toString()));
        if (updates.containsKey("category"))  item.setCategory((String) updates.get("category"));
        if (updates.containsKey("available")) item.setAvailable((Boolean) updates.get("available"));
        if (updates.containsKey("allergens")) item.setAllergens((String) updates.get("allergens"));
        menuRepo.save(item);
        return Map.of("success", true, "item", item);
    }

    public Map<String, Object> deactivateMenuItem(String itemId) {
        Optional<MenuItem> itemOpt = menuRepo.findById(itemId);
        if (itemOpt.isEmpty()) return error("Menu item not found");
        MenuItem item = itemOpt.get();
        item.setAvailable(false);
        menuRepo.save(item);
        return Map.of("success", true, "message", item.getName() + " deactivated");
    }

    public Map<String, Object> updateStock(String itemId, int newStock) {
        if (!inventoryRepo.existsById(itemId)) return error("Inventory record not found");
        inventoryRepo.updateStock(itemId, newStock);
        return Map.of("success", true, "itemId", itemId, "newStock", newStock);
    }

    public Map<String, Object> getFullMenu() {
        List<MenuItem> items = menuRepo.findAll();
        List<Map<String, Object>> result = new ArrayList<>();
        for (MenuItem m : items) {
            Map<String, Object> r = new HashMap<>();
            r.put("id", m.getId()); r.put("name", m.getName());
            r.put("price", m.getPrice()); r.put("category", m.getCategory());
            r.put("available", m.isAvailable()); r.put("allergens", m.getAllergens());
            Optional<Inventory> inv = inventoryRepo.findById(m.getId());
            r.put("stock", inv.map(Inventory::getStock).orElse(0));
            r.put("threshold", inv.map(Inventory::getThreshold).orElse(5));
            result.add(r);
        }
        return Map.of("success", true, "items", result);
    }

    public Map<String, Object> getAllInventory() {
        List<Inventory> inv = inventoryRepo.findAll();
        List<Map<String, Object>> alerts = inv.stream()
                .filter(i -> i.getStock() <= i.getThreshold())
                .map(i -> Map.of("itemId", (Object)i.getItemId(), "name", i.getName(),
                        "stock", i.getStock(), "threshold", i.getThreshold()))
                .toList();
        return Map.of("success", true, "inventory", inv, "alerts", alerts);
    }

    // ── Customer helpers ──────────────────────────────────────
    public Map<String, Object> getCustomerOrders(String customerId) {
        List<Order> orders = orderRepo.findByCustomerIdOrderByCreatedAtDesc(customerId);
        orders.forEach(o -> o.setItems(orderItemRepo.findByOrderId(o.getId())));
        return Map.of("success", true, "orders", orders);
    }

    public Map<String, Object> getLoyaltyInfo(String customerId) {
        Optional<Customer> custOpt = customerRepo.findById(customerId);
        if (custOpt.isEmpty()) return error("Customer not found");
        List<LoyaltyHistory> hist = loyaltyHistRepo.findByCustomerIdOrderByCreditedAtDesc(customerId);
        return Map.of("success", true,
                "points", custOpt.get().getLoyaltyPoints(),
                "history", hist);
    }

    public List<Campaign> getAllCampaigns() {
        return campaignRepo.findAll();
    }

    // ── Utility ───────────────────────────────────────────────
    private String generateOrderId() {
        return UUID.randomUUID().toString().replace("-","").substring(0,8).toUpperCase();
    }

    private Map<String, Object> error(String message) {
        return Map.of("success", false, "message", message);
    }
}
