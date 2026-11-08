import pytest

from src.agent import favorites
from src.errors import NotFound
from src.models import Product, Round
from tests.fakes import user_headers
from tests.lofi_support import NOW, drawn_exchange


def with_round():
    store = drawn_exchange()
    shown = [Product(p_key=k, name=k, price=50, image_url="https://i", click_url="https://c",
                     reason="r") for k in ("k1", "k2", "k3")]
    store.update_member("ex1", "org", lambda e, m: m.model_copy(
        update={"rounds": [Round(number=1, products=shown, created_at=NOW)]}))
    return store


def test_favorites_save_and_unsave_shown_products_only():
    store = with_round()
    assert favorites.set_favorite(store, "ex1", "org", "k2", True) == ["k2"]
    assert favorites.set_favorite(store, "ex1", "org", "k2", True) == ["k2"]
    assert favorites.set_favorite(store, "ex1", "org", "k1", True) == ["k2", "k1"]
    assert favorites.set_favorite(store, "ex1", "org", "k2", True) == ["k2", "k1"]
    assert favorites.set_favorite(store, "ex1", "org", "k2", False) == ["k1"]
    with pytest.raises(NotFound):
        favorites.set_favorite(store, "ex1", "org", "never-shown", True)
    assert favorites.list_favorites(store, "ex1", "org") == ["k1"]


def test_favorites_routes(app, client):
    app.state.store = with_round()
    org = user_headers("org")
    saved = client.post("/api/exchanges/ex1/favorites", json={"p_key": "k1", "saved": True},
                        headers=org)
    assert saved.json() == ["k1"]
    assert client.get("/api/exchanges/ex1/favorites", headers=org).json() == ["k1"]
    assert client.get("/api/exchanges/ex1/favorites").status_code == 401
    mia = user_headers("mia")
    assert client.get("/api/exchanges/ex1/favorites", headers=mia).json() == []
    assert client.post("/api/exchanges/ex1/favorites", json={"p_key": "k1", "saved": True},
                       headers=mia).status_code == 404
    missing = client.post("/api/exchanges/ex1/favorites", json={"p_key": "zz", "saved": True},
                          headers=org)
    assert missing.status_code == 404 and missing.json()["error"]["code"] == "NOT_FOUND"
