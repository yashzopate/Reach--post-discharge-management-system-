"""Health-check endpoint to verify FastAPI and SQLite connectivity."""

from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import DemoPatient
from ..schemas import HealthResponse

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health_check(db: Session = Depends(get_db)) -> HealthResponse:
    """Run a lightweight SQL query to confirm SQLite is reachable."""
    db.execute(text("SELECT 1"))
    patient_count = db.query(DemoPatient).count()
    return HealthResponse(
        status="ok",
        database="sqlite-connected",
        patient_count=patient_count,
        timestamp=datetime.now(timezone.utc),
    )
