import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Award,
  FileText,
  MessageSquarePlus,
  Pill,
  ShieldAlert,
  User,
} from "lucide-react";
import { apiClient } from "../../api/client";
import type { DoctorFollowUpSummary } from "../../types/api";
import { PlanStatusBadge } from "../adhere/PlanStatusBadge";
import { AppointmentsManager } from "./AppointmentsManager";

interface DoctorFollowUpSummaryPanelProps {
  patientId: number;
  activeRole: "Doctor" | "Duty Nurse";
}

export function DoctorFollowUpSummaryPanel({
  patientId,
  activeRole,
}: DoctorFollowUpSummaryPanelProps) {
  const [summary, setSummary] = useState<DoctorFollowUpSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [obsAuthor, setObsAuthor] = useState("");
  const [obsNote, setObsNote] = useState("");
  const [savingObs, setSavingObs] = useState(false);

  const loadSummary = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiClient.getDoctorFollowUpSummary(patientId);
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load follow-up summary.");
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const handleAddObservation = async (e: FormEvent) => {
    e.preventDefault();
    if (!obsAuthor.trim() || !obsNote.trim()) return;
    try {
      setSavingObs(true);
      await apiClient.addObservation(patientId, {
        author_role: activeRole,
        author_name: obsAuthor.trim(),
        note: obsNote.trim(),
      });
      setObsNote("");
      await loadSummary();
    } finally {
      setSavingObs(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-teal-900/10 bg-white p-8 text-center text-sm text-slate-600">
        Compiling comprehensive follow-up summary...
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]"
      >
        <div className="flex items-center gap-2">
          <AlertCircle className="h-5 w-5" aria-hidden="true" />
          <span>{error ?? "Summary unavailable."}</span>
        </div>
        <button
          type="button"
          onClick={() => void loadSummary()}
          className="rounded-lg bg-[#991B1B] px-3 py-1.5 text-xs font-semibold text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  const { patient, caregiver_link, adherence_summary, gamification_summary } = summary;

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-teal-900/15 bg-[#E3F2F0] px-4 py-3 text-xs text-[#0D4F4C]">
        <strong>Doctor Follow-Up Summary Policy:</strong> Routine daily medication reminders,
        missed-dose alerts, and routine red-flag notifications are routed to Patient &amp;
        Caregiver rather than flooding clinicians daily. Complete chronological history is
        consolidated here for follow-up consultation.
      </div>

      {/* 1. Patient, Caregiver & Medical History */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
            <User className="h-4 w-4 text-[#0D4F4C]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[#0D4F4C]">
              Patient &amp; Caregiver Information
            </h3>
          </div>
          <dl className="space-y-1.5 text-xs">
            <div>
              <strong>Patient:</strong> {patient.full_name} ({patient.age}
              {patient.sex}) &bull; {patient.contact_number}
            </div>
            <div>
              <strong>Primary Caregiver:</strong>{" "}
              {caregiver_link
                ? `${caregiver_link.caregiver_name} (${caregiver_link.relationship_type}) • ${caregiver_link.caregiver_contact}`
                : `${patient.guardian_name} • ${patient.guardian_contact}`}
            </div>
            {caregiver_link?.family_contact_name && (
              <div>
                <strong>Linked Family Contact:</strong> {caregiver_link.family_contact_name} &bull;{" "}
                {caregiver_link.family_contact_phone}
              </div>
            )}
            <div>
              <strong>Hospitalization:</strong> {patient.hospital_name} ({patient.ward_bed}) &bull;{" "}
              {patient.admission_date} to {patient.discharge_date}
            </div>
            <div>
              <strong>Diagnosis &amp; Procedure:</strong> {patient.diagnosis} &bull;{" "}
              {patient.procedure}
            </div>
            <div>
              <strong>Assigned Doctor:</strong> {patient.assigned_doctor}
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
            <FileText className="h-4 w-4 text-[#0D4F4C]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[#0D4F4C]">
              Medical History &amp; Discharge Summary
            </h3>
          </div>
          <dl className="space-y-1.5 text-xs">
            <div>
              <strong>Allergies:</strong>{" "}
              <span className="font-semibold text-[#991B1B]">{patient.known_allergies}</span>
            </div>
            <div>
              <strong>Existing Conditions:</strong> {patient.existing_conditions}
            </div>
            <div>
              <strong>Past Medical History:</strong> {patient.medical_history}
            </div>
            <div>
              <strong>Discharge Summary:</strong> {patient.discharge_summary}
            </div>
            <div>
              <strong>Discharge Instructions:</strong> {patient.follow_up_instructions}
            </div>
          </dl>
        </section>
      </div>

      {/* 2. Medication Record & Adherence Summary */}
      <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <div className="flex items-center gap-2">
            <Pill className="h-4 w-4 text-[#0D4F4C]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[#0D4F4C]">
              Medication Record &amp; Adherence Summary
            </h3>
          </div>
          <span className="rounded-full bg-[#E3F2F0] px-3 py-0.5 text-xs font-bold text-[#0D4F4C]">
            Adherence Rate: {adherence_summary.adherence_rate_pct}%
          </span>
        </div>

        <div className="mb-4 grid gap-3 sm:grid-cols-5">
          <div className="rounded-lg bg-[#F3F7F6] p-3 text-center">
            <p className="text-lg font-bold text-[#065F46]">{adherence_summary.taken_count}</p>
            <p className="text-[11px] font-semibold text-slate-600">Patient Taken</p>
          </div>
          <div className="rounded-lg bg-[#F3F7F6] p-3 text-center">
            <p className="text-lg font-bold text-[#92400E]">{adherence_summary.unable_count}</p>
            <p className="text-[11px] font-semibold text-slate-600">Unable to Take</p>
          </div>
          <div className="rounded-lg bg-[#F3F7F6] p-3 text-center">
            <p className="text-lg font-bold text-[#991B1B]">{adherence_summary.missed_count}</p>
            <p className="text-[11px] font-semibold text-slate-600">Missed Doses</p>
          </div>
          <div className="rounded-lg bg-[#F3F7F6] p-3 text-center">
            <p className="text-lg font-bold text-[#0D4F4C]">
              {adherence_summary.caregiver_confirmed_count}
            </p>
            <p className="text-[11px] font-semibold text-slate-600">Caregiver Confirmed</p>
          </div>
          <div className="rounded-lg bg-[#FFFBEB] p-3 text-center">
            <p className="text-lg font-bold text-[#92400E]">
              {adherence_summary.discrepancy_count}
            </p>
            <p className="text-[11px] font-semibold text-[#92400E]">Discrepancies</p>
          </div>
        </div>

        {summary.medication_plans.length > 0 && (
          <div className="mb-3 space-y-2">
            <p className="text-xs font-semibold text-slate-600">Prescription Versions:</p>
            <div className="flex flex-wrap gap-2">
              {summary.medication_plans.map((p) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-[#F9FCFB] px-3 py-1.5 text-xs"
                >
                  <strong>
                    Plan #{p.id} (v{p.version})
                  </strong>
                  <PlanStatusBadge status={p.status} />
                </span>
              ))}
            </div>
          </div>
        )}

        {adherence_summary.records.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Date &amp; Slot</th>
                  <th className="py-2 pr-3">Medicine</th>
                  <th className="py-2 pr-3">Patient Report</th>
                  <th className="py-2 pr-3">Caregiver Record</th>
                  <th className="py-2">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {adherence_summary.records.map((rec, idx) => (
                  <tr key={idx}>
                    <td className="py-2 pr-3 tabular-nums">
                      {rec.scheduled_date} &bull; {rec.scheduled_slot}
                    </td>
                    <td className="py-2 pr-3 font-medium">
                      {rec.medicine_name} ({rec.strength})
                    </td>
                    <td className="py-2 pr-3">{rec.patient_action ?? "Pending"}</td>
                    <td className="py-2 pr-3">{rec.caregiver_status ?? "Not recorded"}</td>
                    <td className="py-2">
                      {rec.has_discrepancy && (
                        <span className="font-semibold text-[#92400E]">Discrepancy flagged </span>
                      )}
                      {rec.unable_reason && <span>Reason: {rec.unable_reason}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 3. Gamification + Recovery Check-Ins + Red-Flag Events */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
            <Award className="h-4 w-4 text-[#0D4F4C]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[#0D4F4C]">
              Gamification &amp; Engagement Record
            </h3>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-lg bg-[#F3F7F6] p-2.5">
              <p className="text-base font-bold text-[#0D4F4C]">
                {gamification_summary.total_points}
              </p>
              <p className="text-slate-600">Points</p>
            </div>
            <div className="rounded-lg bg-[#F3F7F6] p-2.5">
              <p className="text-base font-bold text-[#0D4F4C]">
                {gamification_summary.current_streak_days}d
              </p>
              <p className="text-slate-600">Current Streak</p>
            </div>
            <div className="rounded-lg bg-[#F3F7F6] p-2.5">
              <p className="text-base font-bold text-[#0D4F4C]">
                {gamification_summary.completed_tasks.length}
              </p>
              <p className="text-slate-600">Tasks Done</p>
            </div>
          </div>
          {gamification_summary.achievements.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {gamification_summary.achievements.map((ach) => (
                <span
                  key={ach.id}
                  className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#065F46]"
                >
                  {ach.title}
                </span>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
            <ShieldAlert className="h-4 w-4 text-[#991B1B]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[#0D4F4C]">
              Red-Flag History ({summary.red_flags.length})
            </h3>
          </div>
          {summary.red_flags.length === 0 ? (
            <p className="text-xs text-slate-600">No red-flag events recorded since discharge.</p>
          ) : (
            <ul className="space-y-2">
              {summary.red_flags.map((rf) => (
                <li
                  key={rf.id}
                  className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]"
                >
                  <div className="flex items-center justify-between gap-2 font-bold">
                    <span className="inline-flex items-center gap-1">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      {rf.symptom_detected} ({rf.severity})
                    </span>
                    <span className="tabular-nums">
                      {new Date(rf.detected_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1">Guidance shown: {rf.emergency_guidance_displayed}</p>
                  <p className="mt-1 text-[11px]">
                    Caregiver notified: {rf.caregiver_notified ? "Yes" : "No"} &bull; Family
                    notified: {rf.family_notified ? "Yes" : "No"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* 4. Recovery Check-Ins */}
      <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
          <Activity className="h-4 w-4 text-[#0D4F4C]" aria-hidden="true" />
          <h3 className="text-sm font-bold text-[#0D4F4C]">
            Daily Recovery Check-Ins &amp; Pain Trend ({summary.recovery_logs.length})
          </h3>
        </div>
        {summary.recovery_logs.length === 0 ? (
          <p className="text-xs text-slate-600">No daily recovery check-ins logged yet.</p>
        ) : (
          <div className="space-y-2">
            {summary.recovery_logs.map((log) => (
              <div
                key={log.id}
                className="rounded-lg border border-slate-200 bg-[#F9FCFB] p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#0F2A2A]">
                    {log.overall_condition} &bull; Pain: {log.pain_level}/10
                    {log.temperature_c !== null && ` • Temp: ${log.temperature_c}°C`}
                  </span>
                  <span className="text-slate-500">
                    Logged by {log.logged_by_role} &bull;{" "}
                    {new Date(log.logged_at).toLocaleString()}
                  </span>
                </div>
                {log.symptoms.length > 0 && (
                  <p className="mt-1">Symptoms: {log.symptoms.join(", ")}</p>
                )}
                {log.wound_observation && (
                  <p className="mt-0.5">Wound observation: {log.wound_observation}</p>
                )}
                {log.notes && <p className="mt-0.5 text-slate-600">Notes: {log.notes}</p>}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5. Appointments */}
      <AppointmentsManager
        appointments={summary.appointments}
        canManage={true}
        defaultDoctor={patient.assigned_doctor}
        defaultHospital={patient.hospital_name}
        onSchedule={async (payload) => {
          await apiClient.scheduleAppointment(patientId, payload);
          await loadSummary();
        }}
        onUpdateStatus={async (apptId, payload) => {
          await apiClient.updateAppointment(apptId, payload);
          await loadSummary();
        }}
      />

      {/* 6. Care Team & Caregiver Observations */}
      <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
          <MessageSquarePlus className="h-4 w-4 text-[#0D4F4C]" aria-hidden="true" />
          <h3 className="text-sm font-bold text-[#0D4F4C]">
            Care Team &amp; Caregiver Observations
          </h3>
        </div>

        <form onSubmit={handleAddObservation} className="mb-4 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={obsAuthor}
            onChange={(e) => setObsAuthor(e.target.value)}
            placeholder={`${activeRole} name`}
            className="min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-xs sm:w-48"
          />
          <input
            type="text"
            value={obsNote}
            onChange={(e) => setObsNote(e.target.value)}
            placeholder="Add follow-up consultation note or observation..."
            className="min-h-[44px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={savingObs}
            className="rounded-lg bg-[#0D4F4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F6661] disabled:opacity-60"
          >
            {savingObs ? "Saving..." : "Add Note"}
          </button>
        </form>

        {summary.observations.length === 0 ? (
          <p className="text-xs text-slate-600">No care team observations recorded yet.</p>
        ) : (
          <ul className="space-y-2">
            {summary.observations.map((obs) => (
              <li
                key={obs.id}
                className="rounded-lg border border-slate-200 bg-[#F9FCFB] px-3 py-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#0D4F4C]">
                    {obs.author_name} ({obs.author_role})
                  </span>
                  <span className="text-slate-500">
                    {new Date(obs.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="mt-1 text-slate-700">{obs.note}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
