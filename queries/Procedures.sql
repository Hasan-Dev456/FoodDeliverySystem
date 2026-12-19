-- ==============================================================================
-- CMPE344 — Database Management Systems and Programming II
-- Food Delivery Management System — Stored Procedures (PL/pgSQL)
-- ==============================================================================

-- ==============================================================================
-- PROCEDURE 1: sp_place_order
-- Purpose: Validates customer & restaurant, creates a new order header with the
--          restaurant's delivery fee, initializes a delivery tracking record, and
--          returns the newly created order ID.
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
    v_user_exists BOOLEAN;
    v_restaurant_active BOOLEAN;
    v_delivery_fee NUMERIC(10,2);
    v_eta INT;
    v_payment_status VARCHAR(30);
BEGIN
    SELECT EXISTS(SELECT 1 FROM users WHERE id = p_customer_id AND is_active = TRUE)
    INTO v_user_exists;
    IF NOT v_user_exists THEN
        RAISE EXCEPTION 'Active user ID % does not exist', p_customer_id;
    END IF;

    SELECT is_active, delivery_fee, delivery_eta_mins
    INTO v_restaurant_active, v_delivery_fee, v_eta
    FROM restaurants
    WHERE id = p_restaurant_id;

    IF v_restaurant_active IS NOT TRUE THEN
        RAISE EXCEPTION 'Restaurant ID % is currently inactive or closed', p_restaurant_id;
    END IF;

    v_payment_status := CASE
        WHEN p_payment_method = 'cash_on_delivery' THEN 'pending'
        ELSE 'paid'
    END;

    INSERT INTO orders (
        customer_id,
        restaurant_id,
        address_id,
        subtotal_amount,
        delivery_fee,
        discount_amount,
        total_amount,
        status,
        payment_method,
        payment_status,
        special_instructions,
        created_at,
        updated_at
    )
    VALUES (
        p_customer_id,
        p_restaurant_id,
        p_address_id,
        0.00,
        COALESCE(v_delivery_fee, 0.00),
        0.00,
        COALESCE(v_delivery_fee, 0.00),
        'pending',
        p_payment_method,
        v_payment_status,
        p_special_instructions,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    )
    RETURNING id INTO p_new_order_id;

    INSERT INTO deliveries (order_id, status, estimated_delivery_minutes, notes, created_at)
    VALUES (p_new_order_id, 'assigned', COALESCE(v_eta, 30), 'Order placed; awaiting restaurant preparation.', CURRENT_TIMESTAMP);
END;
$$;

-- ==============================================================================
-- PROCEDURE 2: sp_complete_delivery
-- Purpose: Marks a delivery as delivered, assigns courier & timestamps, and
--          synchronizes the parent order status and payment status.
-- ==============================================================================
CREATE OR REPLACE PROCEDURE sp_complete_delivery(
    IN p_order_id INT,
    IN p_courier_id INT,
    IN p_notes TEXT
)
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE deliveries
    SET
        status = 'delivered',
        pickup_time = COALESCE(pickup_time, CURRENT_TIMESTAMP - INTERVAL '15 minutes'),
        delivery_time = CURRENT_TIMESTAMP,
        courier_id = COALESCE(p_courier_id, courier_id),
        notes = COALESCE(NULLIF(p_notes, ''), notes, 'Delivered successfully.')
    WHERE order_id = p_order_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'No delivery record found for order ID %', p_order_id;
    END IF;

    UPDATE orders
    SET
        status = 'delivered',
        payment_status = 'paid',
        updated_at = CURRENT_TIMESTAMP
    WHERE id = p_order_id;
END;
$$;

-- ==============================================================================
-- PROCEDURE 3: sp_apply_order_discount
-- Purpose: Applies a percentage promotional discount (0..100%) to an order and
--          recalculates its net total_amount.
-- ==============================================================================
CREATE OR REPLACE PROCEDURE sp_apply_order_discount(
    IN p_order_id INT,
    IN p_discount_percent NUMERIC
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_subtotal NUMERIC(10,2);
    v_fee      NUMERIC(10,2);
    v_discount NUMERIC(10,2);
BEGIN
    IF p_discount_percent < 0 OR p_discount_percent > 100 THEN
        RAISE EXCEPTION 'Discount percentage must be between 0 and 100 (got %)', p_discount_percent;
    END IF;

    SELECT subtotal_amount, delivery_fee
    INTO v_subtotal, v_fee
    FROM orders
    WHERE id = p_order_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order ID % not found', p_order_id;
    END IF;

    v_discount := ROUND((v_subtotal * p_discount_percent) / 100.0, 2);

    UPDATE orders
    SET
        discount_amount = v_discount,
        total_amount = GREATEST(0.00, v_subtotal + v_fee - v_discount),
        updated_at = CURRENT_TIMESTAMP
    WHERE id = p_order_id;
END;
$$;
