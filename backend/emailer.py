import logging
import os
from html import escape

import httpx
from fastapi import HTTPException

try:
    from backend.email_guard import _assert_safe_email
except ModuleNotFoundError:
    from email_guard import _assert_safe_email

logger = logging.getLogger(__name__)
EMAIL_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
EMAIL_FROM_NAME = "Portify AI"
EMAIL_REPLY_TO = "patelyahyasadik786@gmail.com"
BILLING_CODES = ("insufficient_credits", "integration_disabled", "daily_limit_reached")


async def send_email(*, to: list[str], subject: str, html: str, idempotency_key: str | None = None) -> str:
    _assert_safe_email(subject, html)
    key = os.environ.get("EMERGENT_EMAIL_KEY")
    if not key:
        raise HTTPException(503, "Email is not configured yet")
    payload = {"to": to, "subject": subject, "html": html, "from_name": EMAIL_FROM_NAME}
    if EMAIL_REPLY_TO:
        payload["contact_email"] = EMAIL_REPLY_TO
    if idempotency_key:
        payload["idempotency_key"] = idempotency_key
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(f"{EMAIL_BASE.rstrip('/')}/api/v1/email/send",
                                 headers={"X-Email-Key": key}, json=payload)
    if resp.status_code == 202:
        return resp.json().get("id", "")
    try:
        err = resp.json()
    except ValueError:
        err = {}
    if err.get("code") in BILLING_CODES:
        logger.warning("Email paused: %s: %s", err.get("code"), err.get("message", ""))
        raise HTTPException(503, "Email is temporarily unavailable")
    if resp.status_code == 422:
        logger.warning("Email rejected: %s", err.get("error") or resp.text[:200])
        raise HTTPException(422, "This email could not be sent")
    if resp.status_code == 429:
        raise HTTPException(429, "Too many emails, try again in a few minutes")
    logger.error("Email send failed: %s %s", resp.status_code, resp.text[:200])
    raise HTTPException(502, "Failed to send email")


def notice_html(name: str, title: str, message: str) -> str:
    return (
        '<table role="presentation" width="100%" style="background:#f5f6fb;padding:24px 0"><tr><td align="center">'
        '<table role="presentation" width="560" style="background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;font-family:Arial,sans-serif;color:#0f172a">'
        '<tr><td style="padding:24px 28px;border-bottom:1px solid #e2e8f0;font-weight:bold;font-size:18px">Portify<span style="color:#4f46e5">AI</span></td></tr>'
        f'<tr><td style="padding:28px"><p style="margin:0 0 12px">Hi {escape(name or "there")},</p>'
        f'<h2 style="margin:0 0 12px;font-size:20px">{escape(title)}</h2>'
        f'<p style="margin:0;line-height:1.6;color:#334155">{escape(message)}</p>'
        '<p style="margin:20px 0 0;line-height:1.6;color:#334155">You can see the details in your Portify AI dashboard.</p></td></tr>'
        '<tr><td style="padding:18px 28px;font-size:12px;color:#64748b;border-top:1px solid #e2e8f0">Sent by Portify AI. '
        'We never ask for your password, UPI PIN or card details by email.</td></tr></table></td></tr></table>'
    )
