# Stockroom: inventory and order database

**Status:** Built

A PostgreSQL database for a small distributor: products held in several warehouses, purchase orders that bring stock in, and sales orders that send it out. The rules live in the database itself, so no application can sell stock that is not there.

Stockroom is a demo. The companies, products and figures are made up.

## What it does

- **Stock ledger:** every change in stock is a row in an append-only ledger. Balances are kept in step by a trigger.
- **No overselling:** a sales order ships completely or not at all. If one line is short, nothing leaves the shelf and the order waits as a backorder.
- **Purchasing:** purchase orders move from draft to ordered to received, and receiving one adds its lines to stock.
- **Reordering:** a view lists what has fallen below its reorder level, and a function raises draft purchase orders for it without ordering twice.
- **Transfers and stock counts:** stock moves between warehouses, and a physical count posts an adjustment.
- **Audit trail:** price and cost changes are logged with the old and new values.
- **Reports:** ten analytical queries, from a running stock card to ABC analysis.

## Data model

```mermaid
erDiagram
    categories ||--o{ categories : "parent of"
    categories ||--o{ products : groups
    suppliers ||--o{ products : "preferred for"
    suppliers ||--o{ purchase_orders : receives
    warehouses ||--o{ purchase_orders : "delivered to"
    purchase_orders ||--|{ purchase_order_lines : contains
    products ||--o{ purchase_order_lines : "ordered on"
    customers ||--o{ sales_orders : places
    warehouses ||--o{ sales_orders : "shipped from"
    sales_orders ||--|{ sales_order_lines : contains
    products ||--o{ sales_order_lines : "sold on"
    products ||--o{ stock_movements : "moves in"
    warehouses ||--o{ stock_movements : "happens at"
    products ||--o{ stock_levels : "held as"
    warehouses ||--o{ stock_levels : holds
```

`stock_movements` is the source of truth. `stock_levels` is the current balance, updated only by the ledger trigger.

## Skills shown

| Skill | Where to look |
|-------|---------------|
| Normalised schema, keys, CHECK constraints | `sql/01_schema.sql` |
| Composite and partial indexes | `sql/01_schema.sql` |
| Triggers: balance upkeep, append-only ledger, locked order lines, audit | `sql/02_logic.sql` |
| Stored procedures with row locking and all-or-nothing behaviour | `sql/02_logic.sql` |
| Views | `sql/03_views.sql` |
| Sample data built by a deterministic six-month simulation | `sql/04_seed.sql` |
| Window functions, recursive CTEs, FILTER, anti-joins | `sql/05_reports.sql` |
| Tests written in SQL | `tests/tests.sql` |
| Reading query plans | `perf/index_benchmark.sql` |

## Run it

Needs PostgreSQL 14 or newer. The scripts create a schema called `stockroom` and touch nothing else.

```
createdb stockroom_demo
psql -d stockroom_demo -v ON_ERROR_STOP=1 -f sql/01_schema.sql -f sql/02_logic.sql -f sql/03_views.sql -f sql/04_seed.sql
psql -d stockroom_demo -f sql/05_reports.sql
psql -d stockroom_demo -v ON_ERROR_STOP=1 -f tests/tests.sql
```

`01_schema.sql` drops and recreates the `stockroom` schema, so it can be re-run for a clean start.

## The reports

| # | Question | Technique |
|---|----------|-----------|
| 1 | What happened to this product's stock, movement by movement? | Running total |
| 2 | How did sales change month on month? | `LAG` |
| 3 | Which two products sell best in each category? | `RANK` within a partition |
| 4 | Which products bring in 80% of revenue? | Cumulative share (ABC analysis) |
| 5 | What is stock worth at each level of the category tree? | Recursive CTE |
| 6 | How many days will current stock last? | CTEs and rate calculation |
| 7 | How do customers compare on shipped, waiting and cancelled orders? | Aggregate `FILTER` |
| 8 | Which products have never been on a waiting or cancelled order? | `NOT EXISTS` |
| 9 | What needs reordering, and what will it cost? | View over a view |
| 10 | Does every balance still equal its ledger total? | `FULL JOIN` integrity check |

## Tests

`tests/tests.sql` holds 25 checks. Each prints `ok - ...` when it passes, and the first failure stops the script. It runs inside a transaction that is rolled back, so the data is untouched.

```
NOTICE:  ok - every balance equals its ledger total
NOTICE:  ok - stock never went below zero at any point in history
NOTICE:  ok - an order short on one line ships nothing and stays open
NOTICE:  ok - ledger rows cannot be edited or deleted
NOTICE:  ok - reordering creates a draft purchase order once, not twice
...
```

## Index benchmark

`perf/index_benchmark.sql` loads 400,000 extra ledger rows, runs a one-month stock-card query for one product and warehouse, and rolls everything back.

| | Without the index | With `idx_movements_product_warehouse_date` |
|---|---|---|
| Plan | Sequential scan, 400,767 rows discarded | Bitmap index scan |
| Pages read | 12,382 | 96 |
| Execution time, three runs | 24 to 36 ms | 0.4 to 1.2 ms |

Times were measured on PGlite, an embedded build of PostgreSQL 19. A regular server will give different figures, but the plans and page counts show the same effect.

## Design notes

- **Ledger plus balance.** Summing the ledger on every sale would get slower as history grows. Keeping a balance row makes the check instant, and report 10 proves the two never drift apart.
- **Two guards against overselling.** The trigger gives a clear error message; the `CHECK (on_hand >= 0)` constraint is the backstop if the trigger is ever changed.
- **Locking.** Shipping locks the balance rows in product order, so two orders for the same products cannot deadlock.
- **Prices are copied onto order lines.** A later price change does not rewrite past sales.
- **Margin uses current cost.** Reports value sales at each product's present unit cost, not the cost at the time of sale.

## Limits

- Tested on PostgreSQL 19 through PGlite, with one connection. Behaviour under many simultaneous users has not been load-tested.
- Reorder levels are per product, applied to each warehouse that stocks it.
- There are no user roles or row-level permissions.
