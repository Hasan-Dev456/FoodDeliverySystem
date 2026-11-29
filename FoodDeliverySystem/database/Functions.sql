-- ==============================================================================
-- CMPE344 — Database Management Systems and Programming II
-- Food Delivery Management System — User-Defined Functions (PL/pgSQL)
-- NOTE FOR INSTRUCTOR: Implemented in PL/pgSQL (PostgreSQL procedural language)
-- ==============================================================================

-- ==============================================================================
-- FUNCTION 1: Calculate Order Total Amount
-- Purpose: Dynamically calculates the sum of all item subtotals for an order.
-- ==============================================================================
CREATE OR REPLACE FUNCTION fn_calculate_order_total(p_order_id INT)
RETURNS NUMERIC AS $$
DECLARE
    v_total NUMERIC(10,2) := 0.00;
BEGIN
    SELECT COALESCE(SUM(quantity * unit_price), 0.00)
    INTO v_total
    FROM order_items
    WHERE order_id = p_order_id;

    RETURN v_total;
END;
$$ LANGUAGE plpgsql;

-- Example Execution:
-- SELECT fn_calculate_order_total(1);

-- ==============================================================================
-- FUNCTION 2: Calculate Restaurant Average Rating
-- Purpose: Computes the rounded average rating score for a restaurant from reviews.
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

-- Example Execution:
-- SELECT fn_get_restaurant_avg_rating(1);
