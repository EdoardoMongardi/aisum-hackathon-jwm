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
from ..i18n import ZH, fmt_day, with_lang
from ..models import OutboxDoc
from .email import DeliveryUncertain, Mail, render

log = logging.getLogger("corgift.tick")

DAILY_CAP = 450              # Gmail allows about 500 a day; the rest is for the team
MAX_RUN_SECONDS = 120       # stop starting work; in-flight I/O retains its own timeout
PER_RUN_CAP = 100            # keeps one run well inside Cloud Run's request time limit
MAX_FAILURES_IN_A_ROW = 3    # Gmail is down or refusing: stop, the next run tries again
TIER_LABELS = {"golden": "🏆 Golden Corgi", "silver": "🥈 Silver Corgi",
               "bronze": "🥉 Bronze Corgi", "puppy": "🐾 Puppy"}
TIER_LABELS_ZH = {"golden": "🏆 金柯基", "silver": "🥈 银柯基", "bronze": "🥉 铜柯基",
                  "puppy": "🐾 柯基宝宝"}
# Each email is written in its reader's language (MemberDoc.lang, stored when they join or
# answer the quiz). Subjects never hold a name or an amount: lock screens show them.


def _day(d: date, lang: str = "en") -> str:
    return fmt_day(d, ZH) if lang == ZH else f"{d:%A, %B} {d.day}"


def _link(app_url: str, exchange_id: str, lang: str = "en") -> str:
    """The exchange page; it opens in Chinese for a Chinese reader (?lang=zh)."""
    return with_lang(f"{app_url}/x/{exchange_id}", lang)


def name_mail(item: NameRevealMail, app_url: str) -> Mail:
    if item.lang == ZH:
        return _name_mail_zh(item, app_url)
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


def _name_mail_zh(item: NameRevealMail, app_url: str) -> Mail:
    lines = [f"嗨，{item.giver_first_name}！",
             f"你在“{item.exchange_name}”里的神秘好友是 {item.recipient_first_name}。"]
    if item.amount is not None:
        lines.append(f"你的礼物金额：${item.amount}。")
    lines.append(f"ta 的礼物截止日：{_day(item.due_date, ZH)}。")
    if item.after_wrap_up:
        lines.append("Corgift 会在 12月3日 收官，所以这是 Lofi 关于这次交换的最后一封邮件。")
    lines.append("送礼日之前要保密哦！")
    text, page = render(lines, _link(app_url, item.exchange_id, ZH), lang=ZH)
    return Mail(key=item.key, to=item.to, kind="name",
                subject="Lofi 拿到你神秘好友的名字啦 🐾", text=text, html=page)


def ready_mail(item: GiftDayMail, app_url: str) -> Mail:
    if item.lang == ZH:
        lines = [f"嗨，{item.first_name}！", f"“{item.exchange_name}”的送礼日到啦。",
                 "打开 Corgift，点一下揭晓，看看是谁送你的礼物。"]
        text, page = render(lines, _link(app_url, item.exchange_id, ZH), link_label="打开我的揭晓",
                            lang=ZH)
        return Mail(key=item.key, to=item.to, kind=item.kind,
                    subject="你的送礼日揭晓准备好啦 🎁", text=text, html=page)
    lines = [f"Hi {item.first_name},",
             f"It's gift day for “{item.exchange_name}”.",
             "Open Corgift and tap “I got my gift, reveal!” to see who gave to you."]
    text, page = render(lines, _link(app_url, item.exchange_id), link_label="Open my reveal")
    return Mail(key=item.key, to=item.to, kind=item.kind,
                subject="Your Corgift reveal is ready 🎁", text=text, html=page)


def sealed_mail(item: SealedRevealMail, app_url: str) -> Mail:
    due = item.due_date
    if item.lang == ZH:
        return _sealed_mail_zh(item, app_url)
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


def _sealed_mail_zh(item: SealedRevealMail, app_url: str) -> Mail:
    due = item.due_date
    lines = [f"嗨，{item.first_name}！",
             f"Corgift 会在 12月3日 收官，所以 Lofi 现在就把你在“{item.exchange_name}”的"
             "送礼日揭晓密封寄给你。",
             f"{_day(due, ZH)}之前，先别往下滑哦。"]
    sealed = [f"送你礼物的是 {item.giver_first_name}。"]
    if item.tier and item.amount is not None:
        sealed.append(f"ta 抽到了 {TIER_LABELS_ZH.get(item.tier, '')} · ${item.amount}。")
    elif item.amount is not None:
        sealed.append(f"ta 的礼物金额是 ${item.amount}。")
    text, page = render(lines, _link(app_url, item.exchange_id, ZH), sealed=sealed, lang=ZH)
    return Mail(key=item.key, to=item.to, kind="sealed",
                subject=f"{due.month}月{due.day}日前别打开 🎁 你的 Corgift 揭晓",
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
