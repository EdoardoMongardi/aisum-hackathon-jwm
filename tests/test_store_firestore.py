"""FirestoreStore without a database: busy transactions are tried again, the runtime
switches always include budget_low, and a sign-in is noted once. (Draw-night races were
checked on the Firestore emulator.)
"""
from datetime import datetime, timedelta, timezone

import pytest
from google.api_core.exceptions import Aborted, AlreadyExists

from src.errors import TicketTaken
from src.store import firestore as firestore_store
from src.store.firestore import BUSY_FIRST_WAIT_S, BUSY_TRIES, FirestoreStore


@pytest.fixture(autouse=True)
def waits(monkeypatch) -> list[float]:
    """Record the waits instead of sleeping."""
    seen: list[float] = []
    monkeypatch.setattr(firestore_store.time, "sleep", seen.append)
    return seen


def gave_up() -> ValueError:
    """What Firestore raises once a transaction ran out of its own tries."""
    try:
        raise ValueError("Failed to commit transaction in 5 attempts.") from Aborted("contention")
    except ValueError as wrapped:
        return wrapped


class Database:
    def transaction(self):
        return "transaction"


def flaky(errors: list[Exception]):
    """A transaction that fails with each error in turn, then saves."""
    calls = []

    def run(transaction):
        calls.append(transaction)
        if len(calls) <= len(errors):
            raise errors[len(calls) - 1]
        return "saved"
    return run, calls


def test_a_busy_transaction_is_tried_again_after_a_short_wait(waits):
    run, calls = flaky([Aborted("contention"), gave_up()])
    assert FirestoreStore(client=Database())._transact(run) == "saved"
    assert calls == ["transaction"] * 3                 # a fresh transaction each time
    assert len(waits) == 2
    assert 0 <= waits[0] <= BUSY_FIRST_WAIT_S and 0 <= waits[1] <= 2 * BUSY_FIRST_WAIT_S


def test_it_gives_up_after_its_tries():
    run, calls = flaky([Aborted("contention")] * BUSY_TRIES)
    with pytest.raises(Aborted):                        # main.py answers it with 503 BUSY
        FirestoreStore(client=Database())._transact(run)
    assert len(calls) == BUSY_TRIES


@pytest.mark.parametrize("error", [TicketTaken("Someone just took that ticket."),
                                   ValueError("a bug, not contention")])
def test_other_errors_come_out_at_once(error, waits):
    run, calls = flaky([error])
    with pytest.raises(type(error)):
        FirestoreStore(client=Database())._transact(run)
    assert len(calls) == 1 and waits == []


class RuntimeDocument:
    def __init__(self, data: dict | None):
        self.data = data
        self.exists = data is not None

    def get(self):
        return self

    def to_dict(self):
        return self.data


class RuntimeDatabase:
    def __init__(self, data: dict | None):
        self.document_ = RuntimeDocument(data)

    def collection(self, name):
        assert name == "config"
        return self

    def document(self, key):
        assert key == "runtime"
        return self.document_


def test_the_runtime_switches_always_include_budget_low():
    tick = {"mail_day": "2026-11-20", "mail_count": 3}
    assert FirestoreStore(client=RuntimeDatabase(None)).get_runtime() == {"budget_low": False}
    assert FirestoreStore(client=RuntimeDatabase(tick)).get_runtime() == {"budget_low": False,
                                                                           **tick}
    assert FirestoreStore(client=RuntimeDatabase({"budget_low": True})).get_runtime() == {
        "budget_low": True}


class SignInDatabase:
    """The sign_ins collection, keeping documents the way Firestore's create() does: a second
    create() of the same document fails with AlreadyExists."""

    def __init__(self):
        self.saved: dict[str, dict] = {}

    def collection(self, name):
        assert name == "sign_ins"
        return self

    def document(self, key):
        saved = self.saved

        class Document:
            def create(self, data):
                if key in saved:
                    raise AlreadyExists("Document already exists")
                saved[key] = data
        return Document()

    def stream(self):
        return [RuntimeDocument(data) for data in self.saved.values()]


def test_a_sign_in_is_noted_once_and_read_back():
    database = SignInDatabase()
    store = FirestoreStore(client=database)
    first = datetime(2026, 11, 16, 4, 34, tzinfo=timezone.utc)
    store.note_sign_in("dee", "Dee@Example.com", first)
    store.note_sign_in("dee", "other@example.com", first + timedelta(days=1))  # noted already
    assert list(database.saved) == ["dee"]
    [dee] = store.list_sign_ins()
    assert (dee.uid, dee.email, dee.first_seen) == ("dee", "dee@example.com", first)
