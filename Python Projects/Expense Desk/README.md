# Expense Desk: expense and approval tracker

**Status:** Built

An expense claim and approval tracker written entirely in Python. FastAPI serves the REST API and NiceGUI draws the web screens, both from one process. There is no JavaScript, HTML or CSS to maintain.

Expense Desk is a demo. The people, claims and amounts are made up.

## The business problem

In many small companies an expense claim is an email with a photo of a bill, tracked in a spreadsheet. Nobody can see where a claim is stuck. Large claims get paid on one manager's word. A rejected claim comes back with no reason. And the month's total keeps changing after finance has reported it, because late claims are still being added to a month that should be finished.

## The solution

Expense Desk gives each role one screen and puts the rules in the system instead of in people's memory:

| Problem | What the app does |
|---|---|
| Claims get lost | Every claim has a status and a full history of who did what, and when |
| Large claims need a second look | Claims above ₹5,000 go to finance after the manager approves |
| Rejections without a reason | A rejection cannot be saved without one |
| Managers seeing other teams | A manager sees and decides only their own team's claims |
| Month totals that keep moving | Month-end close freezes a month; older months close automatically |

## How it works

```
Browser screen (NiceGUI)  ┐
                          ├─►  app/services.py  ─►  SQLite
REST API (FastAPI)        ┘     the rules           app/db.py
```

1. A person signs in and receives a signed token that carries their role.
2. The screens and the API both call the same functions in `app/services.py`. A rule such as "finance must approve above ₹5,000" is written once and applies to both.
3. Each action checks the role and the claim's current stage, then writes the change and a history row in one transaction.
4. A background job on the server closes finished months.

## What it does

- **Employees** file expense claims and can withdraw one before it is reviewed.
- **Managers** approve or reject claims from their own team. A rejection needs a reason.
- **Finance** gives a second approval to claims above ₹5,000, sees every claim and closes the month.
- **Reports** show approved and waiting totals for a month, with a chart of spend by category.
- **Month-end close** freezes a finished month so no new claims can be filed for it. A background job closes older months automatically.
- **Live screens:** tables and reports update within a few seconds when someone else acts.

## Skills shown

| Area | Where to look |
|------|---------------|
| REST API with automatic documentation | `app/api.py`, served at `/docs` |
| Request validation with Pydantic | `app/models.py` |
| Password hashing and signed login tokens, standard library only | `app/security.py` |
| Role-based access and a two-stage approval workflow | `app/services.py` |
| SQL schema, constraints, indexes and transactions | `app/db.py` |
| Background job on the server's event loop | `app/jobs.py` |
| Web screens in Python | `app/pages.py` |
| Automated tests | `tests/test_api.py` |

The API and the screens call the same functions in `app/services.py`, so a rule is written once and applies to both.

## Run it

Needs Python 3.11 or newer.

```
python -m venv .venv
.venv\Scripts\activate          # macOS and Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --port 8000
```

Then open http://localhost:8000. The first run creates `expenses.db` with demo data.

| Demo account | Role |
|--------------|------|
| asha@example.com | Employee |
| meera@example.com | Manager |
| rohan@example.com | Finance |

The demo password is in `app/config.py` and the login page fills it in when you pick an account.

## API

Interactive documentation is at http://localhost:8000/docs.

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/auth/login` | Sign in and get a bearer token |
| GET | `/api/me` | The signed-in user |
| GET | `/api/expenses?scope=mine\|queue\|all` | List claims |
| POST | `/api/expenses` | File a claim |
| GET | `/api/expenses/{id}` | One claim with its history |
| POST | `/api/expenses/{id}/approve` | Approve at the current stage |
| POST | `/api/expenses/{id}/reject` | Reject with a reason |
| DELETE | `/api/expenses/{id}` | Withdraw a claim before review |
| GET | `/api/reports/summary?month=YYYY-MM` | Monthly totals |
| POST | `/api/reports/close` | Close a finished month (finance only) |

## Tests

```
pytest
```

The tests cover sign-in, validation, the approval workflow, who can see and decide what, reports and month-end close. Each test runs against its own temporary database.

## Before using it for real

- Set `EXPENSE_SECRET` to a long random value. The default is for local demos only.
- Replace the demo accounts and their shared password.
- Add sign-in rate limiting and serve the app over HTTPS.
