"""Entry point. One process serves the REST API and the web screens.

Run with:  uvicorn main:app --port 8000
"""
from nicegui import ui

from app import config, pages  # noqa: F401  (importing pages registers the screens)
from app.api import api as app

# Attach the NiceGUI screens to the FastAPI app. API routes under /api keep priority.
ui.run_with(app, title="Expense Desk", storage_secret=config.SECRET_KEY, favicon="🧾")
