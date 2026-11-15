"""Draw-night endpoints: the ticket pile, picking a ticket (A6), the mystery recipient (A7)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from ..auth import User, require_user
from ..errors import AlreadyHasTicket, NotDrawn, NotLucky, NotMember
from ..i18n import get_lang
from ..schemas import PileOut, PileTicket, TicketOut
from .common import load_exchange, load_member, now, store

router = APIRouter()


@router.get("/api/exchanges/{exchange_id}/pile", response_model=PileOut)
def pile(exchange_id: str, request: Request, user: User = Depends(require_user)):
    """The face-down pile: positions and taken flags only, plus the caller's own ticket."""
    st = store(request)
    ex = load_exchange(st, exchange_id)
    me = load_member(st, exchange_id, user.uid)
    if ex.status != "drawn":
        raise NotDrawn("The organizer hasn't drawn yet.")
    if not ex.tiers:
        raise NotLucky("Everyone gives the same amount here, so there are no tickets.")
    if not me.in_draw:
        raise NotMember("You're not in this draw.")
    return PileOut(tickets=[PileTicket(index=t.index, taken=t.holder_uid is not None)
                            for t in st.list_tickets(exchange_id)],
                   mine=me.ticket)


@router.post("/api/exchanges/{exchange_id}/pile/{index}", response_model=TicketOut)
def pick(exchange_id: str, index: int, request: Request, user: User = Depends(require_user)):
    """Take ticket `index`. The one you tap is the one you get (T3); one per person."""
    st = store(request)
    try:
        ticket = st.pick_ticket(exchange_id, user.uid, index, now(request))
    except AlreadyHasTicket:
        # The same ticket tapped twice (double tap or retry) gives it back again.
        ticket = next((t for t in st.list_tickets(exchange_id)
                       if t.index == index and t.holder_uid == user.uid), None)
        if ticket is None:
            raise
    return TicketOut(tier=ticket.tier, amount=ticket.amount)


# The mystery recipient (Task A7).
from ..errors import NoAmountYet  # noqa: E402
from ..schemas import RecipientOut  # noqa: E402
from ..views import recipient_out  # noqa: E402


@router.get("/api/exchanges/{exchange_id}/recipient", response_model=RecipientOut)
def recipient(exchange_id: str, request: Request, user: User = Depends(require_user)):
    """Who the caller gives to, as a mystery persona (H1, H2). Lofi's notes in X-Lang."""
    st = store(request)
    ex = load_exchange(st, exchange_id)
    me = load_member(st, exchange_id, user.uid)
    if ex.status != "drawn":
        raise NotDrawn("The organizer hasn't drawn yet.")
    if not me.in_draw or me.recipient_uid is None:
        raise NotMember("You're not in this draw.")
    if me.amount is None:
        raise NoAmountYet("Pick your ticket first: it sets how much you'll spend.")
    them = st.get_member(exchange_id, me.recipient_uid)
    if them is None:
        raise NotMember("Your recipient is missing. Tell the team, please.")
    return recipient_out(ex, me, them, now(request), get_lang(request))
