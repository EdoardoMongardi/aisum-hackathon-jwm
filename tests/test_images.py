"""The card images: one per Gift Personality type, small enough for a fast first load (A5).
And the link-preview pictures and icons (scripts/make_link_previews.py draws them)."""
import json
from datetime import date, datetime, timezone
from pathlib import Path

from src.catalog import PERSONAS
from src.models import CardDoc, ExchangeDoc
from src.routes import cards

ROOT = Path(__file__).resolve().parents[1]
IMG = ROOT / "static" / "img"
MAX_BYTES = 200 * 1024
NOW = datetime(2026, 11, 8, tzinfo=timezone.utc)


def _is_webp(path: Path) -> bool:
    head = path.read_bytes()[:12]
    return head[:4] == b"RIFF" and head[8:12] == b"WEBP"


def _is_jpeg(path: Path) -> bool:
    return path.read_bytes()[:3] == b"\xff\xd8\xff"


def test_every_persona_has_a_small_webp_and_a_jpeg_for_link_previews():
    missing, too_big, wrong_format = [], [], []
    for persona in PERSONAS:
        for ext, check in ((".webp", _is_webp), (".jpg", _is_jpeg)):
            path = IMG / "personas" / f"{persona.key}{ext}"
            if not path.exists():
                missing.append(path.name)
            elif path.stat().st_size > MAX_BYTES:
                too_big.append(path.name)
            elif not check(path):
                wrong_format.append(path.name)
    assert not missing, f"Missing card images: {missing}"
    assert not too_big, f"Over 200 KB: {too_big}"
    assert not wrong_format, f"Not the format their name says: {wrong_format}"


def test_lofi_images_exist_and_are_small():
    for name in ("lofi-happy.webp", "lofi-happy.jpg", "lofi-sticker.webp"):
        path = IMG / name
        assert path.exists(), f"Missing {name}"
        assert path.stat().st_size <= MAX_BYTES, f"{name} is over 200 KB"


# --- link previews -----------------------------------------------------------------------

def _jpeg_size(path: Path) -> tuple[int, int]:
    """(width, height) from the JPEG's frame header."""
    data, i = path.read_bytes(), 2
    while i + 9 < len(data) and data[i] == 0xFF:
        marker, length = data[i + 1], int.from_bytes(data[i + 2:i + 4], "big")
        if marker in (0xC0, 0xC1, 0xC2):
            return int.from_bytes(data[i + 7:i + 9], "big"), int.from_bytes(data[i + 5:i + 7], "big")
        i += 2 + length
    raise AssertionError(f"{path.name}: no JPEG frame header")


def _png_size(path: Path) -> tuple[int, int]:
    data = path.read_bytes()
    assert data[:8] == b"\x89PNG\r\n\x1a\n", f"{path.name} is not a PNG"
    return int.from_bytes(data[16:20], "big"), int.from_bytes(data[20:24], "big")


def _preview_pictures() -> set[str]:
    """Every picture a link preview can point at, in both languages."""
    invite = ExchangeDoc(id="mnpqrstuvw", name="Swap", occasion="custom", gift_day=date(2026, 11, 26),
                         timezone="UTC", style="in_person", budget_mode="lucky", floor=20,
                         organizer_uid="u", organizer_first_name="Mia", created_at=NOW)
    out = set()
    for lang in ("en", "zh"):
        out |= {cards.app_preview(lang).image, cards.invite_preview(invite, lang).image}
        for persona in PERSONAS:
            card = CardDoc(card_id="abcdefghjk", type=persona.key, personal_line="", created_at=NOW)
            out.add(cards.card_preview(card, lang).image)
    return out


def test_every_link_preview_picture_is_a_small_1200_by_630_jpeg():
    pictures = _preview_pictures()
    assert len(pictures) == 2 * (2 + len(PERSONAS))      # app, invite and each card, in en and zh
    for url in pictures:
        path = ROOT / url.lstrip("/")
        assert path.exists(), f"Missing {url}: run scripts/make_link_previews.py"
        assert _is_jpeg(path), f"{path.name} is not a JPEG"
        assert _jpeg_size(path) == (1200, 630), f"{path.name} is not 1200 x 630"
        assert path.stat().st_size <= cards.OG_MAX_BYTES, f"{path.name} is over 120 KB"


def test_preview_pictures_stay_light_and_none_are_left_over():
    jpegs = list((IMG / "og").glob("*.jpg"))
    assert {f"/static/img/og/{p.name}" for p in jpegs} == _preview_pictures(), \
        "static/img/og should hold exactly the pictures previews use"
    assert sum(p.stat().st_size for p in jpegs) <= 3 * 1024 * 1024, "the preview pictures are over 3 MB"


def test_icons_and_manifest():
    icons = IMG / "icons"
    for name, size in (("icon-32.png", 32), ("apple-touch-icon.png", 180), ("icon-192.png", 192),
                       ("icon-512.png", 512)):
        assert _png_size(icons / name) == (size, size), name
        assert (icons / name).stat().st_size <= 64 * 1024, f"{name} is over 64 KB"
    svg = (icons / "favicon.svg").read_text(encoding="utf-8")
    assert svg.startswith("<svg") and 'viewBox="0 0 64 64"' in svg and "<script" not in svg
    manifest = json.loads((icons / "site.webmanifest").read_text(encoding="utf-8"))
    assert manifest["name"] == "Corgift" and manifest["start_url"] == "/"
    for icon in manifest["icons"]:
        width, _ = icon["sizes"].split("x")
        assert _png_size(ROOT / icon["src"].lstrip("/")) == (int(width), int(width))


def test_pages_link_the_icons():
    links = ('<link rel="icon" href="/static/img/icons/icon-32.png" sizes="32x32" type="image/png">',
             '<link rel="icon" href="/static/img/icons/favicon.svg" type="image/svg+xml">',
             '<link rel="apple-touch-icon" href="/static/img/icons/apple-touch-icon.png">')
    index = (ROOT / "static" / "index.html").read_text(encoding="utf-8")
    for link in links:
        assert link in index and link in cards.NOT_FOUND_PAGE
    assert '<link rel="manifest" href="/static/img/icons/site.webmanifest">' in index
