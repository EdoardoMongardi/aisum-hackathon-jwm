"""Quick checks that guard the hard rules in AGENTS.md.

They need no keys and never call AISUM's services. One test downloads Google's public
sign-in keys and skips itself when there is no network.
"""
import time

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import HTTPException
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from src import auth
from src.config import FIREBASE_PROJECT_ID, ROOT
from src.main import app

PRIVACY_LINK = "https://aisum-hackathon.web.app/privacy"

# The only /api/ routes anyone may call without signing in. Every other /api/ route can
# spend the team's MCP or LLM quota, so it must require sign-in (hard rule 4).
# These spend nothing and show only the fields in their response models.
PUBLIC_API_ROUTES = {
    "/api/firebase-config",
    "/api/meta",
    "/api/cards/{card_id}",
    "/api/exchanges/{exchange_id}/preview",
    "/api/events",
}


def api_routes():
    return [r for r in app.routes if isinstance(r, APIRoute) and r.path.startswith("/api/")]


def dependency_calls(dependant):
    """Every function a route depends on, including dependencies of dependencies."""
    for dep in dependant.dependencies:
        yield dep.call
        yield from dependency_calls(dep)


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_page_shows_sign_in_and_privacy_notice(client):
    page = client.get("/")
    assert page.status_code == 200
    assert "Sign in with Google" in page.text
    assert PRIVACY_LINK in page.text, "The privacy notice link must stay on the page (hard rule 5)."


def test_firebase_config_comes_from_settings(client):
    config = client.get("/api/firebase-config")
    assert config.status_code == 200
    assert config.json()["projectId"] == FIREBASE_PROJECT_ID


def test_every_api_route_requires_sign_in():
    unprotected = [r.path for r in api_routes()
                   if r.path not in PUBLIC_API_ROUTES
                   and auth.require_user not in set(dependency_calls(r.dependant))]
    assert not unprotected, (
        f"These routes don't require sign-in: {unprotected}. "
        "Add `user: User = Depends(require_user)`, or list the route in PUBLIC_API_ROUTES "
        "if it truly spends nothing.")


def test_anonymous_calls_are_refused(client):
    for route in api_routes():
        if route.path in PUBLIC_API_ROUTES:
            continue
        path = route.path
        for name in route.param_convertors:
            path = path.replace("{" + name + "}", "test")
        for method in route.methods:
            answer = client.request(method, path)
            assert answer.status_code == 401, f"{method} {route.path} answered {answer.status_code}"


def test_claude_settings_do_not_use_the_aisum_gateway():
    """Hard rule 2: we code with our own Claude / Codex, never on the AISUM budget."""
    settings = (ROOT / ".claude" / "settings.json").read_text()
    assert "ANTHROPIC_" not in settings
    assert "acts.aedi.ai/llm" not in settings


def test_server_can_download_googles_sign_in_keys():
    """A forged token naming a real Google key must be refused for its signature.

    That proves the server downloaded Google's keys. Once, a Python install with no
    certificate list broke every sign-in on localhost.
    """
    try:
        key_id = httpx.get(auth._KEYS.uri, timeout=10).json()["keys"][0]["kid"]
    except httpx.HTTPError:
        pytest.skip("no network")
    now = int(time.time())
    forged = jwt.encode(
        {"aud": FIREBASE_PROJECT_ID, "iss": f"https://securetoken.google.com/{FIREBASE_PROJECT_ID}",
         "sub": "test-user", "iat": now, "exp": now + 600},
        rsa.generate_private_key(public_exponent=65537, key_size=2048),
        algorithm="RS256", headers={"kid": key_id})
    with pytest.raises(HTTPException) as refused:
        auth.require_user(f"Bearer {forged}")
    assert refused.value.status_code == 401
    assert "Signature verification failed" in refused.value.detail
