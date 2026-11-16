"""In-memory Store for tests and local runs (STORE=memory). Same behavior as Firestore:
every check-then-write runs under one lock, and callers always get copies, never the
stored objects themselves."""
from __future__ import annotations

import threading
from datetime import datetime

from ..errors import (AlreadyHasTicket, ExchangeDrawn, ExchangeFull, LimitReached, NotDrawn,
                      NotFound, NotLucky, NotMember, Removed, TicketTaken)
from ..models import (CardDoc, ExchangeDoc, MemberDoc, MembershipDoc, OutboxDoc, TicketDoc,
                      TicketView)
from .base import DrawPlan, DrawResult, ExchangeChange, MemberChange, MemberStat, SignIn, member_stat


class MemoryStore:
    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._exchanges: dict[str, ExchangeDoc] = {}
        self._members: dict[str, dict[str, MemberDoc]] = {}
        self._tickets: dict[str, dict[int, TicketDoc]] = {}
        self._cards: dict[str, CardDoc] = {}
        self._memberships: dict[str, dict[str, MembershipDoc]] = {}
        self._outbox: dict[str, OutboxDoc] = {}
        self.runtime: dict = {"budget_low": False}
        self._counters: dict[str, dict[str, int]] = {}
        self._spend_log: dict[str, float] = {}
        self._sign_ins: dict[str, SignIn] = {}

    # helpers
    def _exchange(self, exchange_id: str) -> ExchangeDoc:
        ex = self._exchanges.get(exchange_id)
        if ex is None:
            raise NotFound("We couldn't find that exchange. Check the link?")
        return ex

    def _add_membership(self, uid: str, m: MembershipDoc) -> None:
        self._memberships.setdefault(uid, {})[m.exchange_id] = m.model_copy(deep=True)

    # exchanges and members
    def create_exchange(self, exchange: ExchangeDoc, organizer: MemberDoc) -> None:
        with self._lock:
            self._exchanges[exchange.id] = exchange.model_copy(deep=True)
            self._members[exchange.id] = {organizer.uid: organizer.model_copy(deep=True)}
            self._add_membership(organizer.uid, MembershipDoc(
                exchange_id=exchange.id, name=exchange.name, role="organizer",
                joined_at=organizer.joined_at, solo=exchange.solo))

    def get_exchange(self, exchange_id: str) -> ExchangeDoc | None:
        with self._lock:
            ex = self._exchanges.get(exchange_id)
            return ex.model_copy(deep=True) if ex else None

    def list_members(self, exchange_id: str) -> list[MemberDoc]:
        with self._lock:
            members = self._members.get(exchange_id, {}).values()
            return sorted((m.model_copy(deep=True) for m in members), key=lambda m: m.joined_at)

    def get_member(self, exchange_id: str, uid: str) -> MemberDoc | None:
        with self._lock:
            m = self._members.get(exchange_id, {}).get(uid)
            return m.model_copy(deep=True) if m else None

    def join(self, exchange_id: str, member: MemberDoc, max_members: int) -> tuple[ExchangeDoc, MemberDoc]:
        with self._lock:
            ex = self._exchange(exchange_id)
            existing = self._members[exchange_id].get(member.uid)
            if existing:
                return ex.model_copy(deep=True), existing.model_copy(deep=True)
            if member.uid in ex.removed_uids:
                raise Removed("The organizer removed you from this exchange.")
            if ex.status == "drawn":
                raise ExchangeDrawn("The draw already happened, so this exchange is closed.")
            if member.participates and ex.member_count >= max_members:
                raise ExchangeFull(f"This exchange is full ({max_members} people).")
            self._members[exchange_id][member.uid] = member.model_copy(deep=True)
            if member.participates:
                ex.member_count += 1
            self._add_membership(member.uid, MembershipDoc(
                exchange_id=exchange_id, name=ex.name, role="member", joined_at=member.joined_at))
            return ex.model_copy(deep=True), member.model_copy(deep=True)

    def update_member(self, exchange_id: str, uid: str, change: MemberChange) -> MemberDoc:
        with self._lock:
            ex = self._exchange(exchange_id)
            current = self._members[exchange_id].get(uid)
            if current is None:
                raise NotMember("Join this exchange first.")
            updated = change(ex.model_copy(deep=True), current.model_copy(deep=True))
            self._members[exchange_id][uid] = updated.model_copy(deep=True)
            return updated.model_copy(deep=True)

    def remove_member(self, exchange_id: str, uid: str) -> ExchangeDoc:
        with self._lock:
            ex = self._exchange(exchange_id)
            if ex.status == "drawn":
                raise ExchangeDrawn("After the draw, nobody can be removed.")
            member = self._members[exchange_id].pop(uid, None)
            if member is None:
                raise NotMember("That person isn't in this exchange.")
            if member.participates:
                ex.member_count -= 1
            ex.removed_uids.append(uid)
            self._memberships.get(uid, {}).pop(exchange_id, None)
            return ex.model_copy(deep=True)

    def update_exchange(self, exchange_id: str, change: ExchangeChange) -> ExchangeDoc:
        with self._lock:
            ex = self._exchange(exchange_id)
            updated = change(ex.model_copy(deep=True))
            self._exchanges[exchange_id] = updated.model_copy(deep=True)
            return updated.model_copy(deep=True)

    def draw(self, exchange_id: str, plan: DrawPlan) -> DrawResult:
        with self._lock:
            ex = self._exchange(exchange_id)
            members = [m.model_copy(deep=True) for m in self._members[exchange_id].values()]
            result = plan(ex.model_copy(deep=True), members)
            self._exchanges[exchange_id] = result.exchange.model_copy(deep=True)
            for m in result.members:
                self._members[exchange_id][m.uid] = m.model_copy(deep=True)
            self._tickets[exchange_id] = {t.index: t.model_copy(deep=True) for t in result.tickets}
            return result

    # tickets
    def list_tickets(self, exchange_id: str) -> list[TicketDoc]:
        with self._lock:
            tickets = self._tickets.get(exchange_id, {}).values()
            return sorted((t.model_copy(deep=True) for t in tickets), key=lambda t: t.index)

    def pick_ticket(self, exchange_id: str, uid: str, index: int, now: datetime) -> TicketDoc:
        with self._lock:
            ex = self._exchange(exchange_id)
            if ex.status != "drawn":
                raise NotDrawn("The organizer hasn't drawn yet.")
            if ex.ladder == "classic" or not ex.tiers:
                raise NotLucky("This exchange has no tickets.")
            member = self._members[exchange_id].get(uid)
            if member is None or not member.in_draw:
                raise NotMember("You're not in this draw.")
            if member.ticket is not None:
                raise AlreadyHasTicket("You already have your ticket.")
            ticket = self._tickets[exchange_id].get(index)
            if ticket is None:
                raise NotFound("That ticket doesn't exist.")
            if ticket.holder_uid is not None:
                raise TicketTaken("Someone just took that ticket. Pick another one!")
            ticket.holder_uid, ticket.picked_at = uid, now
            self._members[exchange_id][uid] = member.model_copy(update={
                "ticket": TicketView(tier=ticket.tier, amount=ticket.amount),
                "amount": ticket.amount,
            })
            return ticket.model_copy(deep=True)

    # cards and memberships
    def save_card(self, card: CardDoc) -> None:
        with self._lock:
            self._cards[card.card_id] = card.model_copy(deep=True)

    def get_card(self, card_id: str) -> CardDoc | None:
        with self._lock:
            c = self._cards.get(card_id)
            return c.model_copy(deep=True) if c else None

    def list_memberships(self, uid: str) -> list[MembershipDoc]:
        with self._lock:
            items = self._memberships.get(uid, {}).values()
            return sorted((m.model_copy(deep=True) for m in items), key=lambda m: m.joined_at,
                          reverse=True)

    # background work and switches
    def list_drawn_exchanges(self) -> list[ExchangeDoc]:
        with self._lock:
            return [e.model_copy(deep=True) for e in self._exchanges.values() if e.status == "drawn"]

    def claim_outbox(self, doc: OutboxDoc) -> bool:
        with self._lock:
            if doc.key in self._outbox:
                return False
            self._outbox[doc.key] = doc.model_copy(deep=True)
            return True

    def release_outbox(self, key: str) -> None:
        with self._lock:
            self._outbox.pop(key, None)

    def get_runtime(self) -> dict:
        with self._lock:
            return dict(self.runtime)

    def set_runtime(self, patch: dict) -> None:
        with self._lock:
            self.runtime.update(patch)

    def bump_user_counter(self, uid: str, key: str, limit: int) -> int:
        with self._lock:
            counters = self._counters.setdefault(uid, {})
            if counters.get(key, 0) >= limit:
                raise LimitReached("You've hit today's limit. Try again tomorrow!")
            counters[key] = counters.get(key, 0) + 1
            return counters[key]

    # the team's stats page
    def list_all_exchanges(self) -> list[ExchangeDoc]:
        with self._lock:
            return [e.model_copy(deep=True) for e in self._exchanges.values()]

    def list_member_stats(self) -> list[MemberStat]:
        with self._lock:
            return [member_stat(exchange_id, m.model_dump())
                    for exchange_id, members in self._members.items() for m in members.values()]

    def list_user_counters(self) -> dict[str, dict[str, int]]:
        with self._lock:
            return {uid: dict(counters) for uid, counters in self._counters.items()}

    def note_sign_in(self, uid: str, email: str, at: datetime) -> None:
        with self._lock:
            self._sign_ins.setdefault(uid, SignIn(uid=uid, email=email.lower(), first_seen=at))

    def list_sign_ins(self) -> list[SignIn]:
        with self._lock:
            return [s.model_copy() for s in self._sign_ins.values()]

    def get_spend_log(self) -> dict[str, float]:
        with self._lock:
            return dict(self._spend_log)

    def add_spend_point(self, hour: str, spent: float) -> None:
        with self._lock:
            self._spend_log[hour] = spent
