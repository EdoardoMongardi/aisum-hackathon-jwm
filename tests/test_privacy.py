"""The privacy rules (plan overview, section 6.2), checked two ways:

1. Every response model in src/schemas.py, field by field: forbidden names never appear.
2. A 4-person exchange end to end: no response to anyone carries another person's uid,
   email, vote, ticket, recipient, card or quiz answers.

If this fails after you add a field, don't loosen the test: ask the team first.
"""
import json
import typing

import pytest
from pydantic import BaseModel

from src import schemas
from tests.fakes import user_headers
from tests.helpers import create, finish_quiz, join, vote

# Never in any response, to anyone.
NEVER = {"uid", "email", "recipient_uid", "holder_uid", "removed_uids", "organizer_uid",
         "turns", "profile", "traits", "counters", "llm_calls", "emails_sent", "giver_uid"}
# Never in the giver's view of their recipient (rule 3).
NOT_FOR_GIVERS = {"personal_line", "mbti", "zodiac", "card_id", "card", "ref", "ticket",
                  "vote", "personal_date"}
# Private to their owner: inside ExchangeOut they may only sit under "me." (rules 1, 2).
OWN_ONLY = {"vote", "ticket", "amount", "personal_date", "card", "due_date"}


def response_models() -> list[type[BaseModel]]:
    out = []
    for name in dir(schemas):
        obj = getattr(schemas, name)
        if (isinstance(obj, type) and issubclass(obj, BaseModel) and obj.__module__ ==
                schemas.__name__ and not name.endswith("In")):
            out.append(obj)
    return out


def field_paths(model: type[BaseModel], prefix: str = "") -> list[str]:
    """Every field of a model and of the models inside it, as dotted paths."""
    paths = []
    for name, info in model.model_fields.items():
        path = f"{prefix}{name}"
        paths.append(path)
        for inner in nested_models(info.annotation):
            paths += field_paths(inner, f"{path}.")
    return paths


def nested_models(annotation) -> list[type[BaseModel]]:
    if isinstance(annotation, type) and issubclass(annotation, BaseModel):
        return [annotation]
    return [m for arg in typing.get_args(annotation) for m in nested_models(arg)]


@pytest.mark.parametrize("model", response_models(), ids=lambda m: m.__name__)
def test_no_response_model_carries_a_forbidden_field(model):
    leaves = {p.rsplit(".", 1)[-1] for p in field_paths(model)}
    assert not leaves & NEVER, f"{model.__name__} has {leaves & NEVER}"


def test_the_giver_view_holds_only_the_persona_type_and_lofis_notes():
    leaves = {p.rsplit(".", 1)[-1] for p in field_paths(schemas.RecipientOut)}
    assert not leaves & NOT_FOR_GIVERS
    assert set(schemas.PersonaFace.model_fields) == {"type", "persona_name", "image_url"}


def test_other_members_are_only_name_ref_and_flags():
    assert set(schemas.MemberSummary.model_fields) == {
        "ref", "first_name", "is_me", "is_organizer", "voted", "quiz_started", "quiz_done",
        "in_draw"}
    assert set(schemas.PileTicket.model_fields) == {"index", "taken"}


def test_private_fields_of_the_exchange_view_sit_under_me():
    for path in field_paths(schemas.ExchangeOut):
        leaf = path.rsplit(".", 1)[-1]
        if leaf in OWN_ONLY:
            assert path.startswith(("me.", "tiers.")), path


# ── End to end ──────────────────────────────────────────────────────────────

PEOPLE = {"uid-lily-7k": "Lily", "uid-mia-3q": "Mia", "uid-noah-9z": "Noah", "uid-ava-5w": "Ava"}
TICKS = {"uid-lily-7k": ("chill", "spicy", "wild"), "uid-mia-3q": ("chill", "spicy"),
         "uid-noah-9z": ("chill", "spicy", "wild"), "uid-ava-5w": ("spicy", "chill")}


def headers(uid: str) -> dict:
    return user_headers(uid, PEOPLE[uid], f"{PEOPLE[uid].lower()}.secret@example.com")


def walk(value, path=""):
    yield path, value
    if isinstance(value, dict):
        for k, v in value.items():
            yield from walk(v, f"{path}.{k}" if path else k)
    elif isinstance(value, list):
        for v in value:
            yield from walk(v, path)


def test_four_people_see_only_what_is_theirs(client, store):
    seen: dict[str, list] = {uid: [] for uid in PEOPLE}

    def call(uid, method, path, **kw):
        answer = client.request(method, path, headers=headers(uid), **kw)
        assert answer.status_code == 200, answer.text
        seen[uid].append(answer.json())
        return answer.json()

    lily, *others = PEOPLE
    ex_id = create(client, lily)
    for uid in others:
        call(uid, "POST", f"/api/exchanges/{ex_id}/join")
    for uid in PEOPLE:
        seen[uid].append(vote(client, ex_id, uid, *TICKS[uid]))
        finish_quiz(store, ex_id, uid)
    call("uid-mia-3q", "PUT", f"/api/exchanges/{ex_id}/personal-date",
         json={"personal_date": "2026-11-15"})
    call(lily, "POST", f"/api/exchanges/{ex_id}/draw")
    for i, uid in enumerate(PEOPLE):
        call(uid, "POST", f"/api/exchanges/{ex_id}/pile/{i}")
    for uid in PEOPLE:
        for path in (f"/api/exchanges/{ex_id}", f"/api/exchanges/{ex_id}/pile",
                     f"/api/exchanges/{ex_id}/recipient", "/api/me/exchanges"):
            call(uid, "GET", path)
    public = client.get(f"/api/exchanges/{ex_id}/preview").json()

    members = {m.uid: m for m in store.list_members(ex_id)}
    for viewer, answers in seen.items():
        me = members[viewer]
        text = json.dumps(answers)
        assert "raw answer of" not in text                      # rule 4: never, to anyone
        for other in PEOPLE:
            if other == viewer:
                continue
            assert other not in text                            # no one else's uid
            assert f"{PEOPLE[other].lower()}.secret@" not in text   # rule 5
            assert f"card-{other}" not in text                  # no one else's card
            assert f"personal line of {other}" not in text
        for path, value in walk(answers):
            leaf = path.rsplit(".", 1)[-1]
            if leaf == "vote" and value is not None:            # rule 1: only my own vote
                assert path == "me.vote"
                assert {k for k, v in value.items() if v} == set(TICKS[viewer])
            if leaf in ("ticket", "mine") and value is not None:    # rule 2: only my ticket
                assert value == me.ticket.model_dump()
        recipient = answers[-2]
        assert recipient["name"] is None                        # rule 3: no name yet
        assert recipient["amount"] == me.amount
        assert recipient["due_date"] == ("2026-11-15" if me.recipient_uid == "uid-mia-3q"
                                         else "2026-11-20")
    public_text = json.dumps(public)
    assert "secret@" not in public_text and not any(uid in public_text for uid in PEOPLE)


def test_the_organizer_sees_no_more_than_anyone_else(client, store):
    ex_id = create(client, "uid-lily-7k")
    for uid in ("uid-mia-3q", "uid-noah-9z"):
        join(client, ex_id, uid)
        vote(client, ex_id, uid, "wild")
    org = client.get(f"/api/exchanges/{ex_id}", headers=headers("uid-lily-7k")).json()
    mia = client.get(f"/api/exchanges/{ex_id}", headers=headers("uid-mia-3q")).json()
    assert set(org) == set(mia)
    assert [set(m) for m in org["members"]] == [set(m) for m in mia["members"]]
    assert org["me"]["vote"] is None and '"wild": true' not in json.dumps(org)


def test_nobody_sees_another_persona_before_the_draw(client, store):
    """The campfire shows everyone's real Gift Personality only at the draw, all at once."""
    personas = {"uid-lily-7k": "black_cat", "uid-mia-3q": "gym_rat", "uid-noah-9z": "snack_goblin"}
    lily, *others = personas
    ex_id = create(client, lily)
    for uid in others:
        join(client, ex_id, uid)
    for uid, persona in personas.items():
        vote(client, ex_id, uid, "chill")
        finish_quiz(store, ex_id, uid, persona)
    for uid in personas:
        view = client.get(f"/api/exchanges/{ex_id}", headers=headers(uid)).json()
        shared = json.dumps({key: value for key, value in view.items() if key != "me"})
        assert not any(persona in shared for other, persona in personas.items() if other != uid)
