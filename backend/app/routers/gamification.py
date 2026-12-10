"""Gamification dashboard, task completion, and simulated reward redemption endpoints."""

from datetime import date, datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import (
    CaregiverMedicationConfirmation,
    DemoPatient,
    RecoveryTask,
    RewardCatalogueItem,
    RewardRedemption,
    RewardTransaction,
)
from ..schemas import (
    GamificationDashboardResponse,
    RecoveryTaskResponse,
    RedeemRewardRequest,
    RewardRedemptionResponse,
    RecoveryTreeResponse,
)
from ..services.gamification_service import (
    award_points_once,
    build_gamification_dashboard,
    build_recovery_tree,
    get_or_create_profile,
)
from ..services.notifications_service import create_notification

router = APIRouter(prefix="/api/gamification", tags=["gamification"])


def _get_patient_or_404(db: Session, patient_id: int) -> DemoPatient:
    patient = db.query(DemoPatient).filter(DemoPatient.id == patient_id).first()
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient with id {patient_id} was not found.",
        )
    return patient


@router.get("/{patient_id}", response_model=GamificationDashboardResponse)
def get_gamification_dashboard(
    patient_id: int,
    db: Session = Depends(get_db),
) -> GamificationDashboardResponse:
    """Return tasks, streaks, points, achievements, and simulated reward catalogue."""
    _get_patient_or_404(db, patient_id)
    return build_gamification_dashboard(db, patient_id)


@router.get("/{patient_id}/recovery-tree", response_model=RecoveryTreeResponse)
def get_recovery_tree(
    patient_id: int,
    db: Session = Depends(get_db),
) -> RecoveryTreeResponse:
    """Return real patient-specific Recovery Tree progress and safely documented availability."""
    _get_patient_or_404(db, patient_id)
    return RecoveryTreeResponse.model_validate(build_recovery_tree(db, patient_id))


@router.post("/{patient_id}/tasks/{task_id}/complete", response_model=RecoveryTaskResponse)
def complete_recovery_task(
    patient_id: int,
    task_id: int,
    db: Session = Depends(get_db),
) -> RecoveryTaskResponse:
    """Complete a recovery task and idempotently award eligible points."""
    patient = _get_patient_or_404(db, patient_id)
    task = (
        db.query(RecoveryTask)
        .filter(RecoveryTask.id == task_id, RecoveryTask.patient_id == patient_id)
        .first()
    )
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Recovery task {task_id} not found for patient {patient_id}.",
        )
    if task.status == "Completed":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This recovery task has already been completed.",
        )

    # Safety rule: if task explicitly requires caregiver confirmation, check before awarding points
    if task.requires_caregiver_confirmation:
        has_conf = (
            db.query(CaregiverMedicationConfirmation)
            .filter(
                CaregiverMedicationConfirmation.patient_id == patient_id,
                CaregiverMedicationConfirmation.scheduled_date == task.scheduled_date,
                CaregiverMedicationConfirmation.confirmation_status.in_(["Witnessed", "Assisted"]),
            )
            .first()
        )
        if has_conf is None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This task requires caregiver confirmation before completion points can be awarded.",
            )

    now = datetime.now(timezone.utc)
    task.status = "Completed"
    task.completed_at = now
    db.flush()

    awarded = award_points_once(
        db,
        patient_id=patient.id,
        event_key=f"task_complete:{task.id}",
        points=task.points_value,
        reason=f"Completed task: {task.title}",
        activity_date_iso=date.today().isoformat(),
    )
    if awarded > 0:
        create_notification(
            db,
            patient_id=patient.id,
            recipient_role="Patient",
            recipient_name=patient.full_name,
            notification_type="RECOVERY_TASK",
            title=f"+{awarded} Points Earned",
            message=f"Completed '{task.title}'. Keep going with your post-discharge routine!",
            related_event_type="RecoveryTask",
            related_event_id=task.id,
            dedupe_key=f"tasknote:{task.id}",
        )

    db.commit()
    db.refresh(task)
    return RecoveryTaskResponse.model_validate(task)


@router.post("/{patient_id}/redeem", response_model=RewardRedemptionResponse)
def redeem_simulated_reward(
    patient_id: int,
    payload: RedeemRewardRequest,
    db: Session = Depends(get_db),
) -> RewardRedemptionResponse:
    """Redeem a simulated hackathon reward using earned recovery points."""
    patient = _get_patient_or_404(db, patient_id)
    item = (
        db.query(RewardCatalogueItem)
        .filter(RewardCatalogueItem.id == payload.item_id)
        .first()
    )
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Reward item {payload.item_id} not found.",
        )

    profile = get_or_create_profile(db, patient.id)
    if profile.total_points < item.points_cost:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Insufficient points: need {item.points_cost} pts, currently have {profile.total_points} pts."
            ),
        )

    now = datetime.now(timezone.utc)
    profile.total_points -= item.points_cost
    profile.updated_at = now

    redemption = RewardRedemption(
        patient_id=patient.id,
        item_id=item.id,
        item_title=item.title,
        points_spent=item.points_cost,
        redeemed_at=now,
    )
    db.add(redemption)
    db.flush()

    db.add(
        RewardTransaction(
            patient_id=patient.id,
            event_key=f"redeem:{redemption.id}:{now.timestamp()}",
            points=-item.points_cost,
            reason=f"Simulated reward redeemed: {item.title}",
            created_at=now,
        )
    )
    create_notification(
        db,
        patient_id=patient.id,
        recipient_role="Patient",
        recipient_name=patient.full_name,
        notification_type="REWARD",
        title=f"Simulated Reward Redeemed: {item.title}",
        message=(
            f"Redeemed {item.title} for {item.points_cost} points. "
            "Note: Hackathon simulation only — no real commercial gift is issued."
        ),
        related_event_type="RewardRedemption",
        related_event_id=redemption.id,
        dedupe_key=f"redeemnote:{redemption.id}",
    )

    db.commit()
    db.refresh(redemption)
    return RewardRedemptionResponse.model_validate(redemption)
