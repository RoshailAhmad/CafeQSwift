# CafeQSwift: Smart Cafe Management System

A web app for running a cafe floor. Customers scan a QR code, order from their table, and track and pay for the order. Waiters get the order on their dashboard and manage tables. Admins run the menu, stock, coupon campaigns and sales figures.

Built for a Software Design and Analysis (SDA) course by **Roshail Ahmad** and **Mehak Ali**.

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Project structure](#project-structure)
- [Design diagrams](#design-diagrams): [use case](#use-case-diagram), [package](#package-diagram), [deployment](#deployment-diagram), [SSD](#system-sequence-diagrams-ssd), [SD](#sequence-diagrams-sd), [control flow](#control-flow-diagrams)
- [API](#api)
- [Design and implementation differences](#design-and-implementation-differences)

## Features

| Use case | Actor | What it does |
|---|---|---|
| UC-01 Place Order via QR Code | Customer | Load the menu for a table, fill a cart and confirm the order |
| UC-02 Track Order Status | Customer | Follow an order: Pending, Acknowledged, Preparing, Ready, Served |
| UC-03 Earn Loyalty Points | Customer | Get 1 point per Rs. 10 paid, with at least 1 point per order |
| UC-04 Redeem Points / Apply Coupon | Customer | Use a coupon, or points worth Rs. 1 each (50 points minimum) |
| UC-05 Set & Monitor Spending Limit | Customer | Set a budget, with alerts at 80% and 100% |
| UC-06 Receive Order Notification | Waiter | See and acknowledge new orders for assigned tables |
| UC-07 Manage Table Status | Waiter | Move tables between Available, Occupied, Served and Pending Payment |
| UC-08 Handle Special Requests | Waiter | Review order notes and mark them handled |
| UC-09 Create Discount / Coupon Campaign | Admin | Publish percentage or fixed-amount coupon codes |
| UC-10 View Sales & Rewards Analytics | Admin | See revenue, paid orders, top item, members, points and campaigns |
| UC-11 Receive Low-Stock Alert | Admin | See items at or below their stock threshold |
| UC-12 Manage Menu & Inventory | Admin | Add, activate and deactivate items, and update stock |

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS and JavaScript, no framework |
| Backend | Java 17 with the JDK's built-in `HttpServer` |
| Data access | JDBC with prepared statements |
| Database | Microsoft SQL Server (Express) |
| Build | Maven |

## Getting started

You need JDK 17 or later, Maven, and SQL Server with SQL login and TCP/IP enabled.

1. **Clone the repository**

   ```bash
   git clone https://github.com/RoshailAhmad/CafeQSwift.git
   cd CafeQSwift
   ```

2. **Create the database** by running [`docs/schema.sql`](docs/schema.sql) in SQL Server Management Studio. It creates the 10 tables, the demo accounts and a small sample menu.

3. **Set your connection** in `src/main/resources/application.properties`:

   ```properties
   server.port=3000
   app.datasource.url=jdbc:sqlserver://localhost\\SQLEXPRESS;databaseName=smartcafe;trustServerCertificate=true;
   app.datasource.username=sa
   app.datasource.password=YOUR_PASSWORD
   ```

4. **Build and run** from the project root. The app reads `public/` and `application.properties` by relative path, so it won't work from another folder.

   ```bash
   mvn clean package
   java -jar target/smartcafe-1.0.0.jar
   ```

5. **Open** <http://localhost:3000>.

| Role | Email | Password |
|---|---|---|
| Customer | `ali@cafe.com` | `password123` |
| Staff | `usman@cafe.com` | `password123` |
| Admin | `admin@cafe.com` | `admin123` |

**To order from a phone**, connect it to the same network as the host computer. Set `SERVER_IP` in `public/Qrcodes.html` to the host's IP address, open `/Qrcodes.html` and scan the code.

## Project structure

```text
CafeQSwift/
├── pom.xml
├── public/                     Web pages, styles and images
├── docs/
│   ├── schema.sql              Database script
│   └── diagrams/               PNG images and PlantUML sources
└── src/main/
    ├── java/com/smartcafe/
    │   ├── SmartCafeApplication.java   Entry point
    │   ├── config/             Reads application.properties
    │   ├── contoller/          HTTP routes, sessions, static files
    │   ├── db/                 JDBC connections
    │   ├── model/              Domain classes
    │   ├── Repositories/       SQL for each table
    │   ├── service/            Business rules for all 12 use cases
    │   └── web/                JSON parsing and output
    └── resources/application.properties
```

## Design diagrams

These diagrams describe the system as implemented. Each PNG has its PlantUML source (`.puml`) beside it in [`docs/diagrams`](docs/diagrams).

### Use case diagram

![Use case diagram](docs/diagrams/use-case/use-case-diagram.png)

Paying for an order always credits points, so *Pay Order* includes UC-03. Discounts, special requests and low-stock alerts only happen under some conditions, so they are extensions.

### Package diagram

Requests pass from controller to service to repository to database.

![Package diagram](docs/diagrams/package/package-diagram.png)

### Deployment diagram

One host computer runs both the Java server and SQL Server. Every user connects from a browser.

![Deployment diagram](docs/diagrams/deployment/deployment-diagram.png)

### System sequence diagrams (SSD)

Each SSD treats the system as a black box and shows only what the actor sends and receives. Click one to open it.

<details>
<summary><b>SSD-01: Place Order via QR Code</b></summary>
<br>
<img src="docs/diagrams/ssd/ssd-01-place-order.png" alt="SSD-01 Place Order via QR Code" width="520">
</details>

<details>
<summary><b>SSD-02: Track Order Status</b></summary>
<br>
<img src="docs/diagrams/ssd/ssd-02-track-order.png" alt="SSD-02 Track Order Status" width="520">
</details>

<details>
<summary><b>SSD-03: Earn Loyalty Points</b></summary>
<br>
<img src="docs/diagrams/ssd/ssd-03-earn-loyalty-points.png" alt="SSD-03 Earn Loyalty Points" width="520">
</details>

<details>
<summary><b>SSD-04: Redeem Points / Apply Coupon</b></summary>
<br>
<img src="docs/diagrams/ssd/ssd-04-redeem-points-coupon.png" alt="SSD-04 Redeem Points / Apply Coupon" width="520">
</details>

<details>
<summary><b>SSD-05: Set &amp; Monitor Spending Limit</b></summary>
<br>
<img src="docs/diagrams/ssd/ssd-05-spending-limit.png" alt="SSD-05 Set and Monitor Spending Limit" width="520">
</details>

<details>
<summary><b>SSD-06: Receive Order Notification</b></summary>
<br>
<img src="docs/diagrams/ssd/ssd-06-order-notification.png" alt="SSD-06 Receive Order Notification" width="520">
</details>

<details>
<summary><b>SSD-07: Manage Table Status</b></summary>
<br>
<img src="docs/diagrams/ssd/ssd-07-table-status.png" alt="SSD-07 Manage Table Status" width="520">
</details>

<details>
<summary><b>SSD-08: Handle Special Requests</b></summary>
<br>
<img src="docs/diagrams/ssd/ssd-08-special-requests.png" alt="SSD-08 Handle Special Requests" width="520">
</details>

<details>
<summary><b>SSD-09: Create Discount / Coupon Campaign</b></summary>
<br>
<img src="docs/diagrams/ssd/ssd-09-create-campaign.png" alt="SSD-09 Create Discount / Coupon Campaign" width="520">
</details>

<details>
<summary><b>SSD-10: View Sales &amp; Rewards Analytics</b></summary>
<br>
<img src="docs/diagrams/ssd/ssd-10-analytics.png" alt="SSD-10 View Sales and Rewards Analytics" width="520">
</details>

<details>
<summary><b>SSD-11: Receive Low-Stock Alert</b></summary>
<br>
<img src="docs/diagrams/ssd/ssd-11-low-stock-alert.png" alt="SSD-11 Receive Low-Stock Alert" width="520">
</details>

<details>
<summary><b>SSD-12: Manage Menu &amp; Inventory</b></summary>
<br>
<img src="docs/diagrams/ssd/ssd-12-menu-inventory.png" alt="SSD-12 Manage Menu and Inventory" width="520">
</details>

### Sequence diagrams (SD)

Each SD opens the box and shows the calls between the page, controller, service and repositories. Simple lookups are drawn without a return arrow where the result is obvious.

<details>
<summary><b>SD-01: Place Order via QR Code</b></summary>
<br>
<img src="docs/diagrams/sd/sd-01-place-order.png" alt="SD-01 Place Order via QR Code">
</details>

<details>
<summary><b>SD-02: Track Order Status</b></summary>
<br>
<img src="docs/diagrams/sd/sd-02-track-order.png" alt="SD-02 Track Order Status">
</details>

<details>
<summary><b>SD-03: Earn Loyalty Points</b></summary>
<br>
<img src="docs/diagrams/sd/sd-03-earn-loyalty-points.png" alt="SD-03 Earn Loyalty Points">
</details>

<details>
<summary><b>SD-04: Redeem Points / Apply Coupon</b></summary>
<br>
<img src="docs/diagrams/sd/sd-04-redeem-points-coupon.png" alt="SD-04 Redeem Points / Apply Coupon">
</details>

<details>
<summary><b>SD-05: Set &amp; Monitor Spending Limit</b></summary>
<br>
<img src="docs/diagrams/sd/sd-05-spending-limit.png" alt="SD-05 Set and Monitor Spending Limit">
</details>

<details>
<summary><b>SD-06: Receive Order Notification</b></summary>
<br>
<img src="docs/diagrams/sd/sd-06-order-notification.png" alt="SD-06 Receive Order Notification">
</details>

<details>
<summary><b>SD-07: Manage Table Status</b></summary>
<br>
<img src="docs/diagrams/sd/sd-07-table-status.png" alt="SD-07 Manage Table Status">
</details>

<details>
<summary><b>SD-08: Handle Special Requests</b></summary>
<br>
<img src="docs/diagrams/sd/sd-08-special-requests.png" alt="SD-08 Handle Special Requests">
</details>

<details>
<summary><b>SD-09: Create Discount / Coupon Campaign</b></summary>
<br>
<img src="docs/diagrams/sd/sd-09-create-campaign.png" alt="SD-09 Create Discount / Coupon Campaign">
</details>

<details>
<summary><b>SD-10: View Sales &amp; Rewards Analytics</b></summary>
<br>
<img src="docs/diagrams/sd/sd-10-analytics.png" alt="SD-10 View Sales and Rewards Analytics">
</details>

<details>
<summary><b>SD-11: Receive Low-Stock Alert</b></summary>
<br>
<img src="docs/diagrams/sd/sd-11-low-stock-alert.png" alt="SD-11 Receive Low-Stock Alert">
</details>

<details>
<summary><b>SD-12: Manage Menu &amp; Inventory</b></summary>
<br>
<img src="docs/diagrams/sd/sd-12-menu-inventory.png" alt="SD-12 Manage Menu and Inventory">
</details>

### Control flow diagrams

**One order, from scan to payment**

<img src="docs/diagrams/control-flow/cfg-00-order-lifecycle.png" alt="End-to-end control flow of one order" width="640">

**Control flow graphs of the main service methods**

Cyclomatic complexity, V(G) = E − N + 2, gives the number of independent paths to cover in basis path testing.

| Method | Edges (E) | Nodes (N) | V(G) |
|---|---|---|---|
| `placeOrder()` | 33 | 26 | 9 |
| `applyDiscount()` | 35 | 26 | 11 |
| `earnLoyaltyPoints()` | 16 | 13 | 5 |
| `updateTableStatus()` | 13 | 11 | 4 |
| `checkSpendingLimit()` | 15 | 12 | 5 |

A compound condition (`&&`, `||`) counts as one decision, and null-default expressions are not counted. All returns lead to one Exit node.

<details>
<summary><b>placeOrder()</b></summary>
<br>
<img src="docs/diagrams/control-flow/cfg-01-place-order.png" alt="Control flow graph of placeOrder()">
</details>

<details>
<summary><b>applyDiscount()</b></summary>
<br>
<img src="docs/diagrams/control-flow/cfg-02-apply-discount.png" alt="Control flow graph of applyDiscount()">
</details>

<details>
<summary><b>earnLoyaltyPoints()</b></summary>
<br>
<img src="docs/diagrams/control-flow/cfg-03-earn-loyalty-points.png" alt="Control flow graph of earnLoyaltyPoints()">
</details>

<details>
<summary><b>updateTableStatus()</b></summary>
<br>
<img src="docs/diagrams/control-flow/cfg-04-update-table-status.png" alt="Control flow graph of updateTableStatus()">
</details>

<details>
<summary><b>checkSpendingLimit()</b></summary>
<br>
<img src="docs/diagrams/control-flow/cfg-05-check-spending-limit.png" alt="Control flow graph of checkSpendingLimit()">
</details>

## API

Requests and responses are JSON. Login sets a session cookie, and staff and admin routes check the user's role.

| Method | Route | Access |
|---|---|---|
| POST | `/api/login`, `/api/signup`, `/api/logout` | Public |
| GET | `/api/me` | Public |
| GET | `/api/menu/{tableId}` | Logged in |
| POST | `/api/orders` | Logged in |
| GET | `/api/orders/mine` | Logged in |
| GET | `/api/orders/{orderId}/track` | Logged in |
| POST | `/api/orders/{orderId}/discount` | Logged in |
| POST | `/api/orders/{orderId}/pay` | Logged in |
| GET, POST | `/api/customer/spending-limit` | Logged in |
| GET | `/api/customer/loyalty` | Logged in |
| GET | `/api/staff/notifications` | Staff |
| POST | `/api/staff/orders/{orderId}/acknowledge` | Staff |
| POST | `/api/staff/orders/{orderId}/stage` | Staff |
| GET | `/api/staff/tables` | Staff |
| POST | `/api/staff/tables/{tableId}/status` | Staff |
| GET | `/api/staff/special-requests` | Staff |
| GET | `/api/admin/analytics` | Admin |
| GET, POST | `/api/admin/campaigns` | Admin |
| DELETE | `/api/admin/campaigns/{campaignId}` | Admin |
| GET, POST | `/api/admin/menu` | Admin |
| PUT, DELETE | `/api/admin/menu/{itemId}` | Admin |
| GET | `/api/admin/inventory` | Admin |
| POST | `/api/admin/inventory/{itemId}/restock` | Admin |

`DELETE` deactivates a campaign or menu item. It does not remove the record.

## Design and implementation differences

The use case specification (Deliverable 02) goes further than this version in a few places:

| Area | Specification | This version |
|---|---|---|
| Order notifications | WebSocket push, with escalation | Dashboard checks every 10 seconds, no escalation; notifications are lost on restart |
| Order tracking | Live updates | Customer checks the status on demand |
| Payment | Cash, card or wallet | Marks the order as paid; no payment gateway |
| Points and coupons | Partial redemption, single-use coupons | Uses as many points as the bill allows; coupons can be reused on other orders |
| Campaigns | Drafts and per-item campaigns | Published at once, for the whole order |
| Analytics | Filters, charts, PDF and CSV export | Summary cards |
| Passwords | Not specified | Stored as plain text, so use this version for demos only |
