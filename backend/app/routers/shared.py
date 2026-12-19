"""Shared patient<->doctor records (`care_records`). Both roles read and write
the same documents; access is scoped by role and the doctor_patient link."""

from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.db import get_patient_db
from app.services import care_record_service as crs
from app.services.clerk_auth import AuthenticatedUser, get_current_user, verify_patient_access

router = APIRouter(prefix="/api/shared", tags=["shared"])


class CareRecordIn(BaseModel):
    type: str
    payload: dict[str, Any]


class CareRecordPatch(BaseModel):
    payload: Optional[dict[str, Any]] = None
    status: Optional[str] = None  # active | stopped | resolved


def _resolve(patient_id: str, user: AuthenticatedUser) -> str:
    """Patients don't know their own DB id client-side; "me" means themselves."""
    if patient_id == "me":
        if user.role != "patient":
            raise HTTPException(status_code=400, detail="'me' is only valid for patients")
        return user.user_id
    return patient_id


@router.get("/patients/{patient_id}/records")
async def list_records(
    patient_id: str,
    type: Optional[str] = None,
    status: Optional[str] = None,
    user: AuthenticatedUser = Depends(get_current_user),
):
    patient_id = _resolve(patient_id, user)
    if not verify_patient_access(patient_id, user):
        raise HTTPException(status_code=403, detail="Unauthorized access")
    return crs.list_records(patient_id, type, status)


@router.post("/patients/{patient_id}/records")
async def add_record(
    patient_id: str,
    body: CareRecordIn,
    user: AuthenticatedUser = Depends(get_current_user),
):
    patient_id = _resolve(patient_id, user)
    if not verify_patient_access(patient_id, user):
        raise HTTPException(status_code=403, detail="Unauthorized access")
    if body.type not in crs.RECORD_TYPES:
        raise HTTPException(status_code=422, detail=f"Unknown record type '{body.type}'")
    if not crs.can_write_type(user.role, body.type):
        raise HTTPException(status_code=403, detail=f"Role '{user.role}' cannot create '{body.type}' records")
    doctor_id = user.user_id if user.role == "doctor" else None
    if body.type == "symptom" and body.payload.get("name"):
        # Same path as the Home page: normalised name into the symptom graph.
        from datetime import date as _date
        from app.services import ai_graph_builder, supermemory_client
        name = await ai_graph_builder.normalize_symptom_name(str(body.payload["name"]))
        day = str(body.payload.get("date") or _date.today().isoformat())
        await supermemory_client.log_symptom(name, day, patient_id)
        sid = f"{patient_id}:{name.lower()}:{day}"
        crs.mirror(
            patient_id=patient_id, record_type="symptom",
            payload={**body.payload, "name": name, "date": day},
            source_collection="symptoms", source_id=sid,
            created_by_role=user.role, created_by_id=user.user_id, doctor_id=doctor_id,
        )
        return get_patient_db().care_records.find_one({"source.collection": "symptoms", "source.id": sid}, {"_id": 0})
    return crs.create_record(
        patient_id=patient_id,
        record_type=body.type,
        payload=body.payload,
        role=user.role,
        actor_id=user.user_id,
        doctor_id=doctor_id,
    )


@router.patch("/records/{record_id}")
async def patch_record(
    record_id: str,
    body: CareRecordPatch,
    user: AuthenticatedUser = Depends(get_current_user),
):
    record = get_patient_db().care_records.find_one({"id": record_id}, {"_id": 0})
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")
    if not verify_patient_access(record["patient_id"], user):
        raise HTTPException(status_code=403, detail="Unauthorized access")
    if not crs.can_write_type(user.role, record["type"]):
        raise HTTPException(status_code=403, detail=f"Role '{user.role}' cannot edit '{record['type']}' records")
    if user.role == "patient" and record["created_by_role"] != "patient":
        raise HTTPException(status_code=403, detail="Patients can only edit records they created")
    if body.status is not None and body.status not in {"active", "stopped", "resolved"}:
        raise HTTPException(status_code=422, detail="Invalid status")
    return crs.update_record(
        record, role=user.role, actor_id=user.user_id, payload=body.payload, status=body.status
    )
