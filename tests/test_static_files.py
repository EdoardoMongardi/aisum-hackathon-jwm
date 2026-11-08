"""Static files never go stale after a deploy, though the build dates every file 1980-01-01."""
import hashlib
import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient

from src import static_files
from src.static_files import FreshStaticFiles

ROOT = Path(__file__).resolve().parent.parent
OLD_DATE = "Tue, 01 Jan 1980 00:00:01 GMT"
BUILD_STAMP = 315532801          # 1980-01-01 00:00:01 UTC, the date the build gives every file


def fingerprint_of(path: Path) -> str:
    return '"' + hashlib.sha256(path.read_bytes()).hexdigest()[:32] + '"'


def test_scripts_styles_and_pages_are_checked_every_time(client):
    for path in ("/static/js/app.js", "/static/css/campfire.css", "/static/index.html"):
        answer = client.get(path)
        assert answer.status_code == 200
        assert answer.headers["cache-control"] == "no-cache"
        assert answer.headers["etag"] == fingerprint_of(ROOT / path.lstrip("/"))
        assert answer.headers["last-modified"] != OLD_DATE


def test_pictures_and_fonts_are_kept_an_hour(client):
    for path in ("/static/img/fonts/nunito-latin.woff2", "/static/img/campfire/scene-wave.jpg"):
        assert client.get(path).headers["cache-control"] == "public, max-age=3600"


def test_an_unchanged_file_is_not_sent_again(client):
    etag = client.get("/static/js/app.js").headers["etag"]
    again = client.get("/static/js/app.js", headers={"If-None-Match": etag})
    assert again.status_code == 304
    assert again.headers["etag"] == etag
    assert again.headers["cache-control"] == "no-cache"


def test_a_copy_kept_from_an_older_deploy_is_replaced(client):
    """A browser holding a file from before this fix only knows the 1980 date."""
    assert client.get("/static/js/app.js", headers={"If-Modified-Since": OLD_DATE}).status_code == 200


def test_a_same_size_edit_gets_a_new_fingerprint(tmp_path):
    """Two deploys of a file with the same size and the same 1980 date: the old copy must not match."""
    file = tmp_path / "theme.css"
    app = FastAPI()
    app.mount("/static", FreshStaticFiles(directory=tmp_path), name="static")

    def deploy(text):
        file.write_text(text)
        os.utime(file, (BUILD_STAMP, BUILD_STAMP))
        static_files.fingerprint.cache_clear()       # each deploy starts a new server

    with TestClient(app) as c:
        deploy("a { color: red; }")
        old = c.get("/static/theme.css").headers["etag"]
        deploy("a { color: tan; }")
        answer = c.get("/static/theme.css", headers={"If-None-Match": old})
        assert answer.status_code == 200
        assert answer.text == "a { color: tan; }"
        assert answer.headers["etag"] != old
