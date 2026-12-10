"""Gamification and safety-bounded reward engine for REACH."""

from datetime import date, datetime, timedelta, timezone
from sqlalchemy.orm import Session

from ..models import (
    Achievement,
    AdherenceLog,
    CaregiverMedicationConfirmation,
    GamificationProfile,
    MedicationEntry,
    MedicationPlan,
    RecoveryLog,
    RecoveryMilestone,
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


DAILY_ACTIVITY_WEIGHT = 0.70
MILESTONE_WEIGHT = 0.30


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


def derive_schedule_slots(frequency: str, timing: str) -> list[str]:
    """Derive daily dose slots from the existing free-text prescription fields."""
    freq_lower = frequency.lower()
    timing_lower = timing.lower()

    if "thrice" in freq_lower or "three" in freq_lower or "tid" in freq_lower or "3" in freq_lower:
        return ["08:00 (Morning)", "14:00 (Afternoon)", "20:00 (Night)"]
    if "twice" in freq_lower or "two" in freq_lower or "bid" in freq_lower or "2" in freq_lower:
        return ["08:00 (Morning)", "20:00 (Night)"]
    if "night" in timing_lower or "bedtime" in timing_lower or "hs" in freq_lower:
        return ["21:00 (Night)"]
    if "afternoon" in timing_lower or "lunch" in timing_lower:
        return ["13:30 (Afternoon)"]
    if "sos" in freq_lower or "needed" in freq_lower:
        return ["As Needed (SOS)"]
    return ["08:30 (Morning)"]


def clamp_percentage(value: float) -> float:
    return max(0.0, min(100.0, value))


def calculate_percentage(completed: int, total: int) -> float:
    if total <= 0:
        return 0.0
    return clamp_percentage((completed / total) * 100.0)


def get_tree_stage(progress_pct: float) -> str:
    progress_pct = clamp_percentage(progress_pct)
    if progress_pct < 20:
        return "Seed"
    if progress_pct < 40:
        return "Sprout"
    if progress_pct < 60:
        return "Sapling"
    if progress_pct < 80:
        return "Growing Tree"
    return "Flourishing Tree"


def build_recovery_tree(db: Session, patient_id: int) -> dict:
    """Build a real, patient-specific, de-duplicated engagement progress response."""
    today = date.today()
    today_iso = today.isoformat()

    # Medication activities: each entry/date/slot is one occurrence.
    medication_occurrences: dict[tuple[int, str, str], bool] = {}
    approved_plans = (
        db.query(MedicationPlan)
        .filter(
            MedicationPlan.patient_id == patient_id,
            MedicationPlan.status == "Approved",
        )
        .all()
    )
    for plan in approved_plans:
        entries = db.query(MedicationEntry).filter(MedicationEntry.plan_id == plan.id).all()
        for entry in entries:
            try:
                entry_start = date.fromisoformat(entry.start_date)
                entry_end = date.fromisoformat(entry.end_date)
            except ValueError:
                continue

            effective_end = min(entry_end, today)
            if effective_end < entry_start:
                continue

            for slot in derive_schedule_slots(entry.frequency, entry.timing):
                occurrence_date = entry_start
                while occurrence_date <= effective_end:
                    key = (entry.id, occurrence_date.isoformat(), slot)
                    medication_occurrences[key] = False
                    occurrence_date += timedelta(days=1)

    taken_logs = (
        db.query(AdherenceLog)
        .filter(
            AdherenceLog.patient_id == patient_id,
            AdherenceLog.action == "Taken",
            AdherenceLog.scheduled_date <= today_iso,
        )
        .all()
    )
    confirmations = (
        db.query(CaregiverMedicationConfirmation)
        .filter(
            CaregiverMedicationConfirmation.patient_id == patient_id,
            CaregiverMedicationConfirmation.confirmation_status.in_(["Witnessed", "Assisted"]),
        )
        .all()
    )

    confirmed_slots = {
        (item.entry_id, item.scheduled_date, item.scheduled_slot)
        for item in confirmations
    }

    activity_completed = 0
    activity_total = len(medication_occurrences)
    medication_provenance: dict[tuple[int, str, str], str] = {}

    for log in taken_logs:
        key = (log.entry_id, log.scheduled_date, log.scheduled_slot)
        if key not in medication_occurrences:
            continue
        medication_occurrences[key] = True

    for key, completed in medication_occurrences.items():
        if completed:
            activity_completed += 1
            medication_provenance[key] = "Caregiver" if key in confirmed_slots else "Patient"

    # Recovery tasks are counted once, excluding medication tasks and future/cancelled/superseded rows.
    tasks = (
        db.query(RecoveryTask)
        .filter(
            RecoveryTask.patient_id == patient_id,
            RecoveryTask.scheduled_date <= today_iso,
        )
        .all()
    )

    distinct_tasks: dict[str, RecoveryTask] = {}
    for task in tasks:
        if task.status in {"Cancelled", "Superseded", "Skipped_Clinically"}:
            continue
        if task.source_type == "MedicationPlan":
            continue
        if task.task_type in {"Appointment Prep", "Recovery Check-In"}:
            continue
        key = task.dedupe_key or f"task:{task.id}"
        if key not in distinct_tasks:
            distinct_tasks[key] = task

    for task in distinct_tasks.values():
        activity_total += 1
        if task.status == "Completed" and task.completed_at is not None:
            try:
                completion_date = task.completed_at.date().isoformat()
            except AttributeError:
                completion_date = str(task.completed_at)[:10]
            if completion_date <= today_iso:
                activity_completed += 1

    # Recovery check-ins: count each due task once and accept only a matching real check-in or valid task completion.
    checkin_dates: set[str] = set()
    for task in tasks:
        if task.task_type != "Recovery Check-In":
            continue
        if task.status in {"Cancelled", "Superseded", "Skipped_Clinically"}:
            continue
        if task.scheduled_date <= today_iso:
            checkin_dates.add(task.scheduled_date)

    logs_by_date = {
        item.logged_at.date().isoformat(): item
        for item in db.query(RecoveryLog).filter(RecoveryLog.patient_id == patient_id).all()
        if item.logged_at is not None and item.logged_at.date() <= today
    }

    for scheduled_date in checkin_dates:
        activity_total += 1
        matching_task = next(
            (
                task for task in tasks
                if task.task_type == "Recovery Check-In"
                and task.scheduled_date == scheduled_date
                and task.status == "Completed"
                and task.completed_at is not None
            ),
            None,
        )
        if scheduled_date in logs_by_date:
            activity_completed += 1
        elif matching_task is not None:
            activity_completed += 1

    daily_activity_score = calculate_percentage(activity_completed, activity_total)

    # Clinician-approved milestones. Pending, cancelled, inactive, or unapproved records never count.
    milestones = (
        db.query(RecoveryMilestone)
        .filter(
            RecoveryMilestone.patient_id == patient_id,
            RecoveryMilestone.is_active.is_(True),
            RecoveryMilestone.status.in_(["Approved", "Completed"]),
        )
        .all()
    )
    applicable_milestones = [
        milestone for milestone in milestones
        if milestone.due_date is None or milestone.due_date <= today_iso
    ]
    milestone_completed = sum(
        1 for milestone in applicable_milestones
        if milestone.completed_at is not None
        and milestone.status in {"Approved", "Completed"}
        and milestone.completed_at.date() <= today
    )
    milestone_total = len(applicable_milestones)
    milestone_score = calculate_percentage(milestone_completed, milestone_total)

    activity_available = activity_total > 0
    milestone_available = milestone_total > 0

    if activity_available and milestone_available:
        combined = (
            (daily_activity_score * DAILY_ACTIVITY_WEIGHT)
            + (milestone_score * MILESTONE_WEIGHT)
        )
    elif activity_available:
        combined = daily_activity_score
    elif milestone_available:
        combined = milestone_score
    else:
        combined = 0.0

    combined = clamp_percentage(combined)

    profile = get_or_create_profile(db, patient_id)
    highest = float(profile.highest_tree_progress_pct or 0.0)
    if combined > highest:
        profile.highest_tree_progress_pct = combined
        profile.updated_at = datetime.now(timezone.utc)
        db.commit()
        highest = combined

    overall = round(highest, 1)

    return {
        "patient_id": patient_id,
        "overall_progress_pct": overall,
        "daily_activity_score_pct": round(daily_activity_score, 1),
        "milestone_score_pct": round(milestone_score, 1),
        "current_stage": get_tree_stage(overall),
        "highest_progress_pct": round(highest, 1),
        "completed_eligible_activities": activity_completed,
        "total_eligible_activities": activity_total,
        "completed_applicable_milestones": milestone_completed,
        "total_applicable_milestones": milestone_total,
        "daily_activity_available": activity_available,
        "milestone_available": milestone_available,
        "has_eligible_records": activity_available or milestone_available,
        "last_updated_at": datetime.now(timezone.utc),
        "calculation_version": "recovery-tree-v1",
        "daily_activity_weight": DAILY_ACTIVITY_WEIGHT,
        "milestone_weight": MILESTONE_WEIGHT,
    }
