"""Shortcuts for API tests: create an exchange, join, vote, finish the quiz, draw.

finish_quiz() writes what Lofi's quiz would (workstream B) straight into the store, so
exchange tests don't depend on the quiz.
"""
from __future__ import annotations

from datetime import datetime, timezone

from src.models import CardDoc, Profile, QuizState, QuizTurn
from tests.fakes import user_headers

GIFT_DAY = "2026-11-20"
CREATED = datetime(2026, 11, 8, 20, 0, tzinfo=timezone.utc)


def create_body(**overrides) -> dict:
    body = {"name": "4th Floor", "occasion": "custom", "custom_occasion": "Mia's farewell",
            "gift_day": GIFT_DAY, "timezone": "America/New_York", "style": "in_person",
            "budget_mode": "lucky", "floor": 20}
    body.update(overrides)
    return body


def create(client, uid: str = "org", **overrides) -> str:
    answer = client.post("/api/exchanges", json=create_body(**overrides),
                         headers=user_headers(uid))
    assert answer.status_code == 200, answer.text
    return answer.json()["exchange_id"]


def join(client, exchange_id: str, uid: str) -> dict:
    answer = client.post(f"/api/exchanges/{exchange_id}/join", headers=user_headers(uid))
    assert answer.status_code == 200, answer.text
    return answer.json()


def vote(client, exchange_id: str, uid: str, *ladders: str) -> dict:
    answer = client.put(f"/api/exchanges/{exchange_id}/vote",
                        json={name: True for name in ladders}, headers=user_headers(uid))
    assert answer.status_code == 200, answer.text
    return answer.json()


def finish_quiz(store, exchange_id: str, uid: str, persona: str = "gym_rat") -> None:
    """Mark the quiz done with a profile and a card, as Lofi would."""
    card = CardDoc(card_id=f"card-{uid}", type=persona, mbti="ENFP", zodiac="Leo",
                   personal_line=f"personal line of {uid}", created_at=CREATED)
    store.save_card(card)
    profile = Profile(type=persona, mbti="ENFP", zodiac="Leo",
                      personal_line=card.personal_line,
                      summary="Always training for something, loves cozy nights in.",
                      hints=["Up before sunrise", "Has a favorite water bottle",
                             "Likes a good playlist"],
                      traits=["fitness", "music"], avoid=["peanuts"])
    turns = [QuizTurn(step=1, question="Your friends would describe you as...",
                      answer=f"raw answer of {uid}")]

    def done(ex, m):
        return m.model_copy(update={"quiz": QuizState(step=8, turns=turns, done=True),
                                    "profile": profile, "card_id": card.card_id})
    store.update_member(exchange_id, uid, done)


def ready_group(client, store, uids=("org", "amy", "ben", "cal"),
                ladders=("chill", "spicy"), **create_overrides) -> str:
    """An exchange where everyone joined, voted (Lucky Draw) and finished the quiz."""
    exchange_id = create(client, uids[0], **create_overrides)
    for uid in uids[1:]:
        join(client, exchange_id, uid)
    for uid in uids:
        if create_overrides.get("budget_mode", "lucky") == "lucky":
            vote(client, exchange_id, uid, *ladders)
        finish_quiz(store, exchange_id, uid)
    return exchange_id


def draw(client, exchange_id: str, uid: str = "org") -> dict:
    answer = client.post(f"/api/exchanges/{exchange_id}/draw", headers=user_headers(uid))
    assert answer.status_code == 200, answer.text
    return answer.json()
