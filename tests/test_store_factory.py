import pytest

from src.store import get_store
from src.store.memory import MemoryStore


def test_memory_store_is_the_local_default():
    assert isinstance(get_store("memory"), MemoryStore)


def test_unknown_store_is_refused():
    with pytest.raises(ValueError):
        get_store("postgres")
