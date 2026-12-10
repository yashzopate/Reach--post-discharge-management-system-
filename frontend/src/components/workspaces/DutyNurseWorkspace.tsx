import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Activity,
  CheckCircle2,
  ClipboardCheck,
  MessageSquarePlus,
  ShieldAlert,
} from "lucide-react";
import { apiClient } from "../../api/client";
import type {
  AppointmentItem,
  CareTeamObservation,
  DemoPatientProfile,
  DemoPatientSummary,
  RecoveryLog,
  RedFlagEvent,
} from "../../types/api";
import { AppointmentsManager } from "../care/AppointmentsManager";
import { OverviewCards } from "../clinic/OverviewCards";
import { RiskStatusBadge } from "../clinic/RiskStatusBadge";

interface DutyNurseWorkspaceProps {
  patients: DemoPatientSummary[];
  selectedPatientId: number;
  onSelectPatientId: (id: number) => void;
}

export function DutyNurseWorkspace({
  patients,
  selectedPatientId,
  onSelectPatientId,
}: DutyNurseWorkspaceProps) {
  const [profile, setProfile] = useState<DemoPatientProfile | null>(null);
  const [recoveryLogs, setRecoveryLogs] = useState<RecoveryLog[]>([]);
  const [redFlags, setRedFlags] = useState<RedFlagEvent[]>([]);
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [observations, setObservations] = useState<CareTeamObservation[]>([]);
  const [nurseName, setNurseName] = useState("Duty Nurse");
  const [nurseNote, setNurseNote] = useState("");
  const [loading, setLoading] = useState(true);

  const loadNurseData = useCallback(async () => {
    if (!selectedPatientId) return;
    try {
      const [prof, logs, flags, appts, obs] = await Promise.all([
        apiClient.getPatientProfile(selectedPatientId),
        apiClient.listRecoveryLogs(selectedPatientId),
        apiClient.listRedFlags(selectedPatientId),
        apiClient.listAppointments(selectedPatientId),
        apiClient.listObservations(selectedPatientId),
      ]);
      setProfile(prof);
      setRecoveryLogs(logs);
      setRedFlags(flags);
      setAppointments(appts);
      setObservations(obs);
    } finally {
      setLoading(false);
    }
  }, [selectedPatientId]);

  useEffect(() => {
    setLoading(true);
    void loadNurseData();
  }, [loadNurseData]);

  const handleAddNurseNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!nurseNote.trim() || !nurseName.trim()) return;
    await apiClient.addObservation(selectedPatientId, {
      author_role: "Duty Nurse",
      author_name: nurseName.trim(),
      note: nurseNote.trim(),
    });
    setNurseNote("");
    await loadNurseData();
  };

  return (
    <div className="space-y-5">
      <OverviewCards patients={patients} />

      {/* Patient Queue Selector */}
      <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-col justify-between gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-[#0D4F4C]">
              Duty Nurse Post-Discharge Coordination
            </h2>
            <p className="text-xs text-slate-600">
              Select a discharged patient to coordinate follow-ups, review check-ins, education, and
              escalations.
            </p>
          </div>
          <select
            aria-label="Select patient for duty nurse coordination"
            value={selectedPatientId}
            onChange={(e) => onSelectPatientId(Number(e.target.value))}
            className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
          >
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                #{p.id} — {p.full_name} ({p.procedure})
              </option>
            ))}
          </select>
        </div>

        {loading || !profile ? (
          <p className="py-4 text-sm text-slate-500">Loading patient coordination details...</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-[#F9FCFB] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase text-slate-500">Risk Status</span>
                <RiskStatusBadge level={profile.risk_level} />
              </div>
              <p className="mt-2 text-sm font-bold text-[#0F2A2A]">{profile.full_name}</p>
              <p className="text-xs text-slate-600">{profile.recovery_status}</p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-[#F9FCFB] p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase text-slate-500">
                <ClipboardCheck className="h-4 w-4 text-[#0D4F4C]" aria-hidden="true" />
                Patient Education (Teach-Back)
              </div>
              <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-[#065F46]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {profile.teach_back_verified ? "Verified at Bedside" : "Pending Verification"}
              </p>
              <p className="mt-1 text-xs text-slate-600">{profile.follow_up_instructions}</p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-[#F9FCFB] p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase text-slate-500">
                <ShieldAlert className="h-4 w-4 text-[#991B1B]" aria-hidden="true" />
                Escalation Visibility
              </div>
              <p className="mt-2 text-lg font-bold text-[#0F2A2A]">
                {redFlags.length} Red-Flag Event(s)
              </p>
              <p className="text-xs text-slate-600">
                {redFlags.length > 0
                  ? redFlags.map((r) => r.symptom_detected).join(", ")
                  : "No active red flags reported"}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Recovery Check-Ins */}
      <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
          <Activity className="h-4 w-4 text-[#0D4F4C]" aria-hidden="true" />
          <h3 className="text-base font-bold text-[#0D4F4C]">
            Recent Recovery Check-Ins ({recoveryLogs.length})
          </h3>
        </div>
        {recoveryLogs.length === 0 ? (
          <p className="text-xs text-slate-600">No patient check-ins recorded yet.</p>
        ) : (
          <div className="space-y-2 text-xs">
            {recoveryLogs.map((log) => (
              <div key={log.id} className="rounded-lg border border-slate-200 bg-[#F9FCFB] p-3">
                <strong>{log.overall_condition}</strong> &bull; Pain {log.pain_level}/10
                {log.temperature_c !== null && ` • ${log.temperature_c}°C`} &bull;{" "}
                {new Date(log.logged_at).toLocaleString()}
                {log.symptoms.length > 0 && <p className="mt-1">Symptoms: {log.symptoms.join(", ")}</p>}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Follow-Up Coordination */}
      <AppointmentsManager
        appointments={appointments}
        canManage={true}
        defaultDoctor={profile?.assigned_doctor}
        defaultHospital={profile?.hospital_name}
        onSchedule={async (payload) => {
          await apiClient.scheduleAppointment(selectedPatientId, payload);
          await loadNurseData();
        }}
        onUpdateStatus={async (apptId, payload) => {
          await apiClient.updateAppointment(apptId, payload);
          await loadNurseData();
        }}
      />

      {/* Nurse Observations */}
      <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
          <MessageSquarePlus className="h-4 w-4 text-[#0D4F4C]" aria-hidden="true" />
          <h3 className="text-base font-bold text-[#0D4F4C]">Nurse Coordination Notes</h3>
        </div>
        <form onSubmit={handleAddNurseNote} className="mb-3 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={nurseName}
            onChange={(e) => setNurseName(e.target.value)}
            placeholder="Nurse name"
            className="min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-xs sm:w-44"
          />
          <input
            type="text"
            value={nurseNote}
            onChange={(e) => setNurseNote(e.target.value)}
            placeholder="Log follow-up call or coordination note..."
            className="min-h-[44px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#0D4F4C] px-4 py-2 text-xs font-semibold text-white"
          >
            Save Note
          </button>
        </form>
        {observations.length > 0 && (
          <ul className="space-y-2 text-xs">
            {observations.map((obs) => (
              <li key={obs.id} className="rounded-lg border border-slate-200 bg-[#F9FCFB] p-3">
                <strong>
                  {obs.author_name} ({obs.author_role})
                </strong>
                : {obs.note}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
