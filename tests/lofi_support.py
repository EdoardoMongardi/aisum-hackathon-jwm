"""Builders for Lofi's tests: memory stores with an open or drawn exchange, and a small app
that serves only B's router (so these tests don't depend on create_app's details)."""
from __future__ import annotations

import random
from datetime import date, datetime, timezone
from types import SimpleNamespace

from fastapi import FastAPI, Header
from fastapi.responses import JSONResponse

from src.auth import require_user
from src.errors import CorgiftError
from src.models import ExchangeDoc, MemberDoc, Profile
from src.store.base import DrawResult
from src.store.memory import MemoryStore

NOW = datetime(2026, 11, 8, 20, 0, tzinfo=timezone.utc)   # Sun, Nov 8 in New York

PROFILE = Profile(
    type="iced_coffee_era", mbti="INFP", zodiac="Leo",
    personal_line="Powered by iced coffee and good intentions.",
    summary="A café regular who loves slow mornings and good playlists.",
    hints=["Loves a good café", "Always has headphones on", "Into cozy desk setups"],
    traits=["cold brew", "lofi music", "desk setup"], avoid=["scented things"])


def clock() -> datetime:
    return NOW


def exchange(**kw) -> ExchangeDoc:
    base = dict(id="ex1", name="4th Floor", occasion="christmas", gift_day=date(2026, 12, 12),
                timezone="America/New_York", style="in_person", budget_mode="lucky", floor=20,
                tops={"chill": 50, "spicy": 100, "wild": 300}, organizer_uid="org",
                organizer_first_name="Org", member_count=1, created_at=NOW)
    base.update(kw)
    return ExchangeDoc(**base)


def member(uid: str, first_name: str | None = None, email: str | None = None, **kw) -> MemberDoc:
    return MemberDoc(uid=uid, first_name=first_name or uid.title(),
                     email=email or f"{uid}@example.com", joined_at=NOW, **kw)


def open_exchange(**kw) -> MemoryStore:
    """An open exchange: org (organizer) and Mia have joined."""
    store = MemoryStore()
    store.create_exchange(exchange(**kw), member("org"))
    store.join("ex1", member("mia", "Mia", "mia.chen@example.com"), 16)
    return store


def drawn_exchange(amount: int | None = 60, profile: Profile = PROFILE, **kw) -> MemoryStore:
    """A drawn exchange of 3 in one loop: org gives to Mia, Mia to Ben, Ben to org.
    A ladder passed in is kept: ladder="classic" on a Lucky Draw is the D3 fallback."""
    store = open_exchange(**kw)
    store.join("ex1", member("ben"), 16)
    loop = {"org": "mia", "mia": "ben", "ben": "org"}

    def plan(ex, members):
        ex.status, ex.drawn_at = "drawn", NOW
        ex.ladder = ex.ladder or ("classic" if ex.budget_mode == "classic" else "spicy")
        for m in members:
            m.in_draw, m.recipient_uid, m.amount = True, loop[m.uid], amount
            m.profile, m.quiz.done = profile, True
        return DrawResult(exchange=ex, members=members)

    store.draw("ex1", plan)
    return store


def make_app(store, llm, mcp) -> FastAPI:
    """B's router with A's error shape and a test sign-in (the X-Test-User header)."""
    from src.routes import agent

    app = FastAPI()
    app.include_router(agent.router)
    app.state.store, app.state.llm, app.state.mcp = store, llm, mcp
    app.state.clock, app.state.rng = clock, random.Random(7)

    @app.exception_handler(CorgiftError)
    async def corgift_error(request, exc: CorgiftError):
        return JSONResponse({"error": {"code": exc.code, "message": exc.message}},
                            status_code=exc.status)

    def test_user(x_test_user: str = Header()):
        uid, name, email = x_test_user.split("|")
        return SimpleNamespace(uid=uid, first_name=name, email=email)

    app.dependency_overrides[require_user] = test_user
    return app
