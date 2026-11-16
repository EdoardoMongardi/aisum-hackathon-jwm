"""Small helpers every route uses. B's routes may use them too."""
from __future__ import annotations

import hashlib
import random
import secrets
from datetime import datetime

from fastapi import Request

from ..errors import NotFound, NotMember
from ..models import ExchangeDoc, MemberDoc
from ..store.base import Store


def store(request: Request) -> Store:
    return request.app.state.store


def now(request: Request) -> datetime:
    """The server's clock, in UTC. Never trust a time sent by the browser."""
    return request.app.state.clock()


def rng(request: Request) -> random.Random:
    return request.app.state.rng


def load_exchange(st: Store, exchange_id: str) -> ExchangeDoc:
    ex = st.get_exchange(exchange_id)
    if ex is None:
        raise NotFound("We couldn't find that exchange. Check the link?")
    return ex


def load_group(st: Store, exchange_id: str) -> ExchangeDoc:
    """The exchange, unless it's someone's "just me" campfire (Get my card). Nobody may
    preview, join, vote in, edit or draw one, so it answers like an exchange that doesn't exist."""
    ex = load_exchange(st, exchange_id)
    if ex.solo:
        raise NotFound("We couldn't find that exchange. Check the link?")
    return ex


def load_member(st: Store, exchange_id: str, uid: str) -> MemberDoc:
    """The caller's own member document. Identity comes only from the sign-in token."""
    m = st.get_member(exchange_id, uid)
    if m is None:
        raise NotMember("Join this exchange first.")
    return m


ID_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"   # no look-alike characters


def new_id() -> str:
    """A 10-character id for an exchange or a card: hard to guess, easy to read."""
    return "".join(secrets.choice(ID_ALPHABET) for _ in range(10))


def solo_id(uid: str) -> str:
    """The id of this person's "just me" campfire. The same every time, so two taps at once
    can't make two of them."""
    digest = hashlib.sha256(f"solo:{uid}".encode()).digest()
    return "".join(ID_ALPHABET[b % len(ID_ALPHABET)] for b in digest[:10])
