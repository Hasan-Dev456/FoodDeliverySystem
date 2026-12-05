-- ==============================================================================
-- CMPE344 — Database Management Systems and Programming II
-- Food Delivery Management System — Triggers (PL/pgSQL)
-- NOTE FOR INSTRUCTOR: Implemented in PL/pgSQL (PostgreSQL procedural language)
-- ==============================================================================

-- ==============================================================================
-- TRIGGER 1: Synchronize Order Total on Item Change
-- Purpose: Automatically updates orders.total_amount whenever items are inserted,
-- updated, or deleted in order_items.
-- ==============================================================================
CREATE OR REPLACE FUNCTION trg_fn_sync_order_total()
RETURNS TRIGGER AS $$
DECLARE
    v_order_id INT;
BEGIN
    IF (TG_OP = 'DELETE') THEN
        v_order_id := OLD.order_id;
    ELSE
        v_order_id := NEW.order_id;
    END IF;

    UPDATE orders
    SET 
        total_amount = (
            SELECT COALESCE(SUM(quantity * unit_price), 0.00)
            FROM order_items
            WHERE order_id = v_order_id
        ),
        updated_at = CURRENT_TIMESTAMP
    WHERE id = v_order_id;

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
-- Purpose: Prevents non-owners (e.g. couriers or customers) from being registered
-- as restaurant owners.
-- ==============================================================================
CREATE OR REPLACE FUNCTION trg_fn_check_restaurant_owner()
RETURNS TRIGGER AS $$
DECLARE
    v_owner_role VARCHAR(30);
BEGIN
    SELECT role INTO v_owner_role FROM users WHERE id = NEW.owner_id;
    
    IF v_owner_role != 'owner' AND v_owner_role != 'admin' THEN
        RAISE EXCEPTION 'User ID % has role "%". Only users with role "owner" or "admin" may own restaurants.', 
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
-- TRIGGER 3: Automatically Update Restaurant Rating on New Review
-- Purpose: Recomputes restaurants.rating whenever a review is posted or modified.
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

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_reviews_update_rating ON reviews;
CREATE TRIGGER trg_reviews_update_rating
AFTER INSERT OR UPDATE OR DELETE ON reviews
FOR EACH ROW
EXECUTE FUNCTION trg_fn_update_restaurant_rating();
