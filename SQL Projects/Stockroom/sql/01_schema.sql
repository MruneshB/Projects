-- Stockroom: inventory and order database
-- 01_schema.sql: tables, constraints and indexes. PostgreSQL 14 or newer.
--
-- Everything lives in its own schema, so this script can be re-run safely
-- without touching anything else in the database.

DROP SCHEMA IF EXISTS stockroom CASCADE;
CREATE SCHEMA stockroom;
SET search_path TO stockroom;

-- ---------- Reference data ----------

CREATE TABLE categories (
    category_id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        text NOT NULL UNIQUE,
    parent_id   int REFERENCES categories (category_id),
    CONSTRAINT category_not_own_parent CHECK (parent_id <> category_id)
);

CREATE TABLE suppliers (
    supplier_id    int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name           text NOT NULL UNIQUE,
    city           text NOT NULL,
    lead_time_days int  NOT NULL CHECK (lead_time_days BETWEEN 1 AND 90)
);

CREATE TABLE warehouses (
    warehouse_id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code         text NOT NULL UNIQUE CHECK (code ~ '^[A-Z]{3}$'),
    name         text NOT NULL,
    city         text NOT NULL
);

CREATE TABLE customers (
    customer_id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        text NOT NULL UNIQUE,
    city        text NOT NULL
);

CREATE TABLE products (
    product_id    int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sku           text NOT NULL UNIQUE CHECK (sku ~ '^[A-Z]{3}-[0-9]{4}$'),
    name          text NOT NULL,
    category_id   int  NOT NULL REFERENCES categories (category_id),
    supplier_id   int  NOT NULL REFERENCES suppliers (supplier_id),   -- preferred supplier for reorders
    unit_cost     numeric(12, 2) NOT NULL CHECK (unit_cost > 0),
    unit_price    numeric(12, 2) NOT NULL CHECK (unit_price > 0),
    reorder_level int  NOT NULL DEFAULT 0 CHECK (reorder_level >= 0), -- reorder when stock falls below this
    reorder_qty   int  NOT NULL CHECK (reorder_qty > 0),              -- how many to order each time
    is_active     boolean NOT NULL DEFAULT true,
    CONSTRAINT price_covers_cost CHECK (unit_price >= unit_cost)
);

-- ---------- Purchasing ----------

CREATE TABLE purchase_orders (
    po_id        int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    supplier_id  int NOT NULL REFERENCES suppliers (supplier_id),
    warehouse_id int NOT NULL REFERENCES warehouses (warehouse_id),
    status       text NOT NULL DEFAULT 'draft'
                 CHECK (status IN ('draft', 'ordered', 'received', 'cancelled')),
    created_at   timestamptz NOT NULL DEFAULT now(),
    ordered_at   timestamptz,
    received_at  timestamptz,
    CONSTRAINT received_has_date CHECK ((status = 'received') = (received_at IS NOT NULL))
);

CREATE TABLE purchase_order_lines (
    po_id      int NOT NULL REFERENCES purchase_orders (po_id) ON DELETE CASCADE,
    product_id int NOT NULL REFERENCES products (product_id),
    qty        int NOT NULL CHECK (qty > 0),
    unit_cost  numeric(12, 2) NOT NULL CHECK (unit_cost > 0),
    PRIMARY KEY (po_id, product_id)
);

-- ---------- Sales ----------

CREATE TABLE sales_orders (
    so_id        int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id  int NOT NULL REFERENCES customers (customer_id),
    warehouse_id int NOT NULL REFERENCES warehouses (warehouse_id),
    status       text NOT NULL DEFAULT 'open'
                 CHECK (status IN ('open', 'shipped', 'cancelled')),
    ordered_at   timestamptz NOT NULL DEFAULT now(),
    shipped_at   timestamptz,
    CONSTRAINT shipped_has_date CHECK ((status = 'shipped') = (shipped_at IS NOT NULL))
);

CREATE TABLE sales_order_lines (
    so_id      int NOT NULL REFERENCES sales_orders (so_id) ON DELETE CASCADE,
    product_id int NOT NULL REFERENCES products (product_id),
    qty        int NOT NULL CHECK (qty > 0),
    unit_price numeric(12, 2) NOT NULL CHECK (unit_price > 0),   -- price at the time of the order
    PRIMARY KEY (so_id, product_id)
);

-- ---------- Stock ----------

-- The ledger: one row for every change in stock. Rows are only ever added.
CREATE TABLE stock_movements (
    movement_id   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_id    int  NOT NULL REFERENCES products (product_id),
    warehouse_id  int  NOT NULL REFERENCES warehouses (warehouse_id),
    qty           int  NOT NULL CHECK (qty <> 0),                 -- positive = in, negative = out
    movement_type text NOT NULL
                  CHECK (movement_type IN ('receipt', 'shipment', 'transfer_in', 'transfer_out', 'adjustment')),
    reference     text,                                           -- for example PO-12 or SO-340
    moved_at      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT direction_matches_type CHECK (
        (movement_type IN ('receipt', 'transfer_in') AND qty > 0)
        OR (movement_type IN ('shipment', 'transfer_out') AND qty < 0)
        OR movement_type = 'adjustment'
    )
);

-- The current balance for each product in each warehouse. A trigger keeps it in step
-- with the ledger, and the CHECK is the final guard against selling stock that is not there.
CREATE TABLE stock_levels (
    product_id   int NOT NULL REFERENCES products (product_id),
    warehouse_id int NOT NULL REFERENCES warehouses (warehouse_id),
    on_hand      int NOT NULL DEFAULT 0 CONSTRAINT stock_never_negative CHECK (on_hand >= 0),
    updated_at   timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (product_id, warehouse_id)
);

-- ---------- Audit ----------

CREATE TABLE audit_log (
    audit_id   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    table_name text  NOT NULL,
    row_id     int   NOT NULL,
    action     text  NOT NULL,
    old_row    jsonb,
    new_row    jsonb,
    changed_by text  NOT NULL DEFAULT current_user,
    changed_at timestamptz NOT NULL DEFAULT now()
);

-- ---------- Indexes ----------
-- Primary keys and UNIQUE constraints already have indexes. These cover the other common lookups.

-- Ledger history for one product in one warehouse, in date order (see perf/index_benchmark.sql).
CREATE INDEX idx_movements_product_warehouse_date ON stock_movements (product_id, warehouse_id, moved_at);

-- "Which orders contain this product?" The primary key starts with so_id, so it cannot answer this.
CREATE INDEX idx_so_lines_product ON sales_order_lines (product_id);
CREATE INDEX idx_po_lines_product ON purchase_order_lines (product_id);

CREATE INDEX idx_sales_orders_customer ON sales_orders (customer_id);
CREATE INDEX idx_sales_orders_shipped_at ON sales_orders (shipped_at) WHERE status = 'shipped';
CREATE INDEX idx_products_category ON products (category_id);

-- Partial indexes: only the few orders still in progress are indexed, so they stay small.
CREATE INDEX idx_sales_orders_open ON sales_orders (ordered_at) WHERE status = 'open';
CREATE INDEX idx_purchase_orders_pending ON purchase_orders (warehouse_id) WHERE status IN ('draft', 'ordered');
