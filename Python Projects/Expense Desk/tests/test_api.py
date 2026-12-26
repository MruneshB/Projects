"""API tests. Each test gets its own temporary database seeded with the demo people and claims."""
from __future__ import annotations

from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from app import config, db
from app.api import api

PASSWORD = config.DEMO_PASSWORD
THIS_MONTH = date.today().isoformat()[:7]
LAST_MONTH_DAY = date.today().replace(day=1) - timedelta(days=1)
LAST_MONTH = LAST_MONTH_DAY.isoformat()[:7]


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "DB_PATH", tmp_path / "test.db")
    db.init_db()
    # No 'with' block: the app's startup hook (and its background job) stays out of the tests.
    return TestClient(api)


def login(client: TestClient, name: str) -> dict[str, str]:
    res = client.post("/api/auth/login", json={"email": f"{name}@example.com", "password": PASSWORD})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def claim(client: TestClient, headers: dict, amount: float, spent_on: date | None = None, **extra) -> dict:
    body = {"title": "Test claim", "category": "Travel", "amount": amount,
            "spent_on": (spent_on or date.today()).isoformat(), **extra}
    res = client.post("/api/expenses", json=body, headers=headers)
    assert res.status_code == 201, res.text
    return res.json()


# ---------- Sign-in ----------

def test_login_returns_token_and_user(client):
    res = client.post("/api/auth/login", json={"email": "asha@example.com", "password": PASSWORD})
    assert res.status_code == 200
    assert res.json()["user"] == {"id": 4, "name": "Asha Rao", "email": "asha@example.com", "role": "employee"}


def test_wrong_password_is_rejected(client):
    res = client.post("/api/auth/login", json={"email": "asha@example.com", "password": "nope"})
    assert res.status_code == 401


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer not-a-real-token"}])
def test_endpoints_need_a_valid_token(client, headers):
    assert client.get("/api/expenses", headers=headers).status_code == 401


def test_tampered_token_is_rejected(client):
    headers = login(client, "asha")
    forged = headers["Authorization"][:-4] + "0000"
    assert client.get("/api/me", headers={"Authorization": forged}).status_code == 401


# ---------- Filing claims ----------

@pytest.mark.parametrize("change", [
    {"amount": -5},
    {"amount": 0},
    {"amount": 10.999},
    {"amount": 9_999_999},
    {"title": "ab"},
    {"category": "Yachts"},
    {"spent_on": (date.today() + timedelta(days=1)).isoformat()},
    {"spent_on": (date.today() - timedelta(days=120)).isoformat()},
])
def test_invalid_claims_are_refused(client, change):
    body = {"title": "Test claim", "category": "Travel", "amount": 100, "spent_on": date.today().isoformat(), **change}
    assert client.post("/api/expenses", json=body, headers=login(client, "asha")).status_code == 422


def test_new_claim_waits_for_the_manager(client):
    asha = login(client, "asha")
    created = claim(client, asha, 1200.50, notes="  Taxi  ")
    assert created["status"] == "submitted"
    assert created["amount"] == 1200.50
    assert created["notes"] == "Taxi"
    queue = client.get("/api/expenses?scope=queue", headers=login(client, "meera")).json()
    assert created["id"] in [e["id"] for e in queue]


def test_claims_need_a_manager_to_route_to(client):
    body = {"title": "Test claim", "category": "Travel", "amount": 100, "spent_on": date.today().isoformat()}
    assert client.post("/api/expenses", json=body, headers=login(client, "meera")).status_code == 403


# ---------- Approval workflow ----------

def test_small_claim_needs_only_the_manager(client):
    created = claim(client, login(client, "asha"), 5000)   # exactly at the limit
    res = client.post(f"/api/expenses/{created['id']}/approve", headers=login(client, "meera"))
    assert res.status_code == 200
    assert res.json()["status"] == "approved"


def test_large_claim_needs_manager_then_finance(client):
    created = claim(client, login(client, "asha"), 5000.01)
    url = f"/api/expenses/{created['id']}"
    rohan = login(client, "rohan")

    # Finance cannot jump ahead of the manager.
    assert client.post(f"{url}/approve", headers=rohan).status_code == 403

    after_manager = client.post(f"{url}/approve", headers=login(client, "meera"), json={"comment": "Looks fine"})
    assert after_manager.json()["status"] == "manager_approved"

    after_finance = client.post(f"{url}/approve", headers=rohan)
    assert after_finance.json()["status"] == "approved"
    assert [h["action"] for h in after_finance.json()["history"]] == [
        "Submitted", "Approved by manager", "Approved by finance"]

    # A finished claim cannot be decided again.
    assert client.post(f"{url}/approve", headers=rohan).status_code == 409


def test_only_the_right_people_can_decide(client):
    asha = login(client, "asha")
    created = claim(client, asha, 800)
    url = f"/api/expenses/{created['id']}/approve"
    assert client.post(url, headers=asha).status_code == 403                    # not your own claim
    assert client.post(url, headers=login(client, "vikram")).status_code == 404   # colleagues cannot even see it
    assert client.post(url, headers=login(client, "karan")).status_code == 404    # nor can another team's manager


def test_reject_needs_a_reason(client):
    created = claim(client, login(client, "asha"), 800)
    url = f"/api/expenses/{created['id']}/reject"
    meera = login(client, "meera")
    assert client.post(url, headers=meera, json={"comment": " "}).status_code == 422
    res = client.post(url, headers=meera, json={"comment": "Receipt is missing"})
    assert res.json()["status"] == "rejected"
    assert res.json()["history"][-1]["comment"] == "Receipt is missing"


def test_withdraw_only_before_review(client):
    asha, meera = login(client, "asha"), login(client, "meera")
    first = claim(client, asha, 300)
    assert client.delete(f"/api/expenses/{first['id']}", headers=asha).status_code == 204
    assert client.get(f"/api/expenses/{first['id']}", headers=asha).status_code == 404

    second = claim(client, asha, 300)
    client.post(f"/api/expenses/{second['id']}/approve", headers=meera)
    assert client.delete(f"/api/expenses/{second['id']}", headers=asha).status_code == 409


def test_people_see_only_what_they_should(client):
    def ids(name: str) -> set[int]:
        return {e["employee_id"] for e in client.get("/api/expenses?scope=all", headers=login(client, name)).json()}

    assert ids("asha") == {4}
    assert ids("meera") == {4, 5}       # her team
    assert ids("karan") == {6}
    assert ids("rohan") == {4, 5, 6}    # finance sees everyone


# ---------- Reports and month-end ----------

def test_reports_are_not_for_employees(client):
    assert client.get(f"/api/reports/summary?month={THIS_MONTH}", headers=login(client, "asha")).status_code == 403


def test_summary_totals_match_the_seed_data(client):
    everyone = client.get(f"/api/reports/summary?month={LAST_MONTH}", headers=login(client, "rohan")).json()
    assert everyone["approved_total"] == 1850 + 14400 + 3200 + 22000 + 2750
    assert everyone["claim_count"] == 6
    assert everyone["pending_total"] == 0

    team = client.get(f"/api/reports/summary?month={LAST_MONTH}", headers=login(client, "meera")).json()
    assert team["approved_total"] == 1850 + 14400 + 3200 + 22000


def test_month_end_close(client):
    rohan, asha, meera = login(client, "rohan"), login(client, "asha"), login(client, "meera")
    close = lambda month, who=rohan: client.post("/api/reports/close", json={"month": month}, headers=who)  # noqa: E731

    assert close(LAST_MONTH, meera).status_code == 403    # finance only
    assert close(THIS_MONTH).status_code == 409           # the month has not ended

    late = claim(client, asha, 450, spent_on=LAST_MONTH_DAY)
    assert close(LAST_MONTH).status_code == 409           # a claim is still waiting
    client.post(f"/api/expenses/{late['id']}/approve", headers=meera)

    closed = close(LAST_MONTH)
    assert closed.status_code == 200
    assert closed.json()["closed_by"] == "Rohan Das"
    assert close(LAST_MONTH).status_code == 409           # already closed

    body = {"title": "Too late", "category": "Meals", "amount": 100, "spent_on": LAST_MONTH_DAY.isoformat()}
    assert client.post("/api/expenses", json=body, headers=asha).status_code == 409
