-- ==============================================================================
-- CMPE344 — Database Management Systems and Programming II
-- Food Delivery Management System — Database Views
-- ==============================================================================

-- ==============================================================================
-- VIEW 1: vw_active_restaurant_menus
-- Flattens active restaurants with available menu dishes and category icons
-- ==============================================================================
CREATE OR REPLACE VIEW vw_active_restaurant_menus AS
SELECT
    r.id AS restaurant_id,
    r.name AS restaurant_name,
    r.cuisine_type,
    r.rating AS restaurant_rating,
    r.delivery_eta_mins,
    r.delivery_fee,
    m.id AS menu_item_id,
    m.title AS dish_name,
    m.description AS dish_description,
    m.category,
    COALESCE(c.icon, '🍽️') AS category_icon,
    m.price,
    m.calories,
    m.is_featured,
    m.is_available
FROM restaurants r
INNER JOIN menu_items m ON r.id = m.restaurant_id
LEFT JOIN categories c ON m.category = c.name
WHERE r.is_active = TRUE AND m.is_available = TRUE;

-- ==============================================================================
-- VIEW 2: vw_detailed_order_history
-- Consolidates customer, restaurant, delivery, and review details
-- ==============================================================================
CREATE OR REPLACE VIEW vw_detailed_order_history AS
SELECT
    o.id AS order_id,
    o.created_at AS order_date,
    u.id AS customer_id,
    u.full_name AS customer_name,
    u.email AS customer_email,
    r.id AS restaurant_id,
    r.name AS restaurant_name,
    a.street_address || ', ' || a.city AS delivery_address,
    o.subtotal_amount,
    o.delivery_fee,
    o.discount_amount,
    o.total_amount,
    o.status AS order_status,
    o.payment_method,
    o.payment_status,
    d.status AS delivery_status,
    c.full_name AS courier_name,
    rev.rating AS customer_rating,
    rev.comment AS customer_review
FROM orders o
INNER JOIN users u ON o.customer_id = u.id
INNER JOIN restaurants r ON o.restaurant_id = r.id
INNER JOIN addresses a ON o.address_id = a.id
LEFT JOIN deliveries d ON o.id = d.order_id
LEFT JOIN users c ON d.courier_id = c.id
LEFT JOIN reviews rev ON o.id = rev.order_id;

-- ==============================================================================
-- VIEW 3: vw_courier_active_deliveries
-- Shows couriers their pending pickup and in-transit delivery assignments
-- ==============================================================================
CREATE OR REPLACE VIEW vw_courier_active_deliveries AS
SELECT
    d.id AS delivery_id,
    d.order_id,
    d.status AS delivery_status,
    d.estimated_delivery_minutes,
    d.pickup_time,
    c.id AS courier_id,
    c.full_name AS courier_name,
    c.phone AS courier_phone,
    r.name AS restaurant_name,
    r.address AS restaurant_address,
    r.phone AS restaurant_phone,
    u.full_name AS customer_name,
    u.phone AS customer_phone,
    a.street_address || ', ' || a.city AS customer_address,
    o.total_amount,
    o.payment_method,
    o.status AS order_status
FROM deliveries d
INNER JOIN orders o ON d.order_id = o.id
INNER JOIN restaurants r ON o.restaurant_id = r.id
INNER JOIN users u ON o.customer_id = u.id
INNER JOIN addresses a ON o.address_id = a.id
LEFT JOIN users c ON d.courier_id = c.id
WHERE d.status IN ('assigned', 'picked_up', 'in_transit')
  AND o.status != 'cancelled';
