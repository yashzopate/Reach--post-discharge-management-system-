"""Gamification and safety-bounded reward engine for REACH."""

from datetime import date, datetime, timedelta, timezone
from sqlalchemy.orm import Session

from ..models import (
    Achievement,
    GamificationProfile,
    RecoveryTask,
    RewardCatalogueItem,
    RewardRedemption,
    RewardTransaction,
)
from ..schemas import (
    AchievementResponse,
    GamificationDashboardResponse,
    RecoveryTaskResponse,
    RewardCatalogueItemResponse,
    RewardRedemptionResponse,
    RewardTransactionResponse,
)
from .notifications_service import create_notification


def get_or_create_profile(db: Session, patient_id: int) -> GamificationProfile:
    profile = (
        db.query(GamificationProfile)
        .filter(GamificationProfile.patient_id == patient_id)
        .first()
    )
    if profile is None:
        profile = GamificationProfile(
            patient_id=patient_id,
            total_points=0,
            current_streak_days=0,
            longest_streak_days=0,
            last_active_date=None,
        )
        db.add(profile)
        db.flush()
    return profile


def update_streak(db: Session, profile: GamificationProfile, activity_date_iso: str) -> None:
    """Update daily streak without penalizing missed/unable events."""
    if profile.last_active_date == activity_date_iso:
        return

    if profile.last_active_date:
        try:
            prev_day = date.fromisoformat(profile.last_active_date)
            curr_day = date.fromisoformat(activity_date_iso)
            if curr_day == prev_day + timedelta(days=1):
                profile.current_streak_days += 1
            elif curr_day > prev_day + timedelta(days=1):
                profile.current_streak_days = 1
        except ValueError:
            profile.current_streak_days = max(1, profile.current_streak_days)
    else:
        profile.current_streak_days = 1

    if profile.current_streak_days > profile.longest_streak_days:
        profile.longest_streak_days = profile.current_streak_days
    profile.last_active_date = activity_date_iso
    profile.updated_at = datetime.now(timezone.utc)
    db.flush()


def _unlock_badge_if_missing(
    db: Session,
    patient_id: int,
    badge_code: str,
    title: str,
    description: str,
) -> None:
    existing = (
        db.query(Achievement)
        .filter(Achievement.patient_id == patient_id, Achievement.badge_code == badge_code)
        .first()
    )
    if existing is None:
        db.add(
            Achievement(
                patient_id=patient_id,
                badge_code=badge_code,
                title=title,
                description=description,
                unlocked_at=datetime.now(timezone.utc),
            )
        )
        create_notification(
            db,
            patient_id=patient_id,
            recipient_role="Patient",
            recipient_name=f"Patient #{patient_id}",
            notification_type="REWARD",
            title=f"Achievement Unlocked: {title}",
            message=description,
            related_event_type="Achievement",
            dedupe_key=f"badge:{patient_id}:{badge_code}",
        )


def award_points_once(
    db: Session,
    *,
    patient_id: int,
    event_key: str,
    points: int,
    reason: str,
    activity_date_iso: str | None = None,
) -> int:
    """Idempotently award points for an event_key. Returns points awarded (0 if duplicate)."""
    if points <= 0:
        return 0

    existing = (
        db.query(RewardTransaction)
        .filter(RewardTransaction.event_key == event_key)
        .first()
    )
    if existing is not None:
        return 0

    profile = get_or_create_profile(db, patient_id)
    profile.total_points += points
    profile.updated_at = datetime.now(timezone.utc)

    if activity_date_iso:
        update_streak(db, profile, activity_date_iso)

    db.add(
        RewardTransaction(
            patient_id=patient_id,
            event_key=event_key,
            points=points,
            reason=reason,
            created_at=datetime.now(timezone.utc),
        )
    )
    db.flush()

    # Unlock milestone badges based on verified progress
    _unlock_badge_if_missing(
        db,
        patient_id,
        "FIRST_RECOVERY_STEP",
        "First Recovery Step",
        "Completed your first verified post-discharge recovery action.",
    )
    if profile.total_points >= 50:
        _unlock_badge_if_missing(
            db,
            patient_id,
            "CONSISTENCY_50",
            "50-Point Care Champion",
            "Earned 50 recovery engagement points through steady post-discharge progress.",
        )
    if profile.current_streak_days >= 3:
        _unlock_badge_if_missing(
            db,
            patient_id,
            "STREAK_3_DAYS",
            "3-Day Recovery Streak",
            "Maintained 3 consecutive days of recovery engagement.",
        )

    return points


def build_gamification_dashboard(
    db: Session, patient_id: int, today_iso: str | None = None
) -> GamificationDashboardResponse:
    """Build complete gamification summary for Patient and Doctor Follow-Up views."""
    today = today_iso or date.today().isoformat()
    profile = get_or_create_profile(db, patient_id)

    all_tasks = (
        db.query(RecoveryTask)
        .filter(RecoveryTask.patient_id == patient_id)
        .order_by(RecoveryTask.scheduled_date.asc(), RecoveryTask.id.asc())
        .all()
    )

    today_tasks = [t for t in all_tasks if t.scheduled_date == today]
    upcoming_tasks = [t for t in all_tasks if t.scheduled_date > today and t.status == "Pending"]
    completed_tasks = [t for t in all_tasks if t.status == "Completed"]

    daily_total = len(today_tasks)
    daily_done = sum(1 for t in today_tasks if t.status == "Completed")
    daily_pct = int(round((daily_done / daily_total) * 100)) if daily_total > 0 else 0

    week_ago = (date.fromisoformat(today) - timedelta(days=7)).isoformat()
    weekly_completed = sum(
        1 for t in completed_tasks if t.scheduled_date >= week_ago
    )

    achievements = (
        db.query(Achievement)
        .filter(Achievement.patient_id == patient_id)
        .order_by(Achievement.unlocked_at.desc())
        .all()
    )
    catalogue = db.query(RewardCatalogueItem).order_by(RewardCatalogueItem.points_cost.asc()).all()
    redemptions = (
        db.query(RewardRedemption)
        .filter(RewardRedemption.patient_id == patient_id)
        .order_by(RewardRedemption.redeemed_at.desc())
        .all()
    )
    transactions = (
        db.query(RewardTransaction)
        .filter(RewardTransaction.patient_id == patient_id)
        .order_by(RewardTransaction.created_at.desc())
        .limit(20)
        .all()
    )

    return GamificationDashboardResponse(
        patient_id=patient_id,
        total_points=profile.total_points,
        current_streak_days=profile.current_streak_days,
        longest_streak_days=profile.longest_streak_days,
        daily_completion_pct=daily_pct,
        weekly_completed_count=weekly_completed,
        today_tasks=[RecoveryTaskResponse.model_validate(t) for t in today_tasks],
        upcoming_tasks=[RecoveryTaskResponse.model_validate(t) for t in upcoming_tasks],
        completed_tasks=[RecoveryTaskResponse.model_validate(t) for t in completed_tasks],
        achievements=[AchievementResponse.model_validate(a) for a in achievements],
        reward_catalogue=[RewardCatalogueItemResponse.model_validate(c) for c in catalogue],
        redemptions=[RewardRedemptionResponse.model_validate(r) for r in redemptions],
        transactions=[RewardTransactionResponse.model_validate(tx) for tx in transactions],
    )
