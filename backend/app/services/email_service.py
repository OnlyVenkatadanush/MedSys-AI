"""Outbound email through the Gmail API (Google Cloud).

Uses the OAuth2 refresh-token flow over plain HTTPS (httpx), so no extra SDK is
needed. `send_email` never raises: it returns a status string so a mail problem
can never break the request that triggered it.
"""

import base64
import html
import re
from email.message import EmailMessage
from email.utils import formataddr
from typing import Optional

import httpx

from app.config import settings

TOKEN_URL = "https://oauth2.googleapis.com/token"
SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send"

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def is_configured() -> bool:
    return all([settings.gmail_client_id, settings.gmail_client_secret, settings.gmail_refresh_token, settings.gmail_sender])


def _clean(value: Optional[str]) -> str:
    """Single-line header-safe text."""
    return re.sub(r"[\r\n]+", " ", value or "").strip()


def _build_message(to: str, subject: str, text: str, html_body: str, reply_to: Optional[str], from_name: Optional[str] = None) -> str:
    msg = EmailMessage()
    msg["To"] = to
    msg["From"] = formataddr((_clean(from_name) or _clean(settings.gmail_sender_name), settings.gmail_sender))
    msg["Subject"] = _clean(subject)
    if reply_to and _EMAIL_RE.match(reply_to):
        msg["Reply-To"] = reply_to
    msg.set_content(text)
    msg.add_alternative(html_body, subtype="html")
    return base64.urlsafe_b64encode(msg.as_bytes()).decode()


async def send_email(
    to: str, subject: str, text: str, html_body: str, reply_to: Optional[str] = None, from_name: Optional[str] = None
) -> str:
    """Returns: sent | not_configured | skipped | failed:<reason>."""
    if not is_configured():
        return "not_configured"
    if not _EMAIL_RE.match(to or "") or to.lower().endswith((".demo", ".test", ".invalid", ".local")):
        return "skipped"  # demo/placeholder addresses would only bounce
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            tok = await client.post(
                TOKEN_URL,
                data={
                    "client_id": settings.gmail_client_id,
                    "client_secret": settings.gmail_client_secret,
                    "refresh_token": settings.gmail_refresh_token,
                    "grant_type": "refresh_token",
                },
            )
            if tok.status_code != 200:
                return f"failed:google auth {tok.status_code} {tok.json().get('error', '')}".strip()
            access = tok.json()["access_token"]
            res = await client.post(
                SEND_URL,
                headers={"Authorization": f"Bearer {access}"},
                json={"raw": _build_message(to, subject, text, html_body, reply_to, from_name)},
            )
            if res.status_code not in (200, 202):
                return f"failed:gmail {res.status_code}"
        return "sent"
    except Exception as exc:  # network, JSON, etc.
        return f"failed:{type(exc).__name__}"


async def send_appointment_request_email(
    *,
    doctor_email: str,
    doctor_name: str,
    patient_name: str,
    patient_email: Optional[str],
    when: str,
    reason: str,
    notes: str,
) -> str:
    e = html.escape
    link = f"{settings.app_base_url.rstrip('/')}/doctor/appointments"
    subject = f"Appointment request from {_clean(patient_name)} — {_clean(when)}"
    text = (
        f"Hello {doctor_name},\n\n"
        f"{patient_name} has requested an appointment with you on MedSys AI.\n\n"
        f"When:   {when}\nReason: {reason}\n"
        + (f"Notes:  {notes}\n" if notes else "")
        + f"\nReview and confirm or decline the request: {link}\n"
        + (f"You can also reply to this email to reach the patient ({patient_email}).\n" if patient_email else "")
        + "\n— MedSys AI"
    )
    rows = [("When", when), ("Reason", reason)] + ([("Notes", notes)] if notes else [])
    table = "".join(
        f'<tr><td style="padding:6px 14px 6px 0;color:#64748b">{e(k)}</td><td style="padding:6px 0;color:#0f172a"><b>{e(v)}</b></td></tr>'
        for k, v in rows
    )
    body = f"""<div style="font-family:Segoe UI,Arial,sans-serif;max-width:520px">
  <p>Hello {e(doctor_name)},</p>
  <p><b>{e(patient_name)}</b> has requested an appointment with you on MedSys AI.</p>
  <table style="border-collapse:collapse">{table}</table>
  <p style="margin:22px 0"><a href="{e(link)}" style="background:#0ea5a4;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Review request</a></p>
  <p style="color:#64748b;font-size:12px">Reply to this email to reach the patient. — MedSys AI</p>
</div>"""
    # Shown to the doctor as "Ravi Kumar via MedSys AI"; replies go to the patient.
    safe_name = re.sub(r'[<>"@:;,\\]', "", _clean(patient_name)).strip() or "A patient"
    from_name = f"{safe_name} via {_clean(settings.gmail_sender_name)}"
    return await send_email(doctor_email, subject, text, body, reply_to=patient_email, from_name=from_name)
