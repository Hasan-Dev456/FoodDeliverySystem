BEGIN;
-- ==============================================================================
-- CMPE344 — Database Management Systems and Programming II
-- Food Delivery Management System — Data Definition Language (DDL)
-- Target DBMS: PostgreSQL 15+ (Supabase)
-- ==============================================================================

-- Initial setup only: do not run against existing tables. No automatic teardown.

-- ==============================================================================
-- 1. USERS TABLE
-- Stores credentials, personal info, and role-based permissions
-- ==============================================================================
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    phone VARCHAR(30),
    role VARCHAR(30) NOT NULL DEFAULT 'customer'
        CHECK (role IN ('customer', 'owner', 'courier', 'admin')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_email ON users(email);

-- ==============================================================================
-- 2. ADDRESSES TABLE
-- Stores delivery locations associated with users (1:N relationship)
-- ==============================================================================
CREATE TABLE addresses (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(60) NOT NULL DEFAULT 'Home', -- e.g., 'Home', 'Work', 'Dorm'
    street_address TEXT NOT NULL,
    city VARCHAR(100) NOT NULL,
    postal_code VARCHAR(20),
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_addresses_user ON addresses(user_id);

-- ==============================================================================
-- 3. RESTAURANTS TABLE
-- Stores restaurant entities, tied to a user with role 'owner'
-- ==============================================================================
CREATE TABLE restaurants (
    id SERIAL PRIMARY KEY,
    owner_id INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    cuisine_type VARCHAR(60) NOT NULL DEFAULT 'Fast Food',
    phone VARCHAR(30),
    email VARCHAR(255),
    address TEXT NOT NULL,
    rating NUMERIC(3,2) NOT NULL DEFAULT 5.00 CHECK (rating >= 1.00 AND rating <= 5.00),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_restaurants_cuisine ON restaurants(cuisine_type);
CREATE INDEX idx_restaurants_owner ON restaurants(owner_id);

-- ==============================================================================
-- 4. MENU_ITEMS TABLE
-- Food items offered by each restaurant (1:N relationship with restaurants)
-- ==============================================================================
CREATE TABLE menu_items (
    id SERIAL PRIMARY KEY,
    restaurant_id INT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    description TEXT,
    category VARCHAR(60) NOT NULL DEFAULT 'Main Course',
    price NUMERIC(10,2) NOT NULL CHECK (price >= 0.00),
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_menu_items_restaurant ON menu_items(restaurant_id);
CREATE INDEX idx_menu_items_category ON menu_items(category);

-- ==============================================================================
-- 5. ORDERS TABLE
-- High-level order transaction placed by a customer to a restaurant
-- ==============================================================================
CREATE TABLE orders (
    id SERIAL PRIMARY KEY,
    customer_id INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    restaurant_id INT NOT NULL REFERENCES restaurants(id) ON DELETE RESTRICT,
    address_id INT NOT NULL REFERENCES addresses(id) ON DELETE RESTRICT,
    total_amount NUMERIC(10,2) NOT NULL DEFAULT 0.00 CHECK (total_amount >= 0.00),
    status VARCHAR(30) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'preparing', 'on_the_way', 'delivered', 'cancelled')),
    payment_method VARCHAR(40) NOT NULL DEFAULT 'credit_card'
        CHECK (payment_method IN ('credit_card', 'cash_on_delivery', 'online_wallet')),
    payment_status VARCHAR(30) NOT NULL DEFAULT 'paid'
        CHECK (payment_status IN ('pending', 'paid', 'refunded')),
    special_instructions TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_orders_customer ON orders(customer_id);
CREATE INDEX idx_orders_restaurant ON orders(restaurant_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_created ON orders(created_at);

-- ==============================================================================
-- 6. ORDER_ITEMS TABLE
-- Line items within each order (junction table resolving M:N between orders & menu_items)
-- ==============================================================================
CREATE TABLE order_items (
    id SERIAL PRIMARY KEY,
    order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    menu_item_id INT NOT NULL REFERENCES menu_items(id) ON DELETE RESTRICT,
    quantity INT NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(10,2) NOT NULL CHECK (unit_price >= 0.00),
    subtotal NUMERIC(10,2) GENERATED ALWAYS AS (quantity * unit_price) STORED
);

CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_order_items_menu ON order_items(menu_item_id);

-- ==============================================================================
-- 7. DELIVERIES TABLE
-- Delivery fulfillment records assigned to couriers (1:1 with orders)
-- ==============================================================================
CREATE TABLE deliveries (
    id SERIAL PRIMARY KEY,
    order_id INT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    courier_id INT REFERENCES users(id) ON DELETE SET NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'assigned'
        CHECK (status IN ('assigned', 'picked_up', 'in_transit', 'delivered', 'failed')),
    estimated_delivery_minutes INT DEFAULT 30 CHECK (estimated_delivery_minutes > 0),
    pickup_time TIMESTAMP WITH TIME ZONE,
    delivery_time TIMESTAMP WITH TIME ZONE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_deliveries_courier ON deliveries(courier_id);
CREATE INDEX idx_deliveries_status ON deliveries(status);

-- ==============================================================================
-- 8. REVIEWS TABLE
-- Customer reviews and ratings for restaurants/orders
-- ==============================================================================
CREATE TABLE reviews (
    id SERIAL PRIMARY KEY,
    order_id INT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    customer_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    restaurant_id INT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_reviews_restaurant ON reviews(restaurant_id);
CREATE INDEX idx_reviews_rating ON reviews(rating);

-- This app uses server-side SQL only; do not expose tables through the Supabase Data API.
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
COMMIT;
