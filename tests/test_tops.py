"""Custom ladder tops at create (PRD C4, P1)."""
import pytest

from src.domain.draw import build_tiers
from tests.fakes import user_headers
from tests.helpers import create, create_body, draw, ready_group

ORG = user_headers("org")
TOPS = {"chill": 40, "spicy": 80, "wild": 200}


def test_custom_tops_are_stored_shown_and_drawn(client, store):
    ex_id = ready_group(client, store, ladders=("chill", "spicy", "wild"), tops=TOPS)
    assert store.get_exchange(ex_id).tops == TOPS
    preview = client.get(f"/api/exchanges/{ex_id}/preview").json()
    assert preview["budget"]["ladders"] == TOPS
    view = draw(client, ex_id)
    assert view["ladder"] == "wild" and view["tiers"][0]["amount"] == 200
    assert view["tiers"][-1]["amount"] == 20


def test_no_tops_means_the_defaults(client, store):
    ex_id = create(client)
    assert store.get_exchange(ex_id).tops == {"chill": 50, "spicy": 100, "wild": 300}
    assert client.get("/api/ladders?floor=20", headers=ORG).json() == {
        "chill": 50, "spicy": 100, "wild": 300}


def test_classic_ignores_tops(client, store):
    ex_id = create(client, budget_mode="classic", classic_amount=40, tops=TOPS)
    assert store.get_exchange(ex_id).tops is None


@pytest.mark.parametrize("tops", [
    {"chill": 20, "spicy": 80, "wild": 200},        # not above the $20 floor
    {"chill": 40, "spicy": 40, "wild": 200},        # not above Chill
    {"chill": 40, "spicy": 80, "wild": 80},         # not above Spicy
    {"chill": 40, "spicy": 80, "wild": 1501},       # over $1,500
    {"chill": 40.5, "spicy": 80, "wild": 200},      # whole dollars only
    {"chill": 40, "spicy": 80},                     # all three or none
])
def test_bad_tops_are_refused(client, tops):
    answer = client.post("/api/exchanges", json=create_body(tops=tops), headers=ORG)
    assert answer.status_code == 422 and answer.json()["error"]["code"] == "VALIDATION"


def test_tiers_stay_between_the_floor_and_a_custom_top():
    # With a $6 floor and a $7 top, plain rounding made a $5 middle tier.
    amounts = [t.amount for t in build_tiers(5, 6, 7)]
    assert amounts == [7, 6] and min(amounts) >= 6
