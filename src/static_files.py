"""Static files that never go stale after a deploy.

The build stamps every file 1980-01-01, so the usual date-and-size checks never change
between deploys: browsers kept old scripts for years, and a same-size edit was answered
"not modified". Here each file's fingerprint (ETag) comes from its content, its date is
when this server started, and each kind of file gets its own cache rule:
- scripts, styles and pages: the browser checks for a new version every time
  (a quick "not modified" when nothing changed);
- pictures and fonts: kept for an hour, then checked the same way.
"""
from __future__ import annotations

import hashlib
import os
import time
from email.utils import formatdate
from functools import lru_cache
from pathlib import Path

from fastapi.staticfiles import StaticFiles
from starlette.datastructures import Headers
from starlette.responses import FileResponse, Response
from starlette.staticfiles import NotModifiedResponse
from starlette.types import Scope

ALWAYS_CHECK = "no-cache"
KEEP_AN_HOUR = "public, max-age=3600"
MEDIA = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".ico", ".woff2", ".woff"}
STARTED = formatdate(time.time(), usegmt=True)


@lru_cache(maxsize=1024)
def fingerprint(path: str, size: int, mtime_ns: int) -> str:
    """The file's ETag. Files don't change while a server runs; size and time only key the cache."""
    return '"' + hashlib.sha256(Path(path).read_bytes()).hexdigest()[:32] + '"'


def cache_rule(path: str) -> str:
    return KEEP_AN_HOUR if Path(path).suffix.lower() in MEDIA else ALWAYS_CHECK


class FreshStaticFiles(StaticFiles):
    def file_response(self, full_path: str | os.PathLike[str], stat_result: os.stat_result,
                      scope: Scope, status_code: int = 200) -> Response:
        headers = {"etag": fingerprint(str(full_path), stat_result.st_size, stat_result.st_mtime_ns),
                   "last-modified": STARTED, "cache-control": cache_rule(str(full_path))}
        response = FileResponse(full_path, status_code=status_code, stat_result=stat_result, headers=headers)
        if self.is_not_modified(response.headers, Headers(scope=scope)):
            return NotModifiedResponse(response.headers)
        return response
