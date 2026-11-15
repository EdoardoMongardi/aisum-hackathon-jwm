"""Email through the team's Gmail account (N2). Needs GMAIL_USER and GMAIL_APP_PASSWORD
(a Google app password, not the account password). Gmail allows about 500 emails a day."""
from __future__ import annotations

import html as html_lib
import smtplib
import ssl
from dataclasses import dataclass
from email.message import EmailMessage
from email.utils import formataddr

import certifi

from .. import config

FOOTER = ("You get this because you joined a gift exchange on Corgift. To have your data "
          "deleted, reply to this email.")
SPOILER = "Spoiler space below. Scroll down only on your gift day."
# The same words for someone who uses Corgift in Chinese (MemberDoc.lang).
FOOTER_ZH = "你收到这封邮件，是因为你在 Corgift 上加入了一个礼物交换。想删除你的数据，直接回复这封邮件就好。"
SPOILER_ZH = "下面是防剧透空白。送礼日当天再往下滑哦。"


@dataclass(frozen=True)
class Mail:
    key: str          # the outbox key: one email per key, ever
    to: str
    kind: str         # "name", "gift", "sealed" or "budget" (A12's kinds, plus D11's budget mail)
    subject: str      # never a name or an amount (lock screens show subjects)
    text: str
    html: str


def is_configured() -> bool:
    return bool(getattr(config, "GMAIL_USER", "") and getattr(config, "GMAIL_APP_PASSWORD", ""))


def render(lines: list[str], link: str | None = None, link_label: str | None = None,
           sealed: list[str] | None = None, lang: str = "en") -> tuple[str, str]:
    """Plain text and simple HTML for the same message, with the footer in `lang` ("en" or
    "zh"). Every value is escaped in the HTML."""
    zh = lang == "zh"
    esc = html_lib.escape
    footer, spoiler = (FOOTER_ZH, SPOILER_ZH) if zh else (FOOTER, SPOILER)
    link_label = link_label or ("打开 Corgift" if zh else "Open Corgift")
    text = list(lines)
    body = [f'<p style="margin:0 0 14px">{esc(line)}</p>' for line in lines]
    if link:
        text += ["", f"{link_label}{'：' if zh else ': '}{link}"]
        body.append(f'<p style="margin:20px 0"><a href="{esc(link, quote=True)}" '
                    'style="background:#B4541A;color:#FFFFFF;padding:12px 20px;border-radius:999px;'
                    f'text-decoration:none;font-weight:600">{esc(link_label)}</a></p>')
    if sealed:
        text += ["", spoiler] + [""] * 30 + sealed
        body.append(f'<p style="margin:0 0 1400px">{esc(spoiler)}</p>')
        body += [f'<p style="margin:0 0 14px"><strong>{esc(line)}</strong></p>' for line in sealed]
    text += ["", "-- Lofi 🐾", footer]
    body.append(f'<p style="margin:28px 0 0;color:#7A6555;font-size:13px">{esc(footer)}</p>')
    html_tag = '<html lang="zh-Hans">' if zh else "<html>"
    page = ('<!doctype html>' + html_tag + '<body style="margin:0;padding:24px;background:#FFF8EE;'
            'color:#3B2A20;font:16px/1.5 -apple-system,Segoe UI,Roboto,Arial,sans-serif">'
            + "".join(body) + "</body></html>")
    return "\n".join(text), page


def build_message(mail: Mail) -> EmailMessage:
    msg = EmailMessage()
    msg["From"] = formataddr(("Lofi from Corgift", config.GMAIL_USER))
    msg["To"] = mail.to
    msg["Subject"] = mail.subject
    msg.set_content(mail.text)
    msg.add_alternative(mail.html, subtype="html")
    return msg


class DeliveryUncertain(RuntimeError):
    """SMTP disconnected during submission; delivery may already have happened."""


class GmailSender:
    """One SMTP connection for a whole tick, opened only when the first email goes out."""

    def __init__(self) -> None:
        self._smtp: smtplib.SMTP_SSL | None = None

    def __enter__(self) -> "GmailSender":
        return self

    def __exit__(self, *exc) -> None:
        if self._smtp is not None:
            try:
                self._smtp.quit()
            except (smtplib.SMTPException, OSError):
                pass
            self._smtp = None

    def _connect(self) -> smtplib.SMTP_SSL:
        context = ssl.create_default_context(cafile=certifi.where())
        smtp = smtplib.SMTP_SSL("smtp.gmail.com", 465, context=context, timeout=10)
        try:
            smtp.login(config.GMAIL_USER, config.GMAIL_APP_PASSWORD)
        except Exception:
            try:
                smtp.close()
            except (smtplib.SMTPException, OSError):
                pass
            raise
        return smtp

    def send(self, mail: Mail) -> None:
        if not is_configured():
            raise RuntimeError("Email is not set up (GMAIL_USER, GMAIL_APP_PASSWORD).")
        message = build_message(mail)
        if self._smtp is None:
            self._smtp = self._connect()
        try:
            self._smtp.send_message(message)
        except (smtplib.SMTPServerDisconnected, OSError) as error:
            try:
                self._smtp.close()
            except (smtplib.SMTPException, OSError):
                pass
            self._smtp = None
            raise DeliveryUncertain("SMTP submission interrupted; manual review required") from error
