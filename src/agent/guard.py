"""A per-instance "already running" mark, so a double tap doesn't run the same work twice.

Marks expire after `ttl_s`, so a stream the phone dropped can't block that person forever.
"""
from __future__ import annotations

import asyncio
import time


class Busy:
    def __init__(self, ttl_s: float = 90.0):
        self._started: dict[tuple, float] = {}
        self._ttl_s = ttl_s

    def running(self, key: tuple) -> bool:
        started = self._started.get(key)
        return started is not None and time.monotonic() - started < self._ttl_s

    def try_start(self, key: tuple) -> bool:
        """Mark `key` as running. False when it already runs."""
        if self.running(key):
            return False
        self._started[key] = time.monotonic()
        return True

    def done(self, key: tuple) -> None:
        self._started.pop(key, None)

    async def wait(self, key: tuple, timeout_s: float = 30.0) -> None:
        """Wait until `key` stops running, or the timeout passes."""
        deadline = time.monotonic() + timeout_s
        while self.running(key) and time.monotonic() < deadline:
            await asyncio.sleep(0.2)
