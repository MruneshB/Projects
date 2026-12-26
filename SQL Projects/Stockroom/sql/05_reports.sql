-- Stockroom: inventory and order database
-- 05_reports.sql: analytical queries. Each one answers a question a stock or sales manager would ask.
-- Run them one at a time, or run the whole file to see every result.

SET search_path TO stockroom;

-- 1. Stock card: every movement of one product in one warehouse, with the balance after each.
--    Technique: window function (running total) through the v_stock_ledger view.
SELECT moved_at, movement_type, reference, qty, balance_after
FROM v_stock_ledger
WHERE sku = 'STA-3001' AND warehouse = 'PUN'
ORDER BY moved_at, movement_id;

-- 2. Month-on-month sales growth.
--    Technique: LAG to compare each month with the one before.
SELECT to_char(month, 'Mon YYYY')                                         AS month,
       orders,
       revenue,
       revenue - LAG(revenue) OVER (ORDER BY month)                       AS change,
       ROUND(100 * (revenue - LAG(revenue) OVER (ORDER BY month))
                 / LAG(revenue) OVER (ORDER BY month), 1)                 AS change_pct
FROM v_monthly_sales
ORDER BY v_monthly_sales.month;

-- 3. The two best-selling products in each category.
--    Technique: RANK within a partition, filtered in an outer query.
WITH product_sales AS (
    SELECT c.name AS category, p.sku, p.name AS product,
           SUM(l.qty)                AS units,
           SUM(l.qty * l.unit_price) AS revenue
    FROM sales_order_lines l
    JOIN sales_orders o USING (so_id)
    JOIN products     p USING (product_id)
    JOIN categories   c USING (category_id)
    WHERE o.status = 'shipped'
    GROUP BY c.name, p.sku, p.name
),
ranked AS (
    SELECT *, RANK() OVER (PARTITION BY category ORDER BY revenue DESC) AS position
    FROM product_sales
)
SELECT category, position, sku, product, units, revenue
FROM ranked
WHERE position <= 2
ORDER BY category, position;

-- 4. ABC analysis: class A products bring in the first 80% of revenue, B the next 15%, C the rest.
--    Technique: cumulative share with two window functions over the same result.
WITH revenue AS (
    SELECT p.sku, p.name AS product, SUM(l.qty * l.unit_price) AS revenue
    FROM sales_order_lines l
    JOIN sales_orders o USING (so_id)
    JOIN products     p USING (product_id)
    WHERE o.status = 'shipped'
    GROUP BY p.sku, p.name
),
shares AS (
    SELECT *,
           SUM(revenue) OVER (ORDER BY revenue DESC, sku) / SUM(revenue) OVER () AS cumulative_share
    FROM revenue
)
SELECT sku, product, revenue,
       ROUND(100 * cumulative_share, 1) AS cumulative_pct,
       CASE WHEN cumulative_share <= 0.80 THEN 'A'
            WHEN cumulative_share <= 0.95 THEN 'B'
            ELSE 'C' END                AS class
FROM shares
ORDER BY revenue DESC, sku;

-- 5. Stock value rolled up the category tree, so "Electronics" includes everything beneath it.
--    Technique: recursive CTE that pairs every category with all of its descendants.
WITH RECURSIVE tree AS (
    SELECT category_id AS root_id, category_id, 0 AS depth
    FROM categories
    UNION ALL
    SELECT t.root_id, c.category_id, t.depth + 1
    FROM tree t
    JOIN categories c ON c.parent_id = t.category_id
)
SELECT root.name                               AS category,
       COUNT(DISTINCT p.product_id)            AS products,
       COALESCE(SUM(s.on_hand), 0)             AS units_on_hand,
       COALESCE(SUM(s.stock_value), 0)         AS stock_value
FROM tree
JOIN categories root ON root.category_id = tree.root_id
LEFT JOIN products p ON p.category_id = tree.category_id
LEFT JOIN v_stock_on_hand s USING (product_id)
GROUP BY root.category_id, root.name
ORDER BY stock_value DESC;

-- 6. Days of cover: how long current stock will last at the last 30 days' rate of sale.
--    "Today" is taken as the date of the latest movement, so the answer does not depend on when this is run.
WITH today AS (
    SELECT MAX(moved_at) AS at FROM stock_movements
),
recent_sales AS (
    SELECT m.product_id, -SUM(m.qty) / 30.0 AS units_per_day
    FROM stock_movements m, today
    WHERE m.movement_type = 'shipment' AND m.moved_at > today.at - interval '30 days'
    GROUP BY m.product_id
),
stock AS (
    SELECT product_id, SUM(on_hand) AS on_hand FROM stock_levels GROUP BY product_id
)
SELECT p.sku, p.name AS product, stock.on_hand,
       ROUND(r.units_per_day, 2)                              AS units_per_day,
       ROUND(stock.on_hand / NULLIF(r.units_per_day, 0))      AS days_of_cover
FROM products p
JOIN stock USING (product_id)
LEFT JOIN recent_sales r USING (product_id)
ORDER BY days_of_cover NULLS LAST, p.sku;

-- 7. Customer summary with order outcomes side by side.
--    Technique: aggregate FILTER clauses in place of several subqueries.
SELECT c.name AS customer,
       COUNT(*)                                        AS orders,
       COUNT(*) FILTER (WHERE o.status = 'shipped')    AS shipped,
       COUNT(*) FILTER (WHERE o.status = 'open')       AS waiting,
       COUNT(*) FILTER (WHERE o.status = 'cancelled')  AS cancelled,
       ROUND(AVG(EXTRACT(epoch FROM o.shipped_at - o.ordered_at) / 3600)
             FILTER (WHERE o.status = 'shipped'), 1)   AS avg_hours_to_ship
FROM sales_orders o
JOIN customers c USING (customer_id)
GROUP BY c.name
ORDER BY orders DESC, customer;

-- 8. Products that have never been on a cancelled or waiting order.
--    Technique: NOT EXISTS (an anti-join).
SELECT p.sku, p.name AS product
FROM products p
WHERE NOT EXISTS (
    SELECT 1
    FROM sales_order_lines l
    JOIN sales_orders o USING (so_id)
    WHERE l.product_id = p.product_id AND o.status IN ('open', 'cancelled')
)
ORDER BY p.sku;

-- 9. What to reorder now, and what it will cost, grouped by supplier.
SELECT s.name AS supplier, a.warehouse, a.sku, a.product, a.on_hand, a.on_order,
       a.reorder_level, a.reorder_qty,
       a.reorder_qty * a.unit_cost AS order_cost
FROM v_reorder_alerts a
JOIN suppliers s USING (supplier_id)
ORDER BY s.name, a.warehouse, a.sku;

-- 10. Integrity check: the ledger total must equal the balance for every product and warehouse.
--     This query should always return no rows.
SELECT COALESCE(l.product_id, sl.product_id)     AS product_id,
       COALESCE(l.warehouse_id, sl.warehouse_id) AS warehouse_id,
       l.ledger_total,
       sl.on_hand
FROM (SELECT product_id, warehouse_id, SUM(qty) AS ledger_total
      FROM stock_movements
      GROUP BY product_id, warehouse_id) l
FULL JOIN stock_levels sl USING (product_id, warehouse_id)
WHERE l.ledger_total IS DISTINCT FROM sl.on_hand;
