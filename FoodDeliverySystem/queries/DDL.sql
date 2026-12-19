BEGIN;
-- ==============================================================================
-- CMPE344 — Database Management Systems and Programming II
-- Food Delivery Management System (CampusBites) — Data Definition Language (DDL)
-- Target DBMS: PostgreSQL 15+ (Supabase Cloud)
-- ==============================================================================

-- ==============================================================================
-- 1. USER_GROUPS TABLE
-- Defines role groups and system capabilities (admin, owner, courier, customer, tech_staff)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS user_groups (
    id SERIAL PRIMARY KEY,
    code VARCHAR(40) NOT NULL UNIQUE,
    name VARCHAR(80) NOT NULL,
    description TEXT,
    can_access_admin BOOLEAN NOT NULL DEFAULT FALSE,
    can_manage_restaurants BOOLEAN NOT NULL DEFAULT FALSE,
    can_deliver BOOLEAN NOT NULL DEFAULT FALSE,
    can_order BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 2. USERS TABLE
-- Stores authentication credentials, personal info, and foreign key to user_groups
-- ==============================================================================
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(100) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    phone VARCHAR(30),
    role VARCHAR(40) NOT NULL DEFAULT 'customer'
        REFERENCES user_groups(code) ON UPDATE CASCADE ON DELETE RESTRICT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_login TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);

-- ==============================================================================
-- 3. ADDRESSES TABLE
-- Delivery locations associated with users (1:N relationship)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS addresses (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(60) NOT NULL DEFAULT 'Home',
    street_address TEXT NOT NULL,
    city VARCHAR(100) NOT NULL DEFAULT 'Nicosia',
    postal_code VARCHAR(20),
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_addresses_user ON addresses(user_id);

-- ==============================================================================
-- 4. CATEGORIES TABLE
-- Normalized food categories with emoji icons and display ordering
-- ==============================================================================
CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(60) NOT NULL UNIQUE,
    icon VARCHAR(20) NOT NULL DEFAULT '🍽️',
    description TEXT,
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 5. RESTAURANTS TABLE
-- Food service businesses managed by users with restaurant ownership permissions
-- ==============================================================================
CREATE TABLE IF NOT EXISTS restaurants (
    id SERIAL PRIMARY KEY,
    owner_id INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    cuisine_type VARCHAR(60) NOT NULL DEFAULT 'Fast Food',
    phone VARCHAR(30),
    email VARCHAR(255),
    address TEXT NOT NULL,
    image_url TEXT,
    delivery_eta_mins INT NOT NULL DEFAULT 25 CHECK (delivery_eta_mins > 0),
    delivery_fee NUMERIC(10,2) NOT NULL DEFAULT 25.00 CHECK (delivery_fee >= 0.00),
    min_order_amount NUMERIC(10,2) NOT NULL DEFAULT 100.00 CHECK (min_order_amount >= 0.00),
    rating NUMERIC(3,2) NOT NULL DEFAULT 5.00 CHECK (rating >= 1.00 AND rating <= 5.00),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_restaurants_cuisine ON restaurants(cuisine_type);
CREATE INDEX IF NOT EXISTS idx_restaurants_owner ON restaurants(owner_id);

-- ==============================================================================
-- 6. MENU_ITEMS TABLE
-- Dishes and beverages offered by each restaurant (1:N with restaurants & categories)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS menu_items (
    id SERIAL PRIMARY KEY,
    restaurant_id INT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    description TEXT,
    category VARCHAR(60) NOT NULL DEFAULT 'Burgers'
        REFERENCES categories(name) ON UPDATE CASCADE ON DELETE RESTRICT,
    price NUMERIC(10,2) NOT NULL CHECK (price >= 0.00),
    calories INT NOT NULL DEFAULT 450 CHECK (calories >= 0),
    prep_time_mins INT NOT NULL DEFAULT 15 CHECK (prep_time_mins > 0),
    image_url TEXT,
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_menu_items_restaurant ON menu_items(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_category ON menu_items(category);

-- ==============================================================================
-- 7. ORDERS TABLE
-- Order transaction header placed by a customer at a restaurant
-- ==============================================================================
CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    customer_id INT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    restaurant_id INT NOT NULL REFERENCES restaurants(id) ON DELETE RESTRICT,
    address_id INT NOT NULL REFERENCES addresses(id) ON DELETE RESTRICT,
    subtotal_amount NUMERIC(10,2) NOT NULL DEFAULT 0.00 CHECK (subtotal_amount >= 0.00),
    delivery_fee NUMERIC(10,2) NOT NULL DEFAULT 0.00 CHECK (delivery_fee >= 0.00),
    discount_amount NUMERIC(10,2) NOT NULL DEFAULT 0.00 CHECK (discount_amount >= 0.00),
    total_amount NUMERIC(10,2) NOT NULL DEFAULT 0.00 CHECK (total_amount >= 0.00),
    status VARCHAR(30) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'preparing', 'on_the_way', 'delivered', 'cancelled')),
    payment_method VARCHAR(40) NOT NULL DEFAULT 'credit_card'
        CHECK (payment_method IN ('credit_card', 'cash_on_delivery', 'online_wallet', 'campus_card')),
    payment_status VARCHAR(30) NOT NULL DEFAULT 'paid'
        CHECK (payment_status IN ('pending', 'paid', 'refunded')),
    special_instructions TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_restaurant ON orders(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);

-- ==============================================================================
-- 8. ORDER_ITEMS TABLE
-- Line items within each order (resolves M:N between orders and menu_items)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    menu_item_id INT NOT NULL REFERENCES menu_items(id) ON DELETE RESTRICT,
    quantity INT NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(10,2) NOT NULL CHECK (unit_price >= 0.00),
    subtotal NUMERIC(10,2) GENERATED ALWAYS AS (quantity * unit_price) STORED
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_menu ON order_items(menu_item_id);

-- ==============================================================================
-- 9. DELIVERIES TABLE
-- Courier dispatch and fulfillment tracking (1:1 with orders)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS deliveries (
    id SERIAL PRIMARY KEY,
    order_id INT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    courier_id INT REFERENCES users(id) ON DELETE SET NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'assigned'
        CHECK (status IN ('assigned', 'picked_up', 'in_transit', 'delivered', 'failed')),
    estimated_delivery_minutes INT NOT NULL DEFAULT 30 CHECK (estimated_delivery_minutes > 0),
    pickup_time TIMESTAMP WITH TIME ZONE,
    delivery_time TIMESTAMP WITH TIME ZONE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_deliveries_courier ON deliveries(courier_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_status ON deliveries(status);

-- ==============================================================================
-- 10. REVIEWS TABLE
-- Verified customer reviews and ratings for completed orders (1:1 with orders)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS reviews (
    id SERIAL PRIMARY KEY,
    order_id INT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    customer_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    restaurant_id INT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_reviews_restaurant ON reviews(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_reviews_rating ON reviews(rating);

-- Enable Row Level Security (server-side PostgreSQL role bypasses RLS safely while locking public PostgREST API)
ALTER TABLE public.user_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

COMMIT;
