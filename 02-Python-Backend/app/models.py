"""Request and response shapes. Pydantic validates every request before any business rule runs."""
from __future__ import annotations

from datetime import date, timedelta
from decimal import Decimal
from enum import StrEnum
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints, field_validator

from . import config


class Role(StrEnum):
    EMPLOYEE = "employee"
    MANAGER = "manager"
    FINANCE = "finance"


class Status(StrEnum):
    SUBMITTED = "submitted"                 # waiting for the manager
    MANAGER_APPROVED = "manager_approved"   # waiting for finance
    APPROVED = "approved"
    REJECTED = "rejected"


STATUS_LABELS = {
    Status.SUBMITTED: "Waiting for manager",
    Status.MANAGER_APPROVED: "Waiting for finance",
    Status.APPROVED: "Approved",
    Status.REJECTED: "Rejected",
}

Month = Annotated[str, StringConstraints(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")]
Text = Annotated[str, StringConstraints(strip_whitespace=True)]


class LoginIn(BaseModel):
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=200)
    password: str = Field(min_length=1, max_length=200)


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: Role


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ExpenseIn(BaseModel):
    title: Text = Field(min_length=3, max_length=80)
    category: str
    amount: Decimal = Field(gt=0, max_digits=9, decimal_places=2, description="Amount in rupees")
    spent_on: date
    notes: Text = Field(default="", max_length=300)

    @field_validator("category")
    @classmethod
    def known_category(cls, value: str) -> str:
        if value not in config.CATEGORIES:
            raise ValueError(f"Category must be one of: {', '.join(config.CATEGORIES)}")
        return value

    @field_validator("amount")
    @classmethod
    def within_limit(cls, value: Decimal) -> Decimal:
        if value * 100 > config.MAX_CLAIM_PAISE:
            raise ValueError(f"Amount cannot exceed {config.MAX_CLAIM_PAISE // 100:,} rupees")
        return value

    @field_validator("spent_on")
    @classmethod
    def recent_and_not_future(cls, value: date) -> date:
        today = date.today()
        if value > today:
            raise ValueError("Date spent cannot be in the future")
        if value < today - timedelta(days=config.CLAIM_WINDOW_DAYS):
            raise ValueError(f"Claims must be filed within {config.CLAIM_WINDOW_DAYS} days of spending")
        return value


class ApproveIn(BaseModel):
    comment: Text = Field(default="", max_length=300)


class RejectIn(BaseModel):
    comment: Text = Field(min_length=3, max_length=300, description="Reason shown to the employee")


class CloseIn(BaseModel):
    month: Month


class HistoryOut(BaseModel):
    action: str
    actor_name: str
    comment: str
    created_at: str


class ExpenseOut(BaseModel):
    id: int
    employee_id: int
    employee_name: str
    title: str
    category: str
    amount: float
    spent_on: date
    notes: str
    status: Status
    status_label: str
    created_at: str


class ExpenseDetail(ExpenseOut):
    history: list[HistoryOut]
    can_decide: bool
    can_withdraw: bool


class CategoryTotal(BaseModel):
    category: str
    total: float
    count: int


class StatusTotal(BaseModel):
    status: Status
    status_label: str
    total: float
    count: int


class SummaryOut(BaseModel):
    month: str
    approved_total: float
    pending_total: float
    claim_count: int
    by_category: list[CategoryTotal]
    by_status: list[StatusTotal]
    closed_at: str | None
    closed_by: str | None
