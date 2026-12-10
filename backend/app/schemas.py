"""Pydantic schemas defining API request and response contracts."""

from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel, Field, field_validator, model_validator

PlanStatus = Literal["Draft", "Pending Approval", "Approved", "Rejected"]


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
