"""One-time helper: get the Gmail API refresh token MedSys uses to send email.

Prereqs (Google Cloud Console): create a project, enable "Gmail API", configure
the OAuth consent screen (add yourself as a test user), then create an OAuth
client of type "Desktop app". Put its id/secret in backend/.env as
GMAIL_CLIENT_ID / GMAIL_CLIENT_SECRET.

Run from backend/:  python scripts/gmail_get_refresh_token.py
Sign in as the mailbox that should SEND the emails, approve, then copy the
printed GMAIL_REFRESH_TOKEN (and GMAIL_SENDER) into backend/.env.
"""
import os
import sys
import threading
import urllib.parse
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer

import httpx

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app.config import settings  # noqa: E402

PORT = 8765
REDIRECT = f"http://localhost:{PORT}/"
SCOPE = "https://www.googleapis.com/auth/gmail.send"

if not (settings.gmail_client_id and settings.gmail_client_secret):
    sys.exit("Set GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET in backend/.env first.")

result: dict = {}


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        result["code"] = (q.get("code") or [None])[0]
        result["error"] = (q.get("error") or [None])[0]
        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.end_headers()
        self.wfile.write(b"MedSys: authorised. You can close this tab and return to the terminal.")
        threading.Thread(target=self.server.shutdown, daemon=True).start()

    def log_message(self, *a):
        pass


url = "https://accounts.google.com/o/oauth2/v2/auth?" + urllib.parse.urlencode({
    "client_id": settings.gmail_client_id, "redirect_uri": REDIRECT, "response_type": "code",
    "scope": SCOPE, "access_type": "offline", "prompt": "consent",
})
print("Opening your browser to authorise sending email…\nIf it doesn't open, visit:\n", url)
webbrowser.open(url)
HTTPServer(("localhost", PORT), Handler).serve_forever()

if not result.get("code"):
    sys.exit(f"Authorisation failed: {result.get('error')}")
r = httpx.post("https://oauth2.googleapis.com/token", data={
    "code": result["code"], "client_id": settings.gmail_client_id, "client_secret": settings.gmail_client_secret,
    "redirect_uri": REDIRECT, "grant_type": "authorization_code",
})
data = r.json()
if "refresh_token" not in data:
    sys.exit(f"No refresh token returned: {data}\nRevoke the app at myaccount.google.com/permissions and run again.")
print("\nAdd this to backend/.env:\n")
print(f"GMAIL_REFRESH_TOKEN={data['refresh_token']}")
print("GMAIL_SENDER=<the Gmail address you just signed in with>")
