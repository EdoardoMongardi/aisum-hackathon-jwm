"""Stand-ins for the outside world, so tests never sign in for real, never call AISUM and
never spend the LLM budget.

- FakeLLM: returns scripted model replies in order and records every request.
- FakeMCP: answers search_products_by_text from a fixed product list, honoring prices.
- user_headers(): the header that signs a test request in as someone.
"""
from __future__ import annotations

import json
from typing import Any, Callable

TEST_USER_HEADER = "X-Test-User"


def user_headers(uid: str, name: str | None = None, email: str | None = None) -> dict[str, str]:
    """Headers that make a test request come from `uid` (see test_user() below)."""
    name = name or uid.title()
    email = email or f"{uid}@example.com"
    return {TEST_USER_HEADER: f"{uid}|{name}|{email}"}


def reply(content: str | dict | None = None, tool_calls: list[dict] | None = None,
          finish_reason: str | None = None) -> dict:
    """One model reply in the shape llm_client.chat returns (choices[0]).
    A dict `content` is sent as JSON text, the way Lofi asks the model to answer."""
    text = json.dumps(content) if isinstance(content, dict) else content
    message: dict[str, Any] = {"role": "assistant", "content": text}
    if tool_calls:
        message["tool_calls"] = tool_calls
    return {"message": message,
            "finish_reason": finish_reason or ("tool_calls" if tool_calls else "stop")}


class FakeLLM:
    """Scripted replies, in order. Each item is a reply dict or a function of the messages."""

    def __init__(self, replies: list[dict | Callable[[list[dict]], dict]] | None = None):
        self.replies = list(replies or [])
        self.calls: list[dict] = []

    async def chat(self, messages: list[dict], tools: list[dict] | None = None) -> dict:
        self.calls.append({"messages": messages, "tools": tools})
        if not self.replies:
            raise AssertionError("FakeLLM ran out of scripted replies")
        nxt = self.replies.pop(0)
        return nxt(messages) if callable(nxt) else nxt


def product(p_key: str, name: str, price: float | None, domain: str = "home_living") -> dict:
    return {"p_key": p_key, "product_name": name, "brand": None, "product_price": price,
            "img_url": f"https://img.example/{p_key}.jpg",
            "click_url": f"https://shop.example/{p_key}?tag=aff", "score": 0.8,
            "_domain": domain}


class FakeMCP:
    """search_products_by_text over a fixed list: filters by min/max price and domain, like
    AISUM does, and records every call."""

    def __init__(self, products: list[dict], fail_with: Exception | None = None):
        self.products = products
        self.fail_with = fail_with
        self.calls: list[tuple[str, dict]] = []

    async def call(self, name: str, arguments: dict) -> dict:
        self.calls.append((name, arguments))
        if self.fail_with:
            raise self.fail_with
        assert name == "search_products_by_text", f"unexpected tool {name}"
        lo, hi = arguments.get("min_price"), arguments.get("max_price")
        domains = arguments.get("domain")
        domains = [domains] if isinstance(domains, str) else domains
        out = []
        for p in self.products:
            price = p["product_price"]
            if lo is not None and (price is None or price < lo):
                continue
            if hi is not None and (price is None or price > hi):
                continue
            if domains and p["_domain"] not in domains:
                continue
            out.append({k: v for k, v in p.items() if not k.startswith("_")})
        top_k = arguments.get("top_k", 10)
        return {"results": out[:top_k], "applied_filters": {}, "ignored_filters": []}

    call_waiting_once = call
