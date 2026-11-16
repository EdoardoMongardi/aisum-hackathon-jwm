"""Stand-in settings and shared fixtures for tests.

The app refuses to start without its settings. Tests get harmless fake values, set
before the app is imported, so they never use a real key and never reach AISUM's
services, on a laptop or in CI. (src/config.py only fills in values that are missing.)
"""
import os

STAND_INS = {
    "MCP_URL": "https://mcp.invalid/mcp",
    "MCP_API_KEY": "test-mcp-key",
    "OPENAI_BASE_URL": "https://llm.invalid/v1",
    "OPENAI_API_KEY": "test-llm-key",
    "MODEL": "test-model",
    "FIREBASE_API_KEY": "test-firebase-api-key",
    "FIREBASE_AUTH_DOMAIN": "test-project.firebaseapp.com",
    "FIREBASE_PROJECT_ID": "test-project",
    "FIREBASE_STORAGE_BUCKET": "test-project.firebasestorage.app",
    "FIREBASE_MESSAGING_SENDER_ID": "0",
    "FIREBASE_APP_ID": "test-app-id",
    "STORE": "memory",
    "APP_URL": "https://corgift.test",
}
os.environ.update(STAND_INS)

# Imported after the settings above, on purpose.
import random  # noqa: E402
from datetime import datetime, timezone  # noqa: E402

import pytest  # noqa: E402
from fastapi import Header, HTTPException, Request  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from src.auth import User, last_initial_from, require_user  # noqa: E402
from src.main import create_app  # noqa: E402
from src.store.memory import MemoryStore  # noqa: E402
from tests.fakes import FakeLLM, FakeMCP  # noqa: E402

# Nov 8, 2026, 12:00 PT (20:00 UTC). Tests move it with clock.set(...).
START = datetime(2026, 11, 8, 20, 0, tzinfo=timezone.utc)


class FakeClock:
    """app.state.clock for tests: returns a time the test controls (always UTC)."""

    def __init__(self, now: datetime = START):
        self.now = now

    def __call__(self) -> datetime:
        return self.now

    def set(self, now: datetime) -> None:
        self.now = now


def header_user(x_test_user: str = Header(default=""), request: Request = None) -> User:
    """Stands in for require_user: reads tests.fakes.user_headers() instead of a token, and
    puts the user on the request as require_user does."""
    if not x_test_user:
        raise HTTPException(401, "Sign in first")
    uid, name, email = x_test_user.split("|")
    user = User(uid=uid, email=email, first_name=name.split()[0],
                last_initial=last_initial_from(name))
    if request is not None:
        request.state.user = user
    return user


@pytest.fixture
def clock() -> FakeClock:
    return FakeClock()


@pytest.fixture
def store() -> MemoryStore:
    return MemoryStore()


@pytest.fixture
def llm() -> FakeLLM:
    return FakeLLM()


@pytest.fixture
def mcp() -> FakeMCP:
    return FakeMCP([])


@pytest.fixture
def app(store, llm, mcp, clock):
    a = create_app(store=store, llm=llm, mcp=mcp, clock=clock, rng=random.Random(7))
    a.dependency_overrides[require_user] = header_user
    return a


@pytest.fixture
def client(app):
    with TestClient(app) as c:
        yield c
