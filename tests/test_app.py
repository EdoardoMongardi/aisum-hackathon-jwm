"""The app's wiring: state, pages, one error shape, removed demo routes, sign-in, MCP limits."""
import asyncio
import json

import pytest
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient
from google.api_core.exceptions import Aborted
from pydantic import BaseModel

from src import auth
from src.errors import NotFound
from src.main import LimitedMcp, NoteSignIns, create_app
from src.mcp_client import McpClient
from src.store.memory import MemoryStore
from tests.fakes import user_headers
from tests.helpers import create, join


def test_state_is_wired_from_the_fixtures(app, store, llm, mcp, clock):
    assert app.state.store is store and app.state.llm is llm and app.state.mcp is mcp
    assert app.state.clock() == clock.now
    assert hasattr(app.state.rng, "shuffle")


def test_health_reads_the_store(client):
    # /health is the one to check from outside: Cloud Run's run.app addresses keep
    # paths ending in "z" (like /healthz) for Google, so those never reach the app.
    for path in ("/health", "/healthz"):
        assert client.get(path).json() == {"ok": True}


def test_pages_serve_the_app_shell(client):
    for path in ("/", "/new", "/x/abc123defg"):
        page = client.get(path)
        assert page.status_code == 200 and "text/html" in page.headers["content-type"]
        assert "Sign in with Google" in page.text
    assert client.get("/x/abc123defg").headers["x-robots-tag"].startswith("noindex")


def test_invite_link_previews_show_the_exchange_name(client):
    exchange_id = create(client)
    join(client, exchange_id, "zelda")
    page = client.get(f"/x/{exchange_id}")
    assert page.status_code == 200 and "Sign in with Google" in page.text
    assert 'property="og:title"' in page.text and "4th Floor" in page.text
    assert "Zelda" not in page.text                      # never member names
    assert page.headers["x-robots-tag"].startswith("noindex")


def test_starter_demo_routes_are_gone(app):
    paths = {r.path for r in app.routes if isinstance(r, APIRoute)}
    for gone in ("/api/search/text", "/api/search/image", "/api/scene/start",
                 "/api/video/start", "/api/llm/check", "/api/tool-call"):
        assert gone not in paths


def test_corgift_errors_use_one_shape(app):
    @app.get("/api/test-not-found")
    def boom():
        raise NotFound("We couldn't find that.")
    with TestClient(app) as c:
        answer = c.get("/api/test-not-found")
    assert answer.status_code == 404
    assert answer.json() == {"error": {"code": "NOT_FOUND", "message": "We couldn't find that."}}


def test_bad_input_and_missing_sign_in_use_the_same_shape(app):
    class Body(BaseModel):
        amount: int

    @app.post("/api/test-body")
    def body(b: Body):
        return {}
    with TestClient(app) as c:
        bad = c.post("/api/test-body", json={"amount": "lots"}, headers=user_headers("amy"))
        assert bad.status_code == 422
        assert bad.json()["error"]["code"] == "VALIDATION"
        assert "amount" in bad.json()["error"]["message"]
        assert "lots" not in bad.text                  # never echo what was typed
        unknown = c.get("/api/nothing-here")
        assert unknown.json()["error"]["code"] == "NOT_FOUND"


def gave_up() -> ValueError:
    """What Firestore raises once a transaction ran out of retries."""
    try:
        raise ValueError("Failed to commit transaction in 5 attempts.") from Aborted("contention")
    except ValueError as wrapped:
        return wrapped


@pytest.mark.parametrize("error", [Aborted("Too much contention on these documents."),
                                   gave_up()])
def test_a_busy_database_asks_to_try_again(llm, mcp, clock, error):
    class BusyStore(MemoryStore):
        def get_exchange(self, exchange_id):
            raise error
    busy_app = create_app(store=BusyStore(), llm=llm, mcp=mcp, clock=clock)

    @busy_app.get("/api/test-busy")
    def read():
        return busy_app.state.store.get_exchange("abc")
    with TestClient(busy_app) as c:
        answer = c.get("/api/test-busy")
    assert answer.status_code == 503
    assert answer.json() == {"error": {"code": "BUSY",
                                       "message": "Lots of people at once! Try again in a moment."}}


def test_first_name_from_google_profile():
    assert auth.first_name_from("Lily Chen") == "Lily"
    assert auth.first_name_from(None) == auth.first_name_from("  ") == "Friend"
    assert len(auth.first_name_from("A" * 50)) == 20
    assert auth.last_initial_from("Sam van Rivera") == "R"
    assert auth.last_initial_from("Sam") == auth.last_initial_from(None) == ""


def test_only_google_sign_in_is_accepted(monkeypatch):
    class Key:
        key = "k"
    monkeypatch.setattr(auth._KEYS, "get_signing_key_from_jwt", lambda token: Key())
    claims = {"sub": "u1", "email": "lily@nyu.edu", "name": "Lily Chen",
              "firebase": {"sign_in_provider": "google.com"}}
    monkeypatch.setattr(auth.jwt, "decode", lambda *a, **k: dict(claims))
    assert auth.require_user("Bearer t") == auth.User("u1", "lily@nyu.edu", "Lily", "C")
    del claims["name"]                   # others see this name: never the email's start
    assert auth.require_user("Bearer t").first_name == "Friend"
    claims["firebase"] = {"sign_in_provider": "anonymous"}
    try:
        auth.require_user("Bearer t")
        raise AssertionError("an anonymous account got in")
    except auth.HTTPException as refused:
        assert refused.status_code == 401


def test_the_real_sign_in_check_gets_the_sign_in_noted(monkeypatch, store, llm, mcp, clock):
    """require_user puts the user on the request, so the server notes the sign-in. Other
    tests stand in for require_user; this one uses it."""
    class Key:
        key = "k"
    monkeypatch.setattr(auth._KEYS, "get_signing_key_from_jwt", lambda token: Key())
    monkeypatch.setattr(auth.jwt, "decode", lambda *a, **k: {
        "sub": "u1", "email": "Lily@NYU.edu", "name": "Lily Chen",
        "firebase": {"sign_in_provider": "google.com"}})
    with TestClient(create_app(store=store, llm=llm, mcp=mcp, clock=clock)) as c:
        assert c.get("/api/me/exchanges", headers={"Authorization": "Bearer t"}).status_code == 200
    [lily] = store.list_sign_ins()
    assert (lily.uid, lily.email, lily.first_seen) == ("u1", "lily@nyu.edu", clock())


def test_the_sign_in_is_noted_before_the_answer_goes_out():
    """Cloud Run slows the CPU once a request is answered, so the note can't wait until after."""
    events = []

    class Store:
        def note_sign_in(self, uid, email, at):
            events.append(f"noted {uid}")

    class State:
        store, noted_sign_ins = Store(), set()

        @staticmethod
        def clock():
            return "now"

    async def endpoint(scope, receive, send):
        scope["state"]["user"] = auth.User("u1", "lily@nyu.edu", "Lily")    # as require_user does
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b"{}"})

    async def send(message):
        events.append(message["type"])
    asyncio.run(NoteSignIns(endpoint, State())({"type": "http", "state": {}}, None, send))
    assert events == ["noted u1", "http.response.start", "http.response.body"]


def test_mcp_calls_wait_for_one_of_four_slots():
    class SlowSearch:
        running = peak = 0

        async def call(self, name, arguments):
            SlowSearch.running += 1
            SlowSearch.peak = max(SlowSearch.peak, SlowSearch.running)
            await asyncio.sleep(0.01)
            SlowSearch.running -= 1
            return {"results": []}

    async def burst():
        limited = LimitedMcp(SlowSearch(), slots=4)
        await asyncio.gather(*(limited.call("search_products_by_text", {"query": "x"})
                               for _ in range(12)))
    asyncio.run(burst())
    assert SlowSearch.peak == 4


class _Answer:
    def __init__(self, status=200, headers=None, body=None):
        self.status_code = status
        self.is_success = 200 <= status < 300
        self.headers = headers or {}
        self.text = json.dumps(body) if body is not None else ""


class _FakeServer:
    """Answers MCP like AISUM: a session works only after its initialized notification."""

    def __init__(self):
        self.handshakes = 0
        self.ready: set[str] = set()

    async def post(self, url, headers, json):
        if json["method"] == "initialize":
            self.handshakes += 1
            await asyncio.sleep(0.01)
            return _Answer(headers={"mcp-session-id": f"s{self.handshakes}"}, body={})
        if json["method"] == "notifications/initialized":
            await asyncio.sleep(0.01)
            self.ready.add(headers["mcp-session-id"])
            return _Answer(status=202)
        assert headers.get("mcp-session-id") in self.ready, "call sent before the handshake ended"
        return _Answer(body={"jsonrpc": "2.0", "id": json["id"], "result": {"tools": []}})


def test_parallel_first_calls_share_one_mcp_handshake():
    async def burst():
        client = McpClient(url="https://mcp.invalid/mcp", api_key="test")
        server = _FakeServer()
        client._client = server
        await asyncio.gather(*(client.list_tools() for _ in range(6)))
        return server.handshakes
    assert asyncio.run(burst()) == 1


def test_production_app_builds_without_fakes():
    real = create_app()
    assert type(real.state.llm).__name__ == "GatewayLLM"
