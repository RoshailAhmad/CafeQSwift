package com.smartcafe;

import com.smartcafe.config.AppConfig;
import com.smartcafe.controller.CafeController;
import com.smartcafe.db.Database;
import com.smartcafe.repository.CampaignRepository;
import com.smartcafe.repository.CustomerRepository;
import com.smartcafe.repository.InventoryRepository;
import com.smartcafe.repository.LoyaltyHistoryRepository;
import com.smartcafe.repository.MenuItemRepository;
import com.smartcafe.repository.OrderItemRepository;
import com.smartcafe.repository.OrderRepository;
import com.smartcafe.repository.TableFloorRepository;
import com.smartcafe.repository.UserRepository;
import com.smartcafe.repository.WaiterRepository;
import com.smartcafe.service.CafeService;
import com.sun.net.httpserver.HttpServer;

import java.net.InetSocketAddress;
import java.nio.file.Path;
import java.util.concurrent.Executors;

public class SmartCafeApplication {
    public static void main(String[] args) throws Exception {
        AppConfig config = new AppConfig();
        Database database = new Database(config);

        UserRepository userRepo = new UserRepository(database);
        CustomerRepository customerRepo = new CustomerRepository(database);
        MenuItemRepository menuRepo = new MenuItemRepository(database);
        OrderRepository orderRepo = new OrderRepository(database);
        OrderItemRepository orderItemRepo = new OrderItemRepository(database);
        TableFloorRepository tableRepo = new TableFloorRepository(database);
        InventoryRepository inventoryRepo = new InventoryRepository(database);
        CampaignRepository campaignRepo = new CampaignRepository(database);
        WaiterRepository waiterRepo = new WaiterRepository(database);
        LoyaltyHistoryRepository loyaltyHistRepo = new LoyaltyHistoryRepository(database);

        CafeService cafeService = new CafeService(userRepo, customerRepo, menuRepo, orderRepo, orderItemRepo,
                tableRepo, inventoryRepo, campaignRepo, waiterRepo, loyaltyHistRepo);
        cafeService.ensureDefaultTables(12);

        int port = config.getInt("server.port", 3000);
        String host = config.get("server.address", "0.0.0.0");
        HttpServer server = HttpServer.create(new InetSocketAddress(host, port), 0);
        server.setExecutor(Executors.newCachedThreadPool());
        new CafeController(server, cafeService, Path.of("public"));
        server.start();

        System.out.println();
        System.out.println("  Smart Cafe running at http://localhost:" + port);
        System.out.println("  Open that URL in your browser!");
        System.out.println();
        System.out.println("  Demo accounts:");
        System.out.println("    Customer  ->  ali@cafe.com    / password123");
        System.out.println("    Staff     ->  usman@cafe.com  / password123");
        System.out.println("    Admin     ->  admin@cafe.com  / admin123");
        System.out.println();
    }
}
