"""The REST API. Interactive documentation is served at /docs."""
from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager, suppress
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from . import db, jobs, services
from .models import (ApproveIn, CloseIn, ExpenseDetail, ExpenseIn, ExpenseOut, LoginIn, Month, RejectIn, Status,
                     SummaryOut, TokenOut, UserOut)
from .security import create_token, read_token


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init_db()
    job = asyncio.create_task(jobs.month_end_loop())
    yield
    job.cancel()
    with suppress(asyncio.CancelledError):
        await job


api = FastAPI(
    title="Expense Desk API",
    version="1.0.0",
    description="Submit expense claims, approve them in two stages and close the month.",
    lifespan=lifespan,
)

# Business-rule errors become HTTP responses in one place.
_STATUS = {services.NotFound: 404, services.Forbidden: 403, services.Conflict: 409}


@api.exception_handler(services.ServiceError)
async def service_error(_: Request, exc: services.ServiceError) -> JSONResponse:
    return JSONResponse(status_code=_STATUS.get(type(exc), 400), content={"detail": str(exc)})


bearer = HTTPBearer(auto_error=False)


def current_user(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> services.User:
    user_id = read_token(credentials.credentials) if credentials else None
    user = services.get_user(user_id) if user_id else None
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sign in to continue", {"WWW-Authenticate": "Bearer"})
    return user


CurrentUser = Annotated[services.User, Depends(current_user)]


@api.get("/api/health", tags=["system"])
def health() -> dict[str, str]:
    return {"status": "ok"}


@api.post("/api/auth/login", response_model=TokenOut, tags=["auth"])
def login(body: LoginIn):
    user = services.authenticate(body.email, body.password)
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Email or password is incorrect")
    return {"access_token": create_token(user.id), "user": user}


@api.get("/api/me", response_model=UserOut, tags=["auth"])
def me(user: CurrentUser):
    return user


@api.get("/api/expenses", response_model=list[ExpenseOut], tags=["expenses"])
def list_expenses(user: CurrentUser, scope: Literal["mine", "queue", "all"] = "mine", status: Status | None = None):
    """`mine`: claims you filed. `queue`: claims waiting for your decision. `all`: everything you may see."""
    return services.list_expenses(user, scope, status)


@api.post("/api/expenses", response_model=ExpenseOut, status_code=201, tags=["expenses"])
def create_expense(user: CurrentUser, body: ExpenseIn):
    return services.create_expense(user, body)


@api.get("/api/expenses/{expense_id}", response_model=ExpenseDetail, tags=["expenses"])
def get_expense(user: CurrentUser, expense_id: int):
    return services.get_expense(user, expense_id)


@api.post("/api/expenses/{expense_id}/approve", response_model=ExpenseDetail, tags=["approvals"])
def approve(user: CurrentUser, expense_id: int, body: ApproveIn | None = None):
    return services.decide(user, expense_id, approve=True, comment=body.comment if body else "")


@api.post("/api/expenses/{expense_id}/reject", response_model=ExpenseDetail, tags=["approvals"])
def reject(user: CurrentUser, expense_id: int, body: RejectIn):
    return services.decide(user, expense_id, approve=False, comment=body.comment)


@api.delete("/api/expenses/{expense_id}", status_code=204, tags=["expenses"])
def withdraw(user: CurrentUser, expense_id: int) -> None:
    services.withdraw(user, expense_id)


@api.get("/api/reports/summary", response_model=SummaryOut, tags=["reports"])
def summary(user: CurrentUser, month: Month):
    return services.summary(user, month)


@api.post("/api/reports/close", response_model=SummaryOut, tags=["reports"])
def close_month(user: CurrentUser, body: CloseIn):
    return services.close_month(user, body.month)
