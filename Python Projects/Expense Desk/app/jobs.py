"""Background month-end job. It runs inside the web server's event loop, so nothing extra needs deploying."""
from __future__ import annotations

import asyncio
import logging

from . import config, services

log = logging.getLogger("expense_desk.jobs")


async def month_end_loop() -> None:
    while True:
        try:
            # The database work is blocking, so it runs in a worker thread and the server stays responsive.
            closed = await asyncio.to_thread(services.auto_close_old_months)
            if closed:
                log.info("Month-end job closed: %s", ", ".join(closed))
        except Exception:   # a failed run must not kill the loop
            log.exception("Month-end job failed")
        await asyncio.sleep(config.MONTH_END_CHECK_SECONDS)
