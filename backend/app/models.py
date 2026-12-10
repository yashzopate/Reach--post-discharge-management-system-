"""Core SQLAlchemy ORM models for PostCare AI / REACH.

Stores fictional post-discharge patient records and REACH Adhere digital
prescription plans, medication entries, and approval history in SQLite.
"""

from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


class DemoPatient(Base):
    """Fictional post-discharge patient record stored in SQLite as the single source of truth."""

    __tablename__ = "demo_patients"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    age: Mapped[int] = mapped_column(Integer, nullable=False)
    sex: Mapped[str] = mapped_column(String(8), nullable=False)
    contact_number: Mapped[str] = mapped_column(String(32), nullable=False, default="")
    guardian_name: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    guardian_contact: Mapped[str] = mapped_column(String(32), nullable=False, default="")

    # Hospitalization details
    admission_date: Mapped[str] = mapped_column(String(20), nullable=False, default="")
    discharge_date: Mapped[str] = mapped_column(String(20), nullable=False, default="")
    diagnosis: Mapped[str] = mapped_column(String(240), nullable=False, default="")
    procedure: Mapped[str] = mapped_column(String(160), nullable=False)
    hospital_name: Mapped[str] = mapped_column(String(160), nullable=False, default="")
    ward_bed: Mapped[str] = mapped_column(String(64), nullable=False)
    assigned_doctor: Mapped[str] = mapped_column(String(120), nullable=False, default="")

    # Medical background
    known_allergies: Mapped[str] = mapped_column(Text, nullable=False, default="")
    existing_conditions: Mapped[str] = mapped_column(Text, nullable=False, default="")
    medical_history: Mapped[str] = mapped_column(Text, nullable=False, default="")

    # Discharge information
    discharge_summary: Mapped[str] = mapped_column(Text, nullable=False, default="")
    follow_up_instructions: Mapped[str] = mapped_column(Text, nullable=False, default="")
    discharge_status: Mapped[str] = mapped_column(String(80), nullable=False, default="")

    # Recovery & triage overview
    day_at_home: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    recovery_status: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    risk_level: Mapped[str] = mapped_column(String(16), nullable=False, default="GREEN")
    teach_back_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    medication_plans: Mapped[list["MedicationPlan"]] = relationship(
        back_populates="patient",
        cascade="all, delete-orphan",
    )


class MedicationPlan(Base):
    """Clinician-authored digital prescription plan for a discharged patient."""

    __tablename__ = "medication_plans"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("demo_patients.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    parent_plan_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("medication_plans.id", ondelete="SET NULL"),
        nullable=True,
    )
    prescribing_doctor_name: Mapped[str] = mapped_column(String(120), nullable=False)
    prescription_date: Mapped[str] = mapped_column(String(20), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="Draft", index=True)
    doctor_notes: Mapped[str] = mapped_column(Text, nullable=False, default="")

    reviewed_by_doctor: Mapped[str | None] = mapped_column(String(120), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    patient: Mapped["DemoPatient"] = relationship(back_populates="medication_plans")
    entries: Mapped[list["MedicationEntry"]] = relationship(
        back_populates="plan",
        cascade="all, delete-orphan",
        order_by="MedicationEntry.id.asc()",
    )
    approval_history: Mapped[list["PrescriptionApprovalHistory"]] = relationship(
        back_populates="plan",
        cascade="all, delete-orphan",
        order_by="PrescriptionApprovalHistory.action_at.desc(), PrescriptionApprovalHistory.id.desc()",
    )


class MedicationEntry(Base):
    """Individual medicine entry inside a MedicationPlan."""

    __tablename__ = "medication_entries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    plan_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("medication_plans.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    medicine_name: Mapped[str] = mapped_column(String(160), nullable=False)
    strength: Mapped[str] = mapped_column(String(80), nullable=False)
    dosage: Mapped[str] = mapped_column(String(80), nullable=False)
    route: Mapped[str] = mapped_column(String(64), nullable=False)
    frequency: Mapped[str] = mapped_column(String(80), nullable=False)
    timing: Mapped[str] = mapped_column(String(80), nullable=False)
    duration: Mapped[str] = mapped_column(String(80), nullable=False)
    start_date: Mapped[str] = mapped_column(String(20), nullable=False)
    end_date: Mapped[str] = mapped_column(String(20), nullable=False)
    additional_instructions: Mapped[str] = mapped_column(Text, nullable=False, default="")

    plan: Mapped["MedicationPlan"] = relationship(back_populates="entries")


class PrescriptionApprovalHistory(Base):
    """Audit trail of draft creation, submission, approval, and rejection events."""

    __tablename__ = "prescription_approval_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    plan_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("medication_plans.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    action: Mapped[str] = mapped_column(String(48), nullable=False)
    from_status: Mapped[str | None] = mapped_column(String(32), nullable=True)
    to_status: Mapped[str] = mapped_column(String(32), nullable=False)
    actor_name: Mapped[str] = mapped_column(String(120), nullable=False)
    actor_role: Mapped[str] = mapped_column(String(64), nullable=False)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    action_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    plan: Mapped["MedicationPlan"] = relationship(back_populates="approval_history")
