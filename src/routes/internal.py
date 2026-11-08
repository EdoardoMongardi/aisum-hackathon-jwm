"""Secret-authenticated hourly email sweep and free budget lookup."""
from __future__ import annotations

import hmac
import logging

from fastapi import APIRouter, Header, HTTPException, Request

from .. import config
from ..notify import email, spend
from ..notify.tick import run_tick

router = APIRouter()
log = logging.getLogger("corgift.internal")


@router.post("/internal/tick")
def internal_tick(request: Request, x_tick_secret: str = Header(default="")):
    secret = config.TICK_SECRET or ""
    if not secret or not hmac.compare_digest(x_tick_secret.encode(), secret.encode()):
        raise HTTPException(403, "Not allowed.")
    state = request.app.state
    now = state.clock()
    configured = email.is_configured()
    result = {"sent": 0, "failed": 0, "capped": False, "email": configured}
    try:
        with email.GmailSender() as sender:
            notify = sender.send if configured else None
            if notify:
                # Never build email links from an untrusted request Host header.
                if not config.APP_URL:
                    raise RuntimeError("APP_URL is missing")
                result.update(run_tick(state.store, now, notify, app_url=config.APP_URL))
            else:
                state.store.set_runtime({"last_tick_at": now.isoformat()})
            result["spend"] = spend.check_spend(state.store, now, spend.fetch_spend, notify)
    except Exception as error:
        # Store/SMTP errors can contain addresses or credentials. Log only the type.
        log.warning("tick interrupted: %s", type(error).__name__)
        raise HTTPException(503, "Tick interrupted. Review outbox claims before retrying.") from None
    return result
