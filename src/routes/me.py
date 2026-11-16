"""The signed-in person's own list of exchanges (Task A8), and their "just me" campfire for
Get my card."""
from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends, Request

from ..auth import User, require_user
from ..catalog import occasion_label
from ..domain.dates import draws_open, local_today, valid_timezone
from ..errors import Invalid, NotFound, TooLate
from ..i18n import get_lang
from ..models import ExchangeDoc, MemberDoc, QuizState
from ..schemas import MyExchangeOut, SoloIn, SoloOut
from ..store.base import Store
from .common import now, solo_id, store

router = APIRouter()


@router.get("/api/me/exchanges", response_model=list[MyExchangeOut])
def my_exchanges(request: Request, user: User = Depends(require_user)):
    """Every exchange the caller is in, newest first. Their "just me" campfire isn't one."""
    st = store(request)
    out = []
    for m in st.list_memberships(user.uid):
        if m.solo:
            continue
        ex = st.get_exchange(m.exchange_id)
        if ex is None:
            continue
        out.append(MyExchangeOut(
            exchange_id=ex.id, name=ex.name,
            occasion_label=occasion_label(ex.occasion, ex.custom_occasion),
            gift_day=ex.gift_day, status=ex.status, role=m.role))
    return out


def solo_exchange(exchange_id: str, user: User, tz: str, t: datetime) -> ExchangeDoc:
    """A "just me" campfire: one person and Lofi. No budget vote (Classic, no amount) and no
    gift day to keep (today, never used). Nobody else can see, join or draw it."""
    return ExchangeDoc(
        id=exchange_id, name="Just me", occasion="custom", gift_day=local_today(tz, t),
        timezone=tz, style="in_person", budget_mode="classic", organizer_uid=user.uid,
        organizer_first_name=user.first_name, member_count=1, created_at=t, solo=True)


def own_solo(st: Store, exchange_id: str, uid: str) -> bool:
    """True when this person's "just me" campfire is there, False when nothing is at its id yet.
    Anything else at that id answers like a campfire that doesn't exist."""
    ex = st.get_exchange(exchange_id)
    if ex is None:
        return False
    if not (ex.solo and ex.organizer_uid == uid):
        raise NotFound("We couldn't find your card chat. Try again?")
    return True


@router.post("/api/me/solo", response_model=SoloOut)
def my_solo_campfire(body: SoloIn, request: Request, user: User = Depends(require_user)):
    """Get my card: the caller's own "just me" campfire, made the first time. One per person,
    so it isn't part of the 5-a-day campfire limit. Its quiz is the 15-step one, and it ends
    before the gift-day question."""
    st, t = store(request), now(request)
    exchange_id = solo_id(user.uid)
    if own_solo(st, exchange_id, user.uid):
        return SoloOut(exchange_id=exchange_id)
    if not draws_open(t):
        raise TooLate("Corgift wraps up on Dec 3, so new cards are closed. Thanks for playing!")
    if not valid_timezone(body.timezone):
        raise Invalid("We couldn't read your time zone. Reload the page and try again.")
    solo = solo_exchange(exchange_id, user, body.timezone, t)
    host = MemberDoc(uid=user.uid, first_name=user.first_name, email=user.email, joined_at=t,
                     lang=get_lang(request), quiz=QuizState(version=2))
    try:
        st.create_exchange(solo, host)
    except Exception:
        # Two taps at once: the other request made it first, and that's the one to open.
        if not own_solo(st, exchange_id, user.uid):
            raise
    return SoloOut(exchange_id=exchange_id)
