"""PATCH /api/exchanges/{id}: organizer edits (P1)."""
from datetime import datetime, timezone

from tests.fakes import user_headers
from tests.helpers import create, draw, ready_group

ORG = user_headers("org")


def error_code(answer) -> str:
    return answer.json()["error"]["code"]


def patch(client, ex_id, body, headers=ORG):
    return client.patch(f"/api/exchanges/{ex_id}", json=body, headers=headers)


def test_before_the_draw_name_and_gift_day_can_change(client):
    ex_id = create(client)
    view = patch(client, ex_id, {"name": "  Floor 4 ", "gift_day": "2026-11-15"}).json()
    assert (view["name"], view["gift_day"]) == ("Floor 4", "2026-11-15")


def test_only_the_organizer_edits(client):
    ex_id = create(client)
    answer = patch(client, ex_id, {"name": "Mine now"}, user_headers("amy"))
    assert error_code(answer) == "NOT_ORGANIZER"


def test_the_new_gift_day_follows_the_create_rules(client):
    ex_id = create(client)
    assert error_code(patch(client, ex_id, {"gift_day": "2026-11-08"})) == "VALIDATION"


def test_after_the_draw_only_a_later_gift_day(client, store):
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    assert error_code(patch(client, ex_id, {"name": "New"})) == "EXCHANGE_DRAWN"
    assert error_code(patch(client, ex_id, {"gift_day": "2026-11-19"})) == "TOO_LATE"
    assert patch(client, ex_id, {"gift_day": "2026-11-27"}).json()["gift_day"] == "2026-11-27"


def test_no_moving_the_day_once_a_name_is_out(client, store, clock):
    ex_id = ready_group(client, store, style="mailing")
    draw(client, ex_id)
    clock.set(datetime(2026, 11, 13, 13, 0, tzinfo=timezone.utc))     # mailing names are out
    assert error_code(patch(client, ex_id, {"gift_day": "2026-11-27"})) == "TOO_LATE"
