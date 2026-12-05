-- ==============================================================================
-- CMPE344 — Database Management Systems and Programming II
-- Food Delivery Management System — Stored Procedures (PL/pgSQL)
-- NOTE FOR INSTRUCTOR: Implemented in PL/pgSQL (PostgreSQL procedural language)
-- ==============================================================================

-- ==============================================================================
-- PROCEDURE 1: sp_place_order
-- Purpose: Transactionally creates a new customer order header and returns the order ID.
-- ==============================================================================
CREATE OR REPLACE PROCEDURE sp_place_order(
    IN p_customer_id INT,
    IN p_restaurant_id INT,
    IN p_address_id INT,
    IN p_payment_method VARCHAR(40),
    IN p_special_instructions TEXT,
    OUT p_new_order_id INT
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_customer_role VARCHAR(30);
    v_restaurant_active BOOLEAN;
BEGIN
    -- Verification 1: Verify customer role
    SELECT role INTO v_customer_role FROM users WHERE id = p_customer_id;
    IF v_customer_role IS NULL THEN
        RAISE EXCEPTION 'Customer ID % does not exist', p_customer_id;
    END IF;

    -- Verification 2: Verify restaurant is open/active
    SELECT is_active INTO v_restaurant_active FROM restaurants WHERE id = p_restaurant_id;
    IF v_restaurant_active IS NOT TRUE THEN
        RAISE EXCEPTION 'Restaurant ID % is currently inactive or closed', p_restaurant_id;
    END IF;

    -- Insert order header (total starts at 0.00 until order_items are added)
    INSERT INTO orders (
        customer_id, 
        restaurant_id, 
        address_id, 
        total_amount, 
        status, 
        payment_method, 
        payment_status, 
        special_instructions,
        created_at
    )
    VALUES (
        p_customer_id, 
        p_restaurant_id, 
        p_address_id, 
        0.00, 
        'pending', 
        p_payment_method, 
        'paid', 
        p_special_instructions,
        CURRENT_TIMESTAMP
    )
    RETURNING id INTO p_new_order_id;

    -- Automatically initialize an unassigned delivery tracking record
    INSERT INTO deliveries (order_id, status, estimated_delivery_minutes, created_at)
    VALUES (p_new_order_id, 'assigned', 30, CURRENT_TIMESTAMP);

    COMMIT;
END;
$$;

-- Example Call:
-- CALL sp_place_order(6, 1, 1, 'credit_card', 'Ring dorm bell twice', NULL);

-- ==============================================================================
-- PROCEDURE 2: sp_complete_delivery
-- Purpose: Marks a delivery as completed, sets timestamps, and updates order status.
-- ==============================================================================
CREATE OR REPLACE PROCEDURE sp_complete_delivery(
    IN p_order_id INT,
    IN p_courier_id INT,
    IN p_notes TEXT
)
LANGUAGE plpgsql
AS $$
BEGIN
    -- Update delivery record
    UPDATE deliveries
    SET 
        status = 'delivered',
        delivery_time = CURRENT_TIMESTAMP,
        courier_id = COALESCE(courier_id, p_courier_id),
        notes = p_notes
    WHERE order_id = p_order_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'No delivery found for order ID %', p_order_id;
    END IF;

    -- Synchronize order status
    UPDATE orders
    SET status = 'delivered', updated_at = CURRENT_TIMESTAMP
    WHERE id = p_order_id;

    COMMIT;
END;
$$;

-- Example Call:
-- CALL sp_complete_delivery(4, 5, 'Delivered directly to customer hand.');
