"""LLM spend check (M2), run by the hourly tick. Reads the gateway's budget numbers (the
same free lookups as `python -m src.budget`), warns the team by email at 50% and 80%, and at
85% sets config/runtime budget_low, which switches Lofi to the fixed quiz and searches."""
from __future__ import annotations

import logging
from datetime import datetime
from typing import Callable

import httpx

from .. import config
from ..domain.dates import KEYS_END
from ..models import OutboxDoc
from .email import DeliveryUncertain, Mail, render

log = logging.getLogger("corgift.spend")

WARN_AT = (50, 80)
LOW_AT = 85


def fetch_spend() -> tuple[float | None, float]:
    """(budget, spent) in dollars for the team's LLM key. Budget is None if none is set."""
    gateway = config.OPENAI_BASE_URL.rstrip("/").removesuffix("/v1")
    headers = {"Authorization": f"Bearer {config.OPENAI_API_KEY}"}
    with httpx.Client(base_url=gateway, headers=headers, timeout=15) as gw:
        key = gw.get("/key/info")
        key.raise_for_status()
        team_id = key.json()["info"].get("team_id")
        team = gw.get("/team/info", params={"team_id": team_id})
        team.raise_for_status()
        info = team.json()["team_info"]
    return info.get("max_budget"), float(info.get("spend") or 0.0)


def _team_mail(level: int, percent: float, spent: float, budget: float) -> Mail:
    lines = [f"Corgift's LLM spend has passed {level}% of the budget: ${spent:.2f} of ${budget:.2f} "
             f"({percent}%)."]
    if level >= LOW_AT:
        lines.append("Lofi has switched to the fixed quiz and fixed gift searches (budget_low).")
    lines.append("Check with `.venv/bin/python -m src.budget`, and tell AISUM early if we need more.")
    text, page = render(lines)
    return Mail(key=f"budget_{level}", to=config.GMAIL_USER, kind="budget",
                subject=f"Corgift: LLM spend passed {level}%", text=text, html=page)


def check_spend(store, now: datetime, fetch: Callable[[], tuple[float | None, float]],
                notify: Callable[[Mail], None] | None) -> dict:
    """A failed gateway lookup leaves runtime and outbox state unchanged."""
    if now >= KEYS_END:               # AISUM's key has stopped: nothing can spend, nothing to read
        return {"checked": True, "percent": None}
    try:
        budget, spent = fetch()
    except Exception as e:            # network or gateway trouble: try again next hour
        log.warning("spend check failed: %s", type(e).__name__)
        return {"checked": False}
    if not budget:
        return {"checked": True, "percent": None}
    percent = round(100 * spent / budget, 1)
    if percent >= LOW_AT and not store.get_runtime().get("budget_low"):
        store.set_runtime({"budget_low": True})
        log.warning("budget_low switched on at %s%%", percent)
    team = getattr(config, "GMAIL_USER", "")
    for level in (*WARN_AT, LOW_AT):
        if percent < level or notify is None or not team:
            continue
        mail = _team_mail(level, percent, spent, budget)
        if store.claim_outbox(OutboxDoc(key=mail.key, to=team, kind="budget", sent_at=now)):
            try:
                notify(mail)
            except DeliveryUncertain:
                log.warning("budget email delivery uncertain; claim retained")
            except Exception as e:    # give the claim back; the next run tries again
                store.release_outbox(mail.key)
                log.warning("budget email not sent: %s", type(e).__name__)
    return {"checked": True, "percent": percent}
