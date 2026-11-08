"""The hourly sweep (P1): claims due messages and reserves shared daily capacity.

GitHub Actions calls POST /internal/tick every hour (src/routes/internal.py). Opening the app
never sends mail. Which emails are due, and when, is decided only by A's src/domain/reveals.py
(Task A12); this file only writes and sends them, in this order:
  name    due_name_reveals: to a giver, their recipient's first name, amount and due date (H4).
          Also the Dec 3 early names, because A caps the name reveal at the wrap-up.
  ready   due_gift_day_reveals: to a recipient on their due date, "your reveal is ready" (V1)
  sealed  due_wrap_up: Dec 3, to recipients whose due date is later, the reveal below spoiler space
Each message uses A's outbox key. Atomic daily slot claims enforce the limit across
instances. An ambiguous SMTP result keeps its claims for manual review, avoiding
a blind retry that might send a second message.
"""
from __future__ import annotations

import logging
from datetime import date, datetime, timezone
from time import monotonic
from typing import Callable

from ..domain.reveals import (GiftDayMail, NameRevealMail, SealedRevealMail,
                              due_gift_day_reveals, due_name_reveals, due_wrap_up)
from ..models import OutboxDoc
from .email import DeliveryUncertain, Mail, render

log = logging.getLogger("corgift.tick")

DAILY_CAP = 450              # Gmail allows about 500 a day; the rest is for the team
MAX_RUN_SECONDS = 120       # stop starting work; in-flight I/O retains its own timeout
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


def _quota_doc(day: str, slot: int, now: datetime) -> OutboxDoc:
    return OutboxDoc(key=f"mail-quota:{day}:{slot}", to="", kind="quota", sent_at=now)


def run_tick(store, now: datetime, send: Callable[[Mail], None], *, app_url: str,
             timer: Callable[[], float] = monotonic,
             max_seconds: float = MAX_RUN_SECONDS) -> dict:
    """Reserve quota before sending; only definite failures give claims back.

    Runtime mail_count is an advisory migration/monitoring value. Quota slots are
    authoritative, so stale concurrent runtime writes cannot exceed the daily cap.
    The deadline stops new work, not an in-flight store/SMTP operation.
    """
    if now.tzinfo is None or now.utcoffset() is None:
        raise ValueError("Tick time must include a timezone")
    deadline = timer() + max(0, max_seconds)
    def expired() -> bool:
        return timer() >= deadline

    today = now.astimezone(timezone.utc).date().isoformat()
    runtime = store.get_runtime()
    previous = runtime.get("mail_count", 0) if runtime.get("mail_day") == today else 0
    count = min(DAILY_CAP, max(0, int(previous)))
    sent = failed = in_a_row = 0
    capped = False

    # Reserve previously counted mail when upgrading from the runtime-only counter.
    # Repeated claims are harmless; this also conservatively covers in-flight mail.
    for slot in range(count):
        if expired():
            capped = True
            break
        store.claim_outbox(_quota_doc(today, slot, now))

    mails = [] if capped or expired() else due_mails(store, now, app_url)
    if expired():
        capped = True
    for mail in mails:
        if expired() or count >= DAILY_CAP or sent >= PER_RUN_CAP:
            capped = True
            break
        if not store.claim_outbox(OutboxDoc(key=mail.key, to=mail.to, kind=mail.kind, sent_at=now)):
            continue
        quota = None
        try:
            # Start near the runtime hint, then wrap to any reusable failed slot.
            for offset in range(DAILY_CAP):
                if expired():
                    break
                candidate = _quota_doc(today, (count + offset) % DAILY_CAP, now)
                if store.claim_outbox(candidate):
                    quota = candidate
                    break
        except Exception:
            store.release_outbox(mail.key)
            raise
        if quota is None or expired():
            if quota is not None:
                store.release_outbox(quota.key)
            store.release_outbox(mail.key)
            capped = True
            break
        try:
            send(mail)
        except DeliveryUncertain:
            # The server may have accepted it. Keep both claims; do not auto-retry.
            log.warning("email %s delivery uncertain; claims retained", mail.kind)
            failed += 1
            count += 1
            in_a_row += 1
        except Exception as error:
            # Definite rejection or failure before sending: the next tick can retry.
            store.release_outbox(mail.key)
            store.release_outbox(quota.key)
            log.warning("email %s not sent: %s", mail.kind, type(error).__name__)
            failed += 1
            in_a_row += 1
        else:
            sent += 1
            count += 1
            in_a_row = 0
        if in_a_row >= MAX_FAILURES_IN_A_ROW:
            break
    store.set_runtime({"mail_day": today, "mail_count": count, "last_tick_at": now.isoformat()})
    return {"sent": sent, "failed": failed, "capped": capped}
