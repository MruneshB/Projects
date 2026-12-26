"""Business rules. The API and the web screens both call these functions, so the rules live in one place."""
from __future__ import annotations

import sqlite3
from dataclasses import dataclass
from datetime import date

from . import config, db
from .models import STATUS_LABELS, ExpenseIn, Role, Status
from .security import verify_password


class ServiceError(Exception):
    """Base class. Each subclass maps to one HTTP status in the API."""


class NotFound(ServiceError):
    pass


class Forbidden(ServiceError):
    pass


class Conflict(ServiceError):
    """The request is valid but the current state does not allow it."""


class Invalid(ServiceError):
    """The request breaks a business rule."""


@dataclass(frozen=True, slots=True)
class User:
    id: int
    name: str
    email: str
    role: Role
    manager_id: int | None


def _user(row: sqlite3.Row | None) -> User | None:
    if row is None:
        return None
    return User(row["id"], row["name"], row["email"], Role(row["role"]), row["manager_id"])


def get_user(user_id: int) -> User | None:
    with db.connect() as conn:
        return _user(conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone())


def authenticate(email: str, password: str) -> User | None:
    with db.connect() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (email.strip().lower(),)).fetchone()
    if row is None or not verify_password(password, row["password_hash"]):
        return None
    return _user(row)


# ---------- Expenses ----------

_SELECT = """
    SELECT e.*, u.name AS employee_name, u.manager_id AS employee_manager_id
    FROM expenses e JOIN users u ON u.id = e.employee_id
"""


def _expense(row: sqlite3.Row) -> dict:
    status = Status(row["status"])
    return {
        "id": row["id"],
        "employee_id": row["employee_id"],
        "employee_name": row["employee_name"],
        "title": row["title"],
        "category": row["category"],
        "amount": row["amount_paise"] / 100,
        "spent_on": row["spent_on"],
        "notes": row["notes"],
        "status": status,
        "status_label": STATUS_LABELS[status],
        "created_at": row["created_at"],
    }


def _can_see(user: User, row: sqlite3.Row) -> bool:
    return (
        user.role is Role.FINANCE
        or row["employee_id"] == user.id
        or (user.role is Role.MANAGER and row["employee_manager_id"] == user.id)
    )


def _can_decide(user: User, row: sqlite3.Row) -> bool:
    """Managers decide their own team's new claims; finance decides claims a manager has passed on."""
    if row["employee_id"] == user.id:
        return False
    if row["status"] == Status.SUBMITTED:
        return user.role is Role.MANAGER and row["employee_manager_id"] == user.id
    if row["status"] == Status.MANAGER_APPROVED:
        return user.role is Role.FINANCE
    return False


def _can_withdraw(user: User, row: sqlite3.Row) -> bool:
    return row["employee_id"] == user.id and row["status"] == Status.SUBMITTED


def _is_closed(conn: sqlite3.Connection, month: str) -> bool:
    return conn.execute("SELECT 1 FROM month_closes WHERE month = ?", (month,)).fetchone() is not None


def _load(conn: sqlite3.Connection, user: User, expense_id: int) -> sqlite3.Row:
    row = conn.execute(_SELECT + " WHERE e.id = ?", (expense_id,)).fetchone()
    # A claim the user may not see is reported as missing, so ids cannot be probed.
    if row is None or not _can_see(user, row):
        raise NotFound("Expense not found")
    return row


def _log(conn: sqlite3.Connection, expense_id: int, actor_id: int, action: str, comment: str = "") -> None:
    conn.execute(
        "INSERT INTO history (expense_id, actor_id, action, comment, created_at) VALUES (?, ?, ?, ?, ?)",
        (expense_id, actor_id, action, comment, db.now()),
    )


def create_expense(user: User, data: ExpenseIn) -> dict:
    if user.manager_id is None:
        raise Forbidden("You have no manager assigned, so your claims cannot be routed for approval")
    month = data.spent_on.isoformat()[:7]
    with db.connect() as conn:
        if _is_closed(conn, month):
            raise Conflict(f"{month} is closed, so new claims for it cannot be filed")
        expense_id = conn.execute(
            "INSERT INTO expenses (employee_id, title, category, amount_paise, spent_on, notes, status, created_at)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (user.id, data.title, data.category, int(data.amount * 100), data.spent_on.isoformat(),
             data.notes, Status.SUBMITTED, db.now()),
        ).lastrowid
        _log(conn, expense_id, user.id, "Submitted")
        return _expense(_load(conn, user, expense_id))


def list_expenses(user: User, scope: str = "mine", status: Status | None = None) -> list[dict]:
    """scope: 'mine' (claims the user filed), 'queue' (waiting for this user) or 'all' (everything visible)."""
    where, params = [], []
    if scope == "mine":
        where.append("e.employee_id = ?"); params.append(user.id)
    elif scope == "queue":
        if user.role is Role.MANAGER:
            where.append("e.status = 'submitted' AND u.manager_id = ?"); params.append(user.id)
        elif user.role is Role.FINANCE:
            where.append("e.status = 'manager_approved' AND e.employee_id != ?"); params.append(user.id)
        else:
            return []
    elif user.role is Role.MANAGER:
        where.append("(e.employee_id = ? OR u.manager_id = ?)"); params += [user.id, user.id]
    elif user.role is Role.EMPLOYEE:
        where.append("e.employee_id = ?"); params.append(user.id)
    if status is not None:
        where.append("e.status = ?"); params.append(status)

    sql = _SELECT + (" WHERE " + " AND ".join(where) if where else "") + " ORDER BY e.spent_on DESC, e.id DESC"
    with db.connect() as conn:
        return [_expense(row) for row in conn.execute(sql, params)]


def get_expense(user: User, expense_id: int) -> dict:
    with db.connect() as conn:
        row = _load(conn, user, expense_id)
        history = conn.execute(
            "SELECT h.action, h.comment, h.created_at, u.name AS actor_name"
            " FROM history h JOIN users u ON u.id = h.actor_id WHERE h.expense_id = ? ORDER BY h.id",
            (expense_id,),
        ).fetchall()
    return {
        **_expense(row),
        "history": [dict(h) for h in history],
        "can_decide": _can_decide(user, row),
        "can_withdraw": _can_withdraw(user, row),
    }


def decide(user: User, expense_id: int, approve: bool, comment: str = "") -> dict:
    """Approve or reject a claim at whichever stage it is waiting."""
    comment = comment.strip()
    if not approve and len(comment) < 3:
        raise Invalid("Give a reason when rejecting a claim")
    if len(comment) > 300:
        raise Invalid("Comment cannot be longer than 300 characters")
    with db.connect() as conn:
        row = _load(conn, user, expense_id)
        if row["status"] in (Status.APPROVED, Status.REJECTED):
            raise Conflict(f"This claim is already {row['status']}")
        if not _can_decide(user, row):
            raise Forbidden("You cannot approve or reject this claim at its current stage")

        stage = "manager" if row["status"] == Status.SUBMITTED else "finance"
        if not approve:
            new_status = Status.REJECTED
        elif stage == "manager" and row["amount_paise"] > config.FINANCE_THRESHOLD_PAISE:
            new_status = Status.MANAGER_APPROVED
        else:
            new_status = Status.APPROVED

        # The status check in WHERE stops two people deciding the same claim at once.
        changed = conn.execute(
            "UPDATE expenses SET status = ? WHERE id = ? AND status = ?", (new_status, expense_id, row["status"])
        ).rowcount
        if changed == 0:
            raise Conflict("Someone else has just updated this claim")
        _log(conn, expense_id, user.id, f"{'Approved' if approve else 'Rejected'} by {stage}", comment)
    return get_expense(user, expense_id)


def withdraw(user: User, expense_id: int) -> None:
    with db.connect() as conn:
        row = _load(conn, user, expense_id)
        if row["employee_id"] != user.id:
            raise Forbidden("Only the person who filed a claim can withdraw it")
        if row["status"] != Status.SUBMITTED:
            raise Conflict("A claim can only be withdrawn before anyone has reviewed it")
        conn.execute("DELETE FROM expenses WHERE id = ?", (expense_id,))


# ---------- Reports and month-end ----------

def recent_months(count: int = 6) -> list[str]:
    year, month = date.today().year, date.today().month
    months = []
    for _ in range(count):
        months.append(f"{year}-{month:02d}")
        year, month = (year - 1, 12) if month == 1 else (year, month - 1)
    return months


def summary(user: User, month: str) -> dict:
    """Live totals for one month. Managers see their team; finance sees everyone."""
    if user.role is Role.EMPLOYEE:
        raise Forbidden("Reports are available to managers and finance")
    scope, params = "", [month]
    if user.role is Role.MANAGER:
        scope = " AND (u.manager_id = ? OR e.employee_id = ?)"
        params += [user.id, user.id]
    base = "FROM expenses e JOIN users u ON u.id = e.employee_id WHERE substr(e.spent_on, 1, 7) = ?" + scope

    with db.connect() as conn:
        by_status = conn.execute(
            f"SELECT e.status, SUM(e.amount_paise) AS total, COUNT(*) AS n {base} GROUP BY e.status", params
        ).fetchall()
        by_category = conn.execute(
            f"SELECT e.category, SUM(e.amount_paise) AS total, COUNT(*) AS n {base}"
            " AND e.status = 'approved' GROUP BY e.category ORDER BY total DESC", params
        ).fetchall()
        closed = conn.execute("SELECT closed_at, closed_by FROM month_closes WHERE month = ?", (month,)).fetchone()

    totals = {Status(r["status"]): (r["total"], r["n"]) for r in by_status}
    pending = totals.get(Status.SUBMITTED, (0, 0))[0] + totals.get(Status.MANAGER_APPROVED, (0, 0))[0]
    return {
        "month": month,
        "approved_total": totals.get(Status.APPROVED, (0, 0))[0] / 100,
        "pending_total": pending / 100,
        "claim_count": sum(n for _, n in totals.values()),
        "by_category": [{"category": r["category"], "total": r["total"] / 100, "count": r["n"]} for r in by_category],
        "by_status": [
            {"status": s, "status_label": STATUS_LABELS[s], "total": totals[s][0] / 100, "count": totals[s][1]}
            for s in Status if s in totals
        ],
        "closed_at": closed["closed_at"] if closed else None,
        "closed_by": closed["closed_by"] if closed else None,
    }


def _close(conn: sqlite3.Connection, month: str, closed_by: str) -> None:
    """Freeze a month: store its approved totals and stop new claims being filed for it."""
    if month >= date.today().isoformat()[:7]:
        raise Conflict("Only a month that has ended can be closed")
    if _is_closed(conn, month):
        raise Conflict(f"{month} is already closed")
    pending = conn.execute(
        "SELECT COUNT(*) FROM expenses WHERE substr(spent_on, 1, 7) = ? AND status IN ('submitted', 'manager_approved')",
        (month,),
    ).fetchone()[0]
    if pending:
        raise Conflict(f"{pending} claim{'s are' if pending > 1 else ' is'} still waiting for a decision in {month}")

    lines = conn.execute(
        "SELECT category, SUM(amount_paise) AS total, COUNT(*) AS n FROM expenses"
        " WHERE substr(spent_on, 1, 7) = ? AND status = 'approved' GROUP BY category",
        (month,),
    ).fetchall()
    conn.execute(
        "INSERT INTO month_closes (month, closed_at, closed_by, approved_total_paise, claim_count) VALUES (?, ?, ?, ?, ?)",
        (month, db.now(), closed_by, sum(r["total"] for r in lines), sum(r["n"] for r in lines)),
    )
    conn.executemany(
        "INSERT INTO month_close_lines (month, category, total_paise, claim_count) VALUES (?, ?, ?, ?)",
        [(month, r["category"], r["total"], r["n"]) for r in lines],
    )


def close_month(user: User, month: str) -> dict:
    if user.role is not Role.FINANCE:
        raise Forbidden("Only finance can close a month")
    with db.connect() as conn:
        _close(conn, month, user.name)
    return summary(user, month)


def auto_close_old_months() -> list[str]:
    """Used by the background job. Closes months that ended more than a month ago and have nothing pending.

    The month that has just ended is left for finance to review and close by hand.
    """
    grace = recent_months(2)   # the current month and the one before it
    closed = []
    with db.connect() as conn:
        months = [r[0] for r in conn.execute("SELECT DISTINCT substr(spent_on, 1, 7) FROM expenses ORDER BY 1")]
        for month in months:
            if month in grace or _is_closed(conn, month):
                continue
            try:
                _close(conn, month, "Month-end job")
                closed.append(month)
            except Conflict:
                continue   # still has pending claims; try again on the next run
    return closed
