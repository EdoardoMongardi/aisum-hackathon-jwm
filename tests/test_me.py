"""GET /api/me/exchanges."""
from datetime import datetime, timezone

from src.schemas import member_ref
from tests.fakes import user_headers
from tests.helpers import create, join


def test_my_exchanges_newest_first(client, clock):
    first = create(client, "org", name="Dorm")
    clock.set(datetime(2026, 11, 8, 21, 0, tzinfo=timezone.utc))
    second = create(client, "amy", name="Club", occasion="christmas", gift_day="2026-12-12")
    join(client, second, "org")
    mine = client.get("/api/me/exchanges", headers=user_headers("org")).json()
    assert [(e["exchange_id"], e["role"]) for e in mine] == [(second, "member"),
                                                             (first, "organizer")]
    assert mine[0] == {"exchange_id": second, "name": "Club", "occasion_label": "Christmas",
                       "gift_day": "2026-12-12", "status": "open", "role": "member"}


def test_removed_exchanges_leave_the_list(client):
    ex_id = create(client)
    join(client, ex_id, "amy")
    client.delete(f"/api/exchanges/{ex_id}/members/{member_ref(ex_id, 'amy')}",
                  headers=user_headers("org"))
    assert client.get("/api/me/exchanges", headers=user_headers("amy")).json() == []
