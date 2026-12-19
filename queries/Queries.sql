-- ==============================================================================
-- CMPE344 — Database Management Systems and Programming II
-- Food Delivery Management System — Statistical Management SQL Queries (8 Queries)
-- Demonstrates: Multi-table JOINs, Subqueries, CTEs, GROUP BY, HAVING, ORDER BY,
--               SUM, AVG, COUNT, CASE, and Date/Time Arithmetic
-- ==============================================================================

-- ==============================================================================
-- QUERY 1: Restaurant Revenue & Order Volume Breakdown
-- Demonstrates: LEFT JOIN, COUNT, SUM, AVG, GROUP BY, ORDER BY
-- ==============================================================================
SELECT
    r.id AS restaurant_id,
    r.name AS restaurant_name,
    r.cuisine_type,
    r.rating AS current_rating,
    COUNT(o.id) AS total_orders,
    COALESCE(SUM(o.total_amount), 0.00) AS total_revenue,
    ROUND(COALESCE(AVG(o.total_amount), 0.00), 2) AS average_order_value
FROM restaurants r
LEFT JOIN orders o ON r.id = o.restaurant_id AND o.status != 'cancelled'
GROUP BY r.id, r.name, r.cuisine_type, r.rating
ORDER BY total_revenue DESC;

-- ==============================================================================
-- QUERY 2: Top-Spending VIP Customers
-- Demonstrates: INNER JOIN, COUNT, SUM, AVG, GROUP BY, HAVING, ORDER BY, LIMIT
-- ==============================================================================
SELECT
    u.id AS customer_id,
    u.full_name,
    u.email,
    COUNT(o.id) AS completed_orders,
    SUM(o.total_amount) AS total_spent,
    ROUND(AVG(o.total_amount), 2) AS average_order_spend
FROM users u
INNER JOIN orders o ON u.id = o.customer_id
WHERE o.status = 'delivered'
GROUP BY u.id, u.full_name, u.email
HAVING COUNT(o.id) >= 1
ORDER BY total_spent DESC
LIMIT 10;

-- ==============================================================================
-- QUERY 3: Best-Selling Menu Items by Quantity & Gross Revenue
-- Demonstrates: 4-table JOIN (menu_items, order_items, orders, restaurants), SUM, COUNT, GROUP BY
-- ==============================================================================
SELECT
    m.id AS menu_item_id,
    m.title AS dish_name,
    m.category,
    r.name AS restaurant_name,
    COUNT(oi.id) AS times_ordered,
    SUM(oi.quantity) AS total_units_sold,
    SUM(oi.subtotal) AS gross_sales
FROM menu_items m
INNER JOIN order_items oi ON m.id = oi.menu_item_id
INNER JOIN orders o ON oi.order_id = o.id
INNER JOIN restaurants r ON m.restaurant_id = r.id
WHERE o.status != 'cancelled'
GROUP BY m.id, m.title, m.category, r.name
ORDER BY total_units_sold DESC, gross_sales DESC;

-- ==============================================================================
-- QUERY 4: Restaurants Performing Above System-Wide Average Rating
-- Demonstrates: Scalar Subquery with AVG(), INNER JOIN, GROUP BY, HAVING, ORDER BY
-- ==============================================================================
SELECT
    r.id AS restaurant_id,
    r.name AS restaurant_name,
    r.cuisine_type,
    ROUND(AVG(rev.rating), 2) AS actual_average_rating,
    ROUND((SELECT AVG(rating) FROM reviews), 2) AS global_average_rating,
    COUNT(rev.id) AS review_count
FROM restaurants r
INNER JOIN reviews rev ON r.id = rev.restaurant_id
GROUP BY r.id, r.name, r.cuisine_type
HAVING AVG(rev.rating) >= (
    SELECT AVG(rating) FROM reviews
)
ORDER BY actual_average_rating DESC, review_count DESC;

-- ==============================================================================
-- QUERY 5: Courier Delivery Performance & Speed Analysis
-- Demonstrates: LEFT JOIN, EXTRACT(EPOCH), COUNT, AVG, CASE, GROUP BY, ORDER BY
-- ==============================================================================
SELECT
    u.id AS courier_id,
    u.full_name AS courier_name,
    u.phone,
    COUNT(d.id) AS total_deliveries_handled,
    COUNT(CASE WHEN d.status = 'delivered' THEN 1 END) AS successful_deliveries,
    ROUND(
        AVG(
            CASE
                WHEN d.delivery_time IS NOT NULL AND d.pickup_time IS NOT NULL
                THEN EXTRACT(EPOCH FROM (d.delivery_time - d.pickup_time)) / 60.0
            END
        )::numeric, 1
    ) AS avg_delivery_minutes
FROM users u
LEFT JOIN deliveries d ON u.id = d.courier_id
WHERE u.role = 'courier'
GROUP BY u.id, u.full_name, u.phone
ORDER BY successful_deliveries DESC, avg_delivery_minutes ASC NULLS LAST;

-- ==============================================================================
-- QUERY 6: Daily Sales & Order Pipeline Trend
-- Demonstrates: DATE_TRUNC, COUNT, CASE, SUM, AVG, GROUP BY, ORDER BY
-- ==============================================================================
SELECT
    TO_CHAR(DATE_TRUNC('day', o.created_at), 'YYYY-MM-DD') AS order_date,
    COUNT(o.id) AS order_volume,
    COUNT(CASE WHEN o.status = 'delivered' THEN 1 END) AS delivered_count,
    COUNT(CASE WHEN o.status = 'cancelled' THEN 1 END) AS cancelled_count,
    COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN o.total_amount ELSE 0 END), 0.00) AS daily_revenue,
    ROUND(COALESCE(AVG(CASE WHEN o.status != 'cancelled' THEN o.total_amount END), 0.00), 2) AS daily_average_ticket
FROM orders o
GROUP BY DATE_TRUNC('day', o.created_at)
ORDER BY order_date DESC;

-- ==============================================================================
-- QUERY 7: Customer Order Frequency & Churn Segmentation (CTE)
-- Demonstrates: Common Table Expression (WITH), LEFT JOIN, CASE, COUNT, SUM, AVG
-- ==============================================================================
WITH customer_order_counts AS (
    SELECT
        u.id AS user_id,
        u.full_name,
        u.email,
        COUNT(o.id) AS order_count,
        COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN o.total_amount ELSE 0 END), 0.00) AS total_spent
    FROM users u
    LEFT JOIN orders o ON u.id = o.customer_id
    WHERE u.role = 'customer'
    GROUP BY u.id, u.full_name, u.email
)
SELECT
    CASE
        WHEN order_count = 0 THEN '0 Orders (Inactive)'
        WHEN order_count BETWEEN 1 AND 2 THEN '1-2 Orders (Active Regular)'
        ELSE '3+ Orders (Loyal Customer)'
    END AS customer_tier,
    COUNT(user_id) AS total_customers,
    SUM(total_spent) AS total_tier_revenue,
    ROUND(AVG(total_spent), 2) AS avg_spend_per_customer
FROM customer_order_counts
GROUP BY customer_tier
ORDER BY total_tier_revenue DESC;

-- ==============================================================================
-- QUERY 8: Above-Average Order Outliers per Restaurant
-- Demonstrates: Correlated Subquery with AVG(), 3-table INNER JOIN, ORDER BY
-- ==============================================================================
SELECT
    o.id AS order_id,
    TO_CHAR(o.created_at, 'YYYY-MM-DD HH24:MI') AS ordered_at,
    r.name AS restaurant_name,
    u.full_name AS customer_name,
    o.total_amount,
    (
        SELECT ROUND(AVG(o2.total_amount), 2)
        FROM orders o2
        WHERE o2.restaurant_id = o.restaurant_id AND o2.status != 'cancelled'
    ) AS restaurant_avg_order
FROM orders o
INNER JOIN restaurants r ON o.restaurant_id = r.id
INNER JOIN users u ON o.customer_id = u.id
WHERE o.status != 'cancelled'
  AND o.total_amount > (
      SELECT AVG(o_sub.total_amount)
      FROM orders o_sub
      WHERE o_sub.restaurant_id = o.restaurant_id AND o_sub.status != 'cancelled'
  )
ORDER BY o.total_amount DESC;
