"""The real registered tick route authenticates before any side effects."""
import pytest

from src import config
from src.routes import internal


@pytest.fixture(autouse=True)
def settings(monkeypatch):
    monkeypatch.setattr(config, "TICK_SECRET", "local-test-secret")
    monkeypatch.setattr(config, "GMAIL_USER", "")
    monkeypatch.setattr(config, "GMAIL_APP_PASSWORD", "")
    monkeypatch.setattr(internal.spend, "fetch_spend", lambda: (150, 0))


def post(client):
    return client.post("/internal/tick", headers={"X-Tick-Secret": "local-test-secret"})


@pytest.mark.parametrize("given", ["", "wrong"])
def test_denied_before_store_or_gateway(client, store, monkeypatch, given):
    def forbidden(*args, **kwargs):
        pytest.fail("Unauthorized tick performed work")
    monkeypatch.setattr(store, "set_runtime", forbidden)
    monkeypatch.setattr(internal.spend, "fetch_spend", forbidden)
    assert client.post("/internal/tick", headers={"X-Tick-Secret": given}).status_code == 403


def test_unset_secret_denies_even_empty_header(client, monkeypatch):
    monkeypatch.setattr(config, "TICK_SECRET", "")
    assert client.post("/internal/tick").status_code == 403


def test_missing_email_still_checks_budget_without_claims(client, store, clock):
    response = post(client)
    assert response.status_code == 200
    assert response.json() == {"sent": 0, "failed": 0, "capped": False, "email": False,
                               "spend": {"checked": True, "percent": 0.0}}
    assert store.get_runtime()["last_tick_at"] == clock().isoformat()


def test_configured_sender_is_passed_to_sweep_and_budget(client, monkeypatch):
    monkeypatch.setattr(config, "GMAIL_USER", "test@example.test")
    monkeypatch.setattr(config, "GMAIL_APP_PASSWORD", "not-a-real-password")
    calls = []

    def sweep(store, now, send, *, app_url):
        calls.append((callable(send), app_url))
        return {"sent": 2, "failed": 0, "capped": False}

    monkeypatch.setattr(internal, "run_tick", sweep)
    assert post(client).json()["sent"] == 2
    assert calls == [(True, config.APP_URL)]


def test_store_errors_are_sanitized(client, store, monkeypatch, caplog):
    def broken(*args):
        raise OSError("private@example.test password-secret")
    monkeypatch.setattr(store, "set_runtime", broken)
    response = post(client)
    assert response.status_code == 503
    assert "private@example.test" not in response.text + caplog.text
    assert "password-secret" not in response.text + caplog.text


def test_missing_public_url_never_uses_host_header(client, monkeypatch):
    monkeypatch.setattr(config, "GMAIL_USER", "test@example.test")
    monkeypatch.setattr(config, "GMAIL_APP_PASSWORD", "not-a-real-password")
    monkeypatch.setattr(config, "APP_URL", "")
    assert post(client).status_code == 503
