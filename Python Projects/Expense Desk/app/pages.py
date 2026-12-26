"""Web screens, written in Python with NiceGUI.

The screens call the same service functions as the REST API, so both follow identical rules.
"""
from __future__ import annotations

from collections.abc import Callable
from datetime import date
from decimal import Decimal, InvalidOperation

from nicegui import app, ui
from pydantic import ValidationError

from . import config, services
from .models import ExpenseIn, Role, Status

PRIMARY = "#0b6f6e"
STATUS_COLOURS = {
    Status.SUBMITTED: "orange-9",
    Status.MANAGER_APPROVED: "blue-8",
    Status.APPROVED: "green-8",
    Status.REJECTED: "red-8",
}
ROLE_LABELS = {Role.EMPLOYEE: "Employee", Role.MANAGER: "Manager", Role.FINANCE: "Finance"}
DEMO_ACCOUNTS = [
    ("asha@example.com", "Asha Rao", "Employee"),
    ("meera@example.com", "Meera Iyer", "Manager"),
    ("rohan@example.com", "Rohan Das", "Finance"),
]
REFRESH_SECONDS = 5
FIELD_HINTS = {
    "title": "Say what the expense was for, in 3 to 80 characters.",
    "amount": "Enter an amount above zero, with at most two decimal places.",
    "spent_on": "Choose the date you spent the money.",
    "notes": "Notes can be up to 300 characters.",
}


def inr(amount: float) -> str:
    """Format rupees with Indian digit grouping: 1234567.5 becomes ₹12,34,567.50."""
    whole, _, paise = f"{amount:.2f}".partition(".")
    head, tail = whole[:-3], whole[-3:]
    groups = []
    while head:
        groups.insert(0, head[-2:])
        head = head[:-2]
    return f"₹{','.join([*groups, tail])}.{paise}"


def nice_date(iso: str) -> str:
    return date.fromisoformat(iso[:10]).strftime("%d %b %Y")


def month_label(month: str) -> str:
    return date.fromisoformat(f"{month}-01").strftime("%B %Y")


def signed_in_user() -> services.User | None:
    user_id = app.storage.user.get("user_id")
    return services.get_user(user_id) if user_id else None


def first_error(err: ValidationError) -> str:
    """Turn a Pydantic error into one plain sentence for the form."""
    problem = err.errors()[0]
    if problem["type"] == "value_error":   # our own validators already speak plainly
        return problem["msg"].removeprefix("Value error, ")
    field = str(problem["loc"][0]) if problem["loc"] else ""
    return FIELD_HINTS.get(field, problem["msg"])


# ---------- Sign-in ----------

@ui.page("/login")
def login_page() -> None:
    if signed_in_user():
        ui.navigate.to("/")
        return
    ui.colors(primary=PRIMARY)
    ui.query("body").classes("bg-grey-2")

    def sign_in() -> None:
        user = services.authenticate(email.value or "", password.value or "")
        if user is None:
            ui.notify("Email or password is incorrect", type="negative")
            return
        app.storage.user["user_id"] = user.id
        ui.navigate.to("/")

    def fill(address: str) -> None:
        email.value = address
        password.value = config.DEMO_PASSWORD

    with ui.column().classes("w-full items-center q-pa-md"):
        with ui.column().classes("w-full max-w-sm gap-4 q-mt-xl"):
            with ui.column().classes("gap-0"):
                ui.label("Expense Desk").classes("text-h4 text-weight-bold text-primary")
                ui.label("Submit expense claims and approve them.").classes("text-grey-8")
            with ui.card().classes("w-full q-pa-lg gap-4"):
                email = ui.input("Email").props("outlined type=email autocomplete=username").classes("w-full")
                password = (
                    ui.input("Password", password=True, password_toggle_button=True)
                    .props("outlined autocomplete=current-password").classes("w-full").on("keydown.enter", sign_in)
                )
                ui.button("Sign in", on_click=sign_in).props("unelevated no-caps size=lg").classes("w-full")
            with ui.card().classes("w-full q-pa-md gap-1").props("flat bordered"):
                ui.label("Demo accounts").classes("text-subtitle2")
                ui.label("This is a demo with made-up people. Pick one to fill the form.").classes("text-caption text-grey-8")
                for address, name, role in DEMO_ACCOUNTS:
                    ui.button(f"{name} · {role}", on_click=lambda a=address: fill(a)).props("flat dense no-caps align=left").classes("w-full")


# ---------- Main screen ----------

@ui.page("/")
def home_page() -> None:
    user = signed_in_user()
    if user is None:
        ui.navigate.to("/login")
        return
    ui.colors(primary=PRIMARY)
    ui.query("body").classes("bg-grey-2")

    refreshers: list[Callable[[], None]] = []

    def refresh_all() -> None:
        for refresh in refreshers:
            refresh()

    def sign_out() -> None:
        app.storage.user.clear()
        ui.navigate.to("/login")

    # ----- Claim details pop-up -----
    detail = ui.dialog()

    def open_detail(expense_id: int) -> None:
        try:
            claim = services.get_expense(user, expense_id)
        except services.ServiceError as err:
            ui.notify(str(err), type="warning")
            refresh_all()
            return

        def run(action: Callable[[], object], done: str) -> None:
            try:
                action()
            except services.ServiceError as err:
                ui.notify(str(err), type="negative")
                return
            detail.close()
            ui.notify(done, type="positive")
            refresh_all()

        detail.clear()
        with detail, ui.card().classes("w-full max-w-lg q-pa-lg gap-3"):
            with ui.row().classes("w-full items-start justify-between no-wrap"):
                with ui.column().classes("gap-0"):
                    ui.label(claim["title"]).classes("text-h6")
                    ui.label(f"{claim['employee_name']} · {claim['category']} · spent {nice_date(claim['spent_on'])}").classes("text-grey-8")
                ui.badge(claim["status_label"], color=STATUS_COLOURS[claim["status"]]).classes("q-pa-sm")
            ui.label(inr(claim["amount"])).classes("text-h4 text-weight-bold")
            if claim["notes"]:
                ui.label(claim["notes"]).classes("text-body2")

            ui.separator()
            ui.label("History").classes("text-subtitle2")
            with ui.column().classes("gap-2 w-full"):
                for step in claim["history"]:
                    with ui.column().classes("gap-0"):
                        ui.label(f"{step['action']} · {step['actor_name']}").classes("text-body2 text-weight-medium")
                        ui.label(nice_date(step["created_at"])).classes("text-caption text-grey-8")
                        if step["comment"]:
                            ui.label(f"“{step['comment']}”").classes("text-body2 text-grey-9")

            comment = None
            if claim["can_decide"]:
                ui.separator()
                comment = ui.textarea("Comment (needed to reject)").props("outlined autogrow maxlength=300").classes("w-full")
            with ui.row().classes("w-full justify-end gap-2 q-mt-sm"):
                ui.button("Close", on_click=detail.close).props("flat no-caps")
                if claim["can_withdraw"]:
                    ui.button("Withdraw claim", on_click=lambda: run(
                        lambda: services.withdraw(user, expense_id), "Claim withdrawn")).props("outline no-caps color=negative")
                if claim["can_decide"]:
                    ui.button("Reject", on_click=lambda: run(
                        lambda: services.decide(user, expense_id, False, comment.value or ""), "Claim rejected")
                    ).props("outline no-caps color=negative")
                    ui.button("Approve", on_click=lambda: run(
                        lambda: services.decide(user, expense_id, True, comment.value or ""), "Claim approved")
                    ).props("unelevated no-caps")
        detail.open()

    # ----- New claim pop-up -----
    with ui.dialog() as new_claim, ui.card().classes("w-full max-w-md q-pa-lg gap-3"):
        ui.label("New expense claim").classes("text-h6")
        title = ui.input("What was it for?").props("outlined maxlength=80").classes("w-full")
        with ui.row().classes("w-full no-wrap gap-3"):
            category = ui.select(list(config.CATEGORIES), value=config.CATEGORIES[0], label="Category").props("outlined").classes("col")
            amount = ui.number("Amount (₹)", min=0.01, step=0.01).props("outlined").classes("col")
        spent_on = ui.input("Date spent", value=date.today().isoformat()).props(
            f"outlined type=date max={date.today().isoformat()}").classes("w-full")
        notes = ui.textarea("Notes (optional)").props("outlined autogrow maxlength=300").classes("w-full")
        ui.label(
            f"Claims above {inr(config.FINANCE_THRESHOLD_PAISE / 100)} also need finance approval."
        ).classes("text-caption text-grey-8")

        def submit_claim() -> None:
            try:
                data = ExpenseIn(
                    title=title.value or "", category=category.value, notes=notes.value or "",
                    amount=Decimal(str(amount.value)) if amount.value is not None else Decimal(0),
                    spent_on=spent_on.value or "",
                )
                services.create_expense(user, data)
            except ValidationError as err:
                ui.notify(first_error(err), type="negative")
                return
            except (InvalidOperation, services.ServiceError) as err:
                ui.notify(str(err) or "Enter a valid amount", type="negative")
                return
            new_claim.close()
            title.value, amount.value, notes.value = "", None, ""
            ui.notify("Claim submitted to your manager", type="positive")
            refresh_all()

        with ui.row().classes("w-full justify-end gap-2"):
            ui.button("Cancel", on_click=new_claim.close).props("flat no-caps")
            ui.button("Submit claim", on_click=submit_claim).props("unelevated no-caps")

    # ----- Reusable claims table -----
    def claims_table(scope: str, empty_text: str, show_employee: bool) -> None:
        columns = [
            {"name": "spent_on", "label": "Date", "field": "spent_on", "align": "left", "sortable": True,
             ":format": "v => new Date(v).toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'})"},
            {"name": "title", "label": "Claim", "field": "title", "align": "left", "sortable": True},
            {"name": "category", "label": "Category", "field": "category", "align": "left", "sortable": True},
            {"name": "amount", "label": "Amount", "field": "amount", "align": "right", "sortable": True},
            {"name": "status", "label": "Status", "field": "status_label", "align": "left", "sortable": True},
        ]
        if show_employee:
            columns.insert(1, {"name": "employee", "label": "Employee", "field": "employee_name", "align": "left", "sortable": True})

        table = ui.table(columns=columns, rows=[], row_key="id", pagination=10).props("flat bordered").classes("w-full cursor-pointer")
        table.add_slot("body-cell-amount", '<q-td :props="props" class="text-weight-medium">{{ props.row.amount_text }}</q-td>')
        table.add_slot("body-cell-status", '<q-td :props="props"><q-badge :color="props.row.colour" :label="props.value" class="q-pa-xs" /></q-td>')
        table.add_slot("no-data", f'<div class="full-width text-center text-grey-8 q-pa-lg">{empty_text}</div>')
        table.on("rowClick", lambda e: open_detail(e.args[1]["id"]))

        def load() -> None:
            rows = [
                {**claim, "amount_text": inr(claim["amount"]), "colour": STATUS_COLOURS[claim["status"]]}
                for claim in services.list_expenses(user, scope)
            ]
            if rows != table.rows:
                table.rows = rows
                table.update()

        load()
        refreshers.append(load)

    # ----- Reports -----
    report_state: dict = {"month": services.recent_months(1)[0], "data": None}

    def load_report() -> None:
        data = services.summary(user, report_state["month"])
        if data != report_state["data"]:
            report_state["data"] = data
            report_view.refresh()

    def close_month() -> None:
        try:
            services.close_month(user, report_state["month"])
        except services.ServiceError as err:
            ui.notify(str(err), type="negative")
            return
        ui.notify(f"{month_label(report_state['month'])} is closed", type="positive")
        refresh_all()

    @ui.refreshable
    def report_view() -> None:
        data = report_state["data"]
        if data is None:
            return
        with ui.row().classes("w-full gap-4"):
            for label, value in (
                ("Approved", inr(data["approved_total"])),
                ("Waiting for a decision", inr(data["pending_total"])),
                ("Claims filed", str(data["claim_count"])),
            ):
                with ui.card().classes("col q-pa-md gap-0").props("flat bordered").style("min-width: 180px"):
                    ui.label(label).classes("text-caption text-grey-8")
                    ui.label(value).classes("text-h5 text-weight-bold")

        with ui.card().classes("w-full q-pa-md").props("flat bordered"):
            ui.label("Approved spend by category").classes("text-subtitle1 text-weight-medium")
            if data["by_category"]:
                ui.echart({
                    "grid": {"left": 8, "right": 90, "top": 8, "bottom": 8, "containLabel": True},
                    "xAxis": {"type": "value", "axisLabel": {"show": False}, "splitLine": {"show": False}},
                    "yAxis": {"type": "category", "inverse": True, "axisTick": {"show": False},
                              "data": [line["category"] for line in data["by_category"]]},
                    "tooltip": {"trigger": "item"},
                    "series": [{
                        "type": "bar", "barMaxWidth": 26, "itemStyle": {"color": PRIMARY, "borderRadius": [0, 4, 4, 0]},
                        "data": [{"value": line["total"], "label": {"formatter": inr(line["total"])}} for line in data["by_category"]],
                        "label": {"show": True, "position": "right"},
                    }],
                }).classes("w-full").style(f"height: {60 + 44 * len(data['by_category'])}px")
            else:
                ui.label("No approved claims in this month yet.").classes("text-grey-8 q-py-md")

        with ui.card().classes("w-full q-pa-md gap-2").props("flat bordered"):
            ui.label("Claims by status").classes("text-subtitle1 text-weight-medium")
            if not data["by_status"]:
                ui.label("No claims were filed for this month.").classes("text-grey-8")
            for line in data["by_status"]:
                with ui.row().classes("w-full items-center justify-between"):
                    with ui.row().classes("items-center gap-2"):
                        ui.badge(line["status_label"], color=STATUS_COLOURS[line["status"]]).classes("q-pa-xs")
                        ui.label(f"{line['count']} claim{'s' if line['count'] != 1 else ''}").classes("text-grey-8")
                    ui.label(inr(line["total"])).classes("text-weight-medium")

        if data["closed_at"]:
            with ui.row().classes("w-full items-center gap-2 text-green-9"):
                ui.icon("lock")
                ui.label(f"Closed by {data['closed_by']} on {nice_date(data['closed_at'])}. No new claims can be filed for this month.")
        elif user.role is Role.FINANCE:
            ended = data["month"] < services.recent_months(1)[0]
            with ui.row().classes("w-full items-center gap-3"):
                button = ui.button("Close this month", icon="lock", on_click=confirm_close.open).props("outline no-caps")
                if not ended:
                    button.disable()
                    ui.label("A month can be closed once it has ended.").classes("text-caption text-grey-8")
                elif data["pending_total"]:
                    button.disable()
                    ui.label("Decide every waiting claim before closing.").classes("text-caption text-grey-8")

    with ui.dialog() as confirm_close, ui.card().classes("q-pa-lg gap-3"):
        ui.label("Close this month?").classes("text-h6")
        ui.label("Totals are frozen and no new claims can be filed for it. This cannot be undone in the app.")
        with ui.row().classes("w-full justify-end gap-2"):
            ui.button("Cancel", on_click=confirm_close.close).props("flat no-caps")
            ui.button("Close month", on_click=lambda: (confirm_close.close(), close_month())).props("unelevated no-caps")

    # ----- Page layout -----
    with ui.header().classes("items-center justify-between q-px-md"):
        ui.label("Expense Desk").classes("text-h6 text-weight-bold")
        with ui.row().classes("items-center gap-2"):
            ui.label(user.name).classes("gt-xs")
            ui.badge(ROLE_LABELS[user.role], color="white", text_color="primary").classes("q-pa-xs")
            ui.button("API docs", on_click=lambda: ui.navigate.to("/docs", new_tab=True)).props("flat no-caps color=white").classes("gt-xs")
            ui.button("Sign out", on_click=sign_out).props("flat no-caps color=white")

    with ui.column().classes("w-full max-w-5xl mx-auto q-pa-md gap-4"):
        if user.role is Role.EMPLOYEE:
            with ui.row().classes("w-full items-center justify-between"):
                ui.label("My claims").classes("text-h5 text-weight-bold")
                ui.button("New claim", icon="add", on_click=new_claim.open).props("unelevated no-caps")
            claims_table("mine", "You have not filed any claims yet.", show_employee=False)
        else:
            everything = "All claims" if user.role is Role.FINANCE else "Team claims"
            with ui.tabs().props("no-caps align=left").classes("w-full") as tabs:
                queue_tab = ui.tab("Approvals")
                all_tab = ui.tab(everything)
                report_tab = ui.tab("Reports")
            with ui.tab_panels(tabs, value=queue_tab).classes("w-full bg-transparent"):
                with ui.tab_panel(queue_tab).classes("q-pa-none gap-3"):
                    ui.label("Waiting for your decision").classes("text-h5 text-weight-bold")
                    claims_table("queue", "Nothing is waiting for you.", show_employee=True)
                with ui.tab_panel(all_tab).classes("q-pa-none gap-3"):
                    ui.label(everything).classes("text-h5 text-weight-bold")
                    claims_table("all", "No claims yet.", show_employee=True)
                with ui.tab_panel(report_tab).classes("q-pa-none gap-4"):
                    with ui.row().classes("w-full items-center justify-between"):
                        ui.label("Monthly report").classes("text-h5 text-weight-bold")
                        months = {month: month_label(month) for month in services.recent_months(6)}

                        def pick_month(event) -> None:
                            report_state["month"] = event.value
                            load_report()

                        ui.select(months, value=report_state["month"], label="Month", on_change=pick_month).props("outlined dense").style("min-width: 190px")
                    report_view()
            load_report()
            refreshers.append(load_report)

    # Poll for changes so approvals made by someone else appear without reloading the page.
    ui.timer(REFRESH_SECONDS, refresh_all)
