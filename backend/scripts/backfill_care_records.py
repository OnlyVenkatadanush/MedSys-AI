"""One-off, idempotent backfill of care_records from existing collections.
Run from backend/: python scripts/backfill_care_records.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.db import get_patient_db, init_collections
from app.services import care_record_service as crs

init_collections()
db = get_patient_db()
n = 0
for rx in db.prescriptions.find({}, {"_id": 0}):
    crs.mirror(
        patient_id=rx["patient_id"], record_type="prescription",
        payload={k: rx.get(k) for k in ("medication_name", "dosage", "frequency", "duration_days", "instructions", "consultation_id")},
        source_collection="prescriptions", source_id=rx["id"],
        created_by_role="doctor", created_by_id=rx.get("doctor_id", ""), doctor_id=rx.get("doctor_id"),
        status=rx.get("status", "active"),
    ); n += 1
for c in db.consultations.find({"status": "finalized"}, {"_id": 0}):
    crs.mirror(
        patient_id=c["patient_id"], record_type="doctor_note",
        payload={"diagnosis": c.get("final_diagnosis"), "notes": c.get("doctor_notes"), "doctor_name": c.get("doctor_name")},
        source_collection="consultations", source_id=c["id"],
        created_by_role="doctor", created_by_id=c.get("doctor_id", ""), doctor_id=c.get("doctor_id"),
    ); n += 1
for m in db.medication_logs.find({}, {"_id": 0}):
    crs.mirror(
        patient_id=m["patient_id"], record_type="medication_log",
        payload={k: m.get(k) for k in ("medication_id", "medication_name", "dosage", "status", "notes", "timestamp")},
        source_collection="medication_logs", source_id=m["id"],
        created_by_role="patient", created_by_id=m["patient_id"],
    ); n += 1
print(f"Mirrored {n} rows into care_records (idempotent; rerun is safe).")
