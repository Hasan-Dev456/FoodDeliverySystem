-- ==============================================================================
-- CMPE344 — Database Management Systems and Programming II
-- Food Delivery Management System — User-Defined Functions (PL/pgSQL)
-- ==============================================================================

-- ==============================================================================
-- FUNCTION 1: fn_calculate_order_total
-- Purpose: Calculates the net payable total for an order (items subtotal + delivery_fee - discount).
-- ==============================================================================
CREATE OR REPLACE FUNCTION fn_calculate_order_total(p_order_id INT)
RETURNS NUMERIC AS $$
DECLARE
    v_items_subtotal NUMERIC(10,2) := 0.00;
    v_delivery_fee   NUMERIC(10,2) := 0.00;
    v_discount       NUMERIC(10,2) := 0.00;
BEGIN
    SELECT COALESCE(SUM(quantity * unit_price), 0.00)
    INTO v_items_subtotal
    FROM order_items
    WHERE order_id = p_order_id;

    SELECT COALESCE(delivery_fee, 0.00), COALESCE(discount_amount, 0.00)
    INTO v_delivery_fee, v_discount
    FROM orders
    WHERE id = p_order_id;

    RETURN GREATEST(0.00, COALESCE(v_items_subtotal, 0.00) + COALESCE(v_delivery_fee, 0.00) - COALESCE(v_discount, 0.00));
END;
$$ LANGUAGE plpgsql;

-- ==============================================================================
-- FUNCTION 2: fn_get_restaurant_avg_rating
-- Purpose: Computes the rounded average rating score for a restaurant from customer reviews.
-- ==============================================================================
CREATE OR REPLACE FUNCTION fn_get_restaurant_avg_rating(p_restaurant_id INT)
RETURNS NUMERIC AS $$
DECLARE
    v_avg_rating NUMERIC(3,2) := 5.00;
BEGIN
    SELECT COALESCE(ROUND(AVG(rating)::numeric, 2), 5.00)
    INTO v_avg_rating
    FROM reviews
    WHERE restaurant_id = p_restaurant_id;

    RETURN v_avg_rating;
END;
$$ LANGUAGE plpgsql;

-- ==============================================================================
-- FUNCTION 3: fn_get_customer_lifetime_stats
-- Purpose: Returns a summary table of a customer's order count, delivered orders,
--          lifetime spend, average ticket size, and favorite cuisine.
-- ==============================================================================
CREATE OR REPLACE FUNCTION fn_get_customer_lifetime_stats(p_user_id INT)
RETURNS TABLE (
    customer_id INT,
    full_name VARCHAR,
    total_orders BIGINT,
    delivered_orders BIGINT,
    lifetime_spend NUMERIC,
    avg_order_value NUMERIC,
    favorite_cuisine VARCHAR
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        u.id AS customer_id,
        u.full_name,
        COUNT(o.id) AS total_orders,
        COUNT(CASE WHEN o.status = 'delivered' THEN 1 END) AS delivered_orders,
        COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN o.total_amount ELSE 0 END), 0.00) AS lifetime_spend,
        ROUND(COALESCE(AVG(CASE WHEN o.status != 'cancelled' THEN o.total_amount END), 0.00), 2) AS avg_order_value,
        COALESCE((
            SELECT r2.cuisine_type
            FROM orders o2
            INNER JOIN restaurants r2 ON r2.id = o2.restaurant_id
            WHERE o2.customer_id = u.id AND o2.status != 'cancelled'
            GROUP BY r2.cuisine_type
            ORDER BY COUNT(*) DESC, SUM(o2.total_amount) DESC
            LIMIT 1
        ), 'None'::VARCHAR) AS favorite_cuisine
    FROM users u
    LEFT JOIN orders o ON o.customer_id = u.id
    WHERE u.id = p_user_id
    GROUP BY u.id, u.full_name;
END;
$$ LANGUAGE plpgsql;
