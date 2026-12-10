"""Pydantic schemas defining API request and response contracts for REACH."""

from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel, Field, field_validator, model_validator

PlanStatus = Literal["Draft", "Pending Approval", "Approved", "Rejected"]
RoleName = Literal["Patient", "Caregiver", "Doctor", "Duty Nurse", "Pharmacist"]
NotificationRecipientRole = Literal["Patient", "Caregiver", "Family", "Duty Nurse"]
NotificationType = Literal[
    "MEDICATION_REMINDER",
    "CAREGIVER_CONFIRMATION_REQUEST",
    "MISSED_DOSE",
    "RED_FLAG_ALERT",
    "APPOINTMENT_REMINDER",
    "RECOVERY_TASK",
    "REWARD",
]
PatientDoseAction = Literal["Taken", "Snoozed", "Unable to Take"]
CaregiverConfirmStatus = Literal["Witnessed", "Assisted", "Not Witnessed"]
RelationshipType = Literal["Family", "Non-Family Caregiver"]
AppointmentStatus = Literal["Scheduled", "Attended", "Missed", "Cancelled"]


class HealthResponse(BaseModel):
    status: str
    database: str
    patient_count: int
    timestamp: datetime


class DemoPatientSummary(BaseModel):
    id: int
    full_name: str
    age: int
    sex: str
    procedure: str
    ward_bed: str
    day_at_home: int
    risk_level: str
    teach_back_verified: bool

    model_config = {"from_attributes": True}


class DemoPatientProfile(DemoPatientSummary):
    contact_number: str
    guardian_name: str
    guardian_contact: str
    admission_date: str
    discharge_date: str
    diagnosis: str
    hospital_name: str
    assigned_doctor: str
    known_allergies: str
    existing_conditions: str
    medical_history: str
    discharge_summary: str
    follow_up_instructions: str
    discharge_status: str
    recovery_status: str
    updated_at: datetime


class OverviewResponse(BaseModel):
    app_name: str
    environment: str
    roles: list[str]
    supported_languages: list[str]
    patients: list[DemoPatientSummary]
    last_synced_at: datetime


class ResetResponse(BaseModel):
    message: str
    patient_count: int
    reset_at: datetime


def _require_non_empty(value: str, field_label: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{field_label} must not be blank.")
    return cleaned


def _parse_iso_date(value: str, field_label: str) -> str:
    cleaned = _require_non_empty(value, field_label)
    try:
        date.fromisoformat(cleaned)
    except ValueError as exc:
        raise ValueError(f"{field_label} must be in YYYY-MM-DD format.") from exc
    return cleaned


class MedicationEntryCreate(BaseModel):
    medicine_name: str = Field(..., max_length=160)
    strength: str = Field(..., max_length=80)
    dosage: str = Field(..., max_length=80)
    route: str = Field(..., max_length=64)
    frequency: str = Field(..., max_length=80)
    timing: str = Field(..., max_length=80)
    duration: str = Field(..., max_length=80)
    start_date: str = Field(..., max_length=20)
    end_date: str = Field(..., max_length=20)
    additional_instructions: str = Field(default="")

    @field_validator("medicine_name", "strength", "dosage", "route", "frequency", "timing", "duration")
    @classmethod
    def validate_required_text(cls, value: str, info) -> str:
        return _require_non_empty(value, info.field_name.replace("_", " ").title())

    @field_validator("start_date", "end_date")
    @classmethod
    def validate_dates(cls, value: str, info) -> str:
        return _parse_iso_date(value, info.field_name.replace("_", " ").title())

    @field_validator("additional_instructions")
    @classmethod
    def clean_instructions(cls, value: str) -> str:
        return value.strip()

    @model_validator(mode="after")
    def validate_date_order(self) -> "MedicationEntryCreate":
        if date.fromisoformat(self.end_date) < date.fromisoformat(self.start_date):
            raise ValueError("End Date cannot be earlier than Start Date.")
        return self


class MedicationEntryResponse(BaseModel):
    id: int
    plan_id: int
    medicine_name: str
    strength: str
    dosage: str
    route: str
    frequency: str
    timing: str
    duration: str
    start_date: str
    end_date: str
    additional_instructions: str

    model_config = {"from_attributes": True}


class ApprovalHistoryResponse(BaseModel):
    id: int
    plan_id: int
    action: str
    from_status: str | None
    to_status: str
    actor_name: str
    actor_role: str
    reason: str | None
    action_at: datetime

    model_config = {"from_attributes": True}


class MedicationPlanCreate(BaseModel):
    patient_id: int
    prescribing_doctor_name: str = Field(..., max_length=120)
    prescription_date: str = Field(..., max_length=20)
    doctor_notes: str = Field(default="")
    parent_plan_id: int | None = None
    entries: list[MedicationEntryCreate] = Field(..., min_length=1)

    @field_validator("prescribing_doctor_name")
    @classmethod
    def validate_doctor_name(cls, value: str) -> str:
        return _require_non_empty(value, "Prescribing Doctor Name")

    @field_validator("prescription_date")
    @classmethod
    def validate_prescription_date(cls, value: str) -> str:
        return _parse_iso_date(value, "Prescription Date")

    @field_validator("doctor_notes")
    @classmethod
    def clean_notes(cls, value: str) -> str:
        return value.strip()


class MedicationPlanUpdateDraft(BaseModel):
    prescribing_doctor_name: str = Field(..., max_length=120)
    prescription_date: str = Field(..., max_length=20)
    doctor_notes: str = Field(default="")
    entries: list[MedicationEntryCreate] = Field(..., min_length=1)

    @field_validator("prescribing_doctor_name")
    @classmethod
    def validate_doctor_name(cls, value: str) -> str:
        return _require_non_empty(value, "Prescribing Doctor Name")

    @field_validator("prescription_date")
    @classmethod
    def validate_prescription_date(cls, value: str) -> str:
        return _parse_iso_date(value, "Prescription Date")

    @field_validator("doctor_notes")
    @classmethod
    def clean_notes(cls, value: str) -> str:
        return value.strip()


class SubmitPlanRequest(BaseModel):
    actor_name: str | None = Field(default=None, max_length=120)


class ApprovePlanRequest(BaseModel):
    doctor_name: str = Field(..., max_length=120)
    notes: str | None = None

    @field_validator("doctor_name")
    @classmethod
    def validate_doctor_name(cls, value: str) -> str:
        return _require_non_empty(value, "Doctor Name / Identifier")


class RejectPlanRequest(BaseModel):
    doctor_name: str = Field(..., max_length=120)
    rejection_reason: str = Field(..., min_length=3)

    @field_validator("doctor_name")
    @classmethod
    def validate_doctor_name(cls, value: str) -> str:
        return _require_non_empty(value, "Doctor Name / Identifier")

    @field_validator("rejection_reason")
    @classmethod
    def validate_rejection_reason(cls, value: str) -> str:
        return _require_non_empty(value, "Rejection Reason")


class MedicationPlanResponse(BaseModel):
    id: int
    patient_id: int
    patient_name: str
    version: int
    parent_plan_id: int | None
    prescribing_doctor_name: str
    prescription_date: str
    status: PlanStatus
    doctor_notes: str
    reviewed_by_doctor: str | None
    reviewed_at: datetime | None
    rejection_reason: str | None
    created_at: datetime
    updated_at: datetime
    entries: list[MedicationEntryResponse]
    approval_history: list[ApprovalHistoryResponse]

    model_config = {"from_attributes": True}


# --- Caregiver & Family Configuration ---


class CaregiverLinkResponse(BaseModel):
    id: int
    patient_id: int
    caregiver_enabled: bool
    caregiver_name: str
    caregiver_contact: str
    relationship_type: RelationshipType
    family_contact_name: str | None
    family_contact_phone: str | None
    notify_caregiver_missed_dose: bool
    notify_family_missed_dose: bool
    notify_family_red_flag: bool
    notify_caregiver_appointments: bool
    updated_at: datetime

    model_config = {"from_attributes": True}


class CaregiverLinkUpdate(BaseModel):
    caregiver_enabled: bool
    caregiver_name: str = Field(..., max_length=120)
    caregiver_contact: str = Field(..., max_length=32)
    relationship_type: RelationshipType
    family_contact_name: str | None = Field(default=None, max_length=120)
    family_contact_phone: str | None = Field(default=None, max_length=32)
    notify_caregiver_missed_dose: bool = True
    notify_family_missed_dose: bool = True
    notify_family_red_flag: bool = True
    notify_caregiver_appointments: bool = True

    @field_validator("caregiver_name", "caregiver_contact")
    @classmethod
    def validate_cg(cls, value: str, info) -> str:
        return _require_non_empty(value, info.field_name.replace("_", " ").title())


# --- Notifications ---


class NotificationResponse(BaseModel):
    id: int
    patient_id: int
    recipient_role: str
    recipient_name: str
    notification_type: str
    title: str
    message: str
    related_event_type: str
    related_event_id: int | None
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Adherence & Caregiver Confirmation ---


class AdherenceLogResponse(BaseModel):
    id: int
    patient_id: int
    plan_id: int
    entry_id: int
    scheduled_date: str
    scheduled_slot: str
    action: str
    snooze_until: datetime | None
    unable_reason: str | None
    acted_by_role: str
    acted_at: datetime

    model_config = {"from_attributes": True}


class CaregiverConfirmationResponse(BaseModel):
    id: int
    patient_id: int
    plan_id: int
    entry_id: int
    scheduled_date: str
    scheduled_slot: str
    confirmation_status: str
    caregiver_name: str
    notes: str
    confirmed_at: datetime

    model_config = {"from_attributes": True}


class ScheduledDoseItem(BaseModel):
    plan_id: int
    entry_id: int
    medicine_name: str
    strength: str
    dosage: str
    route: str
    frequency: str
    timing: str
    additional_instructions: str
    start_date: str
    end_date: str
    scheduled_date: str
    scheduled_slot: str
    patient_log: AdherenceLogResponse | None = None
    caregiver_confirmation: CaregiverConfirmationResponse | None = None
    has_discrepancy: bool = False
    discrepancy_note: str | None = None


class PatientDoseActionRequest(BaseModel):
    patient_id: int
    plan_id: int
    entry_id: int
    scheduled_date: str
    scheduled_slot: str
    action: PatientDoseAction
    snooze_minutes: int = Field(default=30, ge=5, le=240)
    unable_reason: str | None = None

    @field_validator("scheduled_date")
    @classmethod
    def check_date(cls, value: str) -> str:
        return _parse_iso_date(value, "Scheduled Date")

    @model_validator(mode="after")
    def check_unable_reason(self) -> "PatientDoseActionRequest":
        if self.action == "Unable to Take":
            if not self.unable_reason or not self.unable_reason.strip():
                raise ValueError("Please provide a reason when selecting Unable to Take.")
            self.unable_reason = self.unable_reason.strip()
        return self


class CaregiverConfirmRequest(BaseModel):
    patient_id: int
    plan_id: int
    entry_id: int
    scheduled_date: str
    scheduled_slot: str
    confirmation_status: CaregiverConfirmStatus
    caregiver_name: str = Field(..., max_length=120)
    notes: str = ""

    @field_validator("scheduled_date")
    @classmethod
    def check_date(cls, value: str) -> str:
        return _parse_iso_date(value, "Scheduled Date")

    @field_validator("caregiver_name")
    @classmethod
    def check_cg_name(cls, value: str) -> str:
        return _require_non_empty(value, "Caregiver Name")


class MissedDoseCheckRequest(BaseModel):
    patient_id: int
    scheduled_date: str
    entry_id: int | None = None
    scheduled_slot: str | None = None

    @field_validator("scheduled_date")
    @classmethod
    def check_date(cls, value: str) -> str:
        return _parse_iso_date(value, "Scheduled Date")


class AdherenceHistoryEntry(BaseModel):
    entry_id: int
    medicine_name: str
    strength: str
    scheduled_date: str
    scheduled_slot: str
    patient_action: str | None
    unable_reason: str | None
    patient_acted_at: datetime | None
    caregiver_status: str | None
    caregiver_name: str | None
    caregiver_confirmed_at: datetime | None
    has_discrepancy: bool


class AdherenceHistoryResponse(BaseModel):
    patient_id: int
    total_logged_events: int
    taken_count: int
    unable_count: int
    missed_count: int
    snoozed_count: int
    caregiver_confirmed_count: int
    discrepancy_count: int
    adherence_rate_pct: float
    records: list[AdherenceHistoryEntry]


# --- Gamification & Tasks ---


class RecoveryTaskResponse(BaseModel):
    id: int
    patient_id: int
    source_type: str
    source_ref_id: int | None
    task_type: str
    title: str
    description: str
    scheduled_date: str
    requires_caregiver_confirmation: bool
    status: str
    points_value: int
    completed_at: datetime | None

    model_config = {"from_attributes": True}


class AchievementResponse(BaseModel):
    id: int
    badge_code: str
    title: str
    description: str
    unlocked_at: datetime

    model_config = {"from_attributes": True}


class RewardTransactionResponse(BaseModel):
    id: int
    event_key: str
    points: int
    reason: str
    created_at: datetime

    model_config = {"from_attributes": True}


class RewardCatalogueItemResponse(BaseModel):
    id: int
    code: str
    title: str
    description: str
    points_cost: int
    disclaimer: str

    model_config = {"from_attributes": True}


class RewardRedemptionResponse(BaseModel):
    id: int
    item_id: int
    item_title: str
    points_spent: int
    redeemed_at: datetime

    model_config = {"from_attributes": True}


class GamificationDashboardResponse(BaseModel):
    patient_id: int
    total_points: int
    current_streak_days: int
    longest_streak_days: int
    daily_completion_pct: int
    weekly_completed_count: int
    today_tasks: list[RecoveryTaskResponse]
    upcoming_tasks: list[RecoveryTaskResponse]
    completed_tasks: list[RecoveryTaskResponse]
    achievements: list[AchievementResponse]
    reward_catalogue: list[RewardCatalogueItemResponse]
    redemptions: list[RewardRedemptionResponse]
    transactions: list[RewardTransactionResponse]


class RedeemRewardRequest(BaseModel):
    item_id: int


class RecoveryTreeResponse(BaseModel):
    patient_id: int
    overall_progress_pct: float
    daily_activity_score_pct: float
    milestone_score_pct: float
    current_stage: str
    highest_progress_pct: float
    completed_eligible_activities: int
    total_eligible_activities: int
    completed_applicable_milestones: int
    total_applicable_milestones: int
    daily_activity_available: bool
    milestone_available: bool
    has_eligible_records: bool
    last_updated_at: datetime
    calculation_version: str
    daily_activity_weight: float
    milestone_weight: float


# --- REACH Care: Recovery Check-ins, Red Flags, Appointments, Observations ---


class RecoveryCheckInCreate(BaseModel):
    logged_by_role: Literal["Patient", "Caregiver"] = "Patient"
    overall_condition: Literal["Feeling Good", "Mild Discomfort", "Unwell"]
    pain_level: int = Field(..., ge=0, le=10)
    temperature_c: float | None = Field(default=None, ge=34.0, le=43.0)
    symptoms: list[str] = Field(default_factory=list)
    wound_observation: str = ""
    notes: str = ""


class RecoveryLogResponse(BaseModel):
    id: int
    patient_id: int
    logged_by_role: str
    overall_condition: str
    pain_level: int
    temperature_c: float | None
    symptoms: list[str]
    wound_observation: str
    notes: str
    logged_at: datetime


class RedFlagEventResponse(BaseModel):
    id: int
    patient_id: int
    recovery_log_id: int | None
    symptom_detected: str
    rule_matched: str
    severity: str
    emergency_guidance_displayed: str
    caregiver_notified: bool
    family_notified: bool
    recorded_response: str | None
    detected_at: datetime

    model_config = {"from_attributes": True}


class RecoveryCheckInResult(BaseModel):
    log: RecoveryLogResponse
    red_flag_triggered: bool
    red_flags: list[RedFlagEventResponse]
    emergency_guidance: str | None = None
    points_awarded: int = 0


class AppointmentCreate(BaseModel):
    doctor_name: str = Field(..., max_length=120)
    hospital_name: str = Field(..., max_length=160)
    location: str = Field(..., max_length=180)
    appointment_date: str = Field(..., max_length=20)
    appointment_time: str = Field(..., max_length=20)
    notes: str = ""
    notify_caregiver: bool = True

    @field_validator("doctor_name", "hospital_name", "location", "appointment_time")
    @classmethod
    def check_req(cls, value: str, info) -> str:
        return _require_non_empty(value, info.field_name.replace("_", " ").title())

    @field_validator("appointment_date")
    @classmethod
    def check_appt_date(cls, value: str) -> str:
        return _parse_iso_date(value, "Appointment Date")


class AppointmentUpdate(BaseModel):
    doctor_name: str | None = Field(default=None, max_length=120)
    hospital_name: str | None = Field(default=None, max_length=160)
    location: str | None = Field(default=None, max_length=180)
    appointment_date: str | None = Field(default=None, max_length=20)
    appointment_time: str | None = Field(default=None, max_length=20)
    status: AppointmentStatus | None = None
    notes: str | None = None
    next_follow_up_date: str | None = Field(default=None, max_length=20)
    notify_caregiver: bool | None = None

    @field_validator("appointment_date", "next_follow_up_date")
    @classmethod
    def check_opt_date(cls, value: str | None, info) -> str | None:
        if value is None or not value.strip():
            return None
        return _parse_iso_date(value, info.field_name.replace("_", " ").title())


class AppointmentResponse(BaseModel):
    id: int
    patient_id: int
    doctor_name: str
    hospital_name: str
    location: str
    appointment_date: str
    appointment_time: str
    status: AppointmentStatus
    notes: str
    next_follow_up_date: str | None
    notify_caregiver: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class CareTeamObservationCreate(BaseModel):
    author_role: Literal["Caregiver", "Duty Nurse", "Doctor", "Pharmacist"]
    author_name: str = Field(..., max_length=120)
    note: str = Field(..., min_length=2)

    @field_validator("author_name", "note")
    @classmethod
    def check_obs(cls, value: str, info) -> str:
        return _require_non_empty(value, info.field_name.replace("_", " ").title())


class CareTeamObservationResponse(BaseModel):
    id: int
    patient_id: int
    author_role: str
    author_name: str
    note: str
    created_at: datetime

    model_config = {"from_attributes": True}


class DoctorFollowUpSummaryResponse(BaseModel):
    patient: DemoPatientProfile
    caregiver_link: CaregiverLinkResponse | None
    medication_plans: list[MedicationPlanResponse]
    adherence_summary: AdherenceHistoryResponse
    gamification_summary: GamificationDashboardResponse
    recovery_logs: list[RecoveryLogResponse]
    red_flags: list[RedFlagEventResponse]
    appointments: list[AppointmentResponse]
    observations: list[CareTeamObservationResponse]


# --- REACH Connect ---


class HealthcareServiceResponse(BaseModel):
    id: int
    service_type: str
    name: str
    specialty: str
    hospital_or_clinic: str
    location: str
    appointment_info: str
    contact_number: str

    model_config = {"from_attributes": True}


class MedicineAvailabilityItem(BaseModel):
    medicine_name: str
    strength: str
    in_stock: bool
    fictional_price_inr: str


class PharmacyResponse(BaseModel):
    id: int
    name: str
    location: str
    contact_number: str
    is_referral_example: bool
    partnership_disclaimer: str
    inventory: list[MedicineAvailabilityItem]


class PrescribedMedicineAvailability(BaseModel):
    prescribed_medicine: str
    prescribed_strength: str
    matches: list[dict]
