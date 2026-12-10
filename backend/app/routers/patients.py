"""Patient profile endpoints for the Clinic Dashboard."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import DemoPatient
from ..schemas import DemoPatientProfile

router = APIRouter(prefix="/api/patients", tags=["patients"])


@router.get("", response_model=list[DemoPatientProfile])
def list_patient_profiles(db: Session = Depends(get_db)) -> list[DemoPatientProfile]:
    """Return all fictional patient profiles stored in SQLite."""
    patients = db.query(DemoPatient).order_by(DemoPatient.id.asc()).all()
    return [DemoPatientProfile.model_validate(p) for p in patients]


@router.get("/{patient_id}", response_model=DemoPatientProfile)
def get_patient_profile(patient_id: int, db: Session = Depends(get_db)) -> DemoPatientProfile:
    """Return the complete profile for a single fictional patient by ID."""
    patient = db.query(DemoPatient).filter(DemoPatient.id == patient_id).first()
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient with id {patient_id} was not found.",
        )
    return DemoPatientProfile.model_validate(patient)
