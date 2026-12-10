"""REACH Care endpoints: recovery check-ins, illustrative red-flag detection, appointments, observations, and Doctor Follow-Up Summary."""

import json
from datetime import date, datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from ..models import (
    Appointment,
    CaregiverLink,
    CareTeamObservation,
    DemoPatient,
    MedicationPlan,
    RecoveryLog,
    RecoveryTask,
    RedFlagEvent,
)
from ..schemas import (
    AppointmentCreate,
    AppointmentResponse,
    AppointmentUpdate,
    CaregiverLinkResponse,
    CareTeamObservationCreate,
    CareTeamObservationResponse,
    DemoPatientProfile,
    DoctorFollowUpSummaryResponse,
    MedicationPlanResponse,
    RecoveryCheckInCreate,
    RecoveryCheckInResult,
    RecoveryLogResponse,
    RedFlagEventResponse,
)
from ..services.gamification_service import award_points_once, build_gamification_dashboard
from ..services.notifications_service import create_notification
from .adherence import get_patient_adherence_history
from .medications import _serialize_plan

router = APIRouter(prefix="/api", tags=["reach-care"])


# Configurable illustrative demo red-flag rules (explicitly NOT clinically validated algorithms)
ILLUSTRATIVE_RED_FLAG_RULES = [
    {
        "symptom": "Chest pain",
        "severity": "HIGH",
        "procedures": ["PTCA", "Angioplasty", "Cardiac", "ALL"],
        "rule": "Illustrative Cardiac/General Rule: Chest pain post-discharge",
        "guidance": (
            "URGENT EMERGENCY GUIDANCE (Demo): Chest pain after discharge requires immediate medical "
            "attention. Call your local emergency ambulance service (108 / 112 in India) or go to the "
            "nearest Emergency Department right away. Do not wait for family confirmation or try to drive yourself."
        ),
    },
    {
        "symptom": "Severe breathlessness",
        "severity": "HIGH",
        "procedures": ["ALL"],
        "rule": "Illustrative Respiratory/Cardiac Rule: Severe shortness of breath",
        "guidance": (
            "URGENT EMERGENCY GUIDANCE (Demo): Severe breathlessness requires immediate evaluation. "
            "Call emergency medical services (108 / 112) or visit the nearest Emergency Department immediately. "
            "Do not delay emergency care."
        ),
    },
    {
        "symptom": "Heavy bleeding",
        "severity": "HIGH",
        "procedures": ["LSCS", "C-Section", "Surgical", "ALL"],
        "rule": "Illustrative Post-Surgical / Post-LSCS Rule: Heavy bleeding",
        "guidance": (
            "URGENT EMERGENCY GUIDANCE (Demo): Heavy or uncontrolled bleeding requires immediate urgent care. "
            "Go to the nearest hospital Emergency / OBGYN casualty unit or call emergency services (108 / 112) immediately."
        ),
    },
    {
        "symptom": "Wound redness or pus",
        "severity": "MODERATE",
        "procedures": ["LSCS", "Appendectomy", "Surgical", "ALL"],
        "rule": "Illustrative Surgical Site Rule: Signs of wound infection",
        "guidance": (
            "PROMPT CARE GUIDANCE (Demo): Wound redness, warmth, swelling, or pus may indicate infection. "
            "Keep the area clean and dry, do not apply unprescribed ointments, and contact your hospital surgical "
            "step-down desk or seek same-day clinical assessment. If accompanied by high fever or spreading pain, visit Emergency."
        ),
    },
    {
        "symptom": "Severe or worsening pain",
        "severity": "HIGH",
        "procedures": ["ALL"],
        "rule": "Illustrative Pain Rule: Severe or worsening post-op pain",
        "guidance": (
            "URGENT CARE GUIDANCE (Demo): Severe or rapidly worsening pain requires prompt medical evaluation. "
            "Seek immediate care at the hospital emergency or urgent triage desk—do not take extra medication doses."
        ),
    },
    {
        "symptom": "Fainting or dizziness",
        "severity": "HIGH",
        "procedures": ["ALL"],
        "rule": "Illustrative Hemodynamic Rule: Fainting or severe dizziness",
        "guidance": (
            "URGENT EMERGENCY GUIDANCE (Demo): Sit or lie down safely immediately and seek urgent medical help "
            "(108 / 112 or nearest Emergency Department). Do not wait for caregiver confirmation before seeking help."
        ),
    },
]


def _get_patient_or_404(db: Session, patient_id: int) -> DemoPatient:
    patient = db.query(DemoPatient).filter(DemoPatient.id == patient_id).first()
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient with id {patient_id} was not found.",
        )
    return patient


def _evaluate_red_flags(
    patient: DemoPatient,
    payload: RecoveryCheckInCreate,
) -> list[dict[str, str]]:
    """Run illustrative procedure-aware red-flag checks (not diagnostic)."""
    matched: list[dict[str, str]] = []
    reported_lower = {s.strip().lower(): s.strip() for s in payload.symptoms if s.strip()}

    for rule in ILLUSTRATIVE_RED_FLAG_RULES:
        sym_key = rule["symptom"].lower()
        if sym_key in reported_lower:
            proc_match = any(
                tag == "ALL" or tag.lower() in patient.procedure.lower()
                for tag in rule["procedures"]
            )
            if proc_match:
                matched.append(
                    {
                        "symptom": reported_lower[sym_key],
                        "rule": rule["rule"],
                        "severity": rule["severity"],
                        "guidance": rule["guidance"],
                    }
                )

    # Numeric thresholds (high fever or pain >= 8)
    if payload.temperature_c is not None and payload.temperature_c >= 38.5:
        matched.append(
            {
                "symptom": f"High fever ({payload.temperature_c}°C)",
                "rule": "Illustrative Temperature Rule: Fever >= 38.5°C",
                "severity": "HIGH",
                "guidance": (
                    "URGENT CARE GUIDANCE (Demo): A fever of 38.5°C or higher after surgery/discharge "
                    "requires prompt medical evaluation. Visit your hospital urgent care or emergency desk today."
                ),
            }
        )

    if payload.pain_level >= 8 and not any("pain" in m["symptom"].lower() for m in matched):
        matched.append(
            {
                "symptom": f"High reported pain level ({payload.pain_level}/10)",
                "rule": "Illustrative Pain Score Rule: Pain >= 8/10",
                "severity": "HIGH",
                "guidance": (
                    "URGENT CARE GUIDANCE (Demo): Severe pain (8/10 or higher) should be evaluated promptly "
                    "by a clinician. Seek urgent hospital review and do not exceed prescribed medication doses."
                ),
            }
        )

    return matched


@router.get("/patients/{patient_id}/recovery-logs", response_model=list[RecoveryLogResponse])
def list_recovery_logs(
    patient_id: int,
    db: Session = Depends(get_db),
) -> list[RecoveryLogResponse]:
    """List daily recovery check-ins for a patient."""
    _get_patient_or_404(db, patient_id)
    logs = (
        db.query(RecoveryLog)
        .filter(RecoveryLog.patient_id == patient_id)
        .order_by(RecoveryLog.logged_at.desc(), RecoveryLog.id.desc())
        .all()
    )
    return [
        RecoveryLogResponse(
            id=item.id,
            patient_id=item.patient_id,
            logged_by_role=item.logged_by_role,
            overall_condition=item.overall_condition,
            pain_level=item.pain_level,
            temperature_c=item.temperature_c,
            symptoms=json.loads(item.symptoms_json or "[]"),
            wound_observation=item.wound_observation,
            notes=item.notes,
            logged_at=item.logged_at,
        )
        for item in logs
    ]


@router.post("/patients/{patient_id}/recovery-logs", response_model=RecoveryCheckInResult)
def create_recovery_checkin(
    patient_id: int,
    payload: RecoveryCheckInCreate,
    db: Session = Depends(get_db),
) -> RecoveryCheckInResult:
    """Record a daily recovery check-in, evaluate illustrative red flags, and route alerts safely."""
    patient = _get_patient_or_404(db, patient_id)
    now = datetime.now(timezone.utc)
    today_iso = date.today().isoformat()

    log = RecoveryLog(
        patient_id=patient.id,
        logged_by_role=payload.logged_by_role,
        overall_condition=payload.overall_condition,
        pain_level=payload.pain_level,
        temperature_c=payload.temperature_c,
        symptoms_json=json.dumps([s.strip() for s in payload.symptoms if s.strip()]),
        wound_observation=payload.wound_observation.strip(),
        notes=payload.notes.strip(),
        logged_at=now,
    )
    db.add(log)
    db.flush()

    # Complete today's check-in recovery task if pending and award idempotent points
    checkin_task = (
        db.query(RecoveryTask)
        .filter(
            RecoveryTask.patient_id == patient.id,
            RecoveryTask.task_type == "Recovery Check-In",
            RecoveryTask.scheduled_date == today_iso,
            RecoveryTask.status == "Pending",
        )
        .first()
    )
    if checkin_task is not None:
        checkin_task.status = "Completed"
        checkin_task.completed_at = now

    pts = award_points_once(
        db,
        patient_id=patient.id,
        event_key=f"recovery_checkin:{patient.id}:{today_iso}",
        points=15,
        reason=f"Completed daily recovery check-in ({today_iso})",
        activity_date_iso=today_iso,
    )

    matched_flags = _evaluate_red_flags(patient, payload)
    created_flags: list[RedFlagEvent] = []
    combined_guidance: str | None = None

    if matched_flags:
        link = db.query(CaregiverLink).filter(CaregiverLink.patient_id == patient.id).first()
        caregiver_notify = bool(link and link.caregiver_enabled)
        family_notify = bool(
            link
            and link.caregiver_enabled
            and link.relationship_type == "Non-Family Caregiver"
            and link.family_contact_name
            and link.notify_family_red_flag
        )

        # Combine clear, immediate patient emergency guidance
        combined_guidance = matched_flags[0]["guidance"]

        for flag in matched_flags:
            rf = RedFlagEvent(
                patient_id=patient.id,
                recovery_log_id=log.id,
                symptom_detected=flag["symptom"],
                rule_matched=flag["rule"],
                severity=flag["severity"],
                emergency_guidance_displayed=flag["guidance"],
                caregiver_notified=caregiver_notify,
                family_notified=family_notify,
                recorded_response=None,
                detected_at=now,
            )
            db.add(rf)
            db.flush()
            created_flags.append(rf)

            # Notify Patient directly (never blocked on caregiver)
            create_notification(
                db,
                patient_id=patient.id,
                recipient_role="Patient",
                recipient_name=patient.full_name,
                notification_type="RED_FLAG_ALERT",
                title=f"Emergency Guidance: {flag['symptom']}",
                message=flag["guidance"],
                related_event_type="RedFlagEvent",
                related_event_id=rf.id,
                dedupe_key=f"rf:patient:{rf.id}",
            )

            # Notify designated Caregiver (NOT Doctor!)
            if caregiver_notify and link:
                create_notification(
                    db,
                    patient_id=patient.id,
                    recipient_role="Caregiver",
                    recipient_name=link.caregiver_name,
                    notification_type="RED_FLAG_ALERT",
                    title=f"Red-Flag Symptom Reported: {patient.full_name}",
                    message=(
                        f"{patient.full_name} reported '{flag['symptom']}' ({flag['severity']}). "
                        "Immediate emergency guidance was displayed to the patient."
                    ),
                    related_event_type="RedFlagEvent",
                    related_event_id=rf.id,
                    dedupe_key=f"rf:cg:{rf.id}",
                )

            # Notify separate Family contact if configured
            if family_notify and link and link.family_contact_name:
                create_notification(
                    db,
                    patient_id=patient.id,
                    recipient_role="Family",
                    recipient_name=link.family_contact_name,
                    notification_type="RED_FLAG_ALERT",
                    title=f"Family Red-Flag Alert: {patient.full_name}",
                    message=(
                        f"{patient.full_name} reported '{flag['symptom']}'. "
                        "Emergency guidance has already been shown to the patient."
                    ),
                    related_event_type="RedFlagEvent",
                    related_event_id=rf.id,
                    dedupe_key=f"rf:family:{rf.id}",
                )

    db.commit()

    return RecoveryCheckInResult(
        log=RecoveryLogResponse(
            id=log.id,
            patient_id=log.patient_id,
            logged_by_role=log.logged_by_role,
            overall_condition=log.overall_condition,
            pain_level=log.pain_level,
            temperature_c=log.temperature_c,
            symptoms=json.loads(log.symptoms_json),
            wound_observation=log.wound_observation,
            notes=log.notes,
            logged_at=log.logged_at,
        ),
        red_flag_triggered=len(created_flags) > 0,
        red_flags=[RedFlagEventResponse.model_validate(f) for f in created_flags],
        emergency_guidance=combined_guidance,
        points_awarded=pts,
    )


@router.get("/patients/{patient_id}/red-flags", response_model=list[RedFlagEventResponse])
def list_red_flag_events(
    patient_id: int,
    db: Session = Depends(get_db),
) -> list[RedFlagEventResponse]:
    """List preserved red-flag history for a patient."""
    _get_patient_or_404(db, patient_id)
    events = (
        db.query(RedFlagEvent)
        .filter(RedFlagEvent.patient_id == patient_id)
        .order_by(RedFlagEvent.detected_at.desc(), RedFlagEvent.id.desc())
        .all()
    )
    return [RedFlagEventResponse.model_validate(e) for e in events]


def _create_appointment_reminders(
    db: Session,
    patient: DemoPatient,
    appt: Appointment,
) -> None:
    """Create automatic pre-appointment and appointment-day reminders for Patient & optionally Caregiver."""
    today_iso = date.today().isoformat()
    is_today = appt.appointment_date == today_iso
    tag = "Appointment Today" if is_today else "Upcoming Appointment Reminder"
    body = (
        f"{tag}: {appt.appointment_date} at {appt.appointment_time} with {appt.doctor_name} "
        f"at {appt.hospital_name} (Location: {appt.location})."
    )

    create_notification(
        db,
        patient_id=patient.id,
        recipient_role="Patient",
        recipient_name=patient.full_name,
        notification_type="APPOINTMENT_REMINDER",
        title=f"{tag} — {appt.doctor_name}",
        message=body,
        related_event_type="Appointment",
        related_event_id=appt.id,
        dedupe_key=f"appt:patient:{appt.id}:{appt.appointment_date}:{appt.appointment_time}",
    )

    if appt.notify_caregiver:
        link = db.query(CaregiverLink).filter(CaregiverLink.patient_id == patient.id).first()
        cg_name = link.caregiver_name if link else (patient.guardian_name or "Assigned Caregiver")
        if link is None or (link.caregiver_enabled and link.notify_caregiver_appointments):
            create_notification(
                db,
                patient_id=patient.id,
                recipient_role="Caregiver",
                recipient_name=cg_name,
                notification_type="APPOINTMENT_REMINDER",
                title=f"{tag} for {patient.full_name}",
                message=body,
                related_event_type="Appointment",
                related_event_id=appt.id,
                dedupe_key=f"appt:cg:{appt.id}:{appt.appointment_date}:{appt.appointment_time}",
            )


@router.get("/patients/{patient_id}/appointments", response_model=list[AppointmentResponse])
def list_appointments(
    patient_id: int,
    db: Session = Depends(get_db),
) -> list[AppointmentResponse]:
    """List appointments for a patient and ensure due appointment reminders exist."""
    patient = _get_patient_or_404(db, patient_id)
    appts = (
        db.query(Appointment)
        .filter(Appointment.patient_id == patient_id)
        .order_by(Appointment.appointment_date.asc(), Appointment.id.asc())
        .all()
    )
    for appt in appts:
        if appt.status == "Scheduled":
            _create_appointment_reminders(db, patient, appt)
    db.commit()
    return [AppointmentResponse.model_validate(a) for a in appts]


@router.post(
    "/patients/{patient_id}/appointments",
    response_model=AppointmentResponse,
    status_code=status.HTTP_201_CREATED,
)
def schedule_appointment(
    patient_id: int,
    payload: AppointmentCreate,
    db: Session = Depends(get_db),
) -> AppointmentResponse:
    """Schedule a follow-up appointment and automatically generate reminders."""
    patient = _get_patient_or_404(db, patient_id)
    now = datetime.now(timezone.utc)
    appt = Appointment(
        patient_id=patient.id,
        doctor_name=payload.doctor_name,
        hospital_name=payload.hospital_name,
        location=payload.location,
        appointment_date=payload.appointment_date,
        appointment_time=payload.appointment_time,
        status="Scheduled",
        notes=payload.notes.strip(),
        notify_caregiver=payload.notify_caregiver,
        created_at=now,
        updated_at=now,
    )
    db.add(appt)
    db.flush()
    _create_appointment_reminders(db, patient, appt)

    # Also add an Appointment Prep task for gamification
    db.add(
        RecoveryTask(
            patient_id=patient.id,
            source_type="Appointment",
            source_ref_id=appt.id,
            task_type="Appointment Prep",
            title=f"Prepare for Follow-Up with {appt.doctor_name}",
            description=f"{appt.appointment_date} at {appt.appointment_time} • {appt.hospital_name}",
            scheduled_date=appt.appointment_date,
            requires_caregiver_confirmation=False,
            status="Pending",
            points_value=15,
            dedupe_key=f"appttask:{appt.id}",
        )
    )
    db.commit()
    db.refresh(appt)
    return AppointmentResponse.model_validate(appt)


@router.patch("/appointments/{appointment_id}", response_model=AppointmentResponse)
def update_appointment(
    appointment_id: int,
    payload: AppointmentUpdate,
    db: Session = Depends(get_db),
) -> AppointmentResponse:
    """Edit, cancel, mark Attended/Missed, or record next follow-up date."""
    appt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if appt is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Appointment {appointment_id} not found.",
        )

    patient = _get_patient_or_404(db, appt.patient_id)
    if payload.doctor_name is not None:
        appt.doctor_name = payload.doctor_name
    if payload.hospital_name is not None:
        appt.hospital_name = payload.hospital_name
    if payload.location is not None:
        appt.location = payload.location
    if payload.appointment_date is not None:
        appt.appointment_date = payload.appointment_date
    if payload.appointment_time is not None:
        appt.appointment_time = payload.appointment_time
    if payload.status is not None:
        appt.status = payload.status
    if payload.notes is not None:
        appt.notes = payload.notes.strip()
    if payload.next_follow_up_date is not None:
        appt.next_follow_up_date = payload.next_follow_up_date
    if payload.notify_caregiver is not None:
        appt.notify_caregiver = payload.notify_caregiver
    appt.updated_at = datetime.now(timezone.utc)
    db.flush()

    if appt.status == "Attended":
        award_points_once(
            db,
            patient_id=patient.id,
            event_key=f"appt_attended:{appt.id}",
            points=25,
            reason=f"Attended follow-up appointment with {appt.doctor_name}",
            activity_date_iso=date.today().isoformat(),
        )
    elif appt.status == "Scheduled":
        _create_appointment_reminders(db, patient, appt)

    db.commit()
    db.refresh(appt)
    return AppointmentResponse.model_validate(appt)


@router.get("/patients/{patient_id}/observations", response_model=list[CareTeamObservationResponse])
def list_observations(
    patient_id: int,
    db: Session = Depends(get_db),
) -> list[CareTeamObservationResponse]:
    """List care team & caregiver observations for a patient."""
    _get_patient_or_404(db, patient_id)
    rows = (
        db.query(CareTeamObservation)
        .filter(CareTeamObservation.patient_id == patient_id)
        .order_by(CareTeamObservation.created_at.desc(), CareTeamObservation.id.desc())
        .all()
    )
    return [CareTeamObservationResponse.model_validate(r) for r in rows]


@router.post(
    "/patients/{patient_id}/observations",
    response_model=CareTeamObservationResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_observation(
    patient_id: int,
    payload: CareTeamObservationCreate,
    db: Session = Depends(get_db),
) -> CareTeamObservationResponse:
    """Record a non-prescriptive observation from Caregiver, Duty Nurse, Pharmacist, or Doctor."""
    _get_patient_or_404(db, patient_id)
    obs = CareTeamObservation(
        patient_id=patient_id,
        author_role=payload.author_role,
        author_name=payload.author_name,
        note=payload.note,
        created_at=datetime.now(timezone.utc),
    )
    db.add(obs)
    db.commit()
    db.refresh(obs)
    return CareTeamObservationResponse.model_validate(obs)


@router.get("/patients/{patient_id}/follow-up-summary", response_model=DoctorFollowUpSummaryResponse)
def get_doctor_follow_up_summary(
    patient_id: int,
    db: Session = Depends(get_db),
) -> DoctorFollowUpSummaryResponse:
    """Comprehensive consolidated patient recovery & adherence summary for the Doctor at follow-up."""
    patient = _get_patient_or_404(db, patient_id)
    link = db.query(CaregiverLink).filter(CaregiverLink.patient_id == patient_id).first()

    plans = (
        db.query(MedicationPlan)
        .options(
            joinedload(MedicationPlan.patient),
            joinedload(MedicationPlan.entries),
            joinedload(MedicationPlan.approval_history),
        )
        .filter(MedicationPlan.patient_id == patient_id)
        .order_by(MedicationPlan.version.desc(), MedicationPlan.id.desc())
        .all()
    )

    adherence_summary = get_patient_adherence_history(patient_id, db)
    gamification_summary = build_gamification_dashboard(db, patient_id)
    recovery_logs = list_recovery_logs(patient_id, db)
    red_flags = list_red_flag_events(patient_id, db)
    appointments = (
        db.query(Appointment)
        .filter(Appointment.patient_id == patient_id)
        .order_by(Appointment.appointment_date.desc(), Appointment.id.desc())
        .all()
    )
    observations = list_observations(patient_id, db)

    return DoctorFollowUpSummaryResponse(
        patient=DemoPatientProfile.model_validate(patient),
        caregiver_link=CaregiverLinkResponse.model_validate(link) if link else None,
        medication_plans=[_serialize_plan(p) for p in plans],
        adherence_summary=adherence_summary,
        gamification_summary=gamification_summary,
        recovery_logs=recovery_logs,
        red_flags=red_flags,
        appointments=[AppointmentResponse.model_validate(a) for a in appointments],
        observations=observations,
    )
