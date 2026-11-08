"""Store.claim_outbox and release_outbox: each email once, a failed one tried again (P1)."""
from datetime import datetime, timezone

from src.models import OutboxDoc
from src.store.firestore import FirestoreStore
from src.store.memory import MemoryStore

MAIL = OutboxDoc(key="name:ex1:amy", to="amy@example.com", kind="name",
                 sent_at=datetime(2026, 11, 20, 13, 0, tzinfo=timezone.utc))


def test_a_released_claim_can_be_claimed_again():
    store = MemoryStore()
    assert store.claim_outbox(MAIL) is True
    assert store.claim_outbox(MAIL) is False           # never twice
    store.release_outbox(MAIL.key)                     # the send failed
    assert store.claim_outbox(MAIL) is True            # so the next tick tries again
    store.release_outbox("never-claimed")              # nothing to undo: no error


def test_firestore_release_deletes_the_outbox_document():
    deleted = []

    class Document:
        def __init__(self, path):
            self.path = path

        def delete(self):
            deleted.append(self.path)

    class Collection:
        def __init__(self, name):
            self.name = name

        def document(self, key):
            return Document(f"{self.name}/{key}")

    class Database:
        def collection(self, name):
            return Collection(name)

    FirestoreStore(client=Database()).release_outbox(MAIL.key)
    assert deleted == ["outbox/name:ex1:amy"]
