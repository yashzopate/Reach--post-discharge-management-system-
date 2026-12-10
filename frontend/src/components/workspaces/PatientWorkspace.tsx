import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Award,
  Bell,
  CheckCircle2,
  Clock,
  Compass,
  Flame,
  Gift,
  HeartPulse,
  PauseCircle,
  Pill,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";
import { apiClient } from "../../api/client";
import type {
  AdherenceHistoryResponse,
  AppointmentItem,
  DemoPatientProfile,
  DemoPatientSummary,
  GamificationDashboard,
  NotificationItem,
  RecoveryLog,
  RecoveryTreeData,
  RedFlagEvent,
  ScheduledDoseItem,
} from "../../types/api";
import { PatientMedicationsSection } from "../adhere/PatientMedicationsSection";
import { AppointmentsManager } from "../care/AppointmentsManager";
import { ReachConnectPanel } from "../connect/ReachConnectPanel";
import { NotificationsPanel } from "../shared/NotificationsPanel";
import { RecoveryTree } from "../gamification/RecoveryTree";

interface PatientWorkspaceProps {
  patients: DemoPatientSummary[];
  selectedPatientId: number;
  onSelectPatientId: (id: number) => void;
}

type PatientTab = "care" | "adhere" | "connect" | "notifications";

const SYMPTOM_OPTIONS = [
  "Chest pain",
  "Severe breathlessness",
  "Heavy bleeding",
  "Wound redness or pus",
  "Severe or worsening pain",
  "Fainting or dizziness",
  "Mild fatigue",
  "Mild nausea",
];

export function PatientWorkspace({
  patients,
  selectedPatientId,
  onSelectPatientId,
}: PatientWorkspaceProps) {
  const [tab, setTab] = useState<PatientTab>("care");
  const [profile, setProfile] = useState<DemoPatientProfile | null>(null);
  const [schedule, setSchedule] = useState<ScheduledDoseItem[]>([]);
  const [history, setHistory] = useState<AdherenceHistoryResponse | null>(null);
  const [gamification, setGamification] = useState<GamificationDashboard | null>(null);
  const [recoveryLogs, setRecoveryLogs] = useState<RecoveryLog[]>([]);
  const [redFlags, setRedFlags] = useState<RedFlagEvent[]>([]);
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [emergencyBanner, setEmergencyBanner] = useState<string | null>(null);

  // Unable to take prompt state
  const [unableTargetKey, setUnableTargetKey] = useState<string | null>(null);
  const [unableReason, setUnableReason] = useState<string>("");

  // Daily check-in form state
  const [condition, setCondition] = useState<"Feeling Good" | "Mild Discomfort" | "Unwell">(
    "Feeling Good"
  );
  const [painLevel, setPainLevel] = useState<number>(2);
  const [tempC, setTempC] = useState<string>("37.0");
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [woundObs, setWoundObs] = useState<string>("");
  const [checkInNotes, setCheckInNotes] = useState<string>("");
  const [busyAction, setBusyAction] = useState<boolean>(false);

  const [recoveryTree, setRecoveryTree] = useState<RecoveryTreeData | null>(null);
  const [recoveryTreeLoading, setRecoveryTreeLoading] = useState(true);
  const [recoveryTreeError, setRecoveryTreeError] = useState<string | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  const loadWorkspaceData = useCallback(async () => {
    if (!selectedPatientId) return;
    try {
      setError(null);
      const [
        profRes,
        schedRes,
        histRes,
        gamRes,
        recRes,
        rfRes,
        apptRes,
        noteRes,
      ] = await Promise.all([
        apiClient.getPatientProfile(selectedPatientId),
        apiClient.getMedicationSchedule(selectedPatientId, todayIso),
        apiClient.getAdherenceHistory(selectedPatientId),
        apiClient.getGamificationDashboard(selectedPatientId),
        apiClient.listRecoveryLogs(selectedPatientId),
        apiClient.listRedFlags(selectedPatientId),
        apiClient.listAppointments(selectedPatientId),
        apiClient.listNotifications({
          patientId: selectedPatientId,
          recipientRole: "Patient",
        }),
      ]);
      setProfile(profRes);
      setSchedule(schedRes);
      setHistory(histRes);
      setGamification(gamRes);
      setRecoveryLogs(recRes);
      setRedFlags(rfRes);
      setAppointments(apptRes);
      setNotifications(noteRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load patient dashboard.");
    } finally {
      setLoading(false);
    }
  }, [selectedPatientId, todayIso]);

  useEffect(() => {
    setLoading(true);
    setEmergencyBanner(null);
    setFeedback(null);
    void loadWorkspaceData();
  }, [loadWorkspaceData]);

  const loadRecoveryTree = useCallback(async () => {
    if (!selectedPatientId) return;
    try {
      setRecoveryTreeError(null);
      setRecoveryTreeLoading(true);
      const res = await apiClient.getRecoveryTree(selectedPatientId);
      setRecoveryTree(res);
    } catch (err) {
      setRecoveryTreeError(err instanceof Error ? err.message : "Failed to load Recovery Tree progress.");
    } finally {
      setRecoveryTreeLoading(false);
    }
  }, [selectedPatientId]);

  useEffect(() => {
    void loadRecoveryTree();
  }, [loadRecoveryTree]);

  const handleDoseAction = async (
    dose: ScheduledDoseItem,
    action: "Taken" | "Snoozed" | "Unable to Take",
    reason?: string
  ) => {
    try {
      setBusyAction(true);
      setError(null);
      await apiClient.recordPatientDoseAction({
        patient_id: selectedPatientId,
        plan_id: dose.plan_id,
        entry_id: dose.entry_id,
        scheduled_date: dose.scheduled_date,
        scheduled_slot: dose.scheduled_slot,
        action,
        snooze_minutes: 30,
        unable_reason: reason,
      });
      setUnableTargetKey(null);
      setUnableReason("");
      setFeedback(
        action === "Taken"
          ? `Marked ${dose.medicine_name} (${dose.scheduled_slot}) as Taken.`
          : action === "Snoozed"
            ? `Snoozed ${dose.medicine_name} reminder for 30 minutes.`
            : `Recorded Unable to Take for ${dose.medicine_name} without penalty.`
      );
      await loadWorkspaceData();
      await loadRecoveryTree();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record medication action.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleSimulateMissed = async () => {
    try {
      setBusyAction(true);
      const res = await apiClient.checkMissedDoses({
        patient_id: selectedPatientId,
        scheduled_date: todayIso,
      });
      setFeedback(
        res.missed_marked > 0
          ? `Marked ${res.missed_marked} unlogged dose(s) as Missed and notified Patient & linked Caregiver/Family (not Doctor).`
          : "No unlogged scheduled doses remaining to mark missed today."
      );
      await loadWorkspaceData();
      await loadRecoveryTree();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Missed-dose check failed.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleCompleteTask = async (taskId: number) => {
    try {
      setBusyAction(true);
      await apiClient.completeRecoveryTask(selectedPatientId, taskId);
      setFeedback("Recovery task completed! Progress and points updated.");
      await loadWorkspaceData();
      await loadRecoveryTree();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete task.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleRedeem = async (itemId: number) => {
    try {
      setBusyAction(true);
      const res = await apiClient.redeemReward(selectedPatientId, itemId);
      setFeedback(
        `Redeemed simulated reward '${res.item_title}' for ${res.points_spent} points.`
      );
      await loadWorkspaceData();
      await loadRecoveryTree();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not redeem reward.");
    } finally {
      setBusyAction(false);
    }
  };

  const toggleSymptom = (symptom: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(symptom) ? prev.filter((s) => s !== symptom) : [...prev, symptom]
    );
  };

  const handleCheckInSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      setBusyAction(true);
      setError(null);
      const parsedTemp = tempC.trim() ? Number(tempC) : null;
      const result = await apiClient.submitRecoveryCheckIn(selectedPatientId, {
        logged_by_role: "Patient",
        overall_condition: condition,
        pain_level: painLevel,
        temperature_c: parsedTemp !== null && !Number.isNaN(parsedTemp) ? parsedTemp : null,
        symptoms: selectedSymptoms,
        wound_observation: woundObs.trim(),
        notes: checkInNotes.trim(),
      });
      setSelectedSymptoms([]);
      setWoundObs("");
      setCheckInNotes("");
      if (result.red_flag_triggered && result.emergency_guidance) {
        setEmergencyBanner(result.emergency_guidance);
      } else {
        setEmergencyBanner(null);
      }
      setFeedback(
        result.points_awarded > 0
          ? `Daily check-in recorded (+${result.points_awarded} pts)!`
          : "Daily check-in recorded."
      );
      await loadWorkspaceData();
      await loadRecoveryTree();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save recovery check-in.");
    } finally {
      setBusyAction(false);
    }
  };

  const unreadNotes = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="space-y-5">
      {/* Patient Selector + Welcome & Gamification Strip */}
      <section className="rounded-2xl border border-teal-900/15 bg-white p-5 shadow-xs">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#0D4F4C]">
              Patient Workspace (Demo Simulation)
            </p>
            <h2 className="text-xl font-bold text-[#0F2A2A]">
              Welcome, {profile?.full_name ?? "Patient"}
            </h2>
            {profile && (
              <p className="mt-0.5 text-xs text-slate-600">
                {profile.procedure} &bull; Day {profile.day_at_home} at Home &bull; Discharged from{" "}
                {profile.hospital_name}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="patient-ws-select" className="text-xs font-semibold text-slate-600">
              Demo Patient:
            </label>
            <select
              id="patient-ws-select"
              value={selectedPatientId}
              onChange={(e) => onSelectPatientId(Number(e.target.value))}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-[#0F2A2A]"
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  #{p.id} — {p.full_name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Gamification KPI Strip */}
        {gamification && (
          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-[#E3F2F0] p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0D4F4C]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Today&apos;s Progress
              </div>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#0D4F4C]">
                {gamification.daily_completion_pct}%
              </p>
            </div>
            <div className="rounded-xl bg-[#FFFBEB] p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#92400E]">
                <Flame className="h-4 w-4" aria-hidden="true" />
                Recovery Streak
              </div>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#92400E]">
                {gamification.current_streak_days} days
              </p>
            </div>
            <div className="rounded-xl bg-[#ECFDF5] p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#065F46]">
                <Award className="h-4 w-4" aria-hidden="true" />
                Reward Points
              </div>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#065F46]">
                {gamification.total_points} pts
              </p>
            </div>
            <div className="rounded-xl bg-[#F3F7F6] p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <Bell className="h-4 w-4 text-[#0D4F4C]" aria-hidden="true" />
                In-App Alerts
              </div>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#0F2A2A]">
                {unreadNotes} unread
              </p>
            </div>
          </div>
        )}

        {/* Recovery Tree */}
        <div className="mt-4">
          <RecoveryTree
            data={recoveryTree}
            loading={recoveryTreeLoading}
            error={recoveryTreeError}
            onRetry={() => void loadRecoveryTree()}
          />
        </div>

        {/* Navigation between Care, Adhere, Connect, Notifications */}
        <nav
          aria-label="Patient module navigation"
          className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4"
        >
          {[
            { id: "care" as const, label: "REACH Care & Recovery", icon: HeartPulse },
            { id: "adhere" as const, label: "REACH Adhere & Rewards", icon: Pill },
            { id: "connect" as const, label: "REACH Connect", icon: Compass },
            {
              id: "notifications" as const,
              label: `Notifications (${unreadNotes})`,
              icon: Bell,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold ${
                  active
                    ? "bg-[#0D4F4C] text-white"
                    : "border border-slate-200 bg-[#F9FCFB] text-[#0F2A2A] hover:bg-[#E3F2F0]"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </section>

      {/* Immediate Emergency Guidance Banner (never gated on family response) */}
      {emergencyBanner && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-[#991B1B] bg-[#FEF2F2] p-5 text-[#991B1B] shadow-sm"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
            <div className="space-y-2">
              <h3 className="text-base font-bold">
                Immediate Patient Emergency Guidance (Illustrative Demo Rule)
              </h3>
              <p className="text-sm font-medium leading-relaxed">{emergencyBanner}</p>
              <p className="text-xs">
                Your designated caregiver/family has also been notified in-app, and this event is
                saved for your doctor&apos;s follow-up summary.{" "}
                <strong>Do not wait for caregiver confirmation before seeking urgent care.</strong>
              </p>
              <button
                type="button"
                onClick={() => setEmergencyBanner(null)}
                className="rounded-lg border border-[#991B1B] bg-white px-3 py-1.5 text-xs font-semibold text-[#991B1B]"
              >
                Acknowledge Guidance
              </button>
            </div>
          </div>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs font-medium text-[#065F46]"
        >
          {feedback}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void loadWorkspaceData()}
            className="rounded-lg bg-[#991B1B] px-3 py-1.5 font-semibold text-white"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-teal-900/10 bg-white p-8 text-center text-sm text-slate-600">
          Loading your REACH recovery dashboard...
        </div>
      ) : tab === "care" ? (
        <div className="space-y-5">
          {/* Today's Recovery Tasks */}
          {gamification && (
            <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
              <h3 className="mb-3 text-base font-bold text-[#0D4F4C]">
                Today&apos;s Recovery Tasks
              </h3>
              {gamification.today_tasks.length === 0 ? (
                <p className="text-xs text-slate-600">No tasks scheduled for today.</p>
              ) : (
                <div className="space-y-2.5">
                  {gamification.today_tasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-[#F9FCFB] p-3.5 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-[#E3F2F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#0D4F4C]">
                            {task.task_type}
                          </span>
                          <span className="text-sm font-bold text-[#0F2A2A]">{task.title}</span>
                          <span className="text-xs font-semibold text-[#065F46]">
                            +{task.points_value} pts
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">{task.description}</p>
                      </div>

                      {task.status === "Completed" ? (
                        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#065F46]">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          Completed
                        </span>
                      ) : task.status === "Skipped_Clinically" ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFFBEB] px-3 py-1 text-xs font-semibold text-[#92400E]">
                          Clinically Skipped (No Penalty)
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => void handleCompleteTask(task.id)}
                          className="shrink-0 rounded-lg bg-[#0D4F4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F6661] disabled:opacity-60"
                        >
                          Mark Complete
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Daily Recovery & Symptom Check-In */}
          <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
            <div className="mb-3 border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0D4F4C]">
                Daily Recovery &amp; Symptom Check-In
              </h3>
              <p className="text-xs text-slate-600">
                Illustrative demo symptom rules provide immediate emergency guidance if a serious
                warning sign is reported (not a diagnostic medical device).
              </p>
            </div>

            <form onSubmit={handleCheckInSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Overall Recovery Condition
                  </label>
                  <select
                    value={condition}
                    onChange={(e) =>
                      setCondition(
                        e.target.value as "Feeling Good" | "Mild Discomfort" | "Unwell"
                      )
                    }
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="Feeling Good">Feeling Good</option>
                    <option value="Mild Discomfort">Mild Discomfort</option>
                    <option value="Unwell">Unwell</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Pain Level (0–10): <strong>{painLevel}</strong>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    value={painLevel}
                    onChange={(e) => setPainLevel(Number(e.target.value))}
                    className="mt-3 w-full accent-[#0D4F4C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Temperature (°C, optional)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="34"
                    max="43"
                    value={tempC}
                    onChange={(e) => setTempC(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold text-slate-700">
                  Any Symptoms Noticed Today? (Tap all that apply)
                </p>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {SYMPTOM_OPTIONS.map((sym) => {
                    const checked = selectedSymptoms.includes(sym);
                    return (
                      <button
                        key={sym}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => toggleSymptom(sym)}
                        className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold ${
                          checked
                            ? "border-[#991B1B] bg-[#FEF2F2] text-[#991B1B]"
                            : "border-slate-300 bg-[#F9FCFB] text-slate-700 hover:bg-[#E3F2F0]"
                        }`}
                      >
                        {sym}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Wound / Procedure Site Observation
                  </label>
                  <input
                    type="text"
                    value={woundObs}
                    onChange={(e) => setWoundObs(e.target.value)}
                    placeholder="e.g., Dressing clean and dry"
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Additional Notes
                  </label>
                  <input
                    type="text"
                    value={checkInNotes}
                    onChange={(e) => setCheckInNotes(e.target.value)}
                    placeholder="How did sleep, hydration, or walking go?"
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busyAction}
                className="rounded-lg bg-[#0D4F4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0F6661] disabled:opacity-60"
              >
                {busyAction ? "Submitting Check-In..." : "Submit Daily Check-In (+15 pts)"}
              </button>
            </form>

            {recoveryLogs.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                  Recent Check-Ins ({recoveryLogs.length})
                </h4>
                <div className="space-y-2">
                  {recoveryLogs.slice(0, 3).map((log) => (
                    <div
                      key={log.id}
                      className="rounded-lg border border-slate-200 bg-[#F9FCFB] px-3 py-2 text-xs"
                    >
                      <strong>{log.overall_condition}</strong> &bull; Pain {log.pain_level}/10
                      {log.symptoms.length > 0 && ` • Symptoms: ${log.symptoms.join(", ")}`}
                      <span className="ml-2 text-slate-500">
                        ({new Date(log.logged_at).toLocaleString()})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {redFlags.length > 0 && (
              <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
                <strong className="inline-flex items-center gap-1">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  Recorded Red-Flag History ({redFlags.length}):
                </strong>{" "}
                {redFlags.map((rf) => rf.symptom_detected).join(", ")}
              </div>
            )}
          </section>

          {/* Upcoming Appointments */}
          <AppointmentsManager
            appointments={appointments}
            canManage={false}
            onSchedule={async () => {}}
            onUpdateStatus={async (apptId, payload) => {
              await apiClient.updateAppointment(apptId, payload);
              await loadWorkspaceData();
              await loadRecoveryTree();
            }}
          />

          {/* Discharge Instructions Card */}
          {profile && (
            <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
              <h3 className="mb-2 text-base font-bold text-[#0D4F4C]">
                Discharge Summary &amp; Instructions
              </h3>
              <p className="text-xs leading-relaxed text-slate-700">
                <strong>Summary:</strong> {profile.discharge_summary}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-700">
                <strong>Home Instructions:</strong> {profile.follow_up_instructions}
              </p>
            </section>
          )}
        </div>
      ) : tab === "adhere" ? (
        <div className="space-y-5">
          {/* Today's Medication Schedule (Strictly from Approved Plans) */}
          <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
            <div className="mb-4 flex flex-col justify-between gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-base font-bold text-[#0D4F4C]">
                  Today&apos;s Medication Schedule &amp; Reminders ({todayIso})
                </h3>
                <p className="text-xs text-slate-600">
                  Generated strictly from clinician-approved prescription plans. Do not take extra
                  doses to recover missed rewards.
                </p>
              </div>
              {schedule.length > 0 && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleSimulateMissed()}
                  className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs font-semibold text-[#92400E] hover:bg-amber-100"
                >
                  Simulate Missed-Dose Alert Check
                </button>
              )}
            </div>

            {schedule.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-[#F9FCFB] p-6 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  No active approved medications scheduled for today.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Draft, pending approval, and rejected prescriptions never appear here. Switch to{" "}
                  <strong>Doctor</strong> workspace to create and approve a prescription plan.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {schedule.map((dose) => {
                  const key = `${dose.entry_id}-${dose.scheduled_slot}`;
                  const action = dose.patient_log?.action;
                  const showUnableInput = unableTargetKey === key;

                  return (
                    <article
                      key={key}
                      className="rounded-xl border border-slate-200 bg-[#F9FCFB] p-4"
                    >
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-[#E3F2F0] px-2.5 py-0.5 text-xs font-semibold text-[#0D4F4C]">
                              {dose.scheduled_slot}
                            </span>
                            <h4 className="text-sm font-bold text-[#0F2A2A]">
                              {dose.medicine_name} ({dose.strength})
                            </h4>
                          </div>
                          <p className="text-xs text-slate-700">
                            {dose.dosage} &bull; {dose.route} &bull; {dose.timing}
                          </p>
                          {dose.additional_instructions && (
                            <p className="text-xs text-slate-600">
                              Instructions: {dose.additional_instructions}
                            </p>
                          )}
                          {dose.caregiver_confirmation && (
                            <p className="text-xs font-semibold text-[#0D4F4C]">
                              Caregiver Record: {dose.caregiver_confirmation.confirmation_status} by{" "}
                              {dose.caregiver_confirmation.caregiver_name}
                            </p>
                          )}
                          {dose.has_discrepancy && dose.discrepancy_note && (
                            <p className="rounded bg-[#FFFBEB] px-2.5 py-1 text-xs font-medium text-[#92400E]">
                              {dose.discrepancy_note}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {action === "Taken" ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1.5 text-xs font-bold text-[#065F46]">
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              Taken
                            </span>
                          ) : action === "Unable to Take" ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFBEB] px-3 py-1.5 text-xs font-bold text-[#92400E]">
                              <XCircle className="h-4 w-4" aria-hidden="true" />
                              Unable to Take ({dose.patient_log?.unable_reason})
                            </span>
                          ) : action === "Missed" ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF2F2] px-3 py-1.5 text-xs font-bold text-[#991B1B]">
                              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                              Missed Dose
                            </span>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => void handleDoseAction(dose, "Taken")}
                                className="rounded-lg bg-[#0D4F4C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F6661]"
                              >
                                Mark Taken
                              </button>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => void handleDoseAction(dose, "Snoozed")}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                {action === "Snoozed" ? "Snoozed (30m)" : "Snooze"}
                              </button>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => {
                                  setUnableTargetKey(showUnableInput ? null : key);
                                  setUnableReason("");
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs font-semibold text-[#92400E]"
                              >
                                <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                Unable to Take
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {showUnableInput && (
                        <div className="mt-3 flex flex-col gap-2 border-t border-slate-200 pt-3 sm:flex-row">
                          <input
                            type="text"
                            value={unableReason}
                            onChange={(e) => setUnableReason(e.target.value)}
                            placeholder="Reason (e.g., nausea, out of stock, doctor advised hold)"
                            className="min-h-[44px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                          <button
                            type="button"
                            disabled={!unableReason.trim() || busyAction}
                            onClick={() =>
                              void handleDoseAction(dose, "Unable to Take", unableReason.trim())
                            }
                            className="rounded-lg bg-[#92400E] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                          >
                            Submit Reason
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Approved Prescriptions (Read-Only) */}
          <PatientMedicationsSection patientId={selectedPatientId} />

          {/* Adherence History */}
          {history && (
            <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-[#0D4F4C]">
                  Medication Adherence History
                </h3>
                <span className="rounded-full bg-[#E3F2F0] px-3 py-1 text-xs font-bold text-[#0D4F4C]">
                  Adherence: {history.adherence_rate_pct}%
                </span>
              </div>
              {history.records.length === 0 ? (
                <p className="text-xs text-slate-600">No adherence actions logged yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3">Date &amp; Slot</th>
                        <th className="py-2 pr-3">Medicine</th>
                        <th className="py-2 pr-3">Patient Action</th>
                        <th className="py-2">Caregiver Confirmation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {history.records.map((r, i) => (
                        <tr key={i}>
                          <td className="py-2 pr-3 tabular-nums">
                            {r.scheduled_date} &bull; {r.scheduled_slot}
                          </td>
                          <td className="py-2 pr-3 font-medium">
                            {r.medicine_name} ({r.strength})
                          </td>
                          <td className="py-2 pr-3">
                            {r.patient_action ?? "Pending"}
                            {r.unable_reason ? ` — ${r.unable_reason}` : ""}
                          </td>
                          <td className="py-2">
                            {r.caregiver_status ?? "Optional / Pending"}
                            {r.has_discrepancy && (
                              <span className="ml-2 font-semibold text-[#92400E]">
                                (Discrepancy preserved)
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* Gamification Achievements & Simulated Reward Catalogue */}
          {gamification && (
            <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
              <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-3">
                <Gift className="h-5 w-5 text-[#0D4F4C]" aria-hidden="true" />
                <div>
                  <h3 className="text-base font-bold text-[#0D4F4C]">
                    Achievements &amp; Simulated Reward Catalogue
                  </h3>
                  <p className="text-xs text-slate-600">
                    Longest Streak: {gamification.longest_streak_days} days &bull; Weekly Tasks
                    Completed: {gamification.weekly_completed_count}. Simulated rewards only — no
                    real commercial partnerships.
                  </p>
                </div>
              </div>

              {gamification.achievements.length > 0 && (
                <div className="mb-4 flex flex-wrap gap-2">
                  {gamification.achievements.map((ach) => (
                    <div
                      key={ach.id}
                      className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 text-xs text-[#065F46]"
                    >
                      <strong>{ach.title}</strong> — {ach.description}
                    </div>
                  ))}
                </div>
              )}

              <div className="grid gap-3 md:grid-cols-3">
                {gamification.reward_catalogue.map((item) => {
                  const canAfford = gamification.total_points >= item.points_cost;
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F9FCFB] p-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-sm font-bold text-[#0F2A2A]">{item.title}</h4>
                          <span className="rounded-full bg-[#E3F2F0] px-2.5 py-0.5 text-xs font-bold text-[#0D4F4C]">
                            {item.points_cost} pts
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">{item.description}</p>
                        <p className="mt-2 text-[11px] font-medium text-[#92400E]">
                          {item.disclaimer}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!canAfford || busyAction}
                        onClick={() => void handleRedeem(item.id)}
                        className="mt-3 rounded-lg bg-[#0D4F4C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0F6661] disabled:bg-slate-300"
                      >
                        {canAfford ? "Redeem (Simulated)" : `Need ${item.points_cost} pts`}
                      </button>
                    </div>
                  );
                })}
              </div>

              {gamification.redemptions.length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-700">
                  <strong>Redeemed (Simulated):</strong>{" "}
                  {gamification.redemptions.map((r) => `${r.item_title} (${r.points_spent} pts)`).join(", ")}
                </div>
              )}
            </section>
          )}
        </div>
      ) : tab === "connect" ? (
        <ReachConnectPanel
          patientId={selectedPatientId}
          patientName={profile?.full_name ?? `Patient #${selectedPatientId}`}
        />
      ) : (
        <NotificationsPanel
          title="Patient In-App Notifications"
          notifications={notifications}
          loading={loading}
          onMarkRead={async (id) => {
            await apiClient.markNotificationRead(id);
            await loadWorkspaceData();
          }}
          onMarkAllRead={async () => {
            await apiClient.markAllNotificationsRead(selectedPatientId, "Patient");
            await loadWorkspaceData();
          }}
        />
      )}
    </div>
  );
}
