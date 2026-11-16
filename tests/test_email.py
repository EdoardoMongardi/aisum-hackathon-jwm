"""Email building and sending, with a fake SMTP server (no network)."""
import pytest

from src import config
from src.notify import email


def test_render_escapes_typed_text_in_html_and_keeps_plain_text():
    text, page = email.render(['Your exchange: 4th <a href="x">Floor</a>'],
                              link="https://corgift.test/x/abcdefghjk")
    assert '4th <a href="x">Floor</a>' in text
    assert "https://corgift.test/x/abcdefghjk" in text
    assert "&lt;a href=&quot;x&quot;&gt;" in page
    assert '<a href="x">' not in page


def test_sealed_lines_come_after_spoiler_space():
    text, page = email.render(["Hi Ana,"], sealed=["Your giver was Ben."])
    assert text.index("Spoiler space") < text.index("Your giver was Ben.")
    assert page.index("Spoiler space") < page.index("Your giver was Ben.")


class FakeSMTP:
    instances = []

    def __init__(self, host, port, context=None, timeout=None):
        self.host, self.port, self.sent, self.logins = host, port, [], []
        FakeSMTP.instances.append(self)

    def login(self, user, password):
        self.logins.append(user)

    def send_message(self, msg):
        self.sent.append(msg)

    def quit(self):
        pass


@pytest.fixture
def gmail(monkeypatch):
    FakeSMTP.instances = []
    monkeypatch.setattr(config, "GMAIL_USER", "team@gmail.com", raising=False)
    monkeypatch.setattr(config, "GMAIL_APP_PASSWORD", "app-password", raising=False)
    monkeypatch.setattr(email.smtplib, "SMTP_SSL", FakeSMTP)


def mail(to="ana@example.com"):
    text, page = email.render(["Hello"])
    return email.Mail(key="k1", to=to, kind="gift", subject="Your Corgift reveal is ready 🎁",
                      text=text, html=page)


def test_sender_logs_in_once_and_sends_one_message_per_person(gmail):
    with email.GmailSender() as sender:
        sender.send(mail("ana@example.com"))
        sender.send(mail("ben@example.com"))
    [smtp] = FakeSMTP.instances
    assert (smtp.host, smtp.port) == ("smtp.gmail.com", 465)
    assert smtp.logins == ["team@gmail.com"]
    assert [m["To"] for m in smtp.sent] == ["ana@example.com", "ben@example.com"]
    first = smtp.sent[0]
    assert first["Subject"] == "Your Corgift reveal is ready 🎁"
    assert "team@gmail.com" in first["From"]
    assert {p.get_content_type() for p in first.iter_parts()} == {"text/plain", "text/html"}


def test_sender_does_not_connect_when_nothing_is_sent(gmail):
    with email.GmailSender():
        pass
    assert FakeSMTP.instances == []


def test_not_configured_without_both_settings(monkeypatch):
    monkeypatch.setattr(config, "GMAIL_USER", "team@gmail.com", raising=False)
    monkeypatch.setattr(config, "GMAIL_APP_PASSWORD", "", raising=False)
    assert email.is_configured() is False


def test_disconnect_during_submission_is_not_blindly_retried(gmail, monkeypatch):
    def disconnected(self, msg):
        raise email.smtplib.SMTPServerDisconnected("lost after possible acceptance")

    monkeypatch.setattr(FakeSMTP, "send_message", disconnected)
    monkeypatch.setattr(FakeSMTP, "close", lambda self: None, raising=False)
    with email.GmailSender() as sender:
        with pytest.raises(email.DeliveryUncertain):
            sender.send(mail())
    assert len(FakeSMTP.instances) == 1


def test_failed_login_closes_the_connection(gmail, monkeypatch):
    closed = []

    def rejected(self, user, password):
        raise email.smtplib.SMTPAuthenticationError(535, b"rejected")

    monkeypatch.setattr(FakeSMTP, "login", rejected)
    monkeypatch.setattr(FakeSMTP, "close", lambda self: closed.append(self), raising=False)
    with email.GmailSender() as sender:
        with pytest.raises(email.smtplib.SMTPAuthenticationError):
            sender.send(mail())
    assert closed == FakeSMTP.instances


def test_failed_close_cannot_turn_uncertain_delivery_into_retry(gmail, monkeypatch):
    def disconnected(self, msg):
        raise email.smtplib.SMTPServerDisconnected("lost after possible acceptance")

    def broken_close(self):
        raise OSError("close failed")

    monkeypatch.setattr(FakeSMTP, "send_message", disconnected)
    monkeypatch.setattr(FakeSMTP, "close", broken_close, raising=False)
    with email.GmailSender() as sender:
        with pytest.raises(email.DeliveryUncertain):
            sender.send(mail())
