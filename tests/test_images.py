"""The card images: one per Gift Personality type, small enough for a fast first load (A5)."""
from pathlib import Path

from src.catalog import PERSONAS

IMG = Path(__file__).resolve().parents[1] / "static" / "img"
MAX_BYTES = 200 * 1024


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
