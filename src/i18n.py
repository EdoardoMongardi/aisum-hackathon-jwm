"""The language someone uses Corgift in: English (the default) or Simplified Chinese.

The page sends `X-Lang: en` or `X-Lang: zh` with every API call (static/js/api.js). A missing
or unknown value means English. What Lofi writes for people follows it; values code relies on
stay English: search queries (AISUM's catalog is English), persona keys, traits, the avoid
list used to filter products, and quiz answer values. Words follow the team's i18n glossary.
"""
from __future__ import annotations

import re
from datetime import date
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from fastapi import Request

from .models import Lang

EN: Lang = "en"
ZH: Lang = "zh"

# The one line Lofi's prompts gain in Chinese, so they stay lean.
ZH_STYLE = "warm, natural Simplified Chinese (use 你; light and playful, never cringe)"

_WEEKDAYS_ZH = ("周一", "周二", "周三", "周四", "周五", "周六", "周日")
CJK = re.compile(r"[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]")   # one Chinese character


def parse_lang(value: object) -> Lang:
    """"zh" (also zh-CN, zh_Hans and the like) is Chinese; anything else is English."""
    if not isinstance(value, str):
        return EN
    code = value.strip().lower().replace("_", "-")
    return ZH if code == "zh" or code.startswith("zh-") else EN


def get_lang(request: Request) -> Lang:
    """The caller's language from X-Lang. Works as Depends(get_lang) or called directly."""
    return parse_lang(request.headers.get("x-lang"))


def remember(member, lang: Lang):
    """Store the language on a member document, so their emails follow their last use."""
    member.lang = lang
    return member


def with_lang(url: str, lang: Lang) -> str:
    """A link that opens in Chinese for a Chinese reader (?lang=zh). English links are unchanged."""
    if lang != ZH:
        return url
    parts = urlsplit(url)
    query = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True) if k != "lang"]
    return urlunsplit(parts._replace(query=urlencode([*query, ("lang", ZH)])))


def fmt_day(day: date, lang: Lang = EN) -> str:
    """"Thu, Nov 26" or "11月26日 周四"."""
    if lang == ZH:
        return f"{day.month}月{day.day}日 {_WEEKDAYS_ZH[day.weekday()]}"
    return f"{day:%a}, {day:%b} {day.day}"


def has_cjk(text) -> bool:
    return isinstance(text, str) and CJK.search(text) is not None


def words(text: str) -> int:
    """A word count for length limits that also works for Chinese, which has no spaces:
    the spaced words, plus one word for every two Chinese characters. English counts as before."""
    return len(text.split()) + len(CJK.findall(text)) // 2


def cjk_runs(text: str) -> list[str]:
    """The unbroken stretches of Chinese characters in `text`."""
    return re.findall(CJK.pattern + "+", text)
