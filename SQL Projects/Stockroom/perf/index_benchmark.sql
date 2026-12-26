-- Stockroom: inventory and order database
-- index_benchmark.sql: measures what the ledger index buys.
--
-- Adds 400,000 synthetic ledger rows, runs the same stock-card query without and with
-- idx_movements_product_warehouse_date, and shows both query plans.
-- Everything is rolled back at the end, so the data is left unchanged (apart from a gap in
-- the movement_id sequence, which is harmless). The final VACUUM hands back the space the
-- rolled-back rows used. Run this file with psql, which sends one statement at a time.

BEGIN;
SET LOCAL search_path TO stockroom;

-- Bulk-load without firing the per-row triggers. The load is rolled back, so balances are never affected.
ALTER TABLE stock_movements DISABLE TRIGGER USER;

INSERT INTO stock_movements (product_id, warehouse_id, qty, movement_type, reference, moved_at)
SELECT 1 + g % 16,
       1 + (g / 16) % 3,
       1,
       'adjustment',
       'BENCHMARK',
       timestamptz '2020-01-01 00:00+00' + g * interval '5 minutes'
FROM generate_series(1, 400000) AS g;

-- Without the index ---------------------------------------------------------------
DROP INDEX idx_movements_product_warehouse_date;
ANALYZE stock_movements;

EXPLAIN (ANALYZE, COSTS OFF)
SELECT moved_at, movement_type, qty
FROM stock_movements
WHERE product_id = 7
  AND warehouse_id = 2
  AND moved_at >= timestamptz '2023-01-01 00:00+00'
  AND moved_at <  timestamptz '2023-02-01 00:00+00'
ORDER BY moved_at;

-- With the index -------------------------------------------------------------------
CREATE INDEX idx_movements_product_warehouse_date ON stock_movements (product_id, warehouse_id, moved_at);
ANALYZE stock_movements;

EXPLAIN (ANALYZE, COSTS OFF)
SELECT moved_at, movement_type, qty
FROM stock_movements
WHERE product_id = 7
  AND warehouse_id = 2
  AND moved_at >= timestamptz '2023-01-01 00:00+00'
  AND moved_at <  timestamptz '2023-02-01 00:00+00'
ORDER BY moved_at;

ROLLBACK;

VACUUM stockroom.stock_movements;
