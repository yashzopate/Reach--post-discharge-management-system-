"""In-app notification endpoints enforcing REACH notification routing policy."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Notification
from ..schemas import NotificationResponse

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationResponse])
def list_notifications(
    patient_id: int | None = Query(default=None),
    recipient_role: str | None = Query(default=None),
    unread_only: bool = Query(default=False),
    db: Session = Depends(get_db),
) -> list[NotificationResponse]:
    """List in-app notifications.

    Routine medication, missed-dose, and routine red-flag notifications are stored
    for Patient, Caregiver, or Family recipients—never for Doctor.
    """
    query = db.query(Notification)
    if patient_id is not None:
        query = query.filter(Notification.patient_id == patient_id)
    if recipient_role is not None:
        query = query.filter(Notification.recipient_role == recipient_role)
    if unread_only:
        query = query.filter(Notification.is_read.is_(False))

    notes = query.order_by(Notification.created_at.desc(), Notification.id.desc()).all()
    return [NotificationResponse.model_validate(n) for n in notes]


@router.post("/{notification_id}/read", response_model=NotificationResponse)
def mark_notification_read(
    notification_id: int,
    db: Session = Depends(get_db),
) -> NotificationResponse:
    """Mark a single notification as read."""
    note = db.query(Notification).filter(Notification.id == notification_id).first()
    if note is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Notification {notification_id} not found.",
        )
    note.is_read = True
    db.commit()
    db.refresh(note)
    return NotificationResponse.model_validate(note)


@router.post("/mark-all-read")
def mark_all_notifications_read(
    patient_id: int = Query(...),
    recipient_role: str = Query(...),
    db: Session = Depends(get_db),
) -> dict[str, int]:
    """Mark all notifications for a patient + recipient_role as read."""
    updated = (
        db.query(Notification)
        .filter(
            Notification.patient_id == patient_id,
            Notification.recipient_role == recipient_role,
            Notification.is_read.is_(False),
        )
        .update({"is_read": True})
    )
    db.commit()
    return {"marked_read": updated}
