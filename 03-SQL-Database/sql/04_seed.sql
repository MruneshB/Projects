-- Stockroom: inventory and order database
-- 04_seed.sql: made-up sample data.
--
-- The reference tables are plain INSERTs. The orders are produced by a day-by-day simulation of
-- six months of trading that calls the real procedures, so every stock figure is backed by ledger rows.
-- No random numbers are used: running this script always produces the same data.

SET search_path TO stockroom;
SET TIME ZONE 'Asia/Kolkata';

INSERT INTO categories (name, parent_id) VALUES
    ('Electronics', NULL),              -- 1
    ('Computer accessories', 1),        -- 2
    ('Audio', 1),                       -- 3
    ('Office', NULL),                   -- 4
    ('Stationery', 4),                  -- 5
    ('Furniture', 4);                   -- 6

INSERT INTO suppliers (name, city, lead_time_days) VALUES
    ('Deccan Components', 'Pune', 5),         -- 1
    ('Konkan Audio Works', 'Mumbai', 8),      -- 2
    ('Sahyadri Paper Mills', 'Nashik', 4),    -- 3
    ('Cauvery Furniture Co', 'Bengaluru', 12);-- 4

INSERT INTO warehouses (code, name, city) VALUES
    ('PUN', 'Pune Central', 'Pune'),
    ('MUM', 'Mumbai Port', 'Mumbai'),
    ('BLR', 'Bengaluru South', 'Bengaluru');

INSERT INTO customers (name, city) VALUES
    ('Aarav Traders', 'Pune'),
    ('Bluebell Retail', 'Mumbai'),
    ('Coral Office Solutions', 'Bengaluru'),
    ('Dhruv Enterprises', 'Nagpur'),
    ('Evergreen Stores', 'Hyderabad'),
    ('Falcon Supplies', 'Chennai'),
    ('Ganga Distributors', 'Kolkata'),
    ('Harbour Mart', 'Kochi'),
    ('Indus Workspaces', 'Ahmedabad'),
    ('Jasmine Interiors', 'Jaipur');

INSERT INTO products (sku, name, category_id, supplier_id, unit_cost, unit_price, reorder_level, reorder_qty) VALUES
    ('CMP-1001', 'Wireless mouse',          2, 1,   420.00,   699.00, 12, 30),
    ('CMP-1002', 'Mechanical keyboard',     2, 1,  2100.00,  3299.00,  8, 20),
    ('CMP-1003', 'USB-C hub, 7 port',       2, 1,  1350.00,  2199.00,  8, 20),
    ('CMP-1004', 'Laptop stand',            2, 1,   780.00,  1299.00, 10, 24),
    ('AUD-2001', 'Bluetooth speaker',       3, 2,  1650.00,  2599.00,  8, 20),
    ('AUD-2002', 'Noise-cancelling headset',3, 2,  3900.00,  5999.00,  6, 12),
    ('AUD-2003', 'Conference microphone',   3, 2,  2750.00,  4299.00,  5, 10),
    ('AUD-2004', 'Wired earphones',         3, 2,   240.00,   449.00, 14, 40),
    ('STA-3001', 'A4 paper, 500 sheets',    5, 3,   210.00,   299.00, 20, 60),
    ('STA-3002', 'Gel pens, pack of 10',    5, 3,    85.00,   149.00, 18, 50),
    ('STA-3003', 'Spiral notebook',         5, 3,    60.00,   110.00, 18, 50),
    ('STA-3004', 'Whiteboard markers, set', 5, 3,   130.00,   220.00, 12, 36),
    ('FUR-4001', 'Ergonomic office chair',  6, 4,  6200.00,  9499.00,  5,  8),
    ('FUR-4002', 'Standing desk',           6, 4, 14500.00, 21999.00,  4,  6),
    ('FUR-4003', 'Filing cabinet, 3 drawer',6, 4,  4800.00,  7299.00,  4,  6),
    ('FUR-4004', 'Monitor arm',             6, 4,  1900.00,  2999.00,  6, 12);

-- ---------- Opening stock: one purchase order per supplier and warehouse ----------

DO $$
DECLARE
    v_pair  record;
    v_po_id int;
BEGIN
    FOR v_pair IN
        SELECT s.supplier_id, w.warehouse_id
        FROM suppliers s CROSS JOIN warehouses w
        ORDER BY s.supplier_id, w.warehouse_id
    LOOP
        INSERT INTO purchase_orders (supplier_id, warehouse_id, created_at)
        VALUES (v_pair.supplier_id, v_pair.warehouse_id, timestamp '2026-05-18 10:00')
        RETURNING po_id INTO v_po_id;

        INSERT INTO purchase_order_lines (po_id, product_id, qty, unit_cost)
        SELECT v_po_id, product_id, reorder_level + reorder_qty, unit_cost
        FROM products
        WHERE supplier_id = v_pair.supplier_id;

        CALL place_purchase_order(v_po_id, timestamp '2026-05-18 11:00');
        CALL receive_purchase_order(v_po_id, timestamp '2026-05-30 10:00');
    END LOOP;
END $$;

-- ---------- Six months of trading, 1 June to 30 November 2026 ----------

DO $$
DECLARE
    v_day     date;
    v_day_no  int := 0;
    v_morning timestamptz;
    v_row     record;
    v_so_id   int;
    v_k       int;
    v_p1      int;
    v_p2      int;
BEGIN
    FOR v_day IN
        SELECT generate_series(date '2026-06-01', date '2026-11-30', interval '1 day')::date
    LOOP
        v_day_no := v_day_no + 1;
        CONTINUE WHEN extract(isodow FROM v_day) = 7;      -- closed on Sundays
        v_morning := v_day + time '09:00';

        -- 1. Receive purchase orders whose supplier lead time has passed.
        FOR v_row IN
            SELECT po.po_id
            FROM purchase_orders po JOIN suppliers s USING (supplier_id)
            WHERE po.status = 'ordered'
              AND po.ordered_at + make_interval(days => s.lead_time_days) <= v_morning
            ORDER BY po.po_id
        LOOP
            CALL receive_purchase_order(v_row.po_id, v_morning);
        END LOOP;

        -- 2. Every Monday, raise and place purchase orders for everything below its reorder level.
        IF extract(isodow FROM v_day) = 1 THEN
            PERFORM raise_reorder_pos(v_morning + interval '30 minutes');
            FOR v_row IN SELECT po_id FROM purchase_orders WHERE status = 'draft' ORDER BY po_id LOOP
                CALL place_purchase_order(v_row.po_id, v_morning + interval '45 minutes');
            END LOOP;
        END IF;

        -- 3. Retry backorders, oldest first. Orders still waiting after three weeks are cancelled.
        FOR v_row IN SELECT so_id, ordered_at FROM sales_orders WHERE status = 'open' ORDER BY so_id LOOP
            IF v_row.ordered_at < v_morning - interval '21 days' THEN
                CALL cancel_sales_order(v_row.so_id);
            ELSE
                BEGIN
                    CALL ship_sales_order(v_row.so_id, v_morning + interval '1 hour');
                EXCEPTION WHEN check_violation THEN
                    NULL;                                   -- still short of stock: stays open
                END;
            END IF;
        END LOOP;

        -- 4. Today's new orders: two or three a day, each with one or two products.
        FOR v_k IN 1 .. 2 + v_day_no % 2 LOOP
            INSERT INTO sales_orders (customer_id, warehouse_id, ordered_at)
            VALUES (1 + (v_day_no * 7 + v_k * 3) % 10,
                    1 + (v_day_no + v_k) % 3,
                    v_morning + v_k * interval '2 hours')
            RETURNING so_id INTO v_so_id;

            v_p1 := 1 + (v_day_no * 5 + v_k) % 16;
            v_p2 := 1 + (v_day_no * 11 + v_k * 7 + 3) % 16;

            INSERT INTO sales_order_lines (so_id, product_id, qty, unit_price)
            SELECT v_so_id, product_id,
                   -- furniture sells one or two at a time; everything else in larger quantities
                   CASE WHEN category_id = 6 THEN 1 + (v_day_no + product_id) % 2
                        ELSE 2 + (v_day_no * 3 + product_id) % 7 END,
                   unit_price
            FROM products
            WHERE product_id IN (v_p1, v_p2);

            BEGIN
                CALL ship_sales_order(v_so_id, v_morning + v_k * interval '2 hours' + interval '40 minutes');
            EXCEPTION WHEN check_violation THEN
                NULL;                                       -- becomes a backorder
            END;
        END LOOP;

        -- 5. A few one-off events.
        IF v_day = date '2026-07-10' THEN
            CALL transfer_stock(9, 1, 3, 10, v_morning + interval '8 hours');   -- paper, Pune to Bengaluru
        ELSIF v_day = date '2026-08-20' THEN
            -- stock count in Mumbai finds two packs of pens missing
            PERFORM record_stock_count(10, 2, (SELECT on_hand - 2 FROM stock_levels
                                               WHERE product_id = 10 AND warehouse_id = 2),
                                       v_morning + interval '8 hours');
        ELSIF v_day = date '2026-09-01' THEN
            UPDATE products SET unit_price = 749.00 WHERE sku = 'CMP-1001';     -- price rise, audited
        END IF;
    END LOOP;
END $$;

ANALYZE products, stock_levels, stock_movements, sales_orders, sales_order_lines, purchase_orders, purchase_order_lines;
