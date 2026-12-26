"""SQLite access: one short-lived connection per unit of work, plus the schema and demo data."""
from __future__ import annotations

import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import date, datetime, timedelta

from . import config
from .security import hash_password

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE,
    role          TEXT NOT NULL CHECK (role IN ('employee', 'manager', 'finance')),
    password_hash TEXT NOT NULL,
    manager_id    INTEGER REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS expenses (
    id           INTEGER PRIMARY KEY,
    employee_id  INTEGER NOT NULL REFERENCES users(id),
    title        TEXT NOT NULL,
    category     TEXT NOT NULL,
    amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
    spent_on     TEXT NOT NULL,
    notes        TEXT NOT NULL DEFAULT '',
    status       TEXT NOT NULL CHECK (status IN ('submitted', 'manager_approved', 'approved', 'rejected')),
    created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_expenses_employee ON expenses(employee_id);
CREATE INDEX IF NOT EXISTS idx_expenses_status ON expenses(status);
CREATE TABLE IF NOT EXISTS history (
    id         INTEGER PRIMARY KEY,
    expense_id INTEGER NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
    actor_id   INTEGER NOT NULL REFERENCES users(id),
    action     TEXT NOT NULL,
    comment    TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS month_closes (
    month                TEXT PRIMARY KEY,
    closed_at            TEXT NOT NULL,
    closed_by            TEXT NOT NULL,
    approved_total_paise INTEGER NOT NULL,
    claim_count          INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS month_close_lines (
    month       TEXT NOT NULL REFERENCES month_closes(month) ON DELETE CASCADE,
    category    TEXT NOT NULL,
    total_paise INTEGER NOT NULL,
    claim_count INTEGER NOT NULL,
    PRIMARY KEY (month, category)
);
"""


@contextmanager
def connect() -> Iterator[sqlite3.Connection]:
    """Open a connection, commit on success and roll back on any error."""
    conn = sqlite3.connect(config.DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def now() -> str:
    return datetime.now().isoformat(timespec="seconds")


def init_db(seed: bool = True) -> None:
    with connect() as conn:
        conn.executescript(SCHEMA)
        if seed and conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
            _seed(conn)


def _seed(conn: sqlite3.Connection) -> None:
    """Fictional people and claims so the app has something to show on first run."""
    password = hash_password(config.DEMO_PASSWORD)
    people = [
        # id, name, email, role, manager_id
        (1, "Meera Iyer", "meera@example.com", "manager", None),
        (2, "Karan Mehta", "karan@example.com", "manager", None),
        (3, "Rohan Das", "rohan@example.com", "finance", None),
        (4, "Asha Rao", "asha@example.com", "employee", 1),
        (5, "Vikram Shah", "vikram@example.com", "employee", 1),
        (6, "Neha Kulkarni", "neha@example.com", "employee", 2),
    ]
    conn.executemany(
        "INSERT INTO users (id, name, email, role, manager_id, password_hash) VALUES (?, ?, ?, ?, ?, ?)",
        [(i, n, e, r, m, password) for i, n, e, r, m in people],
    )

    today = date.today()
    this_month = today.replace(day=1)
    last_month = (this_month - timedelta(days=1)).replace(day=1)

    def this(offset: int) -> date:   # a day in the current month, never in the future
        return this_month + timedelta(days=min(offset, today.day - 1))

    def last(day: int) -> date:
        return last_month.replace(day=day)

    # employee, title, category, rupees, date spent, final status, rejection reason
    claims = [
        (4, "Client visit: train to Pune", "Travel", 1850, last(5), "approved", ""),
        (4, "Design tool annual plan", "Software", 14400, last(9), "approved", ""),
        (5, "Team lunch after release", "Meals", 3200, last(12), "approved", ""),
        (5, "Conference pass", "Training", 22000, last(18), "approved", ""),
        (6, "Printer paper and toner", "Office supplies", 2750, last(20), "approved", ""),
        (6, "Weekend cab rides", "Travel", 4100, last(24), "rejected", "Personal travel is not covered."),
        (4, "Airport taxi", "Travel", 1200, this(1), "approved", ""),
        (4, "Online course: SQL performance", "Training", 8999, this(3), "manager_approved", ""),
        (5, "Client dinner", "Meals", 4600, this(5), "submitted", ""),
        (5, "Laptop stand and keyboard", "Office supplies", 6400, this(8), "submitted", ""),
        (6, "Monthly API tool subscription", "Software", 2400, this(10), "submitted", ""),
    ]
    manager_of = {i: m for i, _, _, _, m in people}
    for employee, title, category, rupees, spent, status, reason in claims:
        paise = rupees * 100
        filed = datetime.combine(spent, datetime.min.time()) + timedelta(days=1, hours=10)
        expense_id = conn.execute(
            "INSERT INTO expenses (employee_id, title, category, amount_paise, spent_on, status, created_at)"
            " VALUES (?, ?, ?, ?, ?, ?, ?)",
            (employee, title, category, paise, spent.isoformat(), status, filed.isoformat(timespec="seconds")),
        ).lastrowid

        steps = [(employee, "Submitted", "")]
        if status == "rejected":
            steps.append((manager_of[employee], "Rejected by manager", reason))
        elif status != "submitted":
            steps.append((manager_of[employee], "Approved by manager", ""))
            if status == "approved" and paise > config.FINANCE_THRESHOLD_PAISE:
                steps.append((3, "Approved by finance", ""))
        for step, (actor, action, comment) in enumerate(steps):
            conn.execute(
                "INSERT INTO history (expense_id, actor_id, action, comment, created_at) VALUES (?, ?, ?, ?, ?)",
                (expense_id, actor, action, comment, (filed + timedelta(hours=5 * step)).isoformat(timespec="seconds")),
            )
