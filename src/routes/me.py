"""The signed-in person's own list of exchanges (Task A8)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from ..auth import User, require_user
from ..catalog import occasion_label
from ..schemas import MyExchangeOut
from .common import store

router = APIRouter()


@router.get("/api/me/exchanges", response_model=list[MyExchangeOut])
def my_exchanges(request: Request, user: User = Depends(require_user)):
    """Every exchange the caller is in, newest first."""
    st = store(request)
    out = []
    for m in st.list_memberships(user.uid):
        ex = st.get_exchange(m.exchange_id)
        if ex is None:
            continue
        out.append(MyExchangeOut(
            exchange_id=ex.id, name=ex.name,
            occasion_label=occasion_label(ex.occasion, ex.custom_occasion),
            gift_day=ex.gift_day, status=ex.status, role=m.role))
    return out
