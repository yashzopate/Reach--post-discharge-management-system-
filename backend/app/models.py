"""Core SQLAlchemy ORM models for REACH / PostCare AI.

Preserves existing Milestone 1-4 models (DemoPatient, MedicationPlan,
MedicationEntry, PrescriptionApprovalHistory) and adds entities for:
- Caregiver & Family Links
- Patient Adherence Logs & Separate Caregiver Confirmations
- In-App Notifications (with strict role-routing policy)
- Gamification Profiles, Tasks, Reward Transactions, Achievements & Redemptions
- Daily Recovery Check-Ins & Red-Flag Events
- Appointments & Care Team Observations
- REACH Connect Services & Pharmacy Availability
"""

from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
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
    caregiver_link: Mapped["CaregiverLink | None"] = relationship(
        back_populates="patient",
        uselist=False,
        cascade="all, delete-orphan",
    )
    recovery_milestones: Mapped[list["RecoveryMilestone"]] = relationship(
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


class CaregiverLink(Base):
    """Caregiver and optional separate family contact configuration for a patient."""

    __tablename__ = "caregiver_links"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("demo_patients.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )
    caregiver_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    caregiver_name: Mapped[str] = mapped_column(String(120), nullable=False)
    caregiver_contact: Mapped[str] = mapped_column(String(32), nullable=False)
    relationship_type: Mapped[str] = mapped_column(
        String(40), nullable=False, default="Family"
    )  # "Family" | "Non-Family Caregiver"
    family_contact_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    family_contact_phone: Mapped[str | None] = mapped_column(String(32), nullable=True)

    notify_caregiver_missed_dose: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    notify_family_missed_dose: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    notify_family_red_flag: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    notify_caregiver_appointments: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    patient: Mapped["DemoPatient"] = relationship(back_populates="caregiver_link")


class AdherenceLog(Base):
    """Patient-reported medication dose action (Taken, Snoozed, Unable to Take, or Missed)."""

    __tablename__ = "adherence_logs"
    __table_args__ = (
        UniqueConstraint("entry_id", "scheduled_date", "scheduled_slot", name="uq_patient_dose_slot"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("demo_patients.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    plan_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("medication_plans.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    entry_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("medication_entries.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    scheduled_date: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    scheduled_slot: Mapped[str] = mapped_column(String(32), nullable=False)
    action: Mapped[str] = mapped_column(String(32), nullable=False)
    snooze_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    unable_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    acted_by_role: Mapped[str] = mapped_column(String(32), nullable=False, default="Patient")
    acted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )


class CaregiverMedicationConfirmation(Base):
    """Independent caregiver confirmation of witnessed or assisted medication intake."""

    __tablename__ = "caregiver_medication_confirmations"
    __table_args__ = (
        UniqueConstraint(
            "entry_id",
            "scheduled_date",
            "scheduled_slot",
            name="uq_caregiver_dose_slot",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("demo_patients.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    plan_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("medication_plans.id", ondelete="CASCADE"),
        nullable=False,
    )
    entry_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("medication_entries.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    scheduled_date: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    scheduled_slot: Mapped[str] = mapped_column(String(32), nullable=False)
    confirmation_status: Mapped[str] = mapped_column(
        String(32), nullable=False
    )  # "Witnessed" | "Assisted" | "Not Witnessed"
    caregiver_name: Mapped[str] = mapped_column(String(120), nullable=False)
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    confirmed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )


class Notification(Base):
    """In-app notifications routed strictly per REACH notification policy."""

    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("demo_patients.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    recipient_role: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    recipient_name: Mapped[str] = mapped_column(String(120), nullable=False)
    notification_type: Mapped[str] = mapped_column(String(48), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    related_event_type: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    related_event_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_read: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    dedupe_key: Mapped[str | None] = mapped_column(String(160), nullable=True, unique=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )


class RecoveryTask(Base):
    """Clinician-configured or discharge-derived recovery tasks for gamified progress."""

    __tablename__ = "recovery_tasks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("demo_patients.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    source_type: Mapped[str] = mapped_column(String(48), nullable=False)
    source_ref_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    task_type: Mapped[str] = mapped_column(String(48), nullable=False)
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    scheduled_date: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    requires_caregiver_confirmation: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="Pending")
    points_value: Mapped[int] = mapped_column(Integer, nullable=False, default=10)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    dedupe_key: Mapped[str | None] = mapped_column(String(160), nullable=True, unique=True)


class GamificationProfile(Base):
    """Tracks patient reward points and daily recovery engagement streaks."""

    __tablename__ = "gamification_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("demo_patients.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )
    total_points: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    current_streak_days: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    longest_streak_days: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_active_date: Mapped[str | None] = mapped_column(String(20), nullable=True)
    highest_tree_progress_pct: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )


class RewardTransaction(Base):
    """Idempotent ledger of awarded/redeemed points (unique event_key prevents duplicates)."""

    __tablename__ = "reward_transactions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("demo_patients.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    event_key: Mapped[str] = mapped_column(String(180), nullable=False, unique=True)
    points: Mapped[int] = mapped_column(Integer, nullable=False)
    reason: Mapped[str] = mapped_column(String(200), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )


class Achievement(Base):
    """Milestone badges unlocked by the patient."""

    __tablename__ = "achievements"
    __table_args__ = (
        UniqueConstraint("patient_id", "badge_code", name="uq_patient_badge"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("demo_patients.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    badge_code: Mapped[str] = mapped_column(String(64), nullable=False)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    unlocked_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )


class RewardCatalogueItem(Base):
    """Simulated hackathon reward catalogue items."""

    __tablename__ = "reward_catalogue_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    code: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    title: Mapped[str] = mapped_column(String(140), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    points_cost: Mapped[int] = mapped_column(Integer, nullable=False)
    disclaimer: Mapped[str] = mapped_column(
        String(200),
        nullable=False,
        default="Simulated Hackathon Reward — No Commercial Partnership",
    )


class RewardRedemption(Base):
    """Records simulated reward redemptions by a patient."""

    __tablename__ = "reward_redemptions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("demo_patients.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    item_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("reward_catalogue_items.id", ondelete="CASCADE"),
        nullable=False,
    )
    item_title: Mapped[str] = mapped_column(String(140), nullable=False)
    points_spent: Mapped[int] = mapped_column(Integer, nullable=False)
    redeemed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )


class RecoveryLog(Base):
    """Daily patient/caregiver recovery and symptom check-in."""

    __tablename__ = "recovery_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("demo_patients.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    logged_by_role: Mapped[str] = mapped_column(String(32), nullable=False, default="Patient")
    overall_condition: Mapped[str] = mapped_column(String(64), nullable=False)
    pain_level: Mapped[int] = mapped_column(Integer, nullable=False)
    temperature_c: Mapped[float | None] = mapped_column(Float, nullable=True)
    symptoms_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    wound_observation: Mapped[str] = mapped_column(Text, nullable=False, default="")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    logged_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )


class RedFlagEvent(Base):
    """Illustrative red-flag warning record preserved for patient history and doctor follow-up."""

    __tablename__ = "red_flag_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("demo_patients.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    recovery_log_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("recovery_logs.id", ondelete="SET NULL"),
        nullable=True,
    )
    symptom_detected: Mapped[str] = mapped_column(String(200), nullable=False)
    rule_matched: Mapped[str] = mapped_column(String(160), nullable=False)
    severity: Mapped[str] = mapped_column(String(24), nullable=False, default="HIGH")
    emergency_guidance_displayed: Mapped[str] = mapped_column(Text, nullable=False)
    caregiver_notified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    family_notified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    recorded_response: Mapped[str | None] = mapped_column(Text, nullable=True)
    detected_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )


class Appointment(Base):
    """Post-discharge follow-up appointment schedule and attendance record."""

    __tablename__ = "appointments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("demo_patients.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    doctor_name: Mapped[str] = mapped_column(String(120), nullable=False)
    hospital_name: Mapped[str] = mapped_column(String(160), nullable=False)
    location: Mapped[str] = mapped_column(String(180), nullable=False)
    appointment_date: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    appointment_time: Mapped[str] = mapped_column(String(20), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="Scheduled")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    next_follow_up_date: Mapped[str | None] = mapped_column(String(20), nullable=True)
    notify_caregiver: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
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


class CareTeamObservation(Base):
    """Non-prescriptive observations recorded by Caregiver, Duty Nurse, Pharmacist, or Doctor."""

    __tablename__ = "care_team_observations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("demo_patients.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    author_role: Mapped[str] = mapped_column(String(32), nullable=False)
    author_name: Mapped[str] = mapped_column(String(120), nullable=False)
    note: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )


class HealthcareService(Base):
    """Fictional doctors, hospitals, clinics, and diagnostic centres for REACH Connect."""

    __tablename__ = "healthcare_services"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    service_type: Mapped[str] = mapped_column(String(48), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    specialty: Mapped[str] = mapped_column(String(120), nullable=False)
    hospital_or_clinic: Mapped[str] = mapped_column(String(160), nullable=False)
    location: Mapped[str] = mapped_column(String(180), nullable=False)
    appointment_info: Mapped[str] = mapped_column(String(200), nullable=False)
    contact_number: Mapped[str] = mapped_column(String(32), nullable=False)


class Pharmacy(Base):
    """Fictional pharmacy listings and prospective demo referral cards."""

    __tablename__ = "pharmacies"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    location: Mapped[str] = mapped_column(String(180), nullable=False)
    contact_number: Mapped[str] = mapped_column(String(48), nullable=False)
    is_referral_example: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    partnership_disclaimer: Mapped[str] = mapped_column(
        String(160),
        nullable=False,
        default="Fictional Demo Listing",
    )

    inventory: Mapped[list["DemoMedicineAvailability"]] = relationship(
        back_populates="pharmacy",
        cascade="all, delete-orphan",
    )


class DemoMedicineAvailability(Base):
    """Fictional medicine stock & pricing entries for REACH Connect availability checks."""

    __tablename__ = "demo_medicine_availability"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    pharmacy_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("pharmacies.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    medicine_name: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    strength: Mapped[str] = mapped_column(String(80), nullable=False)
    in_stock: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    fictional_price_inr: Mapped[str] = mapped_column(String(40), nullable=False, default="Demo N/A")

    pharmacy: Mapped["Pharmacy"] = relationship(back_populates="inventory")


class RecoveryMilestone(Base):
    """Clinician-approved recovery objective; no patient or UI workflow may approve it."""

    __tablename__ = "recovery_milestones"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("demo_patients.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="Pending", index=True)
    due_date: Mapped[str | None] = mapped_column(String(20), nullable=True, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, index=True)
    approved_by_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_by_role: Mapped[str | None] = mapped_column(String(32), nullable=True)
    completed_by_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    patient: Mapped["DemoPatient"] = relationship(back_populates="recovery_milestones")
