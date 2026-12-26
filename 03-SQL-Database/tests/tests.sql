-- Stockroom: inventory and order database
-- tests.sql: checks the business rules. Run it after the scripts in sql/.
--
-- Each test prints "ok - ..." when it passes. A failure stops the script with an error.
-- Everything runs inside one transaction that is rolled back, so the database is left unchanged.

BEGIN;
SET LOCAL search_path TO stockroom;

-- ---------- Checks on the sample data ----------

DO $$
DECLARE
    v_count int;
BEGIN
    SELECT COUNT(*) INTO v_count
    FROM (SELECT product_id, warehouse_id, SUM(qty) AS total FROM stock_movements GROUP BY 1, 2) l
    FULL JOIN stock_levels sl USING (product_id, warehouse_id)
    WHERE l.total IS DISTINCT FROM sl.on_hand;
    ASSERT v_count = 0, format('%s balances do not match the ledger', v_count);
    RAISE NOTICE 'ok - every balance equals its ledger total';

    SELECT COUNT(*) INTO v_count
    FROM (SELECT DISTINCT ON (sku, warehouse) sku, warehouse, balance_after
          FROM v_stock_ledger ORDER BY sku, warehouse, moved_at DESC, movement_id DESC) last_row
    JOIN v_stock_on_hand s USING (sku, warehouse)
    WHERE last_row.balance_after <> s.on_hand;
    ASSERT v_count = 0, 'running balance does not end at the current stock';
    RAISE NOTICE 'ok - the running balance ends at the current stock';

    SELECT COUNT(*) INTO v_count FROM v_stock_ledger WHERE balance_after < 0;
    ASSERT v_count = 0, 'stock went negative at some point';
    RAISE NOTICE 'ok - stock never went below zero at any point in history';

    SELECT COUNT(*) INTO v_count
    FROM sales_orders o
    WHERE o.status = 'shipped'
      AND (SELECT SUM(qty) FROM sales_order_lines WHERE so_id = o.so_id)
          <> (SELECT -SUM(qty) FROM stock_movements WHERE reference = 'SO-' || o.so_id);
    ASSERT v_count = 0, 'a shipped order does not match its ledger rows';
    RAISE NOTICE 'ok - every shipped order took exactly its ordered quantity from stock';

    SELECT COUNT(*) INTO v_count
    FROM sales_orders o
    WHERE o.status <> 'shipped' AND EXISTS (SELECT 1 FROM stock_movements WHERE reference = 'SO-' || o.so_id);
    ASSERT v_count = 0, 'an unshipped order has ledger rows';
    RAISE NOTICE 'ok - open and cancelled orders took nothing from stock';
END $$;

-- ---------- Scenario tests on a product created just for the tests ----------

INSERT INTO products (sku, name, category_id, supplier_id, unit_cost, unit_price, reorder_level, reorder_qty)
VALUES ('TST-0001', 'Test widget', 2, 1, 100, 150, 5, 20),
       ('TST-0002', 'Test gadget', 2, 1, 200, 300, 0, 10);

DO $$
DECLARE
    v_widget int := (SELECT product_id FROM products WHERE sku = 'TST-0001');
    v_gadget int := (SELECT product_id FROM products WHERE sku = 'TST-0002');
    v_po     int;
    v_so     int;
    v_int    int;
    v_raised boolean;
BEGIN
    -- Purchasing ---------------------------------------------------------------
    INSERT INTO purchase_orders (supplier_id, warehouse_id) VALUES (1, 1) RETURNING po_id INTO v_po;

    v_raised := false;
    BEGIN CALL place_purchase_order(v_po); EXCEPTION WHEN restrict_violation THEN v_raised := true; END;
    ASSERT v_raised, 'an empty purchase order was placed';
    RAISE NOTICE 'ok - a purchase order with no lines cannot be placed';

    INSERT INTO purchase_order_lines VALUES (v_po, v_widget, 10, 100), (v_po, v_gadget, 4, 200);

    v_raised := false;
    BEGIN CALL receive_purchase_order(v_po); EXCEPTION WHEN restrict_violation THEN v_raised := true; END;
    ASSERT v_raised, 'a draft purchase order was received';
    RAISE NOTICE 'ok - a purchase order cannot be received before it is placed';

    CALL place_purchase_order(v_po);
    CALL receive_purchase_order(v_po);
    ASSERT (SELECT on_hand FROM stock_levels WHERE product_id = v_widget AND warehouse_id = 1) = 10;
    ASSERT (SELECT on_hand FROM stock_levels WHERE product_id = v_gadget AND warehouse_id = 1) = 4;
    RAISE NOTICE 'ok - receiving a purchase order adds its lines to stock';

    v_raised := false;
    BEGIN CALL receive_purchase_order(v_po); EXCEPTION WHEN restrict_violation THEN v_raised := true; END;
    ASSERT v_raised, 'a purchase order was received twice';
    RAISE NOTICE 'ok - a purchase order cannot be received twice';

    v_raised := false;
    BEGIN UPDATE purchase_order_lines SET qty = 99 WHERE po_id = v_po;
    EXCEPTION WHEN restrict_violation THEN v_raised := true; END;
    ASSERT v_raised, 'lines of a received purchase order were edited';
    RAISE NOTICE 'ok - lines of a received purchase order are locked';

    -- Overselling ---------------------------------------------------------------
    -- Widget has 10 and gadget has 4. This order wants 3 widgets and 5 gadgets.
    INSERT INTO sales_orders (customer_id, warehouse_id) VALUES (1, 1) RETURNING so_id INTO v_so;
    INSERT INTO sales_order_lines VALUES (v_so, v_widget, 3, 150), (v_so, v_gadget, 5, 300);

    v_raised := false;
    BEGIN CALL ship_sales_order(v_so); EXCEPTION WHEN check_violation THEN v_raised := true; END;
    ASSERT v_raised, 'an order shipped more stock than there was';
    ASSERT (SELECT on_hand FROM stock_levels WHERE product_id = v_widget AND warehouse_id = 1) = 10,
        'a failed shipment still took the widgets';
    ASSERT (SELECT status FROM sales_orders WHERE so_id = v_so) = 'open';
    RAISE NOTICE 'ok - an order short on one line ships nothing and stays open';

    v_raised := false;
    BEGIN
        INSERT INTO stock_movements (product_id, warehouse_id, qty, movement_type) VALUES (v_gadget, 1, -5, 'shipment');
    EXCEPTION WHEN check_violation THEN v_raised := true; END;
    ASSERT v_raised, 'a direct ledger insert took stock below zero';
    RAISE NOTICE 'ok - stock cannot go below zero even with a direct insert';

    -- Shipping ------------------------------------------------------------------
    UPDATE sales_order_lines SET qty = 4 WHERE so_id = v_so AND product_id = v_gadget;
    CALL ship_sales_order(v_so);
    ASSERT (SELECT on_hand FROM stock_levels WHERE product_id = v_widget AND warehouse_id = 1) = 7;
    ASSERT (SELECT on_hand FROM stock_levels WHERE product_id = v_gadget AND warehouse_id = 1) = 0;
    ASSERT (SELECT shipped_at IS NOT NULL FROM sales_orders WHERE so_id = v_so);
    RAISE NOTICE 'ok - shipping an order reduces stock and records the time';

    v_raised := false;
    BEGIN CALL ship_sales_order(v_so); EXCEPTION WHEN restrict_violation THEN v_raised := true; END;
    ASSERT v_raised, 'an order shipped twice';
    RAISE NOTICE 'ok - an order cannot be shipped twice';

    v_raised := false;
    BEGIN DELETE FROM sales_order_lines WHERE so_id = v_so;
    EXCEPTION WHEN restrict_violation THEN v_raised := true; END;
    ASSERT v_raised, 'lines of a shipped order were deleted';
    RAISE NOTICE 'ok - lines of a shipped order are locked';

    v_raised := false;
    BEGIN CALL cancel_sales_order(v_so); EXCEPTION WHEN restrict_violation THEN v_raised := true; END;
    ASSERT v_raised, 'a shipped order was cancelled';
    RAISE NOTICE 'ok - a shipped order cannot be cancelled';

    -- Append-only ledger ----------------------------------------------------------
    v_raised := false;
    BEGIN UPDATE stock_movements SET qty = 1000 WHERE product_id = v_widget;
    EXCEPTION WHEN restrict_violation THEN v_raised := true; END;
    ASSERT v_raised, 'a ledger row was edited';

    v_raised := false;
    BEGIN DELETE FROM stock_movements WHERE product_id = v_widget;
    EXCEPTION WHEN restrict_violation THEN v_raised := true; END;
    ASSERT v_raised, 'a ledger row was deleted';
    RAISE NOTICE 'ok - ledger rows cannot be edited or deleted';

    v_raised := false;
    BEGIN
        INSERT INTO stock_movements (product_id, warehouse_id, qty, movement_type) VALUES (v_widget, 1, 5, 'shipment');
    EXCEPTION WHEN check_violation THEN v_raised := true; END;
    ASSERT v_raised, 'a shipment with a positive quantity was accepted';
    RAISE NOTICE 'ok - a movement''s direction must match its type';

    -- Transfers -------------------------------------------------------------------
    CALL transfer_stock(v_widget, 1, 2, 3);
    ASSERT (SELECT on_hand FROM stock_levels WHERE product_id = v_widget AND warehouse_id = 1) = 4;
    ASSERT (SELECT on_hand FROM stock_levels WHERE product_id = v_widget AND warehouse_id = 2) = 3;
    ASSERT (SELECT SUM(on_hand) FROM stock_levels WHERE product_id = v_widget) = 7;
    RAISE NOTICE 'ok - a transfer moves stock without changing the total';

    v_raised := false;
    BEGIN CALL transfer_stock(v_widget, 1, 2, 50); EXCEPTION WHEN check_violation THEN v_raised := true; END;
    ASSERT v_raised, 'a transfer moved more than was there';
    ASSERT (SELECT on_hand FROM stock_levels WHERE product_id = v_widget AND warehouse_id = 2) = 3;
    RAISE NOTICE 'ok - a transfer larger than the stock is refused on both sides';

    -- Stock count -------------------------------------------------------------------
    v_int := record_stock_count(v_widget, 1, 6);
    ASSERT v_int = 2, 'stock count returned the wrong difference';
    ASSERT (SELECT on_hand FROM stock_levels WHERE product_id = v_widget AND warehouse_id = 1) = 6;
    ASSERT record_stock_count(v_widget, 1, 6) = 0;
    ASSERT (SELECT COUNT(*) FROM stock_movements WHERE product_id = v_widget AND movement_type = 'adjustment') = 1;
    RAISE NOTICE 'ok - a stock count posts one adjustment, and none when the count matches';

    -- Reordering --------------------------------------------------------------------
    -- Widget: reorder level 5. Pune has 6 (no alert), Mumbai has 3 (alert).
    ASSERT NOT EXISTS (SELECT 1 FROM v_reorder_alerts WHERE product_id = v_widget AND warehouse_id = 1);
    ASSERT EXISTS (SELECT 1 FROM v_reorder_alerts WHERE product_id = v_widget AND warehouse_id = 2);
    RAISE NOTICE 'ok - the reorder alert appears only below the reorder level';

    PERFORM raise_reorder_pos();
    ASSERT (SELECT l.qty FROM purchase_order_lines l JOIN purchase_orders po USING (po_id)
            WHERE l.product_id = v_widget AND po.warehouse_id = 2 AND po.status = 'draft') = 20;
    ASSERT NOT EXISTS (SELECT 1 FROM v_reorder_alerts WHERE product_id = v_widget);
    ASSERT raise_reorder_pos() = 0, 'running the reorder twice ordered twice';
    RAISE NOTICE 'ok - reordering creates a draft purchase order once, not twice';

    -- Audit and constraints -----------------------------------------------------------
    v_int := (SELECT COUNT(*) FROM audit_log);
    UPDATE products SET unit_price = 175 WHERE product_id = v_widget;
    UPDATE products SET name = 'Test widget, renamed' WHERE product_id = v_widget;
    ASSERT (SELECT COUNT(*) FROM audit_log) = v_int + 1, 'audit rows are wrong';
    ASSERT (SELECT (old_row ->> 'unit_price')::numeric = 150 AND (new_row ->> 'unit_price')::numeric = 175
            FROM audit_log ORDER BY audit_id DESC LIMIT 1);
    RAISE NOTICE 'ok - a price change is audited with old and new values; a rename is not';

    v_raised := false;
    BEGIN UPDATE products SET unit_price = 50 WHERE product_id = v_widget;
    EXCEPTION WHEN check_violation THEN v_raised := true; END;
    ASSERT v_raised, 'a price below cost was accepted';

    v_raised := false;
    BEGIN
        INSERT INTO products (sku, name, category_id, supplier_id, unit_cost, unit_price, reorder_qty)
        VALUES ('bad sku', 'Nope', 2, 1, 1, 2, 1);
    EXCEPTION WHEN check_violation THEN v_raised := true; END;
    ASSERT v_raised, 'a malformed SKU was accepted';
    RAISE NOTICE 'ok - a price below cost and a malformed SKU are refused';
END $$;

-- ---------- Routines must not depend on the caller's search_path ----------

SET LOCAL search_path TO pg_catalog;

DO $$
DECLARE
    v_po int;
    v_so int;
BEGIN
    INSERT INTO stockroom.purchase_orders (supplier_id, warehouse_id) VALUES (1, 1) RETURNING po_id INTO v_po;
    INSERT INTO stockroom.purchase_order_lines VALUES (v_po, 1, 5, 420);
    CALL stockroom.place_purchase_order(v_po);
    CALL stockroom.receive_purchase_order(v_po);

    INSERT INTO stockroom.sales_orders (customer_id, warehouse_id) VALUES (1, 1) RETURNING so_id INTO v_so;
    INSERT INTO stockroom.sales_order_lines VALUES (v_so, 1, 1, 749);
    CALL stockroom.ship_sales_order(v_so);

    CALL stockroom.transfer_stock(1, 1, 2, 1);
    PERFORM stockroom.record_stock_count(1, 1, 0);
    PERFORM stockroom.raise_reorder_pos();
    UPDATE stockroom.products SET unit_price = unit_price + 1 WHERE product_id = 1;
    RAISE NOTICE 'ok - every routine works when called from another schema';
END $$;

ROLLBACK;
