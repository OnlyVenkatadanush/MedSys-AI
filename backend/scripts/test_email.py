"""Verifies the Gmail-API appointment email without sending anything real:
Google endpoints are replaced by an in-process mock transport.
Run from backend/:  python scripts/test_email.py"""
import base64, email, email.policy, json, os, sys, uuid
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import httpx
from fastapi.testclient import TestClient
from app.config import settings
from app.db import get_doctor_db, get_patient_db
from app.main import app
from app.services import email_service
from app.services.clerk_auth import AuthenticatedUser, get_current_user

results = []
def check(c, label):
    results.append(bool(c)); print(("  PASS  " if c else "  FAIL  ") + label)

sent, mode = [], {"token": 200, "send": 200}
def handler(req: httpx.Request):
    if "oauth2.googleapis.com" in str(req.url):
        body = dict(x.split("=", 1) for x in req.content.decode().split("&"))
        sent.append(("token", body))
        return httpx.Response(mode["token"], json={"access_token": "tok"} if mode["token"] == 200 else {"error": "invalid_grant"})
    sent.append(("send", req.headers.get("authorization"), json.loads(req.content)))
    return httpx.Response(mode["send"], json={"id": "m1"})
RealClient = httpx.AsyncClient
email_service.httpx.AsyncClient = lambda **kw: RealClient(transport=httpx.MockTransport(handler), **{k: v for k, v in kw.items() if k != "transport"})

def decode(raw):
    return email.message_from_bytes(base64.urlsafe_b64decode(raw), policy=email.policy.default)

import asyncio
run = asyncio.run
TAG = uuid.uuid4().hex[:6]
DOC, PAT = f"doc_em{TAG}", f"pat_em{TAG}"
ddb, pdb = get_doctor_db().doctors, get_patient_db()
try:
    print("\n1. Not configured")
    saved = (settings.gmail_client_id, settings.gmail_client_secret, settings.gmail_refresh_token, settings.gmail_sender)
    settings.gmail_client_id = settings.gmail_client_secret = settings.gmail_refresh_token = settings.gmail_sender = ""
    check(run(email_service.send_email("dr@hospital.org", "s", "t", "<p>t</p>")) == "not_configured", "no credentials -> not_configured, nothing sent")
    check(sent == [], "no network call was made")

    settings.gmail_client_id, settings.gmail_client_secret, settings.gmail_refresh_token, settings.gmail_sender = "cid", "csecret", "rtok", "noreply@medsys.test.example"
    settings.gmail_sender = "medsys.sender@gmail.com"

    print("\n2. Service")
    st = run(email_service.send_appointment_request_email(doctor_email="dr.meera@hospital.org", doctor_name="Dr. Meera",
            patient_name="Ravi <b>Kumar</b>\nBcc: evil@x.io", patient_email="ravi@gmail.com", when="2027-01-10T10:30", reason="Chest tightness", notes="Prefers morning"))
    check(st == "sent", "email sent via Gmail API")
    tok = next(x for x in sent if x[0] == "token")[1]
    check(tok["grant_type"] == "refresh_token" and tok["refresh_token"] == "rtok" and tok["client_id"] == "cid", "OAuth refresh-token exchange used")
    snd = next(x for x in sent if x[0] == "send")
    check(snd[1] == "Bearer tok", "access token sent as Bearer")
    m = decode(snd[2]["raw"])
    check(m["To"] == "dr.meera@hospital.org", "addressed to the doctor")
    check(m["Reply-To"] == "ravi@gmail.com", "Reply-To is the patient")
    check("medsys.sender@gmail.com" in m["From"] and "via MedSys AI" in m["From"] and "Kumar" in m["From"], "From shows the patient's name 'via MedSys AI' (sent from the MedSys mailbox)")
    check(m["Bcc"] is None and "evil@x.io" not in str(m["From"]) and "\n" not in str(m["From"]), "patient name cannot inject headers or addresses into From")
    check("Chest tightness" in m.get_body(("plain",)).get_content() and "Chest tightness" in m.get_body(("html",)).get_content(), "reason in plain and HTML parts")
    check("<b>Kumar</b>" not in m.get_body(("html",)).get_content() and "&lt;b&gt;" in m.get_body(("html",)).get_content(), "patient-supplied HTML is escaped")
    check("Bcc" not in "".join(m.keys()) and "\n" not in m["Subject"], "header injection through patient name is neutralised")
    sent.clear()
    check(run(email_service.send_email("demo-doc@medsys.demo", "s", "t", "<p>t</p>")) == "skipped" and sent == [], "placeholder .demo address is skipped, not sent")
    check(run(email_service.send_email("not-an-email", "s", "t", "<p>t</p>")) == "skipped", "invalid address skipped")
    mode["token"] = 400
    check(run(email_service.send_email("dr@hospital.org", "s", "t", "<p>t</p>")).startswith("failed:google auth 400"), "bad Google credentials -> failed (no exception)")
    mode["token"], mode["send"] = 200, 403
    check(run(email_service.send_email("dr@hospital.org", "s", "t", "<p>t</p>")) == "failed:gmail 403", "Gmail rejection -> failed (no exception)")
    mode["send"] = 200

    print("\n3. Endpoint: patient books an appointment")
    ddb.insert_one({"id": DOC, "name": "Dr. Meera", "email": "dr.meera@hospital.org", "specialization": "Cardiology"})
    pdb.patients.insert_one({"id": PAT, "patient_id_code": "P" + TAG, "name": "Ravi Kumar", "email": "ravi@gmail.com", "clerk_id": PAT})
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(user_id=PAT, clerk_id=PAT, email="ravi@gmail.com", full_name="Ravi Kumar", role="patient")
    c = TestClient(app)
    sent.clear()
    r = c.post("/api/appointments/request", json={"doctor_id": DOC, "appointment_date": "2027-01-10T10:30", "reason": "Follow-up", "notes": "n"})
    check(r.status_code == 200 and r.json()["email_status"] == "queued", "booking returns immediately with email_status=queued")
    row = pdb.appointments.find_one({"id": r.json()["id"]})
    check(row["email_status"] == "sent", "background task delivered it and recorded email_status=sent")
    sm = decode(next(x for x in sent if x[0] == "send")[2]["raw"])
    check(sm["To"] == "dr.meera@hospital.org" and "Ravi Kumar" in sm["Subject"], "email went to the chosen doctor and names the patient")
    q = c.get("/api/appointments/patient-queue").json()
    check(q and q[0]["email_status"] == "sent", "patient's list exposes email_status")
    mode["token"] = 401
    r2 = c.post("/api/appointments/request", json={"doctor_id": DOC, "appointment_date": "2027-01-11T09:00", "reason": "x"})
    check(r2.status_code == 200 and pdb.appointments.find_one({"id": r2.json()["id"]})["email_status"].startswith("failed"),
          "email failure never blocks the booking; failure is recorded")
    settings.gmail_client_id = ""
    r3 = c.post("/api/appointments/request", json={"doctor_id": DOC, "appointment_date": "2027-01-12T09:00", "reason": "x"})
    check(r3.json()["email_status"] == "not_configured", "unconfigured server still books, reports not_configured")
except Exception:
    import traceback; traceback.print_exc(); results.append(False)
finally:
    app.dependency_overrides.clear()
    ddb.delete_many({"id": DOC})
    pdb.appointments.delete_many({"patient_id": PAT}); pdb.patients.delete_many({"id": PAT}); pdb.audit_logs.delete_many({"target_patient_id": PAT})
    p = sum(results); print(f"\n{p}/{len(results)} checks passed"); sys.exit(0 if p == len(results) else 1)
