"""The one interface every part of Corgift uses to read and write data.

Two implementations: FirestoreStore (live) and MemoryStore (tests, local runs). Every method
that checks something and then writes does both atomically, so two phones acting at the
same moment can't both win (joins vs the draw, two picks of one ticket).
"""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Callable, Protocol

from pydantic import BaseModel

from ..models import (CardDoc, ExchangeDoc, MemberDoc, MembershipDoc, OutboxDoc, TicketDoc)


@dataclass
class DrawResult:
    """What a draw writes, all at once."""
    exchange: ExchangeDoc
    members: list[MemberDoc]                      # every member, updated
    tickets: list[TicketDoc] = field(default_factory=list)


class MemberStat(BaseModel):
    """One membership, cut down to what the team's stats page counts."""
    exchange_id: str
    uid: str
    email: str = ""
    joined_at: datetime
    quiz_done: bool = False
    in_draw: bool = False
    has_amount: bool = False        # knows what to spend, so Lofi's gift ideas are open
    asked_lofi: bool = False
    saved_gift: bool = False
    revealed: bool = False


class SignIn(BaseModel):
    """The first time this app saw a Google account signed in: the team's own sign-in record,
    for when the project's sign-in list can't be read (see team_stats.py)."""
    uid: str
    email: str = ""
    first_seen: datetime


# The member fields MemberStat needs. FirestoreStore fetches only these.
MEMBER_STAT_FIELDS = ("uid", "email", "joined_at", "quiz.done", "in_draw", "amount",
                      "questions_used", "favorites", "revealed_at")


def member_stat(exchange_id: str, data: dict) -> MemberStat:
    """A MemberStat from a stored member document, or the part of it Firestore sent."""
    return MemberStat(
        exchange_id=exchange_id, uid=data["uid"], email=data.get("email") or "",
        joined_at=data["joined_at"], quiz_done=bool((data.get("quiz") or {}).get("done")),
        in_draw=bool(data.get("in_draw")), has_amount=data.get("amount") is not None,
        asked_lofi=(data.get("questions_used") or 0) > 0, saved_gift=bool(data.get("favorites")),
        revealed=data.get("revealed_at") is not None)


MemberChange = Callable[[ExchangeDoc, MemberDoc], MemberDoc]
ExchangeChange = Callable[[ExchangeDoc], ExchangeDoc]
DrawPlan = Callable[[ExchangeDoc, list[MemberDoc]], DrawResult]


class Store(Protocol):
    # Exchanges and members
    def create_exchange(self, exchange: ExchangeDoc, organizer: MemberDoc) -> None:
        """Save a new exchange, its organizer's member document and their membership."""

    def get_exchange(self, exchange_id: str) -> ExchangeDoc | None: ...

    def list_members(self, exchange_id: str) -> list[MemberDoc]: ...

    def get_member(self, exchange_id: str, uid: str) -> MemberDoc | None: ...

    def join(self, exchange_id: str, member: MemberDoc, max_members: int) -> tuple[ExchangeDoc, MemberDoc]:
        """Add a member, atomically. Returns the existing member if already joined.
        Raises NotFound, Removed, ExchangeDrawn or ExchangeFull."""

    def update_member(self, exchange_id: str, uid: str, change: MemberChange) -> MemberDoc:
        """Read-modify-write one member atomically. `change` gets the current exchange and
        member, returns the new member, and may raise a CorgiftError to cancel.
        Raises NotFound or NotMember."""

    def remove_member(self, exchange_id: str, uid: str) -> ExchangeDoc:
        """Remove a member before the draw, atomically, and stop them rejoining.
        Raises NotFound, NotMember or ExchangeDrawn."""

    def update_exchange(self, exchange_id: str, change: ExchangeChange) -> ExchangeDoc:
        """Read-modify-write the exchange atomically (organizer edits). `change` may raise."""

    def draw(self, exchange_id: str, plan: DrawPlan) -> DrawResult:
        """Run `plan` on the current exchange and members and save what it returns, atomically.
        `plan` raises ExchangeDrawn when the draw already happened."""

    # Tickets
    def list_tickets(self, exchange_id: str) -> list[TicketDoc]: ...

    def pick_ticket(self, exchange_id: str, uid: str, index: int, now: datetime) -> TicketDoc:
        """Give ticket `index` to `uid`, atomically. Raises NotFound, NotMember, NotDrawn,
        NotLucky, TicketTaken or AlreadyHasTicket."""

    # Cards and memberships
    def save_card(self, card: CardDoc) -> None: ...

    def get_card(self, card_id: str) -> CardDoc | None: ...

    def list_memberships(self, uid: str) -> list[MembershipDoc]: ...

    # Background work (P1) and switches
    def list_drawn_exchanges(self) -> list[ExchangeDoc]: ...

    def claim_outbox(self, doc: OutboxDoc) -> bool:
        """Record an email as sent. False if this key was already claimed (never send twice)."""

    def release_outbox(self, key: str) -> None:
        """Undo a claim whose email failed to send, so the next tick tries again."""

    def get_runtime(self) -> dict:
        """The `config/runtime` switches, e.g. {"budget_low": False}."""

    def set_runtime(self, patch: dict) -> None: ...

    # Spending limits
    def bump_user_counter(self, uid: str, key: str, limit: int) -> int:
        """Add 1 to a per-person counter such as "llm:2026-11-08", atomically. Raises
        LimitReached instead of going past `limit`. Returns the new count."""

    # The team's stats page: reads, plus one small note of the LLM spend an hour
    def list_all_exchanges(self) -> list[ExchangeDoc]: ...

    def list_member_stats(self) -> list[MemberStat]:
        """Every membership in every exchange, cut down to MemberStat."""

    def list_user_counters(self) -> dict[str, dict[str, int]]:
        """Each person's counters by uid. Firestore keeps only today's."""

    def note_sign_in(self, uid: str, email: str, at: datetime) -> None:
        """Note that `uid` signed in, if it isn't noted yet. Never changes an earlier note."""

    def list_sign_ins(self) -> list[SignIn]: ...

    def get_spend_log(self) -> dict[str, float]:
        """The LLM spend noted once an hour, by UTC hour: {"2026-11-09T01": 0.29}."""

    def add_spend_point(self, hour: str, spent: float) -> None: ...
