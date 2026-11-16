"""What the hourly tick should email (workstream D sends them; Task A12).

Each item has a `key`. D calls store.claim_outbox(OutboxDoc(key=...)) before sending,
so an email goes out once, even when two ticks overlap or one runs late. Items stay
"due" forever after their time, so a late or missed tick still sends them.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime
from typing import ClassVar

from ..models import ExchangeDoc, MemberDoc
from ..store.base import Store
from .dates import WRAP_UP_AT, due_date, gift_day_reveal_at, name_reveal_at

LAST_DAY = WRAP_UP_AT.date()     # Dec 3: due dates after it get a sealed reveal email


@dataclass(frozen=True)
class NameRevealMail:
    """To a giver: your recipient's name (H4, N2). Also covers the Dec 3 early names."""
    kind: ClassVar[str] = "name"      # OutboxDoc.kind; also the start of `key`
    key: str
    to: str
    giver_first_name: str
    exchange_id: str
    exchange_name: str
    recipient_first_name: str
    amount: int | None           # None: a Lucky Draw giver who never picked a ticket
    due_date: date
    style: str
    after_wrap_up: bool = False  # due after Dec 3: Corgift won't email about it again
    lang: str = "en"             # the giver's language (MemberDoc.lang)


@dataclass(frozen=True)
class GiftDayMail:
    """To a recipient: your reveal is ready in the app (N2). Names nobody."""
    kind: ClassVar[str] = "gift"      # OutboxDoc.kind; also the start of `key`
    key: str
    to: str
    first_name: str
    exchange_id: str
    exchange_name: str
    due_date: date
    lang: str = "en"             # the recipient's language (MemberDoc.lang)


@dataclass(frozen=True)
class SealedRevealMail:
    """To a recipient whose due date is after Dec 3: their reveal, to open on the day."""
    kind: ClassVar[str] = "sealed"    # OutboxDoc.kind; also the start of `key`
    key: str
    to: str
    first_name: str
    exchange_id: str
    exchange_name: str
    giver_first_name: str
    tier: str | None
    amount: int | None
    due_date: date
    lang: str = "en"             # the recipient's language (MemberDoc.lang)


def _pairs(st: Store):
    """(exchange, giver, recipient) for every pair in every drawn exchange."""
    for ex in st.list_drawn_exchanges():
        members = {m.uid: m for m in st.list_members(ex.id)}
        for giver in members.values():
            them = members.get(giver.recipient_uid or "")
            if giver.in_draw and them is not None:
                yield ex, giver, them


def _due(ex: ExchangeDoc, recipient: MemberDoc) -> date:
    return due_date(ex.gift_day, recipient.personal_date)


def due_name_reveals(st: Store, now: datetime) -> list[NameRevealMail]:
    return [NameRevealMail(
        key=f"name:{ex.id}:{giver.uid}", to=giver.email, giver_first_name=giver.first_name,
        exchange_id=ex.id, exchange_name=ex.name, recipient_first_name=them.first_name,
        amount=giver.amount, due_date=_due(ex, them), style=ex.style,
        after_wrap_up=_due(ex, them) > LAST_DAY, lang=giver.lang)
        for ex, giver, them in _pairs(st)
        if now >= name_reveal_at(_due(ex, them), ex.style, ex.timezone, ex.drawn_at, ex.names_revealed_at)]


def due_gift_day_reveals(st: Store, now: datetime) -> list[GiftDayMail]:
    return [GiftDayMail(
        key=f"gift:{ex.id}:{them.uid}", to=them.email, first_name=them.first_name,
        exchange_id=ex.id, exchange_name=ex.name, due_date=_due(ex, them), lang=them.lang)
        for ex, giver, them in _pairs(st)
        if _due(ex, them) <= LAST_DAY and now >= gift_day_reveal_at(_due(ex, them), ex.timezone)]


def due_wrap_up(st: Store, now: datetime) -> list[SealedRevealMail]:
    if now < WRAP_UP_AT:
        return []
    return [SealedRevealMail(
        key=f"sealed:{ex.id}:{them.uid}", to=them.email, first_name=them.first_name,
        exchange_id=ex.id, exchange_name=ex.name, giver_first_name=giver.first_name,
        tier=giver.ticket.tier if giver.ticket else None, amount=giver.amount,
        due_date=_due(ex, them), lang=them.lang)
        for ex, giver, them in _pairs(st) if _due(ex, them) > LAST_DAY]
