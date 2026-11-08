"""The hourly sweep (P1): sends the emails that are due, each one at most once.

GitHub Actions calls POST /internal/tick every hour (src/routes/internal.py). Opening the app
never sends mail. Which emails are due, and when, is decided only by A's src/domain/reveals.py
(Task A12); this file only writes and sends them, in this order:
  name    due_name_reveals: to a giver, their recipient's first name, amount and due date (H4).
          Also the Dec 3 early names, because A caps the name reveal at the wrap-up.
  ready   due_gift_day_reveals: to a recipient on their due date, "your reveal is ready" (V1)
  sealed  due_wrap_up: Dec 3, to recipients whose due date is later, the reveal below spoiler space
Each email uses the outbox key A's item carries, so it goes out once even when runs overlap.
"""
from __future__ import annotations

import logging
from datetime import date, datetime
from typing import Callable

from ..domain.reveals import (GiftDayMail, NameRevealMail, SealedRevealMail,
                              due_gift_day_reveals, due_name_reveals, due_wrap_up)
from ..models import OutboxDoc
from .email import Mail, render

log = logging.getLogger("corgift.tick")

DAILY_CAP = 450              # Gmail allows about 500 a day; the rest is for the team
PER_RUN_CAP = 100            # keeps one run well inside Cloud Run's request time limit
MAX_FAILURES_IN_A_ROW = 3    # Gmail is down or refusing: stop, the next run tries again
TIER_LABELS = {"golden": "🏆 Golden Corgi", "silver": "🥈 Silver Corgi",
               "bronze": "🥉 Bronze Corgi", "puppy": "🐾 Puppy"}


def _day(d: date) -> str:
    return f"{d:%A, %B} {d.day}"


def _link(app_url: str, exchange_id: str) -> str:
    return f"{app_url}/x/{exchange_id}"


def name_mail(item: NameRevealMail, app_url: str) -> Mail:
    lines = [f"Hi {item.giver_first_name},",
             f"Your mystery recipient in “{item.exchange_name}” is {item.recipient_first_name}."]
    if item.amount is not None:
        lines.append(f"Your gift amount: ${item.amount}.")
    lines.append(f"Their gift is due {_day(item.due_date)}.")
    if item.after_wrap_up:        # A12 decides this; the tick has no date rules of its own
        lines.append("Corgift wraps up on Dec 3, so this is Lofi's last email about it.")
    lines.append("Keep it secret until the gift day!")
    text, page = render(lines, _link(app_url, item.exchange_id))
    return Mail(key=item.key, to=item.to, kind="name",
                subject="Lofi has your mystery recipient's name 🐾", text=text, html=page)


def ready_mail(item: GiftDayMail, app_url: str) -> Mail:
    lines = [f"Hi {item.first_name},",
             f"It's gift day for “{item.exchange_name}”.",
             "Open Corgift and tap “I got my gift, reveal!” to see who gave to you."]
    text, page = render(lines, _link(app_url, item.exchange_id), link_label="Open my reveal")
    return Mail(key=item.key, to=item.to, kind=item.kind,
                subject="Your Corgift reveal is ready 🎁", text=text, html=page)


def sealed_mail(item: SealedRevealMail, app_url: str) -> Mail:
    due = item.due_date
    lines = [f"Hi {item.first_name},",
             "Corgift wraps up on Dec 3, so Lofi is sending your gift-day reveal for "
             f"“{item.exchange_name}” now, sealed.",
             f"Please don't scroll down until {_day(due)}."]
    sealed = [f"Your giver was {item.giver_first_name}."]
    if item.tier and item.amount is not None:
        sealed.append(f"They drew {TIER_LABELS.get(item.tier, '')} · ${item.amount}.")
    elif item.amount is not None:
        sealed.append(f"Their gift amount was ${item.amount}.")
    text, page = render(lines, _link(app_url, item.exchange_id), sealed=sealed)
    return Mail(key=item.key, to=item.to, kind="sealed",
                subject=f"Don't open until {due:%b} {due.day} 🎁 Your Corgift reveal",
                text=text, html=page)


def due_mails(store, now: datetime, app_url: str) -> list[Mail]:
    """Every email A's lists say is due now, names first. The outbox skips ones already sent."""
    return ([name_mail(i, app_url) for i in due_name_reveals(store, now)]
            + [ready_mail(i, app_url) for i in due_gift_day_reveals(store, now)]
            + [sealed_mail(i, app_url) for i in due_wrap_up(store, now)])


def run_tick(store, now: datetime, send: Callable[[Mail], None], *, app_url: str) -> dict:
    """Sends what is due, claiming each email in the outbox first so it goes out once."""
    runtime = store.get_runtime()
    today = now.date().isoformat()
    count = runtime.get("mail_count", 0) if runtime.get("mail_day") == today else 0
    sent = failed = in_a_row = 0
    capped = False
    for mail in due_mails(store, now, app_url):
        if count >= DAILY_CAP or sent >= PER_RUN_CAP:
            capped = True
            break
        if not store.claim_outbox(OutboxDoc(key=mail.key, to=mail.to, kind=mail.kind, sent_at=now)):
            continue                      # sent before (or another run is sending it)
        try:
            send(mail)
        except Exception as e:            # any failure: give it back, the next run retries
            store.release_outbox(mail.key)
            log.warning("email %s not sent: %s", mail.kind, type(e).__name__)
            failed += 1
            in_a_row += 1
            if in_a_row >= MAX_FAILURES_IN_A_ROW:
                break
            continue
        sent += 1
        count += 1
        in_a_row = 0
    store.set_runtime({"mail_day": today, "mail_count": count, "last_tick_at": now.isoformat()})
    return {"sent": sent, "failed": failed, "capped": capped}
