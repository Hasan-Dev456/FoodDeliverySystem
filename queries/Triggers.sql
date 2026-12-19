-- ==============================================================================
-- CMPE344 — Database Management Systems and Programming II
-- Food Delivery Management System — Triggers (PL/pgSQL)
-- ==============================================================================

-- ==============================================================================
-- TRIGGER 1: Synchronize Order Subtotal & Total on Line-Item Change
-- ==============================================================================
CREATE OR REPLACE FUNCTION trg_fn_sync_order_total()
RETURNS TRIGGER AS $$
DECLARE
    v_order_id INT;
    v_subtotal NUMERIC(10,2);
BEGIN
    IF (TG_OP = 'DELETE') THEN
        v_order_id := OLD.order_id;
    ELSE
        v_order_id := NEW.order_id;
    END IF;

    SELECT COALESCE(SUM(quantity * unit_price), 0.00)
    INTO v_subtotal
    FROM order_items
    WHERE order_id = v_order_id;

    UPDATE orders
    SET
        subtotal_amount = v_subtotal,
        total_amount = GREATEST(0.00, v_subtotal + delivery_fee - discount_amount),
        updated_at = CURRENT_TIMESTAMP
    WHERE id = v_order_id;

    IF (TG_OP = 'UPDATE' AND OLD.order_id != NEW.order_id) THEN
        SELECT COALESCE(SUM(quantity * unit_price), 0.00)
        INTO v_subtotal
        FROM order_items
        WHERE order_id = OLD.order_id;

        UPDATE orders
        SET
            subtotal_amount = v_subtotal,
            total_amount = GREATEST(0.00, v_subtotal + delivery_fee - discount_amount),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = OLD.order_id;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_order_items_sync_total ON order_items;
CREATE TRIGGER trg_order_items_sync_total
AFTER INSERT OR UPDATE OR DELETE ON order_items
FOR EACH ROW
EXECUTE FUNCTION trg_fn_sync_order_total();

-- ==============================================================================
-- TRIGGER 2: Enforce Restaurant Owner Role Integrity
-- ==============================================================================
CREATE OR REPLACE FUNCTION trg_fn_check_restaurant_owner()
RETURNS TRIGGER AS $$
DECLARE
    v_owner_role VARCHAR(40);
    v_allowed BOOLEAN := FALSE;
BEGIN
    SELECT u.role, (ug.can_manage_restaurants OR ug.can_access_admin)
    INTO v_owner_role, v_allowed
    FROM users u
    LEFT JOIN user_groups ug ON ug.code = u.role
    WHERE u.id = NEW.owner_id;

    IF v_owner_role IS NULL THEN
        RAISE EXCEPTION 'Owner user ID % does not exist.', NEW.owner_id;
    END IF;

    IF v_allowed IS NOT TRUE AND v_owner_role NOT IN ('owner', 'admin') THEN
        RAISE EXCEPTION 'User ID % has role "%". Only users with restaurant management or admin permissions may own restaurants.',
            NEW.owner_id, v_owner_role;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_restaurants_owner_check ON restaurants;
CREATE TRIGGER trg_restaurants_owner_check
BEFORE INSERT OR UPDATE OF owner_id ON restaurants
FOR EACH ROW
EXECUTE FUNCTION trg_fn_check_restaurant_owner();

-- ==============================================================================
-- TRIGGER 3: Automatically Update Restaurant Rating on Review Changes
-- ==============================================================================
CREATE OR REPLACE FUNCTION trg_fn_update_restaurant_rating()
RETURNS TRIGGER AS $$
DECLARE
    v_target_restaurant_id INT;
BEGIN
    IF (TG_OP = 'DELETE') THEN
        v_target_restaurant_id := OLD.restaurant_id;
    ELSE
        v_target_restaurant_id := NEW.restaurant_id;
    END IF;

    UPDATE restaurants
    SET rating = (
        SELECT COALESCE(ROUND(AVG(rating)::numeric, 2), 5.00)
        FROM reviews
        WHERE restaurant_id = v_target_restaurant_id
    )
    WHERE id = v_target_restaurant_id;

    IF (TG_OP = 'UPDATE' AND OLD.restaurant_id != NEW.restaurant_id) THEN
        UPDATE restaurants
        SET rating = (
            SELECT COALESCE(ROUND(AVG(rating)::numeric, 2), 5.00)
            FROM reviews
            WHERE restaurant_id = OLD.restaurant_id
        )
        WHERE id = OLD.restaurant_id;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_reviews_update_rating ON reviews;
CREATE TRIGGER trg_reviews_update_rating
AFTER INSERT OR UPDATE OR DELETE ON reviews
FOR EACH ROW
EXECUTE FUNCTION trg_fn_update_restaurant_rating();

-- ==============================================================================
-- TRIGGER 4: Synchronize Delivery Tracking When Order Status Transitions
-- ==============================================================================
CREATE OR REPLACE FUNCTION trg_fn_sync_order_delivery()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status IN ('preparing', 'on_the_way', 'delivered') THEN
        INSERT INTO deliveries (order_id, status, estimated_delivery_minutes, created_at)
        VALUES (NEW.id, 'assigned', 30, CURRENT_TIMESTAMP)
        ON CONFLICT (order_id) DO NOTHING;
    END IF;

    IF NEW.status = 'on_the_way' THEN
        UPDATE deliveries
        SET
            status = CASE WHEN status = 'assigned' THEN 'in_transit' ELSE status END,
            pickup_time = COALESCE(pickup_time, CURRENT_TIMESTAMP)
        WHERE order_id = NEW.id;
    ELSIF NEW.status = 'delivered' THEN
        UPDATE deliveries
        SET
            status = 'delivered',
            pickup_time = COALESCE(pickup_time, CURRENT_TIMESTAMP - INTERVAL '15 minutes'),
            delivery_time = COALESCE(delivery_time, CURRENT_TIMESTAMP)
        WHERE order_id = NEW.id;
    ELSIF NEW.status = 'cancelled' THEN
        UPDATE deliveries
        SET
            status = 'failed',
            notes = COALESCE(notes, 'Order was cancelled.')
        WHERE order_id = NEW.id AND status != 'delivered';
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_orders_sync_delivery ON orders;
CREATE TRIGGER trg_orders_sync_delivery
AFTER UPDATE OF status ON orders
FOR EACH ROW
EXECUTE FUNCTION trg_fn_sync_order_delivery();
