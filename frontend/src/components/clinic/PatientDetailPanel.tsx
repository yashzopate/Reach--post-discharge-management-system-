import { useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  HeartPulse,
  Phone,
  Pill,
  ShieldAlert,
  User,
} from "lucide-react";
import type { DemoPatientProfile } from "../../types/api";
import { PatientMedicationsSection } from "../adhere/PatientMedicationsSection";
import { DoctorFollowUpSummaryPanel } from "../care/DoctorFollowUpSummaryPanel";
import { RiskStatusBadge } from "./RiskStatusBadge";

interface PatientDetailPanelProps {
  profile: DemoPatientProfile | null;
  loading: boolean;
  error: string | null;
  activeRole: "Doctor" | "Duty Nurse";
  onCreatePrescriptionForPatient?: (patientId: number) => void;
  onRetry: () => void;
  onBack: () => void;
}

function displayValue(value: string | undefined | null): string {
  if (!value || value.trim().length === 0) {
    return "Not recorded";
  }
  return value;
}

function formatDate(isoDate: string): string {
  if (!isoDate || isoDate.trim().length === 0) {
    return "Not recorded";
  }
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

function ProfileField({
  label,
  value,
  fullWidth = false,
}: {
  label: string;
  value: string;
  fullWidth?: boolean;
}) {
  return (
    <div
      className={`rounded-lg border border-slate-200 bg-[#F9FCFB] p-3.5 ${
        fullWidth ? "sm:col-span-2" : ""
      }`}
    >
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1.5 text-sm font-medium leading-relaxed text-[#0F2A2A]">{value}</dd>
    </div>
  );
}

export function PatientDetailPanel({
  profile,
  loading,
  error,
  activeRole,
  onCreatePrescriptionForPatient,
  onRetry,
  onBack,
}: PatientDetailPanelProps) {
  const [detailTab, setDetailTab] = useState<"profile" | "followup">("profile");

  return (
    <section aria-label="Patient profile" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-lg border border-teal-900/20 bg-white px-4 py-2 text-sm font-semibold text-[#0D4F4C] hover:bg-[#E3F2F0]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Clinic Dashboard
        </button>

        {profile && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-teal-900/15 bg-white p-1">
              <button
                type="button"
                aria-pressed={detailTab === "profile"}
                onClick={() => setDetailTab("profile")}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                  detailTab === "profile"
                    ? "bg-[#0D4F4C] text-white"
                    : "text-[#0D4F4C] hover:bg-[#E3F2F0]"
                }`}
              >
                Patient Profile
              </button>
              <button
                type="button"
                aria-pressed={detailTab === "followup"}
                onClick={() => setDetailTab("followup")}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                  detailTab === "followup"
                    ? "bg-[#0D4F4C] text-white"
                    : "text-[#0D4F4C] hover:bg-[#E3F2F0]"
                }`}
              >
                Doctor Follow-Up Summary
              </button>
            </div>

            {activeRole === "Doctor" && onCreatePrescriptionForPatient && (
              <button
                type="button"
                onClick={() => onCreatePrescriptionForPatient(profile.id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D4F4C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F6661]"
              >
                <Pill className="h-4 w-4" aria-hidden="true" />
                Create Medication Plan
              </button>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <div className="rounded-xl border border-teal-900/10 bg-white p-8 text-center text-sm text-slate-600">
          Loading patient profile from FastAPI...
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-5 text-sm text-[#991B1B] sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Unable to load patient profile</p>
              <p className="mt-0.5 text-xs">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#991B1B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7F1D1D]"
          >
            Retry
          </button>
        </div>
      ) : !profile ? (
        <div className="rounded-xl border border-teal-900/10 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">Patient profile not available.</p>
          <p className="mt-1 text-xs text-slate-500">
            Select a patient from the Clinic Dashboard to view their complete profile.
          </p>
        </div>
      ) : detailTab === "followup" ? (
        <DoctorFollowUpSummaryPanel patientId={profile.id} activeRole={activeRole} />
      ) : (
        <div className="space-y-5">
          {/* Patient Identity Banner */}
          <div className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#E3F2F0] text-[#0D4F4C]">
                  <User className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold text-[#0F2A2A]">{profile.full_name}</h2>
                    <span className="rounded-md bg-[#E3F2F0] px-2.5 py-0.5 text-xs font-semibold text-[#0D4F4C]">
                      Patient ID #{profile.id}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    Age {profile.age} &bull; Sex: {profile.sex} &bull; {profile.procedure} &bull;
                    Viewing as <strong className="text-[#0D4F4C]">{activeRole}</strong>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Risk Status:
                </span>
                <RiskStatusBadge level={profile.risk_level} />
              </div>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* 1. Patient Information */}
            <section
              aria-labelledby="section-patient-info"
              className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs"
            >
              <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
                <Phone className="h-5 w-5 text-[#0D4F4C]" aria-hidden="true" />
                <h3 id="section-patient-info" className="text-base font-bold text-[#0D4F4C]">
                  1. Patient Information
                </h3>
              </div>
              <dl className="grid gap-3 sm:grid-cols-2">
                <ProfileField label="Full Name" value={profile.full_name} />
                <ProfileField label="Age & Sex" value={`${profile.age} years (${profile.sex})`} />
                <ProfileField label="Patient ID" value={`#${profile.id}`} />
                <ProfileField
                  label="Contact Number (Demo)"
                  value={displayValue(profile.contact_number)}
                />
                <ProfileField
                  label="Guardian Name (Demo)"
                  value={displayValue(profile.guardian_name)}
                />
                <ProfileField
                  label="Guardian Contact (Demo)"
                  value={displayValue(profile.guardian_contact)}
                />
              </dl>
            </section>

            {/* 2. Hospitalization Details */}
            <section
              aria-labelledby="section-hospitalization"
              className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs"
            >
              <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
                <Building2 className="h-5 w-5 text-[#0D4F4C]" aria-hidden="true" />
                <h3 id="section-hospitalization" className="text-base font-bold text-[#0D4F4C]">
                  2. Hospitalization Details
                </h3>
              </div>
              <dl className="grid gap-3 sm:grid-cols-2">
                <ProfileField
                  label="Admission Date"
                  value={formatDate(profile.admission_date)}
                />
                <ProfileField
                  label="Discharge Date"
                  value={formatDate(profile.discharge_date)}
                />
                <ProfileField label="Diagnosis" value={displayValue(profile.diagnosis)} fullWidth />
                <ProfileField label="Procedure" value={displayValue(profile.procedure)} fullWidth />
                <ProfileField
                  label="Hospital & Ward Details"
                  value={`${displayValue(profile.hospital_name)} — ${displayValue(profile.ward_bed)}`}
                />
                <ProfileField
                  label="Assigned Doctor"
                  value={displayValue(profile.assigned_doctor)}
                />
              </dl>
            </section>

            {/* 3. Medical Background */}
            <section
              aria-labelledby="section-medical-bg"
              className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs"
            >
              <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
                <ShieldAlert className="h-5 w-5 text-[#0D4F4C]" aria-hidden="true" />
                <h3 id="section-medical-bg" className="text-base font-bold text-[#0D4F4C]">
                  3. Medical Background
                </h3>
              </div>
              <dl className="grid gap-3 sm:grid-cols-2">
                <ProfileField
                  label="Known Allergies"
                  value={displayValue(profile.known_allergies)}
                  fullWidth
                />
                <ProfileField
                  label="Existing Medical Conditions"
                  value={displayValue(profile.existing_conditions)}
                  fullWidth
                />
                <ProfileField
                  label="Relevant Medical History"
                  value={displayValue(profile.medical_history)}
                  fullWidth
                />
              </dl>
            </section>

            {/* 4. Discharge Information */}
            <section
              aria-labelledby="section-discharge-info"
              className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs"
            >
              <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
                <FileText className="h-5 w-5 text-[#0D4F4C]" aria-hidden="true" />
                <h3 id="section-discharge-info" className="text-base font-bold text-[#0D4F4C]">
                  4. Discharge Information
                </h3>
              </div>
              <dl className="grid gap-3 sm:grid-cols-2">
                <ProfileField
                  label="Discharge Status"
                  value={displayValue(profile.discharge_status)}
                  fullWidth
                />
                <ProfileField
                  label="Discharge Summary"
                  value={displayValue(profile.discharge_summary)}
                  fullWidth
                />
                <ProfileField
                  label="Follow-Up Instructions"
                  value={displayValue(profile.follow_up_instructions)}
                  fullWidth
                />
              </dl>
            </section>
          </div>

          {/* 5. Recovery Overview */}
          <section
            aria-labelledby="section-recovery-overview"
            className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs"
          >
            <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
              <HeartPulse className="h-5 w-5 text-[#0D4F4C]" aria-hidden="true" />
              <h3 id="section-recovery-overview" className="text-base font-bold text-[#0D4F4C]">
                5. Recovery Overview
              </h3>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-[#F9FCFB] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Activity className="h-4 w-4 text-[#0D4F4C]" aria-hidden="true" />
                  Days Since Discharge
                </div>
                <p className="mt-2 text-lg font-bold tabular-nums text-[#0F2A2A]">
                  {profile.day_at_home} {profile.day_at_home === 1 ? "day" : "days"}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-[#F9FCFB] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <ClipboardList className="h-4 w-4 text-[#0D4F4C]" aria-hidden="true" />
                  Current Recovery Status
                </div>
                <p className="mt-2 text-sm font-semibold text-[#0F2A2A]">
                  {displayValue(profile.recovery_status)}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-[#F9FCFB] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {profile.teach_back_verified ? (
                    <CheckCircle2 className="h-4 w-4 text-[#065F46]" aria-hidden="true" />
                  ) : (
                    <Clock className="h-4 w-4 text-[#92400E]" aria-hidden="true" />
                  )}
                  Teach-Back Verification Status
                </div>
                <p
                  className={`mt-2 text-sm font-semibold ${
                    profile.teach_back_verified ? "text-[#065F46]" : "text-[#92400E]"
                  }`}
                >
                  {profile.teach_back_verified
                    ? "Verified at Bedside Discharge"
                    : "Pending Bedside Verification"}
                </p>
              </div>
            </div>

            <p className="mt-4 rounded-lg bg-[#F3F7F6] px-4 py-2.5 text-xs text-slate-600">
              Fictional demo profile loaded from SQLite via FastAPI. Automated reminders and
              medication adherence logging will be added in upcoming milestones.
            </p>
          </section>

          {/* 6. Active Medications (Patient View - Approved Only) */}
          <PatientMedicationsSection patientId={profile.id} />
        </div>
      )}
    </section>
  );
}
