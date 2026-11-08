"""The recipient's gift-day reveal (V1, Task A11): they tap once their due date comes."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from ..auth import User, require_user
from ..domain.dates import due_date, reveal_available
from ..errors import NotDrawn, NotMember, NotYet
from ..models import ExchangeDoc, MemberDoc
from ..schemas import RevealStatusOut
from ..store.base import Store
from ..views import reveal_status_out
from .common import load_exchange, load_member, now, store

router = APIRouter()


def _drawn_member(st: Store, exchange_id: str, uid: str) -> tuple[ExchangeDoc, MemberDoc]:
    ex = load_exchange(st, exchange_id)
    me = load_member(st, exchange_id, uid)
    if ex.status != "drawn":
        raise NotDrawn("The organizer hasn't drawn yet.")
    if not me.in_draw:
        raise NotMember("You're not in this draw.")
    return ex, me


def _status(st: Store, ex: ExchangeDoc, me: MemberDoc) -> RevealStatusOut:
    card = st.get_card(me.card_id) if me.card_id else None
    return reveal_status_out(ex, me, st.list_members(ex.id), card)


@router.get("/api/exchanges/{exchange_id}/reveal", response_model=RevealStatusOut)
def reveal_status(exchange_id: str, request: Request, user: User = Depends(require_user)):
    st = store(request)
    ex, me = _drawn_member(st, exchange_id, user.uid)
    return _status(st, ex, me)


@router.post("/api/exchanges/{exchange_id}/reveal", response_model=RevealStatusOut)
def open_reveal(exchange_id: str, request: Request, user: User = Depends(require_user)):
    """"I got my gift, reveal!": opens from 8:00 AM on the recipient's due date."""
    st, t = store(request), now(request)
    ex, me = _drawn_member(st, exchange_id, user.uid)
    due = due_date(ex.gift_day, me.personal_date)
    if not reveal_available(due, ex.timezone, t):
        raise NotYet(f"Your reveal opens at 8 AM on {due:%b} {due.day}. Hang tight!")
    if me.revealed_at is None:
        me = st.update_member(exchange_id, user.uid, lambda ex_, m: m.model_copy(
            update={"revealed_at": m.revealed_at or t}))
    return _status(st, ex, me)
