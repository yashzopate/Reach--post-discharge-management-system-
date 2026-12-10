"""REACH Adhere patient medication schedule, adherence logs, caregiver confirmations, and missed-dose rules."""

from datetime import date, datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from ..models import (
    AdherenceLog,
    CaregiverLink,
    CaregiverMedicationConfirmation,
    DemoPatient,
    MedicationEntry,
    MedicationPlan,
    RecoveryTask,
)
from ..schemas import (
    AdherenceHistoryEntry,
    AdherenceHistoryResponse,
    AdherenceLogResponse,
    CaregiverConfirmationResponse,
    CaregiverConfirmRequest,
    CaregiverLinkResponse,
    CaregiverLinkUpdate,
    MissedDoseCheckRequest,
    PatientDoseActionRequest,
    ScheduledDoseItem,
)
from ..services.gamification_service import award_points_once
from ..services.notifications_service import create_notification

router = APIRouter(prefix="/api", tags=["reach-adhere-patient"])


def _derive_slots(frequency: str, timing: str) -> list[str]:
    """Deterministically map clinician-written frequency/timing into daily dose slots."""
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


def _check_discrepancy(
    patient_log: AdherenceLog | None,
    caregiver_conf: CaregiverMedicationConfirmation | None,
) -> tuple[bool, str | None]:
    """Preserve and flag disagreements between patient and caregiver logs without overwriting."""
    if patient_log is None or caregiver_conf is None:
        return False, None

    if patient_log.action == "Taken" and caregiver_conf.confirmation_status == "Not Witnessed":
        return (
            True,
            "Discrepancy preserved: Patient reported Taken, caregiver recorded Not Witnessed.",
        )
    if (
        patient_log.action in ("Unable to Take", "Missed")
        and caregiver_conf.confirmation_status in ("Witnessed", "Assisted")
    ):
        return (
            True,
            f"Discrepancy preserved: Patient record is {patient_log.action}, caregiver recorded {caregiver_conf.confirmation_status}.",
        )
    return False, None


def _get_patient_or_404(db: Session, patient_id: int) -> DemoPatient:
    patient = db.query(DemoPatient).filter(DemoPatient.id == patient_id).first()
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient with id {patient_id} was not found.",
        )
    return patient


def _notify_caregiver_and_family_for_missed_or_unable(
    db: Session,
    *,
    patient: DemoPatient,
    med_name: str,
    slot: str,
    sched_date: str,
    event_kind: str,
    reason_suffix: str,
    event_id: int,
) -> None:
    """Route missed-dose / unable-to-take alerts strictly to Patient & Caregiver/Family, never Doctor."""
    link = db.query(CaregiverLink).filter(CaregiverLink.patient_id == patient.id).first()

    # Always notify the patient cleanly without shaming or recommending extra doses
    create_notification(
        db,
        patient_id=patient.id,
        recipient_role="Patient",
        recipient_name=patient.full_name,
        notification_type="MISSED_DOSE",
        title=f"{event_kind}: {med_name}",
        message=(
            f"{med_name} ({slot} on {sched_date}) was marked {event_kind}.{reason_suffix} "
            "Do not take extra doses to make up for a missed dose; follow your clinician's guidance."
        ),
        related_event_type="AdherenceLog",
        related_event_id=event_id,
        dedupe_key=f"missed:patient:{event_id}:{sched_date}:{slot}:{event_kind}",
    )

    if link is None or not link.caregiver_enabled:
        return

    if link.notify_caregiver_missed_dose:
        create_notification(
            db,
            patient_id=patient.id,
            recipient_role="Caregiver",
            recipient_name=link.caregiver_name,
            notification_type="MISSED_DOSE",
            title=f"{event_kind} Alert for {patient.full_name}",
            message=(
                f"{patient.full_name} — {med_name} ({slot} on {sched_date}) recorded as {event_kind}.{reason_suffix}"
            ),
            related_event_type="AdherenceLog",
            related_event_id=event_id,
            dedupe_key=f"missed:cg:{event_id}:{sched_date}:{slot}:{event_kind}",
        )

    # If assigned caregiver is non-family and separate family contact is linked & enabled
    if (
        link.relationship_type == "Non-Family Caregiver"
        and link.family_contact_name
        and link.notify_family_missed_dose
    ):
        create_notification(
            db,
            patient_id=patient.id,
            recipient_role="Family",
            recipient_name=link.family_contact_name,
            notification_type="MISSED_DOSE",
            title=f"Family Update: {event_kind} ({patient.full_name})",
            message=(
                f"Family notification for {patient.full_name}: {med_name} ({slot} on {sched_date}) "
                f"was marked {event_kind}.{reason_suffix}"
            ),
            related_event_type="AdherenceLog",
            related_event_id=event_id,
            dedupe_key=f"missed:family:{event_id}:{sched_date}:{slot}:{event_kind}",
        )


@router.get("/patients/{patient_id}/caregiver-link", response_model=CaregiverLinkResponse)
def get_caregiver_link(patient_id: int, db: Session = Depends(get_db)) -> CaregiverLinkResponse:
    """Get caregiver and separate family contact configuration for a patient."""
    patient = _get_patient_or_404(db, patient_id)
    link = db.query(CaregiverLink).filter(CaregiverLink.patient_id == patient_id).first()
    if link is None:
        link = CaregiverLink(
            patient_id=patient.id,
            caregiver_enabled=True,
            caregiver_name=patient.guardian_name or "Assigned Caregiver",
            caregiver_contact=patient.guardian_contact or "+91 98200 00999",
            relationship_type="Family",
        )
        db.add(link)
        db.commit()
        db.refresh(link)
    return CaregiverLinkResponse.model_validate(link)


@router.put("/patients/{patient_id}/caregiver-link", response_model=CaregiverLinkResponse)
def update_caregiver_link(
    patient_id: int,
    payload: CaregiverLinkUpdate,
    db: Session = Depends(get_db),
) -> CaregiverLinkResponse:
    """Update caregiver relationship type, separate family contact, and notification preferences."""
    _get_patient_or_404(db, patient_id)
    link = db.query(CaregiverLink).filter(CaregiverLink.patient_id == patient_id).first()
    if link is None:
        link = CaregiverLink(patient_id=patient_id, caregiver_name=payload.caregiver_name, caregiver_contact=payload.caregiver_contact)
        db.add(link)

    link.caregiver_enabled = payload.caregiver_enabled
    link.caregiver_name = payload.caregiver_name
    link.caregiver_contact = payload.caregiver_contact
    link.relationship_type = payload.relationship_type
    link.family_contact_name = (
        payload.family_contact_name.strip()
        if payload.family_contact_name and payload.family_contact_name.strip()
        else None
    )
    link.family_contact_phone = (
        payload.family_contact_phone.strip()
        if payload.family_contact_phone and payload.family_contact_phone.strip()
        else None
    )
    link.notify_caregiver_missed_dose = payload.notify_caregiver_missed_dose
    link.notify_family_missed_dose = payload.notify_family_missed_dose
    link.notify_family_red_flag = payload.notify_family_red_flag
    link.notify_caregiver_appointments = payload.notify_caregiver_appointments
    link.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(link)
    return CaregiverLinkResponse.model_validate(link)


@router.get("/patients/{patient_id}/medication-schedule", response_model=list[ScheduledDoseItem])
def get_patient_medication_schedule(
    patient_id: int,
    target_date: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[ScheduledDoseItem]:
    """Generate the patient's daily medication schedule strictly from Approved plans."""
    patient = _get_patient_or_404(db, patient_id)
    sched_date = target_date or date.today().isoformat()

    approved_plans = (
        db.query(MedicationPlan)
        .options(joinedload(MedicationPlan.entries))
        .filter(
            MedicationPlan.patient_id == patient_id,
            MedicationPlan.status == "Approved",
        )
        .order_by(MedicationPlan.version.desc(), MedicationPlan.id.desc())
        .all()
    )

    if not approved_plans:
        return []

    logs = (
        db.query(AdherenceLog)
        .filter(
            AdherenceLog.patient_id == patient_id,
            AdherenceLog.scheduled_date == sched_date,
        )
        .all()
    )
    log_map = {(l.entry_id, l.scheduled_slot): l for l in logs}

    confs = (
        db.query(CaregiverMedicationConfirmation)
        .filter(
            CaregiverMedicationConfirmation.patient_id == patient_id,
            CaregiverMedicationConfirmation.scheduled_date == sched_date,
        )
        .all()
    )
    conf_map = {(c.entry_id, c.scheduled_slot): c for c in confs}

    schedule: list[ScheduledDoseItem] = []
    created_reminders = False

    for plan in approved_plans:
        for entry in plan.entries:
            if not (entry.start_date <= sched_date <= entry.end_date):
                continue
            slots = _derive_slots(entry.frequency, entry.timing)
            for slot in slots:
                p_log = log_map.get((entry.id, slot))
                c_conf = conf_map.get((entry.id, slot))
                has_disc, disc_note = _check_discrepancy(p_log, c_conf)

                # Create in-app medication reminder for Patient if slot has no patient action yet
                if p_log is None:
                    create_notification(
                        db,
                        patient_id=patient.id,
                        recipient_role="Patient",
                        recipient_name=patient.full_name,
                        notification_type="MEDICATION_REMINDER",
                        title=f"Medication Reminder: {entry.medicine_name} ({entry.strength})",
                        message=(
                            f"Scheduled for {slot} • {entry.dosage} ({entry.route}) • "
                            f"{entry.timing}. {entry.additional_instructions}"
                        ).strip(),
                        related_event_type="MedicationEntry",
                        related_event_id=entry.id,
                        dedupe_key=f"medrem:{patient.id}:{entry.id}:{sched_date}:{slot}",
                    )
                    # Ensure corresponding daily medication task exists for gamification
                    t_key = f"medtask:{patient.id}:{entry.id}:{sched_date}:{slot}"
                    if (
                        db.query(RecoveryTask)
                        .filter(RecoveryTask.dedupe_key == t_key)
                        .first()
                        is None
                    ):
                        db.add(
                            RecoveryTask(
                                patient_id=patient.id,
                                source_type="MedicationPlan",
                                source_ref_id=plan.id,
                                task_type="Medication",
                                title=f"Take {entry.medicine_name} {entry.strength} ({slot})",
                                description=f"{entry.dosage} • {entry.timing}",
                                scheduled_date=sched_date,
                                requires_caregiver_confirmation=False,
                                status="Pending",
                                points_value=10,
                                dedupe_key=t_key,
                            )
                        )
                    created_reminders = True

                schedule.append(
                    ScheduledDoseItem(
                        plan_id=plan.id,
                        entry_id=entry.id,
                        medicine_name=entry.medicine_name,
                        strength=entry.strength,
                        dosage=entry.dosage,
                        route=entry.route,
                        frequency=entry.frequency,
                        timing=entry.timing,
                        additional_instructions=entry.additional_instructions,
                        start_date=entry.start_date,
                        end_date=entry.end_date,
                        scheduled_date=sched_date,
                        scheduled_slot=slot,
                        patient_log=AdherenceLogResponse.model_validate(p_log) if p_log else None,
                        caregiver_confirmation=(
                            CaregiverConfirmationResponse.model_validate(c_conf) if c_conf else None
                        ),
                        has_discrepancy=has_disc,
                        discrepancy_note=disc_note,
                    )
                )

    if created_reminders:
        db.commit()

    return schedule


@router.post("/adherence/patient-action", response_model=AdherenceLogResponse)
def record_patient_dose_action(
    payload: PatientDoseActionRequest,
    db: Session = Depends(get_db),
) -> AdherenceLogResponse:
    """Record Taken, Snooze, or Unable to Take for an approved medication dose."""
    patient = _get_patient_or_404(db, payload.patient_id)
    plan = (
        db.query(MedicationPlan)
        .filter(
            MedicationPlan.id == payload.plan_id,
            MedicationPlan.patient_id == payload.patient_id,
            MedicationPlan.status == "Approved",
        )
        .first()
    )
    if plan is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Adherence can only be recorded for an Approved medication plan.",
        )

    entry = (
        db.query(MedicationEntry)
        .filter(MedicationEntry.id == payload.entry_id, MedicationEntry.plan_id == plan.id)
        .first()
    )
    if entry is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Medication entry not found in the specified approved plan.",
        )

    now = datetime.now(timezone.utc)
    existing = (
        db.query(AdherenceLog)
        .filter(
            AdherenceLog.entry_id == payload.entry_id,
            AdherenceLog.scheduled_date == payload.scheduled_date,
            AdherenceLog.scheduled_slot == payload.scheduled_slot,
        )
        .first()
    )

    if existing is not None and existing.action == "Taken" and payload.action == "Taken":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This scheduled dose has already been marked Taken.",
        )

    if existing is None:
        existing = AdherenceLog(
            patient_id=payload.patient_id,
            plan_id=payload.plan_id,
            entry_id=payload.entry_id,
            scheduled_date=payload.scheduled_date,
            scheduled_slot=payload.scheduled_slot,
            action=payload.action,
            acted_by_role="Patient",
        )
        db.add(existing)

    existing.action = payload.action
    existing.snooze_until = (
        now + timedelta(minutes=payload.snooze_minutes)
        if payload.action == "Snoozed"
        else None
    )
    existing.unable_reason = payload.unable_reason if payload.action == "Unable to Take" else None
    existing.acted_by_role = "Patient"
    existing.acted_at = now
    db.flush()

    t_key = f"medtask:{patient.id}:{entry.id}:{payload.scheduled_date}:{payload.scheduled_slot}"
    task = db.query(RecoveryTask).filter(RecoveryTask.dedupe_key == t_key).first()

    if payload.action == "Taken":
        if task is not None:
            task.status = "Completed"
            task.completed_at = now
        # Idempotent reward points (never duplicated)
        award_points_once(
            db,
            patient_id=patient.id,
            event_key=f"dose_taken:{entry.id}:{payload.scheduled_date}:{payload.scheduled_slot}",
            points=10,
            reason=f"Completed dose: {entry.medicine_name} ({payload.scheduled_slot})",
            activity_date_iso=payload.scheduled_date,
        )
        # Notify caregiver if caregiver involvement is enabled
        link = db.query(CaregiverLink).filter(CaregiverLink.patient_id == patient.id).first()
        if link and link.caregiver_enabled:
            create_notification(
                db,
                patient_id=patient.id,
                recipient_role="Caregiver",
                recipient_name=link.caregiver_name,
                notification_type="CAREGIVER_CONFIRMATION_REQUEST",
                title=f"Confirm Dose for {patient.full_name}",
                message=(
                    f"{patient.full_name} reported taking {entry.medicine_name} ({entry.strength}) "
                    f"for {payload.scheduled_slot}. Please record whether you witnessed or assisted."
                ),
                related_event_type="AdherenceLog",
                related_event_id=existing.id,
                dedupe_key=f"cgreq:{entry.id}:{payload.scheduled_date}:{payload.scheduled_slot}",
            )
    elif payload.action == "Unable to Take":
        # Never penalize clinically appropriate Unable to Take actions
        if task is not None:
            task.status = "Skipped_Clinically"
            task.completed_at = now
        _notify_caregiver_and_family_for_missed_or_unable(
            db,
            patient=patient,
            med_name=f"{entry.medicine_name} ({entry.strength})",
            slot=payload.scheduled_slot,
            sched_date=payload.scheduled_date,
            event_kind="Unable to Take",
            reason_suffix=f" Reason: {payload.unable_reason}.",
            event_id=existing.id,
        )

    db.commit()
    db.refresh(existing)
    return AdherenceLogResponse.model_validate(existing)


@router.post("/adherence/caregiver-confirm", response_model=CaregiverConfirmationResponse)
def record_caregiver_confirmation(
    payload: CaregiverConfirmRequest,
    db: Session = Depends(get_db),
) -> CaregiverConfirmationResponse:
    """Record independent caregiver Witnessed/Assisted/Not Witnessed confirmation."""
    _get_patient_or_404(db, payload.patient_id)
    plan = (
        db.query(MedicationPlan)
        .filter(
            MedicationPlan.id == payload.plan_id,
            MedicationPlan.patient_id == payload.patient_id,
            MedicationPlan.status == "Approved",
        )
        .first()
    )
    if plan is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Caregiver confirmation applies only to Approved medication plans.",
        )

    duplicate = (
        db.query(CaregiverMedicationConfirmation)
        .filter(
            CaregiverMedicationConfirmation.entry_id == payload.entry_id,
            CaregiverMedicationConfirmation.scheduled_date == payload.scheduled_date,
            CaregiverMedicationConfirmation.scheduled_slot == payload.scheduled_slot,
        )
        .first()
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Caregiver confirmation has already been recorded for this dose slot.",
        )

    conf = CaregiverMedicationConfirmation(
        patient_id=payload.patient_id,
        plan_id=payload.plan_id,
        entry_id=payload.entry_id,
        scheduled_date=payload.scheduled_date,
        scheduled_slot=payload.scheduled_slot,
        confirmation_status=payload.confirmation_status,
        caregiver_name=payload.caregiver_name,
        notes=payload.notes.strip(),
        confirmed_at=datetime.now(timezone.utc),
    )
    db.add(conf)
    db.commit()
    db.refresh(conf)
    return CaregiverConfirmationResponse.model_validate(conf)


@router.post("/adherence/check-missed")
def mark_missed_doses(
    payload: MissedDoseCheckRequest,
    db: Session = Depends(get_db),
) -> dict[str, int]:
    """Detect or simulate missed doses for unlogged approved slots and notify Patient & Caregiver/Family."""
    patient = _get_patient_or_404(db, payload.patient_id)
    approved_plans = (
        db.query(MedicationPlan)
        .options(joinedload(MedicationPlan.entries))
        .filter(
            MedicationPlan.patient_id == patient.id,
            MedicationPlan.status == "Approved",
        )
        .all()
    )

    marked_count = 0
    now = datetime.now(timezone.utc)

    for plan in approved_plans:
        for entry in plan.entries:
            if payload.entry_id is not None and entry.id != payload.entry_id:
                continue
            if not (entry.start_date <= payload.scheduled_date <= entry.end_date):
                continue
            for slot in _derive_slots(entry.frequency, entry.timing):
                if payload.scheduled_slot is not None and slot != payload.scheduled_slot:
                    continue
                existing = (
                    db.query(AdherenceLog)
                    .filter(
                        AdherenceLog.entry_id == entry.id,
                        AdherenceLog.scheduled_date == payload.scheduled_date,
                        AdherenceLog.scheduled_slot == slot,
                    )
                    .first()
                )
                if existing is not None and existing.action in ("Taken", "Unable to Take", "Missed"):
                    continue

                if existing is None:
                    existing = AdherenceLog(
                        patient_id=patient.id,
                        plan_id=plan.id,
                        entry_id=entry.id,
                        scheduled_date=payload.scheduled_date,
                        scheduled_slot=slot,
                        action="Missed",
                        acted_by_role="System",
                        acted_at=now,
                    )
                    db.add(existing)
                    db.flush()
                else:
                    existing.action = "Missed"
                    existing.acted_by_role = "System"
                    existing.acted_at = now
                    db.flush()

                _notify_caregiver_and_family_for_missed_or_unable(
                    db,
                    patient=patient,
                    med_name=f"{entry.medicine_name} ({entry.strength})",
                    slot=slot,
                    sched_date=payload.scheduled_date,
                    event_kind="Missed Dose",
                    reason_suffix="",
                    event_id=existing.id,
                )
                marked_count += 1

    db.commit()
    return {"missed_marked": marked_count}


@router.get("/patients/{patient_id}/adherence-history", response_model=AdherenceHistoryResponse)
def get_patient_adherence_history(
    patient_id: int,
    db: Session = Depends(get_db),
) -> AdherenceHistoryResponse:
    """Return chronological patient adherence actions, caregiver confirmations, and discrepancies."""
    _get_patient_or_404(db, patient_id)

    logs = (
        db.query(AdherenceLog)
        .filter(AdherenceLog.patient_id == patient_id)
        .order_by(AdherenceLog.scheduled_date.desc(), AdherenceLog.acted_at.desc())
        .all()
    )
    confs = (
        db.query(CaregiverMedicationConfirmation)
        .filter(CaregiverMedicationConfirmation.patient_id == patient_id)
        .order_by(CaregiverMedicationConfirmation.confirmed_at.desc())
        .all()
    )
    entries_by_id = {
        e.id: e
        for e in db.query(MedicationEntry)
        .join(MedicationPlan, MedicationEntry.plan_id == MedicationPlan.id)
        .filter(MedicationPlan.patient_id == patient_id)
        .all()
    }

    log_map = {(l.entry_id, l.scheduled_date, l.scheduled_slot): l for l in logs}
    conf_map = {(c.entry_id, c.scheduled_date, c.scheduled_slot): c for c in confs}
    all_keys = sorted(
        set(log_map.keys()) | set(conf_map.keys()),
        key=lambda k: (k[1], k[2]),
        reverse=True,
    )

    records: list[AdherenceHistoryEntry] = []
    discrepancy_count = 0
    for key in all_keys:
        entry_id, s_date, s_slot = key
        p_log = log_map.get(key)
        c_conf = conf_map.get(key)
        entry = entries_by_id.get(entry_id)
        has_disc, _ = _check_discrepancy(p_log, c_conf)
        if has_disc:
            discrepancy_count += 1

        records.append(
            AdherenceHistoryEntry(
                entry_id=entry_id,
                medicine_name=entry.medicine_name if entry else f"Entry #{entry_id}",
                strength=entry.strength if entry else "",
                scheduled_date=s_date,
                scheduled_slot=s_slot,
                patient_action=p_log.action if p_log else None,
                unable_reason=p_log.unable_reason if p_log else None,
                patient_acted_at=p_log.acted_at if p_log else None,
                caregiver_status=c_conf.confirmation_status if c_conf else None,
                caregiver_name=c_conf.caregiver_name if c_conf else None,
                caregiver_confirmed_at=c_conf.confirmed_at if c_conf else None,
                has_discrepancy=has_disc,
            )
        )

    taken_count = sum(1 for l in logs if l.action == "Taken")
    unable_count = sum(1 for l in logs if l.action == "Unable to Take")
    missed_count = sum(1 for l in logs if l.action == "Missed")
    snoozed_count = sum(1 for l in logs if l.action == "Snoozed")
    # Clinically appropriate Unable to Take does not reduce adherence numerator unfairly vs missed,
    # while denominator tracks scheduled completed/missed outcomes transparently.
    outcomes = taken_count + missed_count
    adherence_pct = round((taken_count / outcomes) * 100, 1) if outcomes > 0 else 100.0 if taken_count > 0 else 0.0

    return AdherenceHistoryResponse(
        patient_id=patient_id,
        total_logged_events=len(records),
        taken_count=taken_count,
        unable_count=unable_count,
        missed_count=missed_count,
        snoozed_count=snoozed_count,
        caregiver_confirmed_count=len(confs),
        discrepancy_count=discrepancy_count,
        adherence_rate_pct=adherence_pct,
        records=records,
    )
