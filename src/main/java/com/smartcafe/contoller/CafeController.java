package com.smartcafe.controller;

import com.smartcafe.model.Campaign;
import com.smartcafe.service.CafeService;
import com.smartcafe.web.JsonUtil;
import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.OutputStream;
import java.net.HttpCookie;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public class CafeController implements HttpHandler {
    private static final String SESSION_COOKIE = "SMARTCAFE_SESSION";

    private final CafeService cafeService;
    private final Path publicDir;
    private final Map<String, Map<String, Object>> sessions = new ConcurrentHashMap<>();

    public CafeController(HttpServer server, CafeService cafeService, Path publicDir) {
        this.cafeService = cafeService;
        this.publicDir = publicDir.toAbsolutePath().normalize();
        server.createContext("/", this);
    }

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        try {
            if (exchange.getRequestURI().getPath().startsWith("/api/")) {
                handleApi(exchange);
            } else {
                handleStatic(exchange);
            }
        } catch (IllegalArgumentException e) {
            json(exchange, 400, Map.of("success", false, "error", e.getMessage()));
        } catch (Exception e) {
            e.printStackTrace();
            json(exchange, 500, Map.of("success", false, "error", "Server error", "message", e.getMessage()));
        } finally {
            exchange.close();
        }
    }

    private void handleApi(HttpExchange exchange) throws IOException {
        Session session = session(exchange);
        String method = exchange.getRequestMethod();
        String path = exchange.getRequestURI().getPath();
        Map<String, Object> body = readBody(exchange);
        Map<String, Object> result;

        if (is(method, "POST") && path.equals("/api/login")) {
            result = login(body, session);
        } else if (is(method, "POST") && path.equals("/api/signup")) {
            result = signup(body, session);
        } else if (is(method, "POST") && path.equals("/api/logout")) {
            session.invalidate();
            result = Map.of("success", true);
        } else if (is(method, "GET") && path.equals("/api/me")) {
            result = me(session);
        } else if (is(method, "GET") && match(path, "/api/menu/{tableId}")) {
            result = getMenu(segment(path, 2), session);
        } else if (is(method, "POST") && path.equals("/api/orders")) {
            result = placeOrder(body, session);
        } else if (is(method, "GET") && match(path, "/api/orders/{orderId}/track")) {
            result = trackOrder(segment(path, 2), session);
        } else if (is(method, "GET") && path.equals("/api/orders/mine")) {
            result = myOrders(session);
        } else if (is(method, "POST") && match(path, "/api/orders/{orderId}/pay")) {
            result = payOrder(segment(path, 2), session);
        } else if (is(method, "POST") && match(path, "/api/orders/{orderId}/discount")) {
            result = applyDiscount(segment(path, 2), body, session);
        } else if (is(method, "POST") && path.equals("/api/customer/spending-limit")) {
            result = setSpendingLimit(body, session);
        } else if (is(method, "GET") && path.equals("/api/customer/spending-limit")) {
            result = getSpendingLimit(session);
        } else if (is(method, "GET") && path.equals("/api/customer/loyalty")) {
            result = getLoyalty(session);
        } else if (is(method, "GET") && path.equals("/api/staff/notifications")) {
            result = getNotifications(session);
        } else if (is(method, "POST") && match(path, "/api/staff/orders/{orderId}/acknowledge")) {
            result = acknowledgeOrder(segment(path, 3), session);
        } else if (is(method, "GET") && path.equals("/api/staff/tables")) {
            result = getTables(session);
        } else if (is(method, "POST") && match(path, "/api/staff/tables/{tableId}/status")) {
            result = updateTableStatus(segment(path, 3), body, session);
        } else if (is(method, "GET") && path.equals("/api/staff/special-requests")) {
            result = getSpecialRequests(session);
        } else if (is(method, "POST") && match(path, "/api/staff/orders/{orderId}/stage")) {
            result = updateOrderStage(segment(path, 3), body, session);
        } else if (is(method, "POST") && match(path, "/api/staff/orders/{orderId}/request")) {
            result = updateSpecialRequest(segment(path, 3), body, session);
        } else if (is(method, "GET") && path.equals("/api/admin/overview")) {
            result = getOverview(session);
        } else if (is(method, "GET") && path.equals("/api/admin/analytics")) {
            result = getAnalytics(session);
        } else if (is(method, "GET") && path.equals("/api/admin/campaigns")) {
            result = getCampaigns(session);
        } else if (is(method, "POST") && path.equals("/api/admin/campaigns")) {
            result = createCampaign(body, session);
        } else if (is(method, "DELETE") && match(path, "/api/admin/campaigns/{campaignId}")) {
            result = deactivateCampaign(segment(path, 3), session);
        } else if (is(method, "GET") && path.equals("/api/admin/menu")) {
            result = getFullMenu(session);
        } else if (is(method, "POST") && path.equals("/api/admin/menu")) {
            result = addMenuItem(body, session);
        } else if (is(method, "PUT") && match(path, "/api/admin/menu/{itemId}")) {
            result = updateMenuItem(segment(path, 3), body, session);
        } else if (is(method, "DELETE") && match(path, "/api/admin/menu/{itemId}")) {
            result = deactivateMenuItem(segment(path, 3), session);
        } else if (is(method, "GET") && path.equals("/api/admin/inventory")) {
            result = getInventory(session);
        } else if (is(method, "POST") && match(path, "/api/admin/inventory/{itemId}/restock")) {
            result = restock(segment(path, 3), body, session);
        } else {
            json(exchange, 404, Map.of("success", false, "error", "Route not found"));
            return;
        }

        json(exchange, 200, result);
    }

    private Map<String, Object> login(Map<String, Object> body, Session session) {
        Map<String, Object> result = cafeService.login(str(body.get("email")), str(body.get("password")));
        if (Boolean.TRUE.equals(result.get("success"))) setUserSession(session, result);
        return result;
    }

    private Map<String, Object> signup(Map<String, Object> body, Session session) {
        Map<String, Object> result = cafeService.signup(
                str(body.get("email")), str(body.get("username")), str(body.get("password")), str(body.get("role")));
        if (Boolean.TRUE.equals(result.get("success"))) setUserSession(session, result);
        return result;
    }

    private Map<String, Object> me(Session session) {
        String userId = str(session.get("userId"));
        if (userId == null) return Map.of("loggedIn", false);
        return Map.of("loggedIn", true, "id", userId, "name", session.get("userName"),
                "role", session.get("userRole"), "email", session.get("userEmail"));
    }

    private Map<String, Object> getMenu(String tableId, Session session) {
        if (!isLoggedIn(session)) return notLoggedIn();
        return cafeService.scanQRAndLoadMenu(tableId.toUpperCase());
    }

    private Map<String, Object> placeOrder(Map<String, Object> body, Session session) {
        if (!isLoggedIn(session)) return notLoggedIn();
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> items = (List<Map<String, Object>>) body.get("items");
        return cafeService.placeOrder(str(body.get("tableId")), str(session.get("userId")),
                items, str(body.getOrDefault("specialRequests", "")));
    }

    private Map<String, Object> trackOrder(String orderId, Session session) {
        if (!isLoggedIn(session)) return notLoggedIn();
        return cafeService.trackOrder(orderId.toUpperCase());
    }

    private Map<String, Object> myOrders(Session session) {
        if (!isLoggedIn(session)) return notLoggedIn();
        return cafeService.getCustomerOrders(str(session.get("userId")));
    }

    private Map<String, Object> payOrder(String orderId, Session session) {
        if (!isLoggedIn(session)) return notLoggedIn();
        Map<String, Object> payResult = cafeService.markOrderPaid(orderId.toUpperCase());
        if (Boolean.TRUE.equals(payResult.get("success"))) {
            payResult.put("points", cafeService.earnLoyaltyPoints(orderId.toUpperCase()));
        }
        return payResult;
    }

    private Map<String, Object> applyDiscount(String orderId, Map<String, Object> body, Session session) {
        if (!isLoggedIn(session)) return notLoggedIn();
        return cafeService.applyDiscount(orderId.toUpperCase(),
                str(body.getOrDefault("couponCode", "")), Boolean.TRUE.equals(body.get("redeemPoints")));
    }

    private Map<String, Object> setSpendingLimit(Map<String, Object> body, Session session) {
        if (!isLoggedIn(session)) return notLoggedIn();
        return cafeService.setSpendingLimit(str(session.get("userId")), Double.parseDouble(body.get("limit").toString()));
    }

    private Map<String, Object> getSpendingLimit(Session session) {
        if (!isLoggedIn(session)) return notLoggedIn();
        return cafeService.checkSpendingLimit(str(session.get("userId")));
    }

    private Map<String, Object> getLoyalty(Session session) {
        if (!isLoggedIn(session)) return notLoggedIn();
        return cafeService.getLoyaltyInfo(str(session.get("userId")));
    }

    private Map<String, Object> getNotifications(Session session) {
        if (!hasRole(session, "staff")) return forbidden();
        return cafeService.getWaiterNotifications(str(session.get("userId")));
    }

    private Map<String, Object> acknowledgeOrder(String orderId, Session session) {
        if (!hasRole(session, "staff")) return forbidden();
        return cafeService.acknowledgeOrder(str(session.get("userId")), orderId.toUpperCase());
    }

    private Map<String, Object> getTables(Session session) {
        if (!hasRole(session, "staff")) return forbidden();
        return cafeService.getAllTableStatuses();
    }

    private Map<String, Object> updateTableStatus(String tableId, Map<String, Object> body, Session session) {
        if (!hasRole(session, "staff")) return forbidden();
        return cafeService.updateTableStatus(str(session.get("userId")), tableId.toUpperCase(), str(body.get("status")));
    }

    private Map<String, Object> getSpecialRequests(Session session) {
        if (!hasRole(session, "staff")) return forbidden();
        return cafeService.getOrdersWithSpecialRequests(str(session.get("userId")));
    }

    private Map<String, Object> updateOrderStage(String orderId, Map<String, Object> body, Session session) {
        if (!hasRole(session, "staff")) return forbidden();
        return cafeService.updateOrderStage(orderId.toUpperCase(), str(body.get("status")));
    }

    private Map<String, Object> updateSpecialRequest(String orderId, Map<String, Object> body, Session session) {
        if (!hasRole(session, "staff")) return forbidden();
        return cafeService.fulfillSpecialRequest(orderId.toUpperCase(), str(body.get("status")));
    }

    private Map<String, Object> getOverview(Session session) {
        if (!hasRole(session, "admin")) return forbidden();
        return cafeService.getAdminOverview();
    }

    private Map<String, Object> getAnalytics(Session session) {
        if (!hasRole(session, "admin")) return forbidden();
        return cafeService.getSalesAnalytics();
    }

    private Map<String, Object> getCampaigns(Session session) {
        if (!hasRole(session, "admin")) return forbidden();
        List<Campaign> campaigns = cafeService.getAllCampaigns();
        return Map.of("success", true, "campaigns", campaigns);
    }

    private Map<String, Object> createCampaign(Map<String, Object> body, Session session) {
        if (!hasRole(session, "admin")) return forbidden();
        return cafeService.createCampaign(body);
    }

    private Map<String, Object> deactivateCampaign(String campaignId, Session session) {
        if (!hasRole(session, "admin")) return forbidden();
        return cafeService.deactivateCampaign(campaignId);
    }

    private Map<String, Object> getFullMenu(Session session) {
        if (!hasRole(session, "admin")) return forbidden();
        return cafeService.getFullMenu();
    }

    private Map<String, Object> addMenuItem(Map<String, Object> body, Session session) {
        if (!hasRole(session, "admin")) return forbidden();
        return cafeService.addMenuItem(body);
    }

    private Map<String, Object> updateMenuItem(String itemId, Map<String, Object> body, Session session) {
        if (!hasRole(session, "admin")) return forbidden();
        return cafeService.updateMenuItem(itemId.toUpperCase(), body);
    }

    private Map<String, Object> deactivateMenuItem(String itemId, Session session) {
        if (!hasRole(session, "admin")) return forbidden();
        return cafeService.deactivateMenuItem(itemId.toUpperCase());
    }

    private Map<String, Object> getInventory(Session session) {
        if (!hasRole(session, "admin")) return forbidden();
        return cafeService.getAllInventory();
    }

    private Map<String, Object> restock(String itemId, Map<String, Object> body, Session session) {
        if (!hasRole(session, "admin")) return forbidden();
        return cafeService.updateStock(itemId.toUpperCase(), Integer.parseInt(body.get("stock").toString()));
    }

    private void handleStatic(HttpExchange exchange) throws IOException {
        if (!is(exchange.getRequestMethod(), "GET") && !is(exchange.getRequestMethod(), "HEAD")) {
            text(exchange, 405, "Method not allowed");
            return;
        }

        URI uri = exchange.getRequestURI();
        String rawPath = uri.getPath().equals("/") ? "/index.html" : uri.getPath();
        Path file = publicDir.resolve(rawPath.substring(1)).normalize();
        if (!file.startsWith(publicDir) || !Files.exists(file) || Files.isDirectory(file)) {
            text(exchange, 404, "Not found");
            return;
        }

        byte[] bytes = Files.readAllBytes(file);
        exchange.getResponseHeaders().set("Content-Type", mime(file));
        exchange.sendResponseHeaders(200, is(exchange.getRequestMethod(), "HEAD") ? -1 : bytes.length);
        if (!is(exchange.getRequestMethod(), "HEAD")) {
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(bytes);
            }
        }
    }

    private Session session(HttpExchange exchange) {
        String id = readSessionId(exchange.getRequestHeaders());
        if (id == null || !sessions.containsKey(id)) {
            id = UUID.randomUUID().toString();
            sessions.put(id, new ConcurrentHashMap<>());
            exchange.getResponseHeaders().add("Set-Cookie", SESSION_COOKIE + "=" + id + "; Path=/; HttpOnly; SameSite=Lax");
        }
        return new Session(id, sessions.get(id), sessions);
    }

    private String readSessionId(Headers headers) {
        List<String> cookies = headers.get("Cookie");
        if (cookies == null) return null;
        for (String header : cookies) {
            for (HttpCookie cookie : HttpCookie.parse(header)) {
                if (SESSION_COOKIE.equals(cookie.getName())) return cookie.getValue();
            }
        }
        return null;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> readBody(HttpExchange exchange) throws IOException {
        byte[] bytes = exchange.getRequestBody().readAllBytes();
        if (bytes.length == 0) return new HashMap<>();
        Object parsed = JsonUtil.parse(new String(bytes, StandardCharsets.UTF_8));
        if (parsed instanceof Map<?, ?> map) return (Map<String, Object>) map;
        return new HashMap<>();
    }

    private void setUserSession(Session session, Map<String, Object> result) {
        session.set("userId", result.get("id"));
        session.set("userName", result.get("name"));
        session.set("userRole", result.get("role"));
        session.set("userEmail", result.get("email"));
    }

    private boolean isLoggedIn(Session session) {
        return session.get("userId") != null;
    }

    private boolean hasRole(Session session, String role) {
        return isLoggedIn(session) && role.equals(session.get("userRole"));
    }

    private Map<String, Object> notLoggedIn() {
        return Map.of("success", false, "error", "Not logged in");
    }

    private Map<String, Object> forbidden() {
        return Map.of("success", false, "error", "Access denied");
    }

    private boolean is(String actual, String expected) {
        return expected.equalsIgnoreCase(actual);
    }

    private boolean match(String path, String pattern) {
        String[] left = path.split("/");
        String[] right = pattern.split("/");
        if (left.length != right.length) return false;
        for (int i = 0; i < left.length; i++) {
            if (right[i].startsWith("{") && right[i].endsWith("}")) continue;
            if (!left[i].equals(right[i])) return false;
        }
        return true;
    }

    private String segment(String path, int index) {
        return path.split("/")[index + 1];
    }

    private String str(Object value) {
        return value == null ? null : String.valueOf(value);
    }

    private void json(HttpExchange exchange, int status, Object value) throws IOException {
        byte[] bytes = JsonUtil.stringify(value).getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }

    private void text(HttpExchange exchange, int status, String value) throws IOException {
        byte[] bytes = value.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "text/plain; charset=utf-8");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }

    private String mime(Path file) {
        String name = file.getFileName().toString().toLowerCase();
        if (name.endsWith(".html")) return "text/html; charset=utf-8";
        if (name.endsWith(".css")) return "text/css; charset=utf-8";
        if (name.endsWith(".js")) return "application/javascript; charset=utf-8";
        if (name.endsWith(".png")) return "image/png";
        if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
        if (name.endsWith(".webp")) return "image/webp";
        if (name.endsWith(".svg")) return "image/svg+xml";
        if (name.endsWith(".woff2")) return "font/woff2";
        return "application/octet-stream";
    }

    private static final class Session {
        private final String id;
        private final Map<String, Object> values;
        private final Map<String, Map<String, Object>> store;

        private Session(String id, Map<String, Object> values, Map<String, Map<String, Object>> store) {
            this.id = id;
            this.values = values;
            this.store = store;
        }

        private Object get(String key) {
            return values.get(key);
        }

        private void set(String key, Object value) {
            values.put(key, value);
        }

        private void invalidate() {
            values.clear();
            store.remove(id);
        }
    }
}
