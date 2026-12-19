"""Service-level check for care_records: idempotent mirror, role rules, edit versioning.
Runs against the configured Mongo and cleans up after itself."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app.db import get_patient_db, init_collections
from app.services import care_record_service as crs

init_collections()
col = get_patient_db().care_records
PID = "pat_test_cr"
try:
    for _ in range(2):  # twice -> must stay one row
        crs.mirror(patient_id=PID, record_type="prescription", payload={"medication_name": "X"},
                   source_collection="prescriptions", source_id="rx_test_cr",
                   created_by_role="doctor", created_by_id="doc_t", doctor_id="doc_t")
    rows = crs.list_records(PID)
    assert len(rows) == 1, rows
    assert crs.can_write_type("doctor", "prescription") and not crs.can_write_type("patient", "prescription")
    assert crs.can_write_type("patient", "symptom")
    r = crs.update_record(rows[0], role="doctor", actor_id="doc_t", status="stopped")
    assert r["status"] == "stopped" and r["version"] == 2, r
    own = crs.create_record(patient_id=PID, record_type="symptom", payload={"name": "cough"}, role="patient", actor_id=PID)
    assert crs.list_records(PID, "symptom")[0]["id"] == own["id"]
    print("care_records OK")
finally:
    col.delete_many({"patient_id": PID})
