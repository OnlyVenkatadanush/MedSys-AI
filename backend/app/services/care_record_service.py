"""Shared patient<->doctor record store (`care_records` in the patient DB).

One collection both roles read and write. Existing flows (prescriptions,
consultations, medication logs, profile, symptoms) keep their own collections
and are mirrored here through `mirror()`, which is idempotent per source row and
never raises, so a mirror failure can't break the primary write.
"""

import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from app.db import get_patient_db
from app.services.audit_service import log_audit_event

RECORD_TYPES = {
    "prescription",
    "doctor_note",
    "diet_advice",
    "follow_up",
    "medication_log",
    "self_reported_med",
    "condition",
    "allergy",
    "symptom",
    "vital",
}

DOCTOR_ONLY_TYPES = {"prescription", "doctor_note", "diet_advice", "follow_up"}
PATIENT_TYPES = RECORD_TYPES - DOCTOR_ONLY_TYPES


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def can_write_type(role: str, record_type: str) -> bool:
    if role in ("doctor", "admin"):
        return record_type in RECORD_TYPES
    if role == "patient":
        return record_type in PATIENT_TYPES
    return False


def mirror(
    *,
    patient_id: str,
    record_type: str,
    payload: dict[str, Any],
    source_collection: str,
    source_id: str,
    created_by_role: str,
    created_by_id: str,
    doctor_id: Optional[str] = None,
    status: str = "active",
) -> None:
    """Upsert a copy of a primary-collection row, keyed by (source.collection, source.id)."""
    try:
        now = _now()
        get_patient_db().care_records.update_one(
            {"source.collection": source_collection, "source.id": source_id},
            {
                "$set": {
                    "patient_id": patient_id,
                    "doctor_id": doctor_id,
                    "type": record_type,
                    "payload": payload,
                    "updated_at": now,
                },
                "$setOnInsert": {
                    "id": f"cr_{uuid.uuid4().hex[:10]}",
                    "created_by_role": created_by_role,
                    "created_by_id": created_by_id,
                    "status": status,
                    "created_at": now,
                    "version": 1,
                },
            },
            upsert=True,
        )
    except Exception as exc:  # never break the primary write
        print(f"[care_records] mirror failed ({source_collection}/{source_id}): {exc}")


def create_record(
    *,
    patient_id: str,
    record_type: str,
    payload: dict[str, Any],
    role: str,
    actor_id: str,
    doctor_id: Optional[str] = None,
) -> dict:
    now = _now()
    source = None
    if record_type == "prescription":
        # Keep the patient's medication schedule (reads `prescriptions`) in step.
        rx_id = f"rx_{uuid.uuid4().hex[:10]}"
        get_patient_db().prescriptions.insert_one({
            "id": rx_id,
            "consultation_id": None,
            "patient_id": patient_id,
            "doctor_id": doctor_id or actor_id,
            "medication_name": payload.get("medication_name", ""),
            "dosage": payload.get("dosage", ""),
            "frequency": payload.get("frequency") or "As directed",
            "duration_days": payload.get("duration_days") or 7,
            "instructions": payload.get("instructions", ""),
            "status": "active",
            "created_at": now,
        })
        source = {"collection": "prescriptions", "id": rx_id}
    elif record_type == "doctor_note":
        # A finalized consultation row is what the patient dashboard, chat and PDF read.
        cs_id = f"cs_{uuid.uuid4().hex[:12]}"
        from app.db import get_doctor_db
        d = get_doctor_db().doctors.find_one({"id": doctor_id or actor_id}, {"_id": 0, "name": 1}) or {}
        get_patient_db().consultations.insert_one({
            "id": cs_id, "patient_id": patient_id, "doctor_id": doctor_id or actor_id,
            "doctor_name": d.get("name") or "Doctor", "symptoms": "",
            "doctor_notes": payload.get("notes", ""), "final_diagnosis": payload.get("diagnosis", ""),
            "status": "finalized", "created_at": now, "finalized_at": now,
        })
        source = {"collection": "consultations", "id": cs_id}
    elif record_type == "diet_advice":
        recs = payload.get("recommendations") or [payload.get("name", "")]
        recs = [r for r in (recs if isinstance(recs, list) else [recs]) if r]
        get_patient_db().patient_diet.update_one(
            {"patient_id": patient_id},
            {"$set": {"patient_id": patient_id, "doctor_id": doctor_id or actor_id, "updated_at": now,
                      "diet_plan": {"title": "Doctor's diet advice", "recommendations": recs, "updated_at": now}}},
            upsert=True,
        )
        source = {"collection": "patient_diet", "id": f"{patient_id}:{uuid.uuid4().hex[:8]}"}
    elif record_type == "allergy":
        alg_id = f"alg_{uuid.uuid4().hex[:10]}"
        get_patient_db().allergies.insert_one({
            "id": alg_id, "patient_id": patient_id, "allergen": payload.get("name", ""),
            "reaction": payload.get("reaction") or payload.get("note") or "Reaction noted",
            "severity": payload.get("severity", "moderate"),
        })
        source = {"collection": "allergies", "id": alg_id}
    elif record_type in ("self_reported_med", "condition") and payload.get("name"):
        # Shows up on the patient's Profile page (and AI chat context).
        kind = "med" if record_type == "self_reported_med" else "cond"
        name = str(payload["name"]).strip()
        sid = f"{patient_id}:{kind}:{name.lower()}"
        db = get_patient_db()
        if db.profiles.find_one({"clerkUserId": patient_id}, {"_id": 1}):
            if kind == "med":
                db.profiles.update_one(
                    {"clerkUserId": patient_id, "medications": {"$not": {"$elemMatch": {"name": name}}}},
                    {"$push": {"medications": {"name": name, "dosage": payload.get("dosage") or payload.get("note") or ""}}},
                )
            else:
                db.profiles.update_one({"clerkUserId": patient_id, "conditions": {"$ne": name}}, {"$push": {"conditions": name}})
        existing = db.care_records.find_one({"source.collection": "profiles", "source.id": sid}, {"_id": 0})
        if existing:  # same item already tracked: reactivate rather than duplicate
            return update_record(existing, role=role, actor_id=actor_id, payload=payload, status="active")
        source = {"collection": "profiles", "id": sid}
    doc = {
        "id": f"cr_{uuid.uuid4().hex[:10]}",
        "patient_id": patient_id,
        "doctor_id": doctor_id if role != "patient" else None,
        "type": record_type,
        "payload": payload,
        "source": source,
        "created_by_role": role,
        "created_by_id": actor_id,
        "status": "active",
        "created_at": now,
        "updated_at": now,
        "updated_by_role": role,
        "version": 1,
    }
    get_patient_db().care_records.insert_one(dict(doc))
    log_audit_event(actor_id, role, "CREATE_CARE_RECORD", patient_id, "/api/shared/records", f"{record_type}")
    return doc


def update_record(
    record: dict,
    *,
    role: str,
    actor_id: str,
    payload: Optional[dict[str, Any]] = None,
    status: Optional[str] = None,
) -> dict:
    db = get_patient_db()
    now = _now()
    sets: dict[str, Any] = {"updated_at": now, "updated_by_role": role}
    if payload is not None:
        sets["payload"] = payload
    if status is not None:
        sets["status"] = status
    db.care_records.update_one({"id": record["id"]}, {"$set": sets, "$inc": {"version": 1}})
    _write_back(record, payload, status)
    log_audit_event(
        actor_id, role, "UPDATE_CARE_RECORD", record["patient_id"], f"/api/shared/records/{record['id']}", record["type"]
    )
    return db.care_records.find_one({"id": record["id"]}, {"_id": 0})


def _write_back(record: dict, payload: Optional[dict], status: Optional[str]) -> None:
    """Push an edit back to the primary collection so both views stay consistent."""
    try:
        db = get_patient_db()
        src = record.get("source") or {}
        coll, sid = src.get("collection"), src.get("id")
        if coll == "prescriptions" and sid:
            upd: dict[str, Any] = {}
            if status is not None:
                upd["status"] = status
            for k in ("medication_name", "dosage", "frequency", "duration_days", "instructions"):
                if payload and k in payload:
                    upd[k] = payload[k]
            if upd:
                db.prescriptions.update_one({"id": sid}, {"$set": upd})
        elif coll == "profiles" and status is not None:
            field = {"self_reported_med": "medications", "condition": "conditions"}.get(record["type"])
            name = (record.get("payload") or {}).get("name")
            if field and name:
                prof = {"clerkUserId": record["patient_id"]}
                if field == "medications":
                    pull = {"medications": {"name": name}}
                    push = {"medications": {"name": name, "dosage": (record.get("payload") or {}).get("dosage", "")}}
                else:
                    pull, push = {"conditions": name}, {"conditions": name}
                if status == "active":
                    db.profiles.update_one({**prof, field: {"$not": {"$elemMatch": {"name": name}} if field == "medications" else {"$ne": name}}}, {"$push": push})
                else:
                    db.profiles.update_one(prof, {"$pull": pull})
    except Exception as exc:
        print(f"[care_records] write-back failed: {exc}")


def list_records(patient_id: str, record_type: Optional[str] = None, status: Optional[str] = None) -> list[dict]:
    query: dict[str, Any] = {"patient_id": patient_id}
    if record_type:
        query["type"] = record_type
    if status:
        query["status"] = status
    return list(get_patient_db().care_records.find(query, {"_id": 0}).sort("created_at", -1))
