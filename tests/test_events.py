"""Funnel events: allowlisted names only, one log line, nothing personal."""
import json

from fastapi import FastAPI
from fastapi.testclient import TestClient

from src.routes import events


def client():
    app = FastAPI()
    app.include_router(events.router)
    return TestClient(app)


def logged(capsys):
    return [json.loads(line) for line in capsys.readouterr().out.splitlines() if line.startswith("{")]


def test_known_event_is_logged_with_name_and_exchange_only(capsys):
    r = client().post("/api/events", json={"name": "quiz_finished", "exchange_id": "abcdefghjk"})
    assert r.status_code == 204
    assert logged(capsys) == [{"severity": "INFO", "message": "event quiz_finished",
                               "event": "quiz_finished", "exchange_id": "abcdefghjk"}]


def test_unknown_event_or_odd_id_logs_nothing_personal(capsys):
    c = client()
    assert c.post("/api/events", json={"name": "my_email_is_ana@example.com"}).status_code == 204
    assert c.post("/api/events", json={"name": "voted", "exchange_id": "<script>"}).status_code == 204
    assert logged(capsys) == [{"severity": "INFO", "message": "event voted", "event": "voted",
                               "exchange_id": None}]


def test_overlong_fields_are_refused():
    assert client().post("/api/events", json={"name": "x" * 41}).status_code == 422


def test_event_route_is_public_and_registered():
    from src.main import app
    from tests.test_smoke import PUBLIC_API_ROUTES
    assert "/api/events" in set(TestClient(app).get("/openapi.json").json()["paths"])
    assert "/api/events" in PUBLIC_API_ROUTES


def test_extra_personal_fields_are_not_logged(capsys):
    response = client().post("/api/events", json={
        "name": "signed_in", "email": "private@example.com", "text": "private input"})
    assert response.status_code == 204
    assert logged(capsys) == [{"severity": "INFO", "message": "event signed_in",
                               "event": "signed_in", "exchange_id": None}]


def test_the_share_bar_events_are_allowed():
    for name in ("card_link_shared", "card_story_shared", "invite_link_shared", "invite_story_shared",
                 "invite_picture_shared", "invite_picture_saved", "share_link_copied"):
        assert name in events.EVENTS
        assert len(name) <= 40
