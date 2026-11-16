"""Corgift's web app. Run:  .venv/bin/python -m uvicorn src.main:app --reload  → http://localhost:8000

create_app() wires the store, Lofi's model and search clients, the routers and the pages.
Tests call create_app() with fakes; the module-level `app` is the real one.

The browser talks only to this server, never to MCP or the gateway: the keys stay here.
"""
import asyncio
import logging
import random
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from google.api_core.exceptions import Aborted
from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException as StarletteHTTPException

from . import llm_client
from .config import (FIREBASE_API_KEY, FIREBASE_APP_ID, FIREBASE_AUTH_DOMAIN,
                     FIREBASE_MESSAGING_SENDER_ID, FIREBASE_PROJECT_ID,
                     FIREBASE_STORAGE_BUCKET, ROOT, STORE)
from .errors import CorgiftError
from .mcp_client import McpClient
from .notify.spend import fetch_spend
from .routes import agent, cards, events, exchanges, internal, me, reveal, team, tickets
from .static_files import FreshStaticFiles
from .store import get_store
from .team_stats import FirebaseAccounts

log = logging.getLogger("corgift.team")

STATIC = ROOT / "static"
INDEX = STATIC / "index.html"

# Text searches at once per instance. Cloud Run runs at most 2 instances, and
# AISUM allows our team 8 at once: 2 x 4 = 8.
MCP_SLOTS = 4

_HTTP_CODES = {401: "UNAUTHORIZED", 403: "FORBIDDEN", 404: "NOT_FOUND",
               405: "METHOD_NOT_ALLOWED"}

# Firestore gave up on a transaction because too many people changed the same documents
# at once (draw night). Nothing was saved, so trying again is safe; C's api.js retries once.
BUSY_MESSAGE = "Lots of people at once! Try again in a moment."


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class GatewayLLM:
    """app.state.llm in production: one call to AISUM's gateway. Tests pass FakeLLM."""

    async def chat(self, messages: list[dict], tools: list[dict] | None = None) -> dict:
        return await llm_client.chat(messages, tools)


class LimitedMcp:
    """app.state.mcp in production: McpClient, but at most `slots` calls at once.
    Extra calls wait for a free slot instead of failing."""

    def __init__(self, client, slots: int = MCP_SLOTS):
        self._client = client
        self._slots = asyncio.Semaphore(slots)

    async def call(self, name: str, arguments: dict) -> dict:
        async with self._slots:
            return await self._client.call(name, arguments)

    async def call_waiting_once(self, name: str, arguments: dict) -> dict:
        async with self._slots:
            return await self._client.call_waiting_once(name, arguments)

    async def aclose(self) -> None:
        await self._client.aclose()


class NoteSignIns:
    """Notes each account the first time this server sees it signed in (sign_ins/{uid}), so
    /team can count sign-ins even when the project's sign-in list can't be read. Once per
    account per server, just before the answer goes out: Cloud Run slows the CPU once a request
    is answered, so a note left for later could wait a long time. A note that fails never fails
    the request: the account's next request tries again."""

    def __init__(self, app, state):
        self.app = app
        self.state = state      # the app's state: its store, its clock and who is noted

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def note_then_send(message):
            if message["type"] == "http.response.start":
                await self.note(scope.get("state", {}).get("user"))   # require_user put it there
            await send(message)
        await self.app(scope, receive, note_then_send)

    async def note(self, user) -> None:
        if user is None or user.uid in self.state.noted_sign_ins:
            return
        try:
            await run_in_threadpool(self.state.store.note_sign_in, user.uid, user.email,
                                    self.state.clock())
            self.state.noted_sign_ins.add(user.uid)
        except Exception as error:      # the database is busy or down
            log.warning("sign-in not noted: %s", type(error).__name__)


def _error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message}}, status_code=status)


def _validation_message(exc: RequestValidationError) -> str:
    fields = sorted({str(e["loc"][-1]) for e in exc.errors() if e.get("loc")})
    return f"Please check: {', '.join(fields)}." if fields else "Please check the form."


def create_app(store=None, llm=None, mcp=None, clock=None, rng=None) -> FastAPI:
    """The app. Pass fakes in tests; leave them out in production."""
    own_mcp = mcp is None

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        if own_mcp:
            app.state.mcp = LimitedMcp(McpClient())
        yield
        if own_mcp:
            await app.state.mcp.aclose()

    app = FastAPI(title="Corgift", lifespan=lifespan)
    app.state.store = store if store is not None else get_store(STORE)
    app.state.llm = llm if llm is not None else GatewayLLM()
    if mcp is not None:
        app.state.mcp = mcp
    app.state.clock = clock or utc_now
    app.state.rng = rng or random.SystemRandom()
    # The team's stats page reads the sign-in list and the LLM budget. Tests replace both.
    app.state.accounts = FirebaseAccounts(FIREBASE_PROJECT_ID)
    app.state.spend = fetch_spend
    # It also counts the sign-ins this server sees, in case that list can't be read.
    app.state.noted_sign_ins = set()
    app.add_middleware(NoteSignIns, state=app.state)

    # One error shape for everything: {"error": {"code", "message"}}.
    @app.exception_handler(CorgiftError)
    async def corgift_error(request: Request, exc: CorgiftError):
        return _error(exc.status, exc.code, exc.message)

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError):
        return _error(422, "VALIDATION", _validation_message(exc))

    @app.exception_handler(Aborted)
    async def busy(request: Request, exc: Aborted):
        return _error(503, "BUSY", BUSY_MESSAGE)

    @app.exception_handler(ValueError)
    async def busy_after_retries(request: Request, exc: ValueError):
        # After its last retry, Firestore wraps the Aborted error in a ValueError.
        if isinstance(exc.__cause__, Aborted):
            return _error(503, "BUSY", BUSY_MESSAGE)
        raise exc       # any other ValueError is a bug: the 500 handler below answers it

    @app.exception_handler(StarletteHTTPException)
    async def http_error(request: Request, exc: StarletteHTTPException):
        return _error(exc.status_code, _HTTP_CODES.get(exc.status_code, "HTTP_ERROR"),
                      str(exc.detail))

    @app.exception_handler(Exception)
    async def server_error(request: Request, exc: Exception):
        # Never send internal details to the browser; the traceback goes to the logs.
        return _error(500, "SERVER_ERROR", "Something went wrong on our side. Try again soon.")

    for module in (exchanges, tickets, me, reveal, agent, cards, events, internal, team):
        app.include_router(module.router)

    @app.get("/api/firebase-config")
    def firebase_config():
        """Which Firebase project the browser signs in with. Public: it grants nothing."""
        return {
            "apiKey": FIREBASE_API_KEY,
            "authDomain": FIREBASE_AUTH_DOMAIN,
            "projectId": FIREBASE_PROJECT_ID,
            "storageBucket": FIREBASE_STORAGE_BUCKET,
            "messagingSenderId": FIREBASE_MESSAGING_SENDER_ID,
            "appId": FIREBASE_APP_ID,
        }

    # Check /health from outside: Cloud Run's run.app addresses keep paths ending in "z"
    # (like /healthz) for Google, so those answer Google's 404 and never reach the app.
    @app.get("/health")
    @app.get("/healthz")
    def healthz():
        app.state.store.get_runtime()     # one real read: fails if the database is down
        return {"ok": True}

    # Pages: the browser app decides what to show from the path.
    def shell() -> FileResponse:
        return FileResponse(INDEX, headers={"Cache-Control": "no-cache"})

    @app.get("/", include_in_schema=False)
    def landing_page(request: Request):
        # The same app shell, plus chat-app link previews (D's cards.app_page).
        return cards.app_page(request)

    @app.get("/new", include_in_schema=False)
    def new_page():
        return shell()

    @app.get("/x/{exchange_id}", include_in_schema=False)
    def exchange_page(exchange_id: str, request: Request):
        # The same app shell, plus chat-app link previews (exchange name and occasion
        # only) and a noindex header, from D's cards.invite_page (Task D4).
        return cards.invite_page(request, exchange_id)

    @app.get("/team", include_in_schema=False)
    def team_page():
        # The team's stats page: its own small page, so the app's router stays as it is.
        # The numbers come from /api/team/stats, which only team accounts can read.
        return FileResponse(STATIC / "team.html",
                            headers={"Cache-Control": "no-cache", "X-Robots-Tag": "noindex"})

    app.mount("/static", FreshStaticFiles(directory=STATIC), name="static")
    return app


app = create_app()
