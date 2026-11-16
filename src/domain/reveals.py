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
from .dates import due_date, gift_day_reveal_at, name_reveal_at


@dataclass(frozen=True)
class NameRevealMail:
    """To a giver: your recipient's name (H4, N2)."""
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
        amount=giver.amount, due_date=_due(ex, them), style=ex.style, lang=giver.lang)
        for ex, giver, them in _pairs(st)
        if now >= name_reveal_at(_due(ex, them), ex.style, ex.timezone, ex.drawn_at, ex.names_revealed_at)]


def due_gift_day_reveals(st: Store, now: datetime) -> list[GiftDayMail]:
    return [GiftDayMail(
        key=f"gift:{ex.id}:{them.uid}", to=them.email, first_name=them.first_name,
        exchange_id=ex.id, exchange_name=ex.name, due_date=_due(ex, them), lang=them.lang)
        for ex, giver, them in _pairs(st)
        if now >= gift_day_reveal_at(_due(ex, them), ex.timezone)]
