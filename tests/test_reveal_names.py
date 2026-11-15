"""POST /api/exchanges/{id}/reveal-names: the host shows every giver their recipient's name
now, instead of on the usual morning (optional, for a curious group)."""
from datetime import timedelta

from src.domain.reveals import due_name_reveals
from tests.fakes import user_headers
from tests.helpers import draw, ready_group

ORG, AMY = user_headers("org"), user_headers("amy")


def reveal_names(client, ex_id, headers=ORG):
    return client.post(f"/api/exchanges/{ex_id}/reveal-names", headers=headers)


def name_for(client, ex_id, headers=AMY):
    return client.get(f"/api/exchanges/{ex_id}/recipient", headers=headers).json()["name"]


def drawn_classic(client, store):
    ex_id = ready_group(client, store, budget_mode="classic", classic_amount=30)
    draw(client, ex_id)
    return ex_id


def test_names_stay_hidden_until_the_host_reveals_them(client, store):
    ex_id = drawn_classic(client, store)
    assert name_for(client, ex_id) is None
    assert client.get(f"/api/exchanges/{ex_id}", headers=ORG).json()["names_revealed_early"] is False
    answer = reveal_names(client, ex_id)
    assert answer.status_code == 200 and answer.json()["names_revealed_early"] is True
    recipient_uid = store.get_member(ex_id, "amy").recipient_uid
    assert name_for(client, ex_id) == store.get_member(ex_id, recipient_uid).first_name


def test_every_giver_gets_the_name_email_at_the_next_tick(client, store, clock):
    ex_id = drawn_classic(client, store)
    assert not [m for m in due_name_reveals(store, clock()) if m.exchange_id == ex_id]
    reveal_names(client, ex_id)
    clock.set(clock() + timedelta(minutes=1))
    mails = [m for m in due_name_reveals(store, clock()) if m.exchange_id == ex_id]
    assert len(mails) == 4


def test_only_the_host_can_reveal_names(client, store):
    ex_id = drawn_classic(client, store)
    answer = reveal_names(client, ex_id, AMY)
    assert answer.status_code == 403 and answer.json()["error"]["code"] == "NOT_ORGANIZER"
    assert name_for(client, ex_id) is None


def test_names_can_only_be_revealed_after_the_draw(client, store):
    ex_id = ready_group(client, store)
    answer = reveal_names(client, ex_id)
    assert answer.status_code == 409 and answer.json()["error"]["code"] == "NOT_DRAWN"


def test_revealing_twice_keeps_the_first_time(client, store, clock):
    ex_id = drawn_classic(client, store)
    reveal_names(client, ex_id)
    first = store.get_exchange(ex_id).names_revealed_at
    clock.set(clock() + timedelta(hours=2))
    assert reveal_names(client, ex_id).status_code == 200
    assert store.get_exchange(ex_id).names_revealed_at == first


def test_after_an_early_reveal_the_gift_day_stays_put(client, store):
    ex_id = drawn_classic(client, store)
    reveal_names(client, ex_id)
    later = (store.get_exchange(ex_id).gift_day + timedelta(days=3)).isoformat()
    answer = client.patch(f"/api/exchanges/{ex_id}", json={"gift_day": later}, headers=ORG)
    assert answer.status_code == 409 and answer.json()["error"]["code"] == "TOO_LATE"
