"""Serialize local settings for Cloud Run without evaluating or logging their values."""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import re

REQUIRED_MAIL = ("TICK_SECRET", "GMAIL_USER", "GMAIL_APP_PASSWORD")
APP_URL = "https://app-506494140320.us-central1.run.app"


def read_settings(path: Path) -> dict[str, str]:
    raw = path.read_bytes()
    encoding = "utf-16" if raw.startswith((b"\xff\xfe", b"\xfe\xff")) else "utf-8-sig"
    try:
        text = raw.decode(encoding)
    except UnicodeError:
        raise ValueError("Settings must be UTF-8 or BOM-marked UTF-16") from None
    values = {}
    for number, line in enumerate(text.splitlines(), 1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        key, separator, value = line.partition("=")
        key = key.strip()
        if not separator or not re.fullmatch(r"[A-Z][A-Z0-9_]*", key):
            raise ValueError(f"Invalid setting on line {number}")
        # Match src/config.py: values are stripped, not shell-expanded or unquoted.
        values.setdefault(key, value.strip())
    missing = [key for key in REQUIRED_MAIL if not values.get(key)]
    if missing:
        raise ValueError("Missing required settings: " + ", ".join(missing))
    values.update(STORE="firestore", APP_URL=APP_URL)
    return values


def write_settings(source: Path, destination: Path) -> None:
    payload = json.dumps(read_settings(source), ensure_ascii=True, indent=2) + "\n"
    # JSON is a YAML-compatible mapping; quoting cannot create new settings.
    fd = os.open(destination, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as output:
        output.write(payload)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    try:
        write_settings(args.source, args.destination)
    except (OSError, ValueError) as error:
        # ValueError messages contain names/line numbers only; OS errors expose no values.
        parser.exit(1, f"Deployment settings rejected: {error}\n")


if __name__ == "__main__":
    main()
