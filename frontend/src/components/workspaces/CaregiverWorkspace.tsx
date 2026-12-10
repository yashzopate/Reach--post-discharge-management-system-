import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  HeartHandshake,
  MessageSquarePlus,
  ShieldAlert,
  Users,
} from "lucide-react";
import { apiClient } from "../../api/client";
import type {
  AdherenceHistoryResponse,
  AppointmentItem,
  CaregiverLink,
  CareTeamObservation,
  DemoPatientProfile,
  DemoPatientSummary,
  NotificationItem,
  RecoveryLog,
  RedFlagEvent,
  RelationshipType,
  ScheduledDoseItem,
} from "../../types/api";
import { AppointmentsManager } from "../care/AppointmentsManager";
import { NotificationsPanel } from "../shared/NotificationsPanel";

interface CaregiverWorkspaceProps {
  patients: DemoPatientSummary[];
  selectedPatientId: number;
  onSelectPatientId: (id: number) => void;
}

export function CaregiverWorkspace({
  patients,
  selectedPatientId,
  onSelectPatientId,
}: CaregiverWorkspaceProps) {
  const [profile, setProfile] = useState<DemoPatientProfile | null>(null);
  const [link, setLink] = useState<CaregiverLink | null>(null);
  const [schedule, setSchedule] = useState<ScheduledDoseItem[]>([]);
  const [history, setHistory] = useState<AdherenceHistoryResponse | null>(null);
  const [recoveryLogs, setRecoveryLogs] = useState<RecoveryLog[]>([]);
  const [redFlags, setRedFlags] = useState<RedFlagEvent[]>([]);
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [cgNotifications, setCgNotifications] = useState<NotificationItem[]>([]);
  const [familyNotifications, setFamilyNotifications] = useState<NotificationItem[]>([]);
  const [observations, setObservations] = useState<CareTeamObservation[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Caregiver relationship config form state
  const [editingLink, setEditingLink] = useState(false);
  const [cgName, setCgName] = useState("");
  const [cgContact, setCgContact] = useState("");
  const [relType, setRelType] = useState<RelationshipType>("Family");
  const [famName, setFamName] = useState("");
  const [famPhone, setFamPhone] = useState("");
  const [notifyCgMissed, setNotifyCgMissed] = useState(true);
  const [notifyFamMissed, setNotifyFamMissed] = useState(true);
  const [notifyFamRedFlag, setNotifyFamRedFlag] = useState(true);
  const [notifyCgAppt, setNotifyCgAppt] = useState(true);

  // Observation note
  const [obsNote, setObsNote] = useState("");
  const [confirmNotes, setConfirmNotes] = useState<Record<string, string>>({});

  const todayIso = new Date().toISOString().slice(0, 10);

  const loadCaregiverData = useCallback(async () => {
    if (!selectedPatientId) return;
    try {
      setError(null);
      const [
        profRes,
        linkRes,
        schedRes,
        histRes,
        recRes,
        rfRes,
        apptRes,
        cgNoteRes,
        famNoteRes,
        obsRes,
      ] = await Promise.all([
        apiClient.getPatientProfile(selectedPatientId),
        apiClient.getCaregiverLink(selectedPatientId),
        apiClient.getMedicationSchedule(selectedPatientId, todayIso),
        apiClient.getAdherenceHistory(selectedPatientId),
        apiClient.listRecoveryLogs(selectedPatientId),
        apiClient.listRedFlags(selectedPatientId),
        apiClient.listAppointments(selectedPatientId),
        apiClient.listNotifications({
          patientId: selectedPatientId,
          recipientRole: "Caregiver",
        }),
        apiClient.listNotifications({
          patientId: selectedPatientId,
          recipientRole: "Family",
        }),
        apiClient.listObservations(selectedPatientId),
      ]);
      setProfile(profRes);
      setLink(linkRes);
      setSchedule(schedRes);
      setHistory(histRes);
      setRecoveryLogs(recRes);
      setRedFlags(rfRes);
      setAppointments(apptRes);
      setCgNotifications(cgNoteRes);
      setFamilyNotifications(famNoteRes);
      setObservations(obsRes);

      setCgName(linkRes.caregiver_name);
      setCgContact(linkRes.caregiver_contact);
      setRelType(linkRes.relationship_type);
      setFamName(linkRes.family_contact_name ?? "");
      setFamPhone(linkRes.family_contact_phone ?? "");
      setNotifyCgMissed(linkRes.notify_caregiver_missed_dose);
      setNotifyFamMissed(linkRes.notify_family_missed_dose);
      setNotifyFamRedFlag(linkRes.notify_family_red_flag);
      setNotifyCgAppt(linkRes.notify_caregiver_appointments);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load caregiver workspace.");
    } finally {
      setLoading(false);
    }
  }, [selectedPatientId, todayIso]);

  useEffect(() => {
    setLoading(true);
    setFeedback(null);
    void loadCaregiverData();
  }, [loadCaregiverData]);

  const handleConfirmDose = async (
    dose: ScheduledDoseItem,
    status: "Witnessed" | "Assisted" | "Not Witnessed"
  ) => {
    const key = `${dose.entry_id}-${dose.scheduled_slot}`;
    try {
      setBusy(true);
      setError(null);
      await apiClient.recordCaregiverConfirmation({
        patient_id: selectedPatientId,
        plan_id: dose.plan_id,
        entry_id: dose.entry_id,
        scheduled_date: dose.scheduled_date,
        scheduled_slot: dose.scheduled_slot,
        confirmation_status: status,
        caregiver_name: link?.caregiver_name || "Assigned Caregiver",
        notes: confirmNotes[key] ?? "",
      });
      setFeedback(`Recorded caregiver confirmation '${status}' for ${dose.medicine_name}.`);
      await loadCaregiverData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record confirmation.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveLink = async (e: FormEvent) => {
    e.preventDefault();
    try {
      setBusy(true);
      await apiClient.updateCaregiverLink(selectedPatientId, {
        caregiver_enabled: true,
        caregiver_name: cgName.trim(),
        caregiver_contact: cgContact.trim(),
        relationship_type: relType,
        family_contact_name: relType === "Non-Family Caregiver" ? famName.trim() || null : null,
        family_contact_phone: relType === "Non-Family Caregiver" ? famPhone.trim() || null : null,
        notify_caregiver_missed_dose: notifyCgMissed,
        notify_family_missed_dose: notifyFamMissed,
        notify_family_red_flag: notifyFamRedFlag,
        notify_caregiver_appointments: notifyCgAppt,
      });
      setEditingLink(false);
      setFeedback("Caregiver & family notification settings saved.");
      await loadCaregiverData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update caregiver settings.");
    } finally {
      setBusy(false);
    }
  };

  const handleAddObservation = async (e: FormEvent) => {
    e.preventDefault();
    if (!obsNote.trim()) return;
    try {
      setBusy(true);
      await apiClient.addObservation(selectedPatientId, {
        author_role: "Caregiver",
        author_name: link?.caregiver_name || "Assigned Caregiver",
        note: obsNote.trim(),
      });
      setObsNote("");
      setFeedback("Caregiver observation saved for doctor follow-up review.");
      await loadCaregiverData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save observation.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Linked Patient & Relationship Header */}
      <section className="rounded-2xl border border-teal-900/15 bg-white p-5 shadow-xs">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E3F2F0] text-[#0D4F4C]">
              <HeartHandshake className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#0D4F4C]">
                Caregiver Workspace (Demo Simulation)
              </p>
              <h2 className="text-xl font-bold text-[#0F2A2A]">
                Supporting: {profile?.full_name ?? "Patient"}
              </h2>
              {link && (
                <p className="mt-0.5 text-xs text-slate-600">
                  Caregiver: <strong>{link.caregiver_name}</strong> ({link.relationship_type})
                  {link.relationship_type === "Non-Family Caregiver" &&
                    link.family_contact_name && (
                      <>
                        {" "}
                        &bull; Linked Family Contact: <strong>{link.family_contact_name}</strong>
                      </>
                    )}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select linked patient"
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
            <button
              type="button"
              onClick={() => setEditingLink((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-900/20 bg-[#F9FCFB] px-3 py-2 text-xs font-semibold text-[#0D4F4C] hover:bg-[#E3F2F0]"
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              {editingLink ? "Close Settings" : "Caregiver & Family Settings"}
            </button>
          </div>
        </div>

        {editingLink && (
          <form
            onSubmit={handleSaveLink}
            className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-[#F9FCFB] p-4 text-xs"
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block font-semibold text-slate-700">Caregiver Name</label>
                <input
                  type="text"
                  value={cgName}
                  onChange={(e) => setCgName(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">Caregiver Contact</label>
                <input
                  type="text"
                  value={cgContact}
                  onChange={(e) => setCgContact(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">Relationship Type</label>
                <select
                  value={relType}
                  onChange={(e) => setRelType(e.target.value as RelationshipType)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                >
                  <option value="Family">Family Member</option>
                  <option value="Non-Family Caregiver">Non-Family Caregiver</option>
                </select>
              </div>
            </div>

            {relType === "Non-Family Caregiver" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-slate-700">
                    Separately Linked Family Contact Name
                  </label>
                  <input
                    type="text"
                    value={famName}
                    onChange={(e) => setFamName(e.target.value)}
                    placeholder="e.g., Kavita Kulkarni (Spouse)"
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">
                    Family Contact Phone
                  </label>
                  <input
                    type="text"
                    value={famPhone}
                    onChange={(e) => setFamPhone(e.target.value)}
                    placeholder="+91 98200 00202"
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="inline-flex items-center gap-1.5 font-medium">
                <input
                  type="checkbox"
                  checked={notifyCgMissed}
                  onChange={(e) => setNotifyCgMissed(e.target.checked)}
                />
                Caregiver missed-dose alerts
              </label>
              <label className="inline-flex items-center gap-1.5 font-medium">
                <input
                  type="checkbox"
                  checked={notifyFamMissed}
                  onChange={(e) => setNotifyFamMissed(e.target.checked)}
                />
                Family missed-dose updates
              </label>
              <label className="inline-flex items-center gap-1.5 font-medium">
                <input
                  type="checkbox"
                  checked={notifyFamRedFlag}
                  onChange={(e) => setNotifyFamRedFlag(e.target.checked)}
                />
                Family red-flag alerts
              </label>
              <label className="inline-flex items-center gap-1.5 font-medium">
                <input
                  type="checkbox"
                  checked={notifyCgAppt}
                  onChange={(e) => setNotifyCgAppt(e.target.checked)}
                />
                Caregiver appointment reminders
              </label>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#0D4F4C] px-4 py-2 font-semibold text-white hover:bg-[#0F6661]"
            >
              Save Caregiver Preferences
            </button>
          </form>
        )}
      </section>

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
            onClick={() => void loadCaregiverData()}
            className="rounded-lg bg-[#991B1B] px-3 py-1.5 font-semibold text-white"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-teal-900/10 bg-white p-8 text-center text-sm text-slate-600">
          Loading caregiver dashboard...
        </div>
      ) : (
        <div className="space-y-5">
          {/* Red-Flag Alert Summary if any */}
          {redFlags.length > 0 && (
            <section className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs text-[#991B1B]">
              <div className="flex items-center gap-2 font-bold">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                Red-Flag Alerts Recorded ({redFlags.length})
              </div>
              <ul className="mt-2 space-y-1">
                {redFlags.map((rf) => (
                  <li key={rf.id}>
                    <strong>{rf.symptom_detected}</strong> ({new Date(rf.detected_at).toLocaleString()})
                    — Emergency guidance was displayed directly to the patient.
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Medication Confirmation Tasks */}
          <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
            <div className="mb-3 border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0D4F4C]">
                Independent Medication Confirmation Tasks ({todayIso})
              </h3>
              <p className="text-xs text-slate-600">
                Caregiver confirmation is tracked separately from patient self-reports and is not
                treated as absolute proof of swallowing. Discrepancies are preserved honestly.
              </p>
            </div>

            {schedule.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-300 bg-[#F9FCFB] p-5 text-center text-xs text-slate-600">
                No approved scheduled medications for {profile?.full_name} today.
              </p>
            ) : (
              <div className="space-y-3">
                {schedule.map((dose) => {
                  const key = `${dose.entry_id}-${dose.scheduled_slot}`;
                  return (
                    <div
                      key={key}
                      className="rounded-xl border border-slate-200 bg-[#F9FCFB] p-4"
                    >
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-[#E3F2F0] px-2.5 py-0.5 text-xs font-semibold text-[#0D4F4C]">
                              {dose.scheduled_slot}
                            </span>
                            <span className="text-sm font-bold text-[#0F2A2A]">
                              {dose.medicine_name} ({dose.strength})
                            </span>
                          </div>
                          <p className="text-xs text-slate-700">
                            Patient Report:{" "}
                            <strong>{dose.patient_log?.action ?? "Not logged yet"}</strong>
                            {dose.patient_log?.unable_reason &&
                              ` (${dose.patient_log.unable_reason})`}
                          </p>
                          {dose.has_discrepancy && dose.discrepancy_note && (
                            <p className="rounded bg-[#FFFBEB] px-2 py-1 text-xs font-semibold text-[#92400E]">
                              {dose.discrepancy_note}
                            </p>
                          )}
                        </div>

                        {dose.caregiver_confirmation ? (
                          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#065F46]">
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            Recorded: {dose.caregiver_confirmation.confirmation_status}
                          </span>
                        ) : (
                          <div className="flex flex-col gap-2 sm:items-end">
                            <input
                              type="text"
                              value={confirmNotes[key] ?? ""}
                              onChange={(e) =>
                                setConfirmNotes((prev) => ({ ...prev, [key]: e.target.value }))
                              }
                              placeholder="Optional caregiver note"
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:w-56"
                            />
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleConfirmDose(dose, "Witnessed")}
                                className="rounded-lg bg-[#0D4F4C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0F6661]"
                              >
                                Witnessed
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleConfirmDose(dose, "Assisted")}
                                className="rounded-lg border border-[#0D4F4C] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D4F4C]"
                              >
                                Assisted
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleConfirmDose(dose, "Not Witnessed")}
                                className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-semibold text-[#991B1B]"
                              >
                                Not Witnessed
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Caregiver & Family Notifications */}
          <div className="grid gap-5 lg:grid-cols-2">
            <NotificationsPanel
              title="Caregiver Alerts & Confirmations"
              notifications={cgNotifications}
              loading={false}
              onMarkRead={async (id) => {
                await apiClient.markNotificationRead(id);
                await loadCaregiverData();
              }}
              onMarkAllRead={async () => {
                await apiClient.markAllNotificationsRead(selectedPatientId, "Caregiver");
                await loadCaregiverData();
              }}
            />

            <NotificationsPanel
              title="Linked Family Contact Updates"
              notifications={familyNotifications}
              loading={false}
              onMarkRead={async (id) => {
                await apiClient.markNotificationRead(id);
                await loadCaregiverData();
              }}
              onMarkAllRead={async () => {
                await apiClient.markAllNotificationsRead(selectedPatientId, "Family");
                await loadCaregiverData();
              }}
            />
          </div>

          {/* Recovery Progress & Adherence Overview */}
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
              <h3 className="mb-2 text-base font-bold text-[#0D4F4C]">
                Recovery Progress &amp; Recent Check-Ins
              </h3>
              <p className="mb-3 text-xs text-slate-600">
                Current Status: <strong>{profile?.recovery_status}</strong>
              </p>
              {recoveryLogs.length === 0 ? (
                <p className="text-xs text-slate-600">No daily check-ins logged yet.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {recoveryLogs.slice(0, 4).map((log) => (
                    <li
                      key={log.id}
                      className="rounded-lg border border-slate-200 bg-[#F9FCFB] p-3"
                    >
                      <strong>{log.overall_condition}</strong> &bull; Pain {log.pain_level}/10{" "}
                      &bull; {new Date(log.logged_at).toLocaleString()}
                      {log.symptoms.length > 0 && (
                        <p className="mt-1 text-slate-600">Symptoms: {log.symptoms.join(", ")}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
              <h3 className="mb-2 text-base font-bold text-[#0D4F4C]">
                Adherence Summary
              </h3>
              {history && (
                <div className="space-y-2 text-xs">
                  <p>
                    Adherence Rate: <strong>{history.adherence_rate_pct}%</strong> &bull; Taken:{" "}
                    {history.taken_count} &bull; Missed: {history.missed_count} &bull; Unable:{" "}
                    {history.unable_count} &bull; Discrepancies: {history.discrepancy_count}
                  </p>
                  {history.records.slice(0, 4).map((rec, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-slate-200 bg-[#F9FCFB] px-3 py-2"
                    >
                      <strong>{rec.medicine_name}</strong> ({rec.scheduled_slot}) — Patient:{" "}
                      {rec.patient_action ?? "Pending"} | Caregiver:{" "}
                      {rec.caregiver_status ?? "Pending"}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Upcoming Appointments */}
          <AppointmentsManager
            appointments={appointments}
            canManage={false}
            onSchedule={async () => {}}
            onUpdateStatus={async (apptId, payload) => {
              await apiClient.updateAppointment(apptId, payload);
              await loadCaregiverData();
            }}
          />

          {/* Caregiver Observations */}
          <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
              <MessageSquarePlus className="h-4 w-4 text-[#0D4F4C]" aria-hidden="true" />
              <h3 className="text-base font-bold text-[#0D4F4C]">Caregiver Observations</h3>
            </div>
            <form onSubmit={handleAddObservation} className="mb-3 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={obsNote}
                onChange={(e) => setObsNote(e.target.value)}
                placeholder="Record practical home observation for doctor follow-up..."
                className="min-h-[44px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#0D4F4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F6661]"
              >
                Save Observation
              </button>
            </form>
            {observations.length > 0 && (
              <ul className="space-y-2 text-xs">
                {observations.map((obs) => (
                  <li key={obs.id} className="rounded-lg bg-[#F9FCFB] p-3 border border-slate-200">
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
      )}
    </div>
  );
}
