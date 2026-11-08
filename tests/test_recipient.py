"""GET /api/exchanges/{id}/recipient: the mystery recipient (H1, H2, H4)."""
from datetime import datetime, timezone

from tests.fakes import user_headers
from tests.helpers import draw, finish_quiz, ready_group

AMY = user_headers("amy")


def error_code(answer) -> str:
    return answer.json()["error"]["code"]


def recipient(client, ex_id, headers=AMY):
    return client.get(f"/api/exchanges/{ex_id}/recipient", headers=headers)


def test_no_recipient_before_the_draw(client, store):
    ex_id = ready_group(client, store)
    assert error_code(recipient(client, ex_id)) == "NOT_DRAWN"


def test_lucky_giver_picks_a_ticket_first(client, store):
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    assert error_code(recipient(client, ex_id)) == "NO_AMOUNT_YET"
    ticket = client.post(f"/api/exchanges/{ex_id}/pile/0", headers=AMY).json()
    answer = recipient(client, ex_id).json()
    assert answer["amount"] == ticket["amount"]


def test_the_mystery_recipient(client, store):
    ex_id = ready_group(client, store, budget_mode="classic", classic_amount=40)
    draw(client, ex_id)
    got = store.get_member(ex_id, "amy").recipient_uid
    finish_quiz(store, ex_id, got, persona="iced_coffee_era")
    answer = recipient(client, ex_id).json()
    assert answer["persona"] == {"type": "iced_coffee_era", "persona_name": "Iced Coffee Era",
                                 "image_url": "/static/img/personas/iced_coffee_era.webp"}
    assert len(answer["hints"]) == 3 and answer["avoid"] == ["peanuts"]
    assert answer["summary"].startswith("Always training")
    assert (answer["amount"], answer["due_date"], answer["style"]) == (40, "2026-11-20",
                                                                       "in_person")
    assert answer["name"] is None
    assert answer["name_reveal_at"] == "2026-11-20T13:00:00Z"


def test_the_name_shows_at_the_name_reveal(client, store, clock):
    ex_id = ready_group(client, store, budget_mode="classic", classic_amount=40)
    draw(client, ex_id)
    got = store.get_member(ex_id, "amy").recipient_uid
    clock.set(datetime(2026, 11, 20, 12, 59, tzinfo=timezone.utc))
    assert recipient(client, ex_id).json()["name"] is None
    clock.set(datetime(2026, 11, 20, 13, 0, tzinfo=timezone.utc))
    assert recipient(client, ex_id).json()["name"] == got.title()


def test_mailing_names_come_7_days_early(client, store):
    ex_id = ready_group(client, store, budget_mode="classic", classic_amount=40,
                        style="mailing")
    draw(client, ex_id)
    assert recipient(client, ex_id).json()["name_reveal_at"] == "2026-11-13T13:00:00Z"


def test_the_due_date_is_the_recipients_earlier_date(client, store):
    ex_id = ready_group(client, store, budget_mode="classic", classic_amount=40)
    for uid in ("org", "amy", "ben", "cal"):
        client.put(f"/api/exchanges/{ex_id}/personal-date", json={"personal_date": "2026-11-15"},
                   headers=user_headers(uid))
    draw(client, ex_id)
    answer = recipient(client, ex_id).json()
    assert answer["due_date"] == "2026-11-15"
    assert answer["name_reveal_at"] == "2026-11-15T13:00:00Z"


def test_the_recipient_view_holds_nothing_identifying(client, store):
    ex_id = ready_group(client, store, budget_mode="classic", classic_amount=40)
    draw(client, ex_id)
    got = store.get_member(ex_id, "amy").recipient_uid
    text = recipient(client, ex_id).text
    for secret in (got, f"card-{got}", f"personal line of {got}", f"raw answer of {got}",
                   "ENFP", "Leo", "@example.com"):
        assert secret not in text
