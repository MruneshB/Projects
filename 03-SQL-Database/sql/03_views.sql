-- Stockroom: inventory and order database
-- 03_views.sql: reporting views.

SET search_path TO stockroom;

-- Current stock and its value at cost, per product and warehouse.
CREATE VIEW v_stock_on_hand AS
SELECT p.product_id,
       p.sku,
       p.name                    AS product,
       w.warehouse_id,
       w.code                    AS warehouse,
       sl.on_hand,
       sl.on_hand * p.unit_cost  AS stock_value
FROM stock_levels sl
JOIN products   p USING (product_id)
JOIN warehouses w USING (warehouse_id);

-- Units on purchase orders that have not arrived yet.
CREATE VIEW v_on_order AS
SELECT l.product_id,
       po.warehouse_id,
       SUM(l.qty)::int AS qty
FROM purchase_order_lines l
JOIN purchase_orders po USING (po_id)
WHERE po.status IN ('draft', 'ordered')
GROUP BY l.product_id, po.warehouse_id;

-- Products that need reordering: stock on hand plus stock on order is below the reorder level.
CREATE VIEW v_reorder_alerts AS
SELECT p.product_id,
       p.sku,
       p.name                              AS product,
       w.warehouse_id,
       w.code                              AS warehouse,
       p.supplier_id,
       sl.on_hand,
       COALESCE(oo.qty, 0)                 AS on_order,
       p.reorder_level,
       p.reorder_qty,
       p.unit_cost
FROM stock_levels sl
JOIN products   p USING (product_id)
JOIN warehouses w USING (warehouse_id)
LEFT JOIN v_on_order oo USING (product_id, warehouse_id)
WHERE p.is_active
  AND sl.on_hand + COALESCE(oo.qty, 0) < p.reorder_level;

-- The ledger with a running balance after every movement.
CREATE VIEW v_stock_ledger AS
SELECT m.movement_id,
       m.moved_at,
       p.sku,
       w.code AS warehouse,
       m.movement_type,
       m.reference,
       m.qty,
       SUM(m.qty) OVER (
           PARTITION BY m.product_id, m.warehouse_id
           ORDER BY m.moved_at, m.movement_id
       )::int AS balance_after
FROM stock_movements m
JOIN products   p USING (product_id)
JOIN warehouses w USING (warehouse_id);

-- Shipped sales by month. Margin uses each product's current unit cost.
CREATE VIEW v_monthly_sales AS
SELECT date_trunc('month', o.shipped_at)::date                AS month,
       COUNT(DISTINCT o.so_id)                                AS orders,
       SUM(l.qty)                                             AS units,
       SUM(l.qty * l.unit_price)                              AS revenue,
       SUM(l.qty * (l.unit_price - p.unit_cost))              AS margin,
       ROUND(100 * SUM(l.qty * (l.unit_price - p.unit_cost))
                 / SUM(l.qty * l.unit_price), 1)              AS margin_pct
FROM sales_orders o
JOIN sales_order_lines l USING (so_id)
JOIN products p USING (product_id)
WHERE o.status = 'shipped'
GROUP BY 1;

-- Open sales orders with what is holding each one up.
CREATE VIEW v_backorders AS
SELECT o.so_id,
       c.name                                   AS customer,
       w.code                                   AS warehouse,
       o.ordered_at,
       p.sku,
       l.qty                                    AS ordered,
       COALESCE(sl.on_hand, 0)                  AS on_hand,
       GREATEST(l.qty - COALESCE(sl.on_hand, 0), 0) AS short_by
FROM sales_orders o
JOIN customers  c USING (customer_id)
JOIN warehouses w USING (warehouse_id)
JOIN sales_order_lines l USING (so_id)
JOIN products p USING (product_id)
LEFT JOIN stock_levels sl ON sl.product_id = l.product_id AND sl.warehouse_id = o.warehouse_id
WHERE o.status = 'open';
