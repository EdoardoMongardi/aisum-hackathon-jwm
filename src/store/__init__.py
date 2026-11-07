"""Pick the store: MemoryStore for tests and local runs, FirestoreStore on Cloud Run."""
from __future__ import annotations

from .base import Store


def get_store(kind: str) -> Store:
    """`kind` is the STORE setting: "memory" or "firestore"."""
    if kind == "memory":
        from .memory import MemoryStore
        return MemoryStore()
    if kind == "firestore":
        from .firestore import FirestoreStore   # imported only here: it needs credentials
        return FirestoreStore()
    raise ValueError(f"STORE must be 'memory' or 'firestore', not {kind!r}")
