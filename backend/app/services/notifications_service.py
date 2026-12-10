"""In-app notification routing service.

Strictly enforces REACH notification routing policy:
Doctors must NEVER receive routine medication reminders, daily adherence alerts,
missed-dose alerts, or routine real-time red-flag notifications.
"""

from datetime import datetime, timezone
from sqlalchemy.orm import Session

from ..models import Notification

DISALLOWED_DOCTOR_TYPES = {
    "MEDICATION_REMINDER",
    "CAREGIVER_CONFIRMATION_REQUEST",
    "MISSED_DOSE",
    "RED_FLAG_ALERT",
    "APPOINTMENT_REMINDER",
    "RECOVERY_TASK",
    "REWARD",
}


def create_notification(
    db: Session,
    *,
    patient_id: int,
    recipient_role: str,
    recipient_name: str,
    notification_type: str,
    title: str,
    message: str,
    related_event_type: str = "",
    related_event_id: int | None = None,
    dedupe_key: str | None = None,
) -> Notification | None:
    """Create an in-app notification while enforcing role-routing and deduplication rules."""
    if recipient_role == "Doctor" and notification_type in DISALLOWED_DOCTOR_TYPES:
        raise ValueError(
            f"Notification policy violation: '{notification_type}' must not be routed to Doctor."
        )

    if dedupe_key:
        existing = db.query(Notification).filter(Notification.dedupe_key == dedupe_key).first()
        if existing is not None:
            return existing

    note = Notification(
        patient_id=patient_id,
        recipient_role=recipient_role,
        recipient_name=recipient_name,
        notification_type=notification_type,
        title=title,
        message=message,
        related_event_type=related_event_type,
        related_event_id=related_event_id,
        is_read=False,
        dedupe_key=dedupe_key,
        created_at=datetime.now(timezone.utc),
    )
    db.add(note)
    db.flush()
    return note
