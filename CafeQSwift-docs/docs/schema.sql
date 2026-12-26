-- Smart Cafe database for SQL Server.
-- Rebuilt from the queries in the repository classes. Column types, lengths,
-- keys and the sample menu are assumptions: compare with your own database.

CREATE DATABASE smartcafe;
GO
USE smartcafe;
GO

CREATE TABLE users (
    id        NVARCHAR(50)  NOT NULL PRIMARY KEY,
    name      NVARCHAR(100) NOT NULL,
    email     NVARCHAR(150) NOT NULL UNIQUE,
    password  NVARCHAR(255) NOT NULL,
    role      NVARCHAR(20)  NOT NULL   -- customer, staff or admin
);

CREATE TABLE customers (
    id              NVARCHAR(50)  NOT NULL PRIMARY KEY,   -- same id as users
    name            NVARCHAR(100) NOT NULL,
    email           NVARCHAR(150) NOT NULL,
    password        NVARCHAR(255) NOT NULL,
    loyalty_points  INT           NOT NULL DEFAULT 0,
    spending_limit  DECIMAL(10,2) NULL,
    session_total   DECIMAL(10,2) NOT NULL DEFAULT 0
);

CREATE TABLE waiters (
    id        NVARCHAR(50)  NOT NULL PRIMARY KEY,         -- same id as users
    name      NVARCHAR(100) NOT NULL,
    email     NVARCHAR(150) NOT NULL,
    password  NVARCHAR(255) NOT NULL
);

CREATE TABLE tables_floor (
    id               NVARCHAR(10) NOT NULL PRIMARY KEY,
    status           NVARCHAR(30) NOT NULL DEFAULT 'Available',
    assigned_waiter  NVARCHAR(50) NULL REFERENCES waiters(id)
);

CREATE TABLE menu_items (
    id         NVARCHAR(50)  NOT NULL PRIMARY KEY,
    name       NVARCHAR(100) NOT NULL,
    price      DECIMAL(10,2) NOT NULL,
    category   NVARCHAR(50)  NULL,
    available  BIT           NOT NULL DEFAULT 1,
    allergens  NVARCHAR(255) NULL
);

CREATE TABLE inventory (
    item_id    NVARCHAR(50)  NOT NULL PRIMARY KEY REFERENCES menu_items(id),
    name       NVARCHAR(100) NOT NULL,
    stock      INT           NOT NULL DEFAULT 0,
    threshold  INT           NOT NULL DEFAULT 5
);

CREATE TABLE campaigns (
    id              NVARCHAR(50)  NOT NULL PRIMARY KEY,
    name            NVARCHAR(100) NOT NULL,
    discount_type   NVARCHAR(20)  NOT NULL,   -- percentage or fixed
    discount_value  DECIMAL(10,2) NOT NULL,
    coupon_code     NVARCHAR(50)  NOT NULL UNIQUE,
    start_date      DATE          NOT NULL,
    end_date        DATE          NOT NULL,
    status          NVARCHAR(20)  NOT NULL DEFAULT 'Active'
);

CREATE TABLE orders (
    id                      NVARCHAR(20)  NOT NULL PRIMARY KEY,
    table_id                NVARCHAR(10)  NOT NULL REFERENCES tables_floor(id),
    customer_id             NVARCHAR(50)  NOT NULL REFERENCES customers(id),
    status                  NVARCHAR(30)  NOT NULL DEFAULT 'Pending',
    subtotal                DECIMAL(10,2) NOT NULL,
    discount                DECIMAL(10,2) NOT NULL DEFAULT 0,
    total                   DECIMAL(10,2) NOT NULL,
    special_requests        NVARCHAR(500) NULL,
    paid                    BIT           NOT NULL DEFAULT 0,
    created_at              DATETIME2     NOT NULL,
    served_at               DATETIME2     NULL,
    discount_type           NVARCHAR(20)  NULL,   -- coupon or points
    coupon_used             NVARCHAR(50)  NULL,
    points_credited         BIT           NOT NULL DEFAULT 0,
    special_request_status  NVARCHAR(30)  NULL
);

CREATE TABLE order_items (
    id            BIGINT IDENTITY(1,1) PRIMARY KEY,
    order_id      NVARCHAR(20)  NOT NULL REFERENCES orders(id),
    menu_item_id  NVARCHAR(50)  NOT NULL REFERENCES menu_items(id),
    name          NVARCHAR(100) NOT NULL,
    qty           INT           NOT NULL,
    price         DECIMAL(10,2) NOT NULL,
    special_note  NVARCHAR(255) NULL
);

CREATE TABLE loyalty_history (
    id             BIGINT IDENTITY(1,1) PRIMARY KEY,
    customer_id    NVARCHAR(50) NOT NULL REFERENCES customers(id),
    order_id       NVARCHAR(20) NOT NULL REFERENCES orders(id),
    points_earned  INT          NOT NULL,
    new_balance    INT          NOT NULL,
    credited_at    DATETIME2    NOT NULL
);
GO

-- Demo accounts printed by the application at startup.
-- The waiter must exist before the first run: tables T1 to T12 are created
-- at startup and assigned to the first waiter found.
INSERT INTO users (id, name, email, password, role) VALUES
    ('C1', 'Ali',   'ali@cafe.com',   'password123', 'customer'),
    ('W1', 'Usman', 'usman@cafe.com', 'password123', 'staff'),
    ('A1', 'Admin', 'admin@cafe.com', 'admin123',    'admin');
INSERT INTO customers (id, name, email, password) VALUES
    ('C1', 'Ali', 'ali@cafe.com', 'password123');
INSERT INTO waiters (id, name, email, password) VALUES
    ('W1', 'Usman', 'usman@cafe.com', 'password123');

INSERT INTO menu_items (id, name, price, category, available, allergens) VALUES
    ('M1', 'Cappuccino',     450, 'Beverages', 1, 'Dairy'),
    ('M2', 'Club Sandwich',  650, 'Food',      1, 'Gluten,Egg'),
    ('M3', 'Chocolate Cake', 500, 'Desserts',  1, 'Dairy,Gluten,Egg');
INSERT INTO inventory (item_id, name, stock, threshold) VALUES
    ('M1', 'Cappuccino', 50, 5),
    ('M2', 'Club Sandwich', 30, 5),
    ('M3', 'Chocolate Cake', 20, 5);
GO
