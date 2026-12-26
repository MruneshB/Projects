-- Stockroom: inventory and order database
-- 02_logic.sql: triggers and stored procedures that enforce the business rules.

SET search_path TO stockroom;

-- Every routine below pins its own search_path, so it works (and cannot be hijacked)
-- whatever schema the calling session happens to be using.

-- ---------- Triggers on the stock ledger ----------

-- Every new ledger row updates the balance. A movement that would take stock below zero is refused.
CREATE FUNCTION apply_stock_movement() RETURNS trigger
LANGUAGE plpgsql
SET search_path = stockroom AS $$
DECLARE
    v_on_hand int;
BEGIN
    INSERT INTO stock_levels (product_id, warehouse_id)
    VALUES (NEW.product_id, NEW.warehouse_id)
    ON CONFLICT DO NOTHING;

    -- FOR UPDATE locks the balance row, so two shipments at the same moment cannot both take the last unit.
    SELECT on_hand INTO v_on_hand
    FROM stock_levels
    WHERE product_id = NEW.product_id AND warehouse_id = NEW.warehouse_id
    FOR UPDATE;

    IF v_on_hand + NEW.qty < 0 THEN
        RAISE EXCEPTION 'Insufficient stock for product % in warehouse %: % on hand, % requested',
            NEW.product_id, NEW.warehouse_id, v_on_hand, -NEW.qty
            USING ERRCODE = 'check_violation';
    END IF;

    UPDATE stock_levels
    SET on_hand = on_hand + NEW.qty, updated_at = NEW.moved_at
    WHERE product_id = NEW.product_id AND warehouse_id = NEW.warehouse_id;

    RETURN NEW;
END $$;

CREATE TRIGGER trg_apply_stock_movement
    BEFORE INSERT ON stock_movements
    FOR EACH ROW EXECUTE FUNCTION apply_stock_movement();

-- The ledger is append-only. A mistake is corrected with a new adjustment row, never by editing history.
CREATE FUNCTION forbid_ledger_changes() RETURNS trigger
LANGUAGE plpgsql
SET search_path = stockroom AS $$
BEGIN
    RAISE EXCEPTION 'The stock ledger is append-only: record an adjustment instead of changing history'
        USING ERRCODE = 'restrict_violation';
END $$;

CREATE TRIGGER trg_ledger_no_update_delete
    BEFORE UPDATE OR DELETE ON stock_movements
    FOR EACH ROW EXECUTE FUNCTION forbid_ledger_changes();

CREATE TRIGGER trg_ledger_no_truncate
    BEFORE TRUNCATE ON stock_movements
    FOR EACH STATEMENT EXECUTE FUNCTION forbid_ledger_changes();

-- ---------- Triggers on order lines ----------

-- Lines can only change while their order is still editable: a draft purchase order or an open sales order.
CREATE FUNCTION lock_finished_order_lines() RETURNS trigger
LANGUAGE plpgsql
SET search_path = stockroom AS $$
DECLARE
    v_status text;
    v_id     int;
BEGIN
    IF TG_TABLE_NAME = 'sales_order_lines' THEN
        v_id := COALESCE(NEW.so_id, OLD.so_id);
        SELECT status INTO v_status FROM sales_orders WHERE so_id = v_id;
        IF v_status <> 'open' THEN
            RAISE EXCEPTION 'Sales order % is %, so its lines cannot change', v_id, v_status
                USING ERRCODE = 'restrict_violation';
        END IF;
    ELSE
        v_id := COALESCE(NEW.po_id, OLD.po_id);
        SELECT status INTO v_status FROM purchase_orders WHERE po_id = v_id;
        IF v_status <> 'draft' THEN
            RAISE EXCEPTION 'Purchase order % is %, so its lines cannot change', v_id, v_status
                USING ERRCODE = 'restrict_violation';
        END IF;
    END IF;
    RETURN COALESCE(NEW, OLD);
END $$;

CREATE TRIGGER trg_lock_sales_order_lines
    BEFORE INSERT OR UPDATE OR DELETE ON sales_order_lines
    FOR EACH ROW EXECUTE FUNCTION lock_finished_order_lines();

CREATE TRIGGER trg_lock_purchase_order_lines
    BEFORE INSERT OR UPDATE OR DELETE ON purchase_order_lines
    FOR EACH ROW EXECUTE FUNCTION lock_finished_order_lines();

-- ---------- Audit trail for price and cost changes ----------

CREATE FUNCTION audit_product_pricing() RETURNS trigger
LANGUAGE plpgsql
SET search_path = stockroom AS $$
BEGIN
    INSERT INTO audit_log (table_name, row_id, action, old_row, new_row)
    VALUES ('products', NEW.product_id, 'price_change',
            jsonb_build_object('unit_cost', OLD.unit_cost, 'unit_price', OLD.unit_price),
            jsonb_build_object('unit_cost', NEW.unit_cost, 'unit_price', NEW.unit_price));
    RETURN NEW;
END $$;

CREATE TRIGGER trg_audit_product_pricing
    AFTER UPDATE ON products
    FOR EACH ROW
    WHEN (OLD.unit_cost IS DISTINCT FROM NEW.unit_cost OR OLD.unit_price IS DISTINCT FROM NEW.unit_price)
    EXECUTE FUNCTION audit_product_pricing();

-- ---------- Purchasing procedures ----------

-- Send a draft purchase order to the supplier.
CREATE PROCEDURE place_purchase_order(p_po_id int, p_at timestamptz DEFAULT now())
LANGUAGE plpgsql
SET search_path = stockroom AS $$
DECLARE
    v_status text;
BEGIN
    SELECT status INTO v_status FROM purchase_orders WHERE po_id = p_po_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Purchase order % does not exist', p_po_id USING ERRCODE = 'no_data_found';
    ELSIF v_status <> 'draft' THEN
        RAISE EXCEPTION 'Purchase order % is %, so it cannot be placed', p_po_id, v_status
            USING ERRCODE = 'restrict_violation';
    ELSIF NOT EXISTS (SELECT 1 FROM purchase_order_lines WHERE po_id = p_po_id) THEN
        RAISE EXCEPTION 'Purchase order % has no lines', p_po_id USING ERRCODE = 'restrict_violation';
    END IF;

    UPDATE purchase_orders SET status = 'ordered', ordered_at = p_at WHERE po_id = p_po_id;
END $$;

-- Receive a purchase order: every line becomes a receipt in the ledger.
CREATE PROCEDURE receive_purchase_order(p_po_id int, p_at timestamptz DEFAULT now())
LANGUAGE plpgsql
SET search_path = stockroom AS $$
DECLARE
    v_status    text;
    v_warehouse int;
BEGIN
    SELECT status, warehouse_id INTO v_status, v_warehouse
    FROM purchase_orders WHERE po_id = p_po_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Purchase order % does not exist', p_po_id USING ERRCODE = 'no_data_found';
    ELSIF v_status <> 'ordered' THEN
        RAISE EXCEPTION 'Purchase order % is %, so it cannot be received', p_po_id, v_status
            USING ERRCODE = 'restrict_violation';
    END IF;

    INSERT INTO stock_movements (product_id, warehouse_id, qty, movement_type, reference, moved_at)
    SELECT product_id, v_warehouse, qty, 'receipt', 'PO-' || p_po_id, p_at
    FROM purchase_order_lines
    WHERE po_id = p_po_id
    ORDER BY product_id;

    UPDATE purchase_orders SET status = 'received', received_at = p_at WHERE po_id = p_po_id;
END $$;

-- ---------- Sales procedures ----------

-- Ship a sales order. It ships completely or not at all: if any line is short of stock,
-- the error undoes the lines already taken, and the order stays open as a backorder.
CREATE PROCEDURE ship_sales_order(p_so_id int, p_at timestamptz DEFAULT now())
LANGUAGE plpgsql
SET search_path = stockroom AS $$
DECLARE
    v_status    text;
    v_warehouse int;
BEGIN
    SELECT status, warehouse_id INTO v_status, v_warehouse
    FROM sales_orders WHERE so_id = p_so_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Sales order % does not exist', p_so_id USING ERRCODE = 'no_data_found';
    ELSIF v_status <> 'open' THEN
        RAISE EXCEPTION 'Sales order % is %, so it cannot be shipped', p_so_id, v_status
            USING ERRCODE = 'restrict_violation';
    ELSIF NOT EXISTS (SELECT 1 FROM sales_order_lines WHERE so_id = p_so_id) THEN
        RAISE EXCEPTION 'Sales order % has no lines', p_so_id USING ERRCODE = 'restrict_violation';
    END IF;

    -- Always taking stock in product order means two orders can never lock each other out (no deadlocks).
    INSERT INTO stock_movements (product_id, warehouse_id, qty, movement_type, reference, moved_at)
    SELECT product_id, v_warehouse, -qty, 'shipment', 'SO-' || p_so_id, p_at
    FROM sales_order_lines
    WHERE so_id = p_so_id
    ORDER BY product_id;

    UPDATE sales_orders SET status = 'shipped', shipped_at = p_at WHERE so_id = p_so_id;
END $$;

CREATE PROCEDURE cancel_sales_order(p_so_id int)
LANGUAGE plpgsql
SET search_path = stockroom AS $$
DECLARE
    v_status text;
BEGIN
    SELECT status INTO v_status FROM sales_orders WHERE so_id = p_so_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Sales order % does not exist', p_so_id USING ERRCODE = 'no_data_found';
    ELSIF v_status <> 'open' THEN
        RAISE EXCEPTION 'Sales order % is %, so it cannot be cancelled', p_so_id, v_status
            USING ERRCODE = 'restrict_violation';
    END IF;
    UPDATE sales_orders SET status = 'cancelled' WHERE so_id = p_so_id;
END $$;

-- ---------- Stock procedures ----------

-- Move stock between warehouses. The two ledger rows succeed or fail together.
CREATE PROCEDURE transfer_stock(
    p_product_id int, p_from_warehouse int, p_to_warehouse int, p_qty int, p_at timestamptz DEFAULT now())
LANGUAGE plpgsql
SET search_path = stockroom AS $$
DECLARE
    v_reference text;
BEGIN
    IF p_qty <= 0 THEN
        RAISE EXCEPTION 'Transfer quantity must be above zero' USING ERRCODE = 'check_violation';
    ELSIF p_from_warehouse = p_to_warehouse THEN
        RAISE EXCEPTION 'A transfer needs two different warehouses' USING ERRCODE = 'check_violation';
    END IF;

    v_reference := format('TRANSFER %s to %s',
        (SELECT code FROM warehouses WHERE warehouse_id = p_from_warehouse),
        (SELECT code FROM warehouses WHERE warehouse_id = p_to_warehouse));

    INSERT INTO stock_movements (product_id, warehouse_id, qty, movement_type, reference, moved_at)
    VALUES (p_product_id, p_from_warehouse, -p_qty, 'transfer_out', v_reference, p_at),
           (p_product_id, p_to_warehouse,    p_qty, 'transfer_in',  v_reference, p_at);
END $$;

-- Record a physical stock count. Returns the difference that was posted (0 when the count matched).
CREATE FUNCTION record_stock_count(
    p_product_id int, p_warehouse_id int, p_counted int, p_at timestamptz DEFAULT now())
RETURNS int
LANGUAGE plpgsql
SET search_path = stockroom AS $$
DECLARE
    v_on_hand int;
BEGIN
    IF p_counted < 0 THEN
        RAISE EXCEPTION 'A stock count cannot be negative' USING ERRCODE = 'check_violation';
    END IF;

    SELECT on_hand INTO v_on_hand
    FROM stock_levels
    WHERE product_id = p_product_id AND warehouse_id = p_warehouse_id
    FOR UPDATE;
    v_on_hand := COALESCE(v_on_hand, 0);

    IF p_counted <> v_on_hand THEN
        INSERT INTO stock_movements (product_id, warehouse_id, qty, movement_type, reference, moved_at)
        VALUES (p_product_id, p_warehouse_id, p_counted - v_on_hand, 'adjustment', 'STOCK COUNT', p_at);
    END IF;
    RETURN p_counted - v_on_hand;
END $$;

-- Create draft purchase orders for everything on the reorder alert list (see v_reorder_alerts).
-- One order per supplier and warehouse. Returns how many orders were created.
-- Safe to run repeatedly: stock already on order counts towards the level, so nothing is ordered twice.
CREATE FUNCTION raise_reorder_pos(p_at timestamptz DEFAULT now())
RETURNS int
LANGUAGE plpgsql
SET search_path = stockroom AS $$
DECLARE
    v_pair  record;
    v_po_id int;
    v_count int := 0;
BEGIN
    FOR v_pair IN
        SELECT DISTINCT supplier_id, warehouse_id FROM v_reorder_alerts ORDER BY supplier_id, warehouse_id
    LOOP
        INSERT INTO purchase_orders (supplier_id, warehouse_id, created_at)
        VALUES (v_pair.supplier_id, v_pair.warehouse_id, p_at)
        RETURNING po_id INTO v_po_id;

        INSERT INTO purchase_order_lines (po_id, product_id, qty, unit_cost)
        SELECT v_po_id, product_id, reorder_qty, unit_cost
        FROM v_reorder_alerts
        WHERE supplier_id = v_pair.supplier_id AND warehouse_id = v_pair.warehouse_id;

        v_count := v_count + 1;
    END LOOP;
    RETURN v_count;
END $$;
