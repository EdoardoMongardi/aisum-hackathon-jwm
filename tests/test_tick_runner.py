"""Scheduler transport validates its destination and never logs response secrets."""
import io
import json
from http.client import IncompleteRead
from urllib.error import HTTPError, URLError

import pytest

from scripts import run_tick

GOOD = {"sent": 2, "failed": 0, "capped": False, "email": True,
        "spend": {"checked": True, "percent": 10}}
SETTINGS = {"APP_URL": run_tick.APP_URL, "TICK_SECRET": "runner-test-secret"}


class Response(io.BytesIO):
    status = 200


class Opener:
    def __init__(self, value=GOOD):
        self.value = value
        self.calls = []

    def open(self, request, timeout):
        self.calls.append((request, timeout))
        if isinstance(self.value, Exception):
            raise self.value
        return Response(json.dumps(self.value).encode())


def test_single_post_filters_response(capsys):
    client = Opener({**GOOD, "address": "private@example.test"})
    assert run_tick.main(SETTINGS, client) == 0
    request, timeout = client.calls[0]
    assert len(client.calls) == 1 and timeout == 240
    assert request.method == "POST"
    assert request.get_header("X-tick-secret") == SETTINGS["TICK_SECRET"]
    output = capsys.readouterr().out
    assert json.loads(output) == GOOD
    assert "private@example.test" not in output


@pytest.mark.parametrize("settings", [{}, {**SETTINGS, "APP_URL": "https://evil.test"},
    {**SETTINGS, "APP_URL": run_tick.APP_URL + "?x=1"}, {**SETTINGS, "TICK_SECRET": ""}])
def test_bad_settings_never_connect(settings, capsys):
    client = Opener()
    assert run_tick.main(settings, client) == 1
    assert not client.calls
    assert "runner-test-secret" not in capsys.readouterr().err


@pytest.mark.parametrize("error", [IncompleteRead(b"private@example.test"),
    URLError("private@example.test"),
    HTTPError(run_tick.APP_URL, 403, "private@example.test", {}, None)])
def test_transport_errors_do_not_retry_or_log_bodies(error, capsys):
    client = Opener(error)
    assert run_tick.main(SETTINGS, client) == 1
    assert len(client.calls) == 1
    assert "private@example.test" not in capsys.readouterr().err


@pytest.mark.parametrize("value", [{}, {**GOOD, "sent": True},
    {**GOOD, "spend": {"checked": True, "percent": float("nan")}}])
def test_invalid_response_fails(value):
    assert run_tick.main(SETTINGS, Opener(value)) == 1


@pytest.mark.parametrize("change", [{"email": False}, {"failed": 1},
                                    {"spend": {"checked": False}}])
def test_degraded_tick_fails_workflow(change):
    assert run_tick.main(SETTINGS, Opener({**GOOD, **change})) == 1


def test_redirects_are_refused():
    assert run_tick.NoRedirects().redirect_request(None, None, 302, "", {}, "https://evil.test") is None
