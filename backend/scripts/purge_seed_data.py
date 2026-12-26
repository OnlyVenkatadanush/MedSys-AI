"""Remove the rows the old hardcoded seed inserted (doc_01, pat_01..03 and their data).
Dry run by default: python scripts/purge_seed_data.py   |   delete: add --apply"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app.db import get_doctor_db, get_patient_db

APPLY = "--apply" in sys.argv
PIDS = ["pat_01", "pat_02", "pat_03"]
PATIENT_COLLS = ["patients", "patient_invitations", "patient_conditions", "allergies", "vitals", "prescriptions",
                 "lab_reports", "lab_metrics", "alerts", "appointments", "patient_snapshots", "doctor_patient",
                 "care_records", "consultations", "medication_logs", "patient_diet", "meal_logs"]
db, ddb = get_patient_db(), get_doctor_db()
total = 0
for c in PATIENT_COLLS:
    q = {"id": {"$in": PIDS}} if c == "patients" else {"patient_id": {"$in": PIDS}}
    n = db[c].count_documents(q)
    total += n
    if n: print(f"{c}: {n}")
    if APPLY and n: db[c].delete_many(q)
n = ddb.doctors.count_documents({"id": "doc_01"}); total += n
if n: print(f"doctors (doc_01): {n}")
if APPLY and n: ddb.doctors.delete_many({"id": "doc_01"})
print(("Deleted" if APPLY else "Would delete") + f" {total} rows. " + ("" if APPLY else "Re-run with --apply to delete."))
