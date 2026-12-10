"""REACH Adhere digital prescription management endpoints."""

from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from ..models import (
    DemoPatient,
    MedicationEntry,
    MedicationPlan,
    PrescriptionApprovalHistory,
)
from ..schemas import (
    ApprovePlanRequest,
    MedicationPlanCreate,
    MedicationPlanResponse,
    MedicationPlanUpdateDraft,
    PlanStatus,
    RejectPlanRequest,
    SubmitPlanRequest,
)
from ..services.notifications_service import create_notification

router = APIRouter(prefix="/api", tags=["reach-adhere"])


def _load_plan_or_404(db: Session, plan_id: int) -> MedicationPlan:
    plan = (
        db.query(MedicationPlan)
        .options(
            joinedload(MedicationPlan.patient),
            joinedload(MedicationPlan.entries),
            joinedload(MedicationPlan.approval_history),
        )
        .filter(MedicationPlan.id == plan_id)
        .first()
    )
    if plan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Medication plan {plan_id} was not found.",
        )
    return plan


def _serialize_plan(plan: MedicationPlan) -> MedicationPlanResponse:
    return MedicationPlanResponse(
        id=plan.id,
        patient_id=plan.patient_id,
        patient_name=plan.patient.full_name if plan.patient else f"Patient #{plan.patient_id}",
        version=plan.version,
        parent_plan_id=plan.parent_plan_id,
        prescribing_doctor_name=plan.prescribing_doctor_name,
        prescription_date=plan.prescription_date,
        status=plan.status,  # type: ignore[arg-type]
        doctor_notes=plan.doctor_notes,
        reviewed_by_doctor=plan.reviewed_by_doctor,
        reviewed_at=plan.reviewed_at,
        rejection_reason=plan.rejection_reason,
        created_at=plan.created_at,
        updated_at=plan.updated_at,
        entries=plan.entries,
        approval_history=plan.approval_history,
    )


@router.get("/medications/plans", response_model=list[MedicationPlanResponse])
def list_all_medication_plans(
    patient_id: int | None = Query(default=None),
    plan_status: PlanStatus | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
) -> list[MedicationPlanResponse]:
    """List medication plans for the REACH Adhere Clinic Dashboard."""
    query = db.query(MedicationPlan).options(
        joinedload(MedicationPlan.patient),
        joinedload(MedicationPlan.entries),
        joinedload(MedicationPlan.approval_history),
    )
    if patient_id is not None:
        query = query.filter(MedicationPlan.patient_id == patient_id)
    if plan_status is not None:
        query = query.filter(MedicationPlan.status == plan_status)

    plans = query.order_by(MedicationPlan.updated_at.desc(), MedicationPlan.id.desc()).all()
    return [_serialize_plan(plan) for plan in plans]


@router.get("/patients/{patient_id}/medications", response_model=list[MedicationPlanResponse])
def list_patient_medication_plans(
    patient_id: int,
    approved_only: bool = Query(default=False),
    db: Session = Depends(get_db),
) -> list[MedicationPlanResponse]:
    """List medication plans for a specific patient.

    When approved_only=true (used by Patient View), Draft, Pending Approval,
    and Rejected plans are excluded.
    """
    patient = db.query(DemoPatient).filter(DemoPatient.id == patient_id).first()
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient with id {patient_id} was not found.",
        )

    query = (
        db.query(MedicationPlan)
        .options(
            joinedload(MedicationPlan.patient),
            joinedload(MedicationPlan.entries),
            joinedload(MedicationPlan.approval_history),
        )
        .filter(MedicationPlan.patient_id == patient_id)
    )
    if approved_only:
        query = query.filter(MedicationPlan.status == "Approved")

    plans = query.order_by(MedicationPlan.version.desc(), MedicationPlan.id.desc()).all()
    return [_serialize_plan(plan) for plan in plans]


@router.get("/medications/plans/{plan_id}", response_model=MedicationPlanResponse)
def get_medication_plan(plan_id: int, db: Session = Depends(get_db)) -> MedicationPlanResponse:
    """Retrieve a single medication plan with entries and approval history."""
    plan = _load_plan_or_404(db, plan_id)
    return _serialize_plan(plan)


@router.post(
    "/medications/plans",
    response_model=MedicationPlanResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_draft_plan(
    payload: MedicationPlanCreate,
    db: Session = Depends(get_db),
) -> MedicationPlanResponse:
    """Create a new medication plan in Draft status for an existing patient."""
    patient = db.query(DemoPatient).filter(DemoPatient.id == payload.patient_id).first()
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient with id {payload.patient_id} was not found.",
        )

    if payload.parent_plan_id is not None:
        parent = (
            db.query(MedicationPlan)
            .filter(
                MedicationPlan.id == payload.parent_plan_id,
                MedicationPlan.patient_id == payload.patient_id,
            )
            .first()
        )
        if parent is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Referenced parent_plan_id does not belong to this patient.",
            )

    max_version = (
        db.query(func.max(MedicationPlan.version))
        .filter(MedicationPlan.patient_id == payload.patient_id)
        .scalar()
    )
    next_version = (max_version or 0) + 1
    now = datetime.now(timezone.utc)

    plan = MedicationPlan(
        patient_id=payload.patient_id,
        version=next_version,
        parent_plan_id=payload.parent_plan_id,
        prescribing_doctor_name=payload.prescribing_doctor_name,
        prescription_date=payload.prescription_date,
        status="Draft",
        doctor_notes=payload.doctor_notes,
        created_at=now,
        updated_at=now,
    )
    db.add(plan)
    db.flush()

    for entry_data in payload.entries:
        db.add(
            MedicationEntry(
                plan_id=plan.id,
                medicine_name=entry_data.medicine_name,
                strength=entry_data.strength,
                dosage=entry_data.dosage,
                route=entry_data.route,
                frequency=entry_data.frequency,
                timing=entry_data.timing,
                duration=entry_data.duration,
                start_date=entry_data.start_date,
                end_date=entry_data.end_date,
                additional_instructions=entry_data.additional_instructions,
            )
        )

    action_label = "New Version Created (Draft)" if payload.parent_plan_id else "Created Draft"
    history_reason = (
        f"Derived from Plan #{payload.parent_plan_id}" if payload.parent_plan_id else None
    )
    db.add(
        PrescriptionApprovalHistory(
            plan_id=plan.id,
            action=action_label,
            from_status=None,
            to_status="Draft",
            actor_name=payload.prescribing_doctor_name,
            actor_role="Doctor (Demo Simulation)",
            reason=history_reason,
            action_at=now,
        )
    )
    db.commit()

    created = _load_plan_or_404(db, plan.id)
    return _serialize_plan(created)


@router.put("/medications/plans/{plan_id}", response_model=MedicationPlanResponse)
def update_draft_plan(
    plan_id: int,
    payload: MedicationPlanUpdateDraft,
    db: Session = Depends(get_db),
) -> MedicationPlanResponse:
    """Update a Draft medication plan. Approved, pending, and rejected plans cannot be edited."""
    plan = _load_plan_or_404(db, plan_id)
    if plan.status != "Draft":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Plan #{plan.id} has status '{plan.status}' and cannot be edited directly. "
                "Create a new plan version requiring approval instead."
            ),
        )

    now = datetime.now(timezone.utc)
    plan.prescribing_doctor_name = payload.prescribing_doctor_name
    plan.prescription_date = payload.prescription_date
    plan.doctor_notes = payload.doctor_notes
    plan.updated_at = now

    db.query(MedicationEntry).filter(MedicationEntry.plan_id == plan.id).delete()
    for entry_data in payload.entries:
        db.add(
            MedicationEntry(
                plan_id=plan.id,
                medicine_name=entry_data.medicine_name,
                strength=entry_data.strength,
                dosage=entry_data.dosage,
                route=entry_data.route,
                frequency=entry_data.frequency,
                timing=entry_data.timing,
                duration=entry_data.duration,
                start_date=entry_data.start_date,
                end_date=entry_data.end_date,
                additional_instructions=entry_data.additional_instructions,
            )
        )

    db.add(
        PrescriptionApprovalHistory(
            plan_id=plan.id,
            action="Updated Draft",
            from_status="Draft",
            to_status="Draft",
            actor_name=payload.prescribing_doctor_name,
            actor_role="Doctor (Demo Simulation)",
            reason=None,
            action_at=now,
        )
    )
    db.commit()

    updated = _load_plan_or_404(db, plan.id)
    return _serialize_plan(updated)


@router.post("/medications/plans/{plan_id}/submit", response_model=MedicationPlanResponse)
def submit_plan_for_approval(
    plan_id: int,
    payload: SubmitPlanRequest | None = None,
    db: Session = Depends(get_db),
) -> MedicationPlanResponse:
    """Submit a Draft medication plan for clinician approval."""
    plan = _load_plan_or_404(db, plan_id)
    if plan.status != "Draft":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only Draft plans can be submitted for approval (current status: {plan.status}).",
        )
    if not plan.entries:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A medication plan must contain at least one medication entry before submission.",
        )

    now = datetime.now(timezone.utc)
    actor_name = (
        payload.actor_name.strip()
        if payload and payload.actor_name and payload.actor_name.strip()
        else plan.prescribing_doctor_name
    )

    plan.status = "Pending Approval"
    plan.updated_at = now
    db.add(
        PrescriptionApprovalHistory(
            plan_id=plan.id,
            action="Submitted for Approval",
            from_status="Draft",
            to_status="Pending Approval",
            actor_name=actor_name,
            actor_role="Doctor (Demo Simulation)",
            reason=None,
            action_at=now,
        )
    )
    db.commit()

    updated = _load_plan_or_404(db, plan.id)
    return _serialize_plan(updated)


@router.post("/medications/plans/{plan_id}/approve", response_model=MedicationPlanResponse)
def approve_medication_plan(
    plan_id: int,
    payload: ApprovePlanRequest,
    db: Session = Depends(get_db),
) -> MedicationPlanResponse:
    """Approve a Pending Approval medication plan."""
    plan = _load_plan_or_404(db, plan_id)
    if plan.status != "Pending Approval":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Only 'Pending Approval' plans can be approved (current status: {plan.status})."
            ),
        )

    now = datetime.now(timezone.utc)
    plan.status = "Approved"
    plan.reviewed_by_doctor = payload.doctor_name
    plan.reviewed_at = now
    plan.rejection_reason = None
    plan.updated_at = now

    db.add(
        PrescriptionApprovalHistory(
            plan_id=plan.id,
            action="Approved",
            from_status="Pending Approval",
            to_status="Approved",
            actor_name=payload.doctor_name,
            actor_role="Doctor (Demo Simulation)",
            reason=payload.notes.strip() if payload.notes and payload.notes.strip() else None,
            action_at=now,
        )
    )
    create_notification(
        db,
        patient_id=plan.patient_id,
        recipient_role="Patient",
        recipient_name=plan.patient.full_name if plan.patient else f"Patient #{plan.patient_id}",
        notification_type="MEDICATION_REMINDER",
        title=f"Medication Plan #{plan.id} Approved",
        message=(
            f"Dr. {payload.doctor_name} approved your prescription plan (v{plan.version}) "
            f"with {len(plan.entries)} medication(s). View your daily schedule in REACH Adhere."
        ),
        related_event_type="MedicationPlan",
        related_event_id=plan.id,
        dedupe_key=f"plan_approved:{plan.id}",
    )
    db.commit()

    updated = _load_plan_or_404(db, plan.id)
    return _serialize_plan(updated)


@router.post("/medications/plans/{plan_id}/reject", response_model=MedicationPlanResponse)
def reject_medication_plan(
    plan_id: int,
    payload: RejectPlanRequest,
    db: Session = Depends(get_db),
) -> MedicationPlanResponse:
    """Reject a Pending Approval medication plan with a mandatory rejection reason."""
    plan = _load_plan_or_404(db, plan_id)
    if plan.status != "Pending Approval":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Only 'Pending Approval' plans can be rejected (current status: {plan.status})."
            ),
        )

    now = datetime.now(timezone.utc)
    plan.status = "Rejected"
    plan.reviewed_by_doctor = payload.doctor_name
    plan.reviewed_at = now
    plan.rejection_reason = payload.rejection_reason
    plan.updated_at = now

    db.add(
        PrescriptionApprovalHistory(
            plan_id=plan.id,
            action="Rejected",
            from_status="Pending Approval",
            to_status="Rejected",
            actor_name=payload.doctor_name,
            actor_role="Doctor (Demo Simulation)",
            reason=payload.rejection_reason,
            action_at=now,
        )
    )
    db.commit()

    updated = _load_plan_or_404(db, plan.id)
    return _serialize_plan(updated)
