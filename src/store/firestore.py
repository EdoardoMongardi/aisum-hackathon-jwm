"""Firestore Store (STORE=firestore). Same behavior as MemoryStore: every check-then-write
runs in one Firestore transaction, so it retries on conflict instead of double-writing.

Layout (plan overview, section 6.1):
  exchanges/{id}, exchanges/{id}/members/{uid}, exchanges/{id}/tickets/{index},
  cards/{card_id}, users/{uid}/memberships/{exchange_id}, outbox/{key}, config/runtime,
  stats/llm_spend (the team page's hourly spend notes)
"""
from __future__ import annotations

import random
import time
from datetime import datetime

from google.api_core.exceptions import Aborted, AlreadyExists
from google.cloud import firestore
from google.cloud.firestore_v1.base_query import FieldFilter

from ..errors import (AlreadyHasTicket, ExchangeDrawn, ExchangeFull, LimitReached, NotDrawn,
                      NotFound, NotLucky, NotMember, Removed, TicketTaken)
from ..models import (CardDoc, ExchangeDoc, MemberDoc, MembershipDoc, OutboxDoc, TicketDoc,
                      TicketView, UserDoc)
from .base import (MEMBER_STAT_FIELDS, DrawPlan, DrawResult, ExchangeChange, MemberChange,
                   MemberStat, SignIn, member_stat)


def _dump(model) -> dict:
    return model.model_dump(mode="json")


# Firestore tries a transaction up to 5 times, straight away. When many people change the
# same document at once (a group tapping Join on the invite together), those tries collide
# again and most people get BUSY. So a busy transaction is run again here, each time after a
# short random wait that doubles, which spreads the group out.
BUSY_TRIES = 8              # runs in all; each one is up to 5 quick tries by Firestore
BUSY_FIRST_WAIT_S = 0.1     # the wait before the second run is at most this; it then doubles


def _is_busy(error: Exception) -> bool:
    """Firestore gave up because of contention: Aborted, or after its last try a ValueError
    caused by Aborted. Nothing was saved, so running the transaction again is safe."""
    return isinstance(error, Aborted) or (
        isinstance(error, ValueError) and isinstance(error.__cause__, Aborted))


class FirestoreStore:
    def __init__(self, client: firestore.Client | None = None) -> None:
        self.db = client or firestore.Client()

    # references
    def _ex(self, exchange_id: str):
        return self.db.collection("exchanges").document(exchange_id)

    def _members(self, exchange_id: str):
        return self._ex(exchange_id).collection("members")

    def _tickets(self, exchange_id: str):
        return self._ex(exchange_id).collection("tickets")

    def _membership(self, uid: str, exchange_id: str):
        return self.db.collection("users").document(uid).collection("memberships").document(exchange_id)

    @staticmethod
    def _exchange_from(snap) -> ExchangeDoc:
        if not snap.exists:
            raise NotFound("We couldn't find that exchange. Check the link?")
        return ExchangeDoc.model_validate(snap.to_dict())

    def _transact(self, run):
        """Run a @firestore.transactional function in a new transaction. When Firestore is
        busy, run it again after a short random wait (BUSY_TRIES). Other errors come out at once."""
        for attempt in range(BUSY_TRIES):
            try:
                return run(self.db.transaction())
            except (Aborted, ValueError) as error:
                if not _is_busy(error) or attempt == BUSY_TRIES - 1:
                    raise
            time.sleep(random.uniform(0, BUSY_FIRST_WAIT_S * 2 ** attempt))

    # exchanges and members
    def create_exchange(self, exchange: ExchangeDoc, organizer: MemberDoc) -> None:
        batch = self.db.batch()
        batch.create(self._ex(exchange.id), _dump(exchange))
        batch.set(self._members(exchange.id).document(organizer.uid), _dump(organizer))
        batch.set(self._membership(organizer.uid, exchange.id), _dump(MembershipDoc(
            exchange_id=exchange.id, name=exchange.name, role="organizer",
            joined_at=organizer.joined_at, solo=exchange.solo)))
        batch.commit()

    def get_exchange(self, exchange_id: str) -> ExchangeDoc | None:
        snap = self._ex(exchange_id).get()
        return ExchangeDoc.model_validate(snap.to_dict()) if snap.exists else None

    def list_members(self, exchange_id: str) -> list[MemberDoc]:
        members = [MemberDoc.model_validate(s.to_dict()) for s in self._members(exchange_id).stream()]
        return sorted(members, key=lambda m: m.joined_at)

    def get_member(self, exchange_id: str, uid: str) -> MemberDoc | None:
        snap = self._members(exchange_id).document(uid).get()
        return MemberDoc.model_validate(snap.to_dict()) if snap.exists else None

    def join(self, exchange_id: str, member: MemberDoc, max_members: int) -> tuple[ExchangeDoc, MemberDoc]:
        @firestore.transactional
        def run(tx):
            ex = self._exchange_from(self._ex(exchange_id).get(transaction=tx))
            mine = self._members(exchange_id).document(member.uid).get(transaction=tx)
            if mine.exists:
                return ex, MemberDoc.model_validate(mine.to_dict())
            if member.uid in ex.removed_uids:
                raise Removed("The organizer removed you from this exchange.")
            if ex.status == "drawn":
                raise ExchangeDrawn("The draw already happened, so this exchange is closed.")
            if member.participates and ex.member_count >= max_members:
                raise ExchangeFull(f"This exchange is full ({max_members} people).")
            tx.set(self._members(exchange_id).document(member.uid), _dump(member))
            if member.participates:
                ex.member_count += 1
                tx.update(self._ex(exchange_id), {"member_count": ex.member_count})
            tx.set(self._membership(member.uid, exchange_id), _dump(MembershipDoc(
                exchange_id=exchange_id, name=ex.name, role="member", joined_at=member.joined_at)))
            return ex, member
        return self._transact(run)

    def update_member(self, exchange_id: str, uid: str, change: MemberChange) -> MemberDoc:
        @firestore.transactional
        def run(tx):
            ex = self._exchange_from(self._ex(exchange_id).get(transaction=tx))
            ref = self._members(exchange_id).document(uid)
            snap = ref.get(transaction=tx)
            if not snap.exists:
                raise NotMember("Join this exchange first.")
            updated = change(ex, MemberDoc.model_validate(snap.to_dict()))
            tx.set(ref, _dump(updated))
            return updated
        return self._transact(run)

    def remove_member(self, exchange_id: str, uid: str) -> ExchangeDoc:
        @firestore.transactional
        def run(tx):
            ex = self._exchange_from(self._ex(exchange_id).get(transaction=tx))
            if ex.status == "drawn":
                raise ExchangeDrawn("After the draw, nobody can be removed.")
            ref = self._members(exchange_id).document(uid)
            snap = ref.get(transaction=tx)
            if not snap.exists:
                raise NotMember("That person isn't in this exchange.")
            if MemberDoc.model_validate(snap.to_dict()).participates:
                ex.member_count -= 1
            ex.removed_uids.append(uid)
            tx.delete(ref)
            tx.delete(self._membership(uid, exchange_id))
            tx.set(self._ex(exchange_id), _dump(ex))
            return ex
        return self._transact(run)

    def update_exchange(self, exchange_id: str, change: ExchangeChange) -> ExchangeDoc:
        @firestore.transactional
        def run(tx):
            ex = self._exchange_from(self._ex(exchange_id).get(transaction=tx))
            updated = change(ex)
            tx.set(self._ex(exchange_id), _dump(updated))
            return updated
        return self._transact(run)

    def draw(self, exchange_id: str, plan: DrawPlan) -> DrawResult:
        @firestore.transactional
        def run(tx):
            ex = self._exchange_from(self._ex(exchange_id).get(transaction=tx))
            members = sorted((MemberDoc.model_validate(s.to_dict())
                              for s in self._members(exchange_id).stream(transaction=tx)),
                             key=lambda m: m.joined_at)     # join order, like MemoryStore
            result = plan(ex, members)
            tx.set(self._ex(exchange_id), _dump(result.exchange))
            for m in result.members:
                tx.set(self._members(exchange_id).document(m.uid), _dump(m))
            for t in result.tickets:
                tx.set(self._tickets(exchange_id).document(str(t.index)), _dump(t))
            return result
        return self._transact(run)

    # tickets
    def list_tickets(self, exchange_id: str) -> list[TicketDoc]:
        tickets = [TicketDoc.model_validate(s.to_dict()) for s in self._tickets(exchange_id).stream()]
        return sorted(tickets, key=lambda t: t.index)

    def pick_ticket(self, exchange_id: str, uid: str, index: int, now: datetime) -> TicketDoc:
        @firestore.transactional
        def run(tx):
            ex = self._exchange_from(self._ex(exchange_id).get(transaction=tx))
            if ex.status != "drawn":
                raise NotDrawn("The organizer hasn't drawn yet.")
            if ex.ladder == "classic" or not ex.tiers:
                raise NotLucky("This exchange has no tickets.")
            m_ref = self._members(exchange_id).document(uid)
            m_snap = m_ref.get(transaction=tx)
            if not m_snap.exists:
                raise NotMember("You're not in this draw.")
            member = MemberDoc.model_validate(m_snap.to_dict())
            if not member.in_draw:
                raise NotMember("You're not in this draw.")
            if member.ticket is not None:
                raise AlreadyHasTicket("You already have your ticket.")
            t_ref = self._tickets(exchange_id).document(str(index))
            t_snap = t_ref.get(transaction=tx)
            if not t_snap.exists:
                raise NotFound("That ticket doesn't exist.")
            ticket = TicketDoc.model_validate(t_snap.to_dict())
            if ticket.holder_uid is not None:
                raise TicketTaken("Someone just took that ticket. Pick another one!")
            ticket = ticket.model_copy(update={"holder_uid": uid, "picked_at": now})
            member = member.model_copy(update={
                "ticket": TicketView(tier=ticket.tier, amount=ticket.amount),
                "amount": ticket.amount})
            tx.set(t_ref, _dump(ticket))
            tx.set(m_ref, _dump(member))
            return ticket
        return self._transact(run)

    # cards and memberships
    def save_card(self, card: CardDoc) -> None:
        self.db.collection("cards").document(card.card_id).set(_dump(card))

    def get_card(self, card_id: str) -> CardDoc | None:
        snap = self.db.collection("cards").document(card_id).get()
        return CardDoc.model_validate(snap.to_dict()) if snap.exists else None

    def list_memberships(self, uid: str) -> list[MembershipDoc]:
        ref = self.db.collection("users").document(uid).collection("memberships")
        items = [MembershipDoc.model_validate(s.to_dict()) for s in ref.stream()]
        return sorted(items, key=lambda m: m.joined_at, reverse=True)

    # background work and switches
    def list_drawn_exchanges(self) -> list[ExchangeDoc]:
        query = self.db.collection("exchanges").where(filter=FieldFilter("status", "==", "drawn"))
        return [ExchangeDoc.model_validate(s.to_dict()) for s in query.stream()]

    def claim_outbox(self, doc: OutboxDoc) -> bool:
        try:
            self.db.collection("outbox").document(doc.key).create(_dump(doc))
            return True
        except AlreadyExists:
            return False

    def release_outbox(self, key: str) -> None:
        self.db.collection("outbox").document(key).delete()   # no error if it's already gone

    def get_runtime(self) -> dict:
        snap = self.db.collection("config").document("runtime").get()
        return {"budget_low": False, **(snap.to_dict() if snap.exists else {})}

    def set_runtime(self, patch: dict) -> None:
        self.db.collection("config").document("runtime").set(patch, merge=True)

    def bump_user_counter(self, uid: str, key: str, limit: int) -> int:
        ref = self.db.collection("users").document(uid)

        @firestore.transactional
        def run(tx):
            snap = ref.get(transaction=tx)
            user = UserDoc.model_validate(snap.to_dict()) if snap.exists else UserDoc(uid=uid)
            if user.counters.get(key, 0) >= limit:
                raise LimitReached("You've hit today's limit. Try again tomorrow!")
            # keep only today's counters so the document stays small
            day = key.rsplit(":", 1)[-1]      # the date is always the last part
            user.counters = {k: v for k, v in user.counters.items() if k.endswith(day)}
            user.counters[key] = user.counters.get(key, 0) + 1
            tx.set(ref, _dump(user))
            return user.counters[key]
        return self._transact(run)

    # the team's stats page
    def list_all_exchanges(self) -> list[ExchangeDoc]:
        return [ExchangeDoc.model_validate(s.to_dict())
                for s in self.db.collection("exchanges").stream()]

    def list_member_stats(self) -> list[MemberStat]:
        # Only the fields MemberStat reads: members also hold quiz answers and gift rounds.
        query = self.db.collection_group("members").select(list(MEMBER_STAT_FIELDS))
        return [member_stat(s.reference.parent.parent.id, s.to_dict()) for s in query.stream()]

    def list_user_counters(self) -> dict[str, dict[str, int]]:
        query = self.db.collection("users").select(["counters"])
        return {s.id: dict((s.to_dict() or {}).get("counters") or {}) for s in query.stream()}

    def note_sign_in(self, uid: str, email: str, at: datetime) -> None:
        try:      # create() refuses a document that exists: an earlier note is never changed
            self.db.collection("sign_ins").document(uid).create(
                _dump(SignIn(uid=uid, email=email.lower(), first_seen=at)))
        except AlreadyExists:
            pass

    def list_sign_ins(self) -> list[SignIn]:
        return [SignIn.model_validate(s.to_dict()) for s in self.db.collection("sign_ins").stream()]

    def _spend_log(self):
        return self.db.collection("stats").document("llm_spend")

    def get_spend_log(self) -> dict[str, float]:
        snap = self._spend_log().get()
        return dict((snap.to_dict() or {}).get("points") or {}) if snap.exists else {}

    def add_spend_point(self, hour: str, spent: float) -> None:
        self._spend_log().set({"points": {hour: spent}}, merge=True)
