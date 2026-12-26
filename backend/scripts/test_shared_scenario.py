"""End-to-end doctor<->patient scenario for the shared `care_records` collection.

Story: Ravi (patient) and Dr. Meera (doctor) go through a full care cycle through
the real FastAPI routers (auth overridden per role). Every step asserts what the
OTHER side sees, plus consistency between care_records and the primary
collections. Creates its own users and removes everything it created.

Run from backend/:  python scripts/test_shared_scenario.py
"""
import os
import sys
import uuid

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient

from app.db import get_doctor_db, get_patient_db
from app.main import app
from app.services import ai_graph_builder
from app.services.clerk_auth import AuthenticatedUser, get_current_user

# Keep the symptom endpoint offline: no LLM normalisation / graph enrichment.
async def _norm(name): return name.strip().lower()
async def _noop(*a, **k): return None
ai_graph_builder.normalize_symptom_name = _norm
ai_graph_builder.compute_and_store_symptom_knowledge = _noop
ai_graph_builder.delete_symptom_knowledge = _noop

TAG = uuid.uuid4().hex[:6]
PAT, PAT2, DOC, DOC2 = f"pat_t{TAG}", f"pat_o{TAG}", f"doc_t{TAG}", f"doc_x{TAG}"
db = get_patient_db()
client = TestClient(app)
results: list[tuple[bool, str]] = []


def user(uid, role):
    return AuthenticatedUser(user_id=uid, clerk_id=uid, email=f"{uid}@test.io", full_name=uid, role=role)


def as_(u):
    app.dependency_overrides[get_current_user] = lambda: u


def check(cond, label):
    results.append((bool(cond), label))
    print(("  PASS  " if cond else "  FAIL  ") + label)


def recs(pid, **q):
    r = client.get(f"/api/shared/patients/{pid}/records", params=q)
    return r.json() if r.status_code == 200 else r.status_code


def find(rows, **kw):
    return [r for r in rows if all(r["payload"].get(k) == v or r.get(k) == v for k, v in kw.items())]


def cleanup():
    app.dependency_overrides.clear()
    for pid in (PAT, PAT2):
        for c in ("care_records", "prescriptions", "consultations", "appointments", "patient_diet",
                  "medication_logs", "audit_logs", "symptoms", "allergies", "patient_conditions"):
            db[c].delete_many({"patient_id": pid} if c != "audit_logs" else {"target_patient_id": pid})
        db.profiles.delete_many({"clerkUserId": pid})
        db.patients.delete_many({"id": pid})
        db.doctor_patient.delete_many({"patient_id": pid})
        db.symptoms.delete_many({"clerkUserId": pid})
    get_doctor_db().doctors.delete_many({"id": DOC})


try:
    # --- setup: two patients, one doctor linked only to Ravi -------------------
    for pid, nm in ((PAT, "Ravi Test"), (PAT2, "Other Patient")):
        db.patients.insert_one({"id": pid, "patient_id_code": f"PC{pid}", "name": nm, "email": f"{pid}@t.io",
                                "clerk_id": pid, "is_active": True})
    get_doctor_db().doctors.insert_one({"id": DOC, "name": "Dr. Meera Test", "email": f"{DOC}@t.io", "specialization": "Cardiology",
                                        "hospital_name": "City Heart", "phone": "123", "experience_years": 9})
    db.doctor_patient.insert_one({"id": f"asgn_{TAG}", "doctor_id": DOC, "patient_id": PAT, "status": "active"})
    patient, doctor, stranger = user(PAT, "patient"), user(DOC, "doctor"), user(DOC2, "doctor")

    print("\n1. Patient fills in profile (self-reported medicine + condition)")
    as_(patient)
    prof = {"fullName": "Ravi Test", "age": 42, "weightKg": 82, "heightCm": 174, "bloodGroup": "B+",
            "conditions": ["Hypertension"], "medications": [{"name": "Aspirin", "dosage": "75 mg"}],
            "emergencyContact": {"name": "A", "relation": "Spouse", "phone": "1"}}
    check(client.put("/profile", json=prof).status_code == 200, "profile saved")
    client.put("/profile", json=prof)  # save twice -> still one row each
    as_(doctor)
    rows = recs(PAT)
    check(len(find(rows, type="self_reported_med", name="Aspirin")) == 1, "doctor sees Aspirin exactly once (idempotent)")
    check(len(find(rows, type="condition", name="Hypertension")) == 1, "doctor sees Hypertension exactly once")

    print("\n2. Patient logs a symptom")
    as_(patient)
    check(client.post("/symptoms", json={"name": "Headache", "date": "2026-12-15"}).status_code == 200, "symptom logged")
    as_(doctor)
    check(len(find(recs(PAT, type="symptom"), name="headache")) == 1, "doctor sees symptom")

    print("\n3. Doctor runs a consultation and signs off")
    cs = client.post("/api/doctor/consultations", json={"patient_id": PAT, "symptoms": ["Headache"]})
    check(cs.status_code == 200, f"consultation created ({cs.status_code})")
    sid = cs.json()["id"]
    fin = client.post(f"/api/doctor/consultations/{sid}/finalize", json={
        "doctor_diagnosis": "Tension headache",
        "prescriptions": [
            {"medication_name": "Paracetamol", "dosage": "500 mg", "frequency": "Twice daily", "duration_days": 5},
            {"medication_name": "Amlodipine", "dosage": "5 mg", "frequency": "Once daily", "duration_days": 30},
        ],
        "doctor_notes": "Rest, hydrate, monitor BP.", "diet_recommendations": ["Low salt"], "follow_up_date": "2027-01-10",
    })
    check(fin.status_code == 200, f"consultation finalized ({fin.status_code})")

    as_(patient)
    mine = recs("me")
    rx = find(mine, type="prescription")
    check({r["payload"]["medication_name"] for r in rx} == {"Paracetamol", "Amlodipine"}, "patient sees both prescriptions")
    check(len(find(mine, type="doctor_note")) == 1 and "Rest" in find(mine, type="doctor_note")[0]["payload"]["notes"],
          "patient sees the doctor's note")
    check(len(find(mine, type="diet_advice")) == 1, "patient sees diet advice")
    check(len(find(mine, type="follow_up")) == 1, "patient sees follow-up date")
    sched = client.get("/api/patient/medications").json()["schedules"]
    check({s["medication_name"] for s in sched} == {"Paracetamol", "Amlodipine"},
          "patient medication schedule matches shared prescriptions")

    print("\n4. Patient logs a dose")
    pm = next(s for s in sched if s["medication_name"] == "Paracetamol")
    check(client.post("/api/patient/medications/log", json={
        "medication_id": pm["id"], "medication_name": "Paracetamol", "dosage": "500 mg", "status": "taken"}).status_code == 200,
        "dose logged")
    as_(doctor)
    dl = find(recs(PAT, type="medication_log"), medication_name="Paracetamol")
    check(len(dl) == 1 and dl[0]["payload"]["status"] == "taken", "doctor sees the taken dose")

    print("\n5. Doctor stops a prescription (changes must reach patient's schedule)")
    amlo = find(recs(PAT, type="prescription"), medication_name="Amlodipine")[0]
    r = client.patch(f"/api/shared/records/{amlo['id']}", json={"status": "stopped"})
    check(r.status_code == 200 and r.json()["version"] == 2, "doctor stops Amlodipine (version 2)")
    as_(patient)
    check(find(recs("me", type="prescription"), medication_name="Amlodipine")[0]["status"] == "stopped",
          "patient sees Amlodipine as stopped")
    names = {s["medication_name"] for s in client.get("/api/patient/medications").json()["schedules"]}
    check(names == {"Paracetamol"}, "patient's active schedule no longer lists Amlodipine")
    as_(doctor)
    client.patch(f"/api/shared/records/{amlo['id']}", json={"status": "active"})
    as_(patient)
    names = {s["medication_name"] for s in client.get("/api/patient/medications").json()["schedules"]}
    check(names == {"Paracetamol", "Amlodipine"}, "resume restores it in the schedule")

    print("\n6. Doctor adds a new prescription from the panel")
    as_(doctor)
    r = client.post(f"/api/shared/patients/{PAT}/records",
                    json={"type": "prescription", "payload": {"medication_name": "Ibuprofen", "dosage": "200 mg"}})
    check(r.status_code == 200, "doctor adds Ibuprofen")
    as_(patient)
    names = {s["medication_name"] for s in client.get("/api/patient/medications").json()["schedules"]}
    check("Ibuprofen" in names, "new panel prescription appears in patient's schedule")

    print("\n7. Patient edits own data; removing a medicine syncs both ways")
    as_(patient)
    r = client.post("/api/shared/patients/me/records", json={"type": "allergy", "payload": {"name": "Penicillin"}})
    check(r.status_code == 200, "patient adds allergy")
    asp = find(recs("me", type="self_reported_med"), name="Aspirin")[0]
    client.patch(f"/api/shared/records/{asp['id']}", json={"status": "stopped"})
    check("Aspirin" not in [m["name"] for m in db.profiles.find_one({"clerkUserId": PAT})["medications"]],
          "stopping Aspirin removes it from the patient's profile")
    client.put("/profile", json={**prof, "medications": []})
    as_(doctor)
    check(find(recs(PAT, type="self_reported_med"), name="Aspirin")[0]["status"] == "stopped",
          "doctor sees Aspirin stopped; re-saving profile did not resurrect it")
    check(len(find(recs(PAT, type="allergy"), name="Penicillin")) == 1, "doctor sees the allergy")
    as_(patient)
    client.put("/profile", json=prof)
    as_(doctor)
    check(find(recs(PAT, type="self_reported_med"), name="Aspirin")[0]["status"] == "active",
          "re-adding Aspirin in the profile reactivates it")

    print("\n8. Symptom deletion")
    as_(patient)
    client.delete("/symptoms/headache")
    as_(doctor)
    check(find(recs(PAT, type="symptom"), name="headache")[0]["status"] == "resolved", "deleted symptom shows resolved")

    print("\n9. Permissions and isolation")
    as_(patient)
    check(client.post("/api/shared/patients/me/records", json={"type": "prescription", "payload": {"medication_name": "X"}}).status_code == 403,
          "patient cannot create prescriptions")
    check(client.post("/api/shared/patients/me/records", json={"type": "doctor_note", "payload": {}}).status_code == 403,
          "patient cannot create doctor notes")
    check(client.patch(f"/api/shared/records/{amlo['id']}", json={"status": "stopped"}).status_code == 403,
          "patient cannot edit a doctor's prescription")
    check(client.get(f"/api/shared/patients/{PAT2}/records").status_code == 403, "patient cannot read another patient")
    check(client.post("/api/shared/patients/me/records", json={"type": "bogus", "payload": {}}).status_code == 422,
          "unknown record type rejected")
    as_(stranger)
    check(client.get(f"/api/shared/patients/{PAT}/records").status_code == 403, "unlinked doctor cannot read")
    check(client.patch(f"/api/shared/records/{amlo['id']}", json={"status": "stopped"}).status_code == 403,
          "unlinked doctor cannot edit")
    as_(doctor)
    check(client.get(f"/api/shared/patients/{PAT2}/records").status_code == 403, "doctor cannot read an unlinked patient")
    check(client.get("/api/shared/patients/me/records").status_code == 400, "'me' rejected for doctors")
    as_(patient)
    check(client.patch(f"/api/shared/records/{asp['id']}", json={"status": "bogus"}).status_code == 422, "invalid status rejected")

    print("\n10. Balance sheet: care_records vs primary collections")
    cr = list(db.care_records.find({"patient_id": PAT}, {"_id": 0}))
    n = lambda t: sum(1 for r in cr if r["type"] == t)
    check(n("prescription") == db.prescriptions.count_documents({"patient_id": PAT}), "prescription rows match 1:1")
    check(n("medication_log") == db.medication_logs.count_documents({"patient_id": PAT}), "dose-log rows match 1:1")
    check(all(db.prescriptions.find_one({"id": r["source"]["id"]})["status"] == r["status"]
              for r in cr if r["type"] == "prescription"), "every prescription status equals its shared record status")
    check(len({r["id"] for r in cr}) == len(cr), "no duplicate record ids")
    check(all(r["patient_id"] == PAT for r in cr), "no record leaked into another patient")
    srcs = [(r["source"]["collection"], r["source"]["id"]) for r in cr if r.get("source")]
    check(len(srcs) == len(set(srcs)), "no source row mirrored twice")
    check(db.audit_logs.count_documents({"target_patient_id": PAT, "action": {"$in": ["CREATE_CARE_RECORD", "UPDATE_CARE_RECORD"]}}) >= 5,
          "create/update actions were audit-logged")

    print("\n11. Known gap probe: sample-data seeding")
    as_(patient)
    db.prescriptions.delete_many({"patient_id": PAT2})
    as_(user(PAT2, "patient"))
    try:
        seeded = TestClient(app).get("/api/patient/medications").json()["schedules"]
        in_shared = db.care_records.count_documents({"patient_id": PAT2, "type": "prescription"})
        check(not seeded or in_shared == len(seeded),
              "new patient sees only prescriptions a doctor wrote (GET /medications must not seed fake Lisinopril/Metformin)")
    except Exception as exc:
        check(False, f"GET /medications crashes for a second patient with no prescriptions ({type(exc).__name__}: fixed sample ids collide)")

    print("\n12. Patient's Doctors tab (care team) and removal of seeded data")
    as_(patient)
    lst = client.get("/api/patient/doctors")
    check(lst.status_code == 200 and [d["id"] for d in lst.json()] == [DOC], "patient lists exactly their linked doctor")
    card = lst.json()[0]
    check(card["name"] == "Dr. Meera Test" and card["specialization"] == "Cardiology", "doctor card has name and specialty")
    check(card["active_prescriptions"] == 3 and card["shared_records"] >= 5,
          "card counts active prescriptions (Paracetamol, Amlodipine, Ibuprofen) and shared records")
    det = client.get(f"/api/patient/doctors/{DOC}")
    check(det.status_code == 200 and det.json()["hospital_name"] == "City Heart", "doctor detail loads")
    check(isinstance(det.json()["appointments"], list) and len(det.json()["appointments"]) == 1,
          "detail lists the follow-up appointment created at sign-off")
    mine = recs("me")
    doc_side = [r for r in mine if r["doctor_id"] == DOC]
    check(len(doc_side) >= 5 and all(r["created_by_role"] == "doctor" for r in doc_side),
          "records for this doctor are all doctor-authored and tagged with doctor_id")
    check("password" not in str(det.json()).lower() and "clerk_id" not in det.json(), "detail exposes no credentials")
    check(client.get(f"/api/patient/doctors/{DOC2}").status_code == 404, "unlinked doctor is not viewable")
    as_(user(PAT2, "patient"))
    check(client.get("/api/patient/doctors").json() == [], "another patient has an empty care team (nothing hardcoded)")
    check(client.get("/api/appointments/patient-queue").json() == [], "no sample appointment is auto-created")
    as_(doctor)
    check(client.get("/api/patient/doctors").status_code == 403, "doctors cannot use the patient doctors endpoint")
    as_(stranger)
    check(client.get("/api/appointments/doctor-queue").json() == [], "a new doctor's queue has no seeded patients")
    as_(patient)
    check(client.post("/api/appointments/request", json={"appointment_date": "2027-01-10T10:00:00Z", "reason": "x"}).status_code == 422,
          "appointment request requires an explicit doctor (no doc_01 default)")
    check(client.post("/api/appointments/request", json={"doctor_id": "doc_nope", "appointment_date": "2027-01-10T10:00:00Z", "reason": "x"}).status_code == 404,
          "appointment with unknown doctor is rejected")
    check(client.get("/api/appointments/availability", params={"date": "2027-01-10"}).status_code == 422,
          "availability requires a doctor id")

    print("\n13. Doctors dropdown: directory, search, link / unlink")
    p2 = user(PAT2, "patient")
    as_(p2)
    d_all = client.get("/api/patient/doctors/directory/all").json()
    check(any(d["id"] == DOC for d in d_all), "directory lists every registered doctor (incl. not-yet-linked)")
    check(client.get("/api/patient/doctors").json() == [], "unlinked patient has an empty own-doctors list (UI then shows the whole directory)")
    hit = client.get("/api/patient/doctors/directory/all", params={"q": "Meera Test"}).json()
    check([d["id"] for d in hit] == [DOC] and hit[0]["linked"] is False, "search by name finds only the match, flagged unlinked")
    check(client.get("/api/patient/doctors/directory/all", params={"q": "zzzz-nobody"}).json() == [], "search with no match is empty")
    check(client.post(f"/api/patient/doctors/{DOC}/link").status_code == 200, "patient adds doctor to care team")
    check(client.post(f"/api/patient/doctors/{DOC}/link").status_code == 200
          and db.doctor_patient.count_documents({"patient_id": PAT2, "doctor_id": DOC}) == 1, "linking twice does not duplicate")
    check([d["id"] for d in client.get("/api/patient/doctors").json()] == [DOC], "doctor now appears in the patient's own list")
    check(client.get("/api/patient/doctors/directory/all", params={"q": "Meera Test"}).json()[0]["linked"] is True, "directory flags it as linked")
    check(client.post("/api/patient/doctors/doc_nope/link").status_code == 404, "cannot link a non-existent doctor")
    as_(doctor)
    check(client.get(f"/api/shared/patients/{PAT2}/records").status_code == 200, "linked doctor can now read the shared record")
    as_(p2)
    check(client.delete(f"/api/patient/doctors/{DOC}/link").status_code == 200, "patient stops sharing")
    as_(doctor)
    check(client.get(f"/api/shared/patients/{PAT2}/records").status_code == 403, "doctor loses access immediately")
    as_(p2)
    check(client.delete(f"/api/patient/doctors/{DOC}/link").status_code == 404, "unlinking twice is a clean 404")

    print("\n14. Doctors page edits show up on the other patient pages")
    as_(doctor)
    r = client.post(f"/api/shared/patients/{PAT}/records", json={"type": "doctor_note", "payload": {"diagnosis": "Migraine", "notes": "Avoid screens at night"}})
    check(r.status_code == 200, "doctor adds a note from the Doctors page")
    r = client.post(f"/api/shared/patients/{PAT}/records", json={"type": "diet_advice", "payload": {"recommendations": ["Low caffeine", "More water"]}})
    check(r.status_code == 200, "doctor adds diet advice from the Doctors page")
    as_(patient)
    dash = client.get("/api/patient/dashboard").json()
    notes = [c["doctor_notes"] for c in dash["recent_doctor_advice"]]
    check("Avoid screens at night" in notes, "patient Dashboard shows the new doctor note")
    check(dash["diet_plan"].get("recommendations") == ["Low caffeine", "More water"], "patient Dashboard shows the new diet advice")
    check(client.get("/api/patient/diet").json()["diet_plan"].get("recommendations") == ["Low caffeine", "More water"], "Diet page shows it too")
    rx_ids = {s2["medication_name"] for s2 in client.get("/api/patient/medications").json()["schedules"]}
    check({"Paracetamol", "Amlodipine", "Ibuprofen"} <= rx_ids, "Medications page lists every doctor prescription")
    prof_now = client.get("/profile").json()
    r = client.post("/api/shared/patients/me/records", json={"type": "self_reported_med", "payload": {"name": "Vitamin D", "dosage": "1000 IU"}})
    check(r.status_code == 200, "patient adds a medicine from the Doctors page")
    check("Vitamin D" in [m["name"] for m in client.get("/profile").json()["medications"]], "Profile page now lists that medicine")
    r = client.post("/api/shared/patients/me/records", json={"type": "condition", "payload": {"name": "Migraine"}})
    check("Migraine" in client.get("/profile").json()["conditions"], "Profile page lists the new condition")
    n_before = db.allergies.count_documents({"patient_id": PAT})
    client.post("/api/shared/patients/me/records", json={"type": "allergy", "payload": {"name": "Latex"}})
    check(db.allergies.count_documents({"patient_id": PAT}) == n_before + 1, "allergy reaches the allergies collection doctors' tools read")
    r = client.post("/api/shared/patients/me/records", json={"type": "symptom", "payload": {"name": "Nausea"}})
    check(r.status_code == 200 and db.symptoms.count_documents({"clerkUserId": PAT, "name": "nausea"}) == 1,
          "symptom added on the Doctors page lands in the Home symptom graph")
    # round trip: stop the medicine on the Doctors page -> Profile updates
    vit = next(x for x in recs("me", type="self_reported_med") if x["payload"]["name"] == "Vitamin D")
    client.patch(f"/api/shared/records/{vit['id']}", json={"status": "stopped"})
    check("Vitamin D" not in [m["name"] for m in client.get("/profile").json()["medications"]], "stopping it removes it from the Profile page")
    # round trip the other way: Profile save -> doctor's view
    cur = client.get("/profile").json()
    client.put("/profile", json={**{k: cur[k] for k in ("fullName","age","weightKg","heightCm","bloodGroup","conditions","medications","emergencyContact")},
                                 "medications": cur["medications"] + [{"name": "Zinc", "dosage": "20 mg"}]})
    as_(doctor)
    check(find(recs(PAT, type="self_reported_med"), name="Zinc"), "medicine added on the Profile page appears for the doctor")
finally:
    cleanup()
    passed = sum(1 for ok, _ in results if ok)
    print(f"\n{passed}/{len(results)} checks passed")
    for ok, label in results:
        if not ok:
            print("  FAILED:", label)
    sys.exit(0 if passed == len(results) else 1)
