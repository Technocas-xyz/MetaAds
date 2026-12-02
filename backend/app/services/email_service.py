"""Outgoing email over SMTP (any provider: Gmail/Workspace app password,
Outlook, SendGrid, Mailgun, Amazon SES...). Configured with SMTP_* env vars."""
import asyncio
import logging
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr, make_msgid, parseaddr

from app.config import settings

logger = logging.getLogger(__name__)


class EmailNotConfigured(RuntimeError):
    pass


def is_configured() -> bool:
    return bool(settings.SMTP_HOST and (settings.SMTP_FROM or settings.SMTP_USERNAME))


def _sender() -> str:
    name, addr = parseaddr(settings.SMTP_FROM or settings.SMTP_USERNAME)
    return formataddr((name or "Decoinks Reports", addr))


def _send_sync(to: list[str], subject: str, html: str, text: str) -> None:
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = _sender()
    msg["To"] = ", ".join(to)
    msg["Message-ID"] = make_msgid(domain=parseaddr(_sender())[1].split("@")[-1] or None)
    msg.set_content(text or "This report is best viewed in an HTML email client.")
    msg.add_alternative(html, subtype="html")

    security = (settings.SMTP_SECURITY or "starttls").lower()
    context = ssl.create_default_context()
    if security == "ssl":
        server = smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=30, context=context)
    else:
        server = smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=30)
    try:
        server.ehlo()
        if security == "starttls":
            server.starttls(context=context)
            server.ehlo()
        if settings.SMTP_USERNAME:
            server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
        server.send_message(msg)
    finally:
        try:
            server.quit()
        except Exception:  # noqa: BLE001 — connection already closed
            pass


async def send_email(to: list[str], subject: str, html: str, text: str = "") -> None:
    """Send one email to all recipients. Raises on failure (message is safe to show)."""
    if not is_configured():
        raise EmailNotConfigured(
            "Email sending isn't set up on the server yet (SMTP_HOST / SMTP_FROM are missing)."
        )
    if not to:
        raise ValueError("No recipients")
    try:
        await asyncio.to_thread(_send_sync, to, subject, html, text)
    except smtplib.SMTPAuthenticationError as exc:
        raise RuntimeError("The email server rejected the SMTP username or password.") from exc
    except smtplib.SMTPRecipientsRefused as exc:
        raise RuntimeError(f"The email server refused these recipients: {', '.join(exc.recipients)}") from exc
    except (smtplib.SMTPException, OSError) as exc:
        logger.warning(f"[email] send failed: {exc}")
        raise RuntimeError(f"Could not send email: {str(exc)[:200]}") from exc
