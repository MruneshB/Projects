"""Settings. Values can be overridden with environment variables."""
from __future__ import annotations

import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

# SQLite database file. Tests point this at a temporary file.
DB_PATH = Path(os.environ.get("EXPENSE_DB", BASE_DIR / "expenses.db"))

# Signs login tokens and browser sessions. Set EXPENSE_SECRET to a long random value outside local demos.
SECRET_KEY = os.environ.get("EXPENSE_SECRET", "local-demo-secret-change-me")
TOKEN_TTL_SECONDS = 8 * 60 * 60

# Business rules. Money is stored in paise (1 rupee = 100 paise) so totals never pick up rounding errors.
FINANCE_THRESHOLD_PAISE = 5_000 * 100   # claims above this also need finance approval
MAX_CLAIM_PAISE = 500_000 * 100
CLAIM_WINDOW_DAYS = 90                  # a claim must be filed within this many days of spending
CATEGORIES = ("Travel", "Meals", "Software", "Office supplies", "Training", "Other")

# Every seeded demo account uses this password. It is shown on the login page.
DEMO_PASSWORD = "demo1234"

# How often the background job looks for months that are ready to close.
MONTH_END_CHECK_SECONDS = 60 * 60
