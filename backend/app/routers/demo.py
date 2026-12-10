"""Foundation overview and Reset Demo Data endpoints."""

from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import DemoPatient
from ..schemas import DemoPatientSummary, OverviewResponse, ResetResponse
from ..seed import reset_demo_data

router = APIRouter(prefix="/api", tags=["foundation"])


@router.get("/overview", response_model=OverviewResponse)
def get_foundation_overview(db: Session = Depends(get_db)) -> OverviewResponse:
    """Return shared SQLite baseline data for verifying frontend-backend integration."""
    patients = db.query(DemoPatient).order_by(DemoPatient.id.asc()).all()
    return OverviewResponse(
        app_name="PostCare AI",
        environment="foundation-dev",
        roles=["Patient", "Guardian", "Duty Nurse", "Doctor", "Pharmacist"],
        supported_languages=["en", "hi", "mr"],
        patients=[DemoPatientSummary.model_validate(p) for p in patients],
        last_synced_at=datetime.now(timezone.utc),
    )


@router.post("/demo/reset", response_model=ResetResponse)
def reset_demo(db: Session = Depends(get_db)) -> ResetResponse:
    """Restore fictional demo baseline records in SQLite."""
    count = reset_demo_data(db)
    return ResetResponse(
        message="Demo baseline restored in SQLite.",
        patient_count=count,
        reset_at=datetime.now(timezone.utc),
    )
