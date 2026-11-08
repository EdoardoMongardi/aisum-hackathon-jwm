"""Call the team's tick once, without printing secrets or raw server responses."""
from __future__ import annotations

import json
import math
import os
import sys
from http.client import HTTPException
from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

APP_URL = "https://app-506494140320.us-central1.run.app"


class NoRedirects(HTTPRedirectHandler):
    """A redirect must never forward the tick credential to another endpoint."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def summary(value):
    if not isinstance(value, dict):
        raise ValueError("Invalid tick response")
    result = {}
    for key in ("sent", "failed"):
        number = value.get(key)
        if type(number) is not int or number < 0:
            raise ValueError("Invalid tick counts")
        result[key] = number
    for key in ("capped", "email"):
        if type(value.get(key)) is not bool:
            raise ValueError("Invalid tick flags")
        result[key] = value[key]
    spend = value.get("spend")
    if not isinstance(spend, dict) or type(spend.get("checked")) is not bool:
        raise ValueError("Invalid spend response")
    result["spend"] = {"checked": spend["checked"]}
    percent = spend.get("percent")
    if percent is not None:
        if type(percent) not in (int, float) or not math.isfinite(percent) or percent < 0:
            raise ValueError("Invalid spend percentage")
        result["spend"]["percent"] = percent
    return result


def main(environ=None, opener=None):
    settings = os.environ if environ is None else environ
    url = settings.get("APP_URL", "").rstrip("/")
    secret = settings.get("TICK_SECRET", "")
    if url != APP_URL or not secret or "\n" in secret or "\r" in secret:
        print("Tick configuration missing or invalid: APP_URL / TICK_SECRET.", file=sys.stderr)
        return 1
    request = Request(url + "/internal/tick", data=b"", method="POST",
                      headers={"X-Tick-Secret": secret})
    try:
        client = opener or build_opener(NoRedirects())
        with client.open(request, timeout=240) as response:
            if response.status != 200:
                raise ValueError("Unexpected status")
            body = response.read(65537)
        if len(body) > 65536:
            raise ValueError("Oversized response")
        result = summary(json.loads(body))
    except HTTPError as error:
        print(f"Tick failed: HTTP {error.code}. No automatic retry.", file=sys.stderr)
        return 1
    except (URLError, OSError, HTTPException, ValueError):
        print("Tick failed: transport or response error. Review before retrying.", file=sys.stderr)
        return 1
    print(json.dumps(result, allow_nan=False))
    if not result["email"] or result["failed"] or not result["spend"]["checked"]:
        print("Tick needs attention: email disabled, failed deliveries or budget lookup failed.",
              file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
