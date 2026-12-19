"""MongoDB Atlas connection: two isolated databases for MedSys AI 2.0.

Doctor identity/credentials and every patient-owned or patient-attributable
collection are kept in two entirely separate MongoDB databases on the same
Atlas cluster:

- `get_doctor_db()` — doctor accounts only (`doctors`, `doctor_profiles`).
- `get_patient_db()` — everything else: patients, consultations,
  prescriptions, appointments, alerts, chat/RAG history, documents,
  symptoms, the doctor_patient assignment link, etc. A document here may
  still carry a `doctor_id` field as a plain reference (e.g. which doctor
  wrote a prescription), but the doctor's own account data never lives here.

Nothing writes doctor collections into the patient database or vice versa,
so a bug in one side's queries can't leak across the isolation boundary.
"""

from datetime import datetime, timezone

from pymongo import MongoClient
from pymongo.database import Database

from app.config import settings

_client: MongoClient | None = None


def _get_client() -> MongoClient:
    global _client
    if _client is None:
        _client = MongoClient(settings.mongodb_uri, serverSelectionTimeoutMS=5000)
    return _client


def get_doctor_db() -> Database:
    """The doctor-only database: doctor accounts/credentials/profile."""
    return _get_client()[settings.mongodb_doctor_db]


def get_patient_db() -> Database:
    """The patient-only database: every patient-owned or
    patient-attributable collection."""
    return _get_client()[settings.mongodb_patient_db]


# Former SQLite tables, migrated 1:1 to collections of the same name. Every
# document keeps the same app-generated string `id` field the SQLite rows
# had (e.g. "doc_01", "pat_01") rather than relying on Mongo's ObjectId —
# this matches the convention this codebase's own Mongo collections
# (sources, profiles, chat_sessions) already use.
_DOCTOR_ID_INDEXED_COLLECTIONS = [
    "doctors",
]

_PATIENT_ID_INDEXED_COLLECTIONS = [
    "patients",
    "doctor_patient",
    "patient_invitations",
    "patient_conditions",
    "allergies",
    "consultations",
    "medications",
    "prescriptions",
    "medication_logs",
    "vitals",
    "lab_reports",
    "lab_metrics",
    "meal_logs",
    "appointments",
    "ai_chat_sessions",
    "ai_chat_messages",
    "alerts",
    "patient_snapshots",
    "care_records",
]


def init_collections() -> None:
    """Creates indexes in both databases. Safe to call on every startup —
    index creation is idempotent. No sample data is ever seeded."""
    doctor_db = get_doctor_db()
    patient_db = get_patient_db()

    for name in _DOCTOR_ID_INDEXED_COLLECTIONS:
        doctor_db[name].create_index("id", unique=True)
    for name in _PATIENT_ID_INDEXED_COLLECTIONS:
        patient_db[name].create_index("id", unique=True)

    doctor_db.doctors.create_index(
        "clerk_id", unique=True, partialFilterExpression={"clerk_id": {"$exists": True}}
    )
    doctor_db.doctors.create_index("email", unique=True)

    patient_db.patients.create_index(
        "clerk_id", unique=True, partialFilterExpression={"clerk_id": {"$exists": True}}
    )
    patient_db.patients.create_index("email", unique=True)
    patient_db.patients.create_index("patient_id_code", unique=True)
    patient_db.patient_invitations.create_index("invitation_token", unique=True)
    patient_db.doctor_patient.create_index([("doctor_id", 1), ("patient_id", 1)])

    # Shared patient<->doctor records (see services/care_record_service.py).
    patient_db.care_records.create_index([("patient_id", 1), ("type", 1), ("status", 1)])
    patient_db.care_records.create_index([("doctor_id", 1), ("patient_id", 1)])
    patient_db.care_records.create_index(
        [("source.collection", 1), ("source.id", 1)],
        unique=True,
        partialFilterExpression={"source.id": {"$exists": True}},
    )

    # Flexible AI/document store indexes (moved from the old db_mongo.py).
    patient_db.raw_lab_documents.create_index("patient_id")
    patient_db.ai_chat_sessions.create_index([("doctor_id", 1), ("patient_id", 1)])
    patient_db.ai_chat_messages.create_index("session_id")
    patient_db.ai_generated_insights.create_index("patient_id")
