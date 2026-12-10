import { useState, type FormEvent } from "react";
import { Calendar, CheckCircle2, MapPin, Plus, XCircle } from "lucide-react";
import type { AppointmentItem, AppointmentStatus } from "../../types/api";

interface AppointmentsManagerProps {
  appointments: AppointmentItem[];
  canManage: boolean;
  defaultDoctor?: string;
  defaultHospital?: string;
  onSchedule: (payload: {
    doctor_name: string;
    hospital_name: string;
    location: string;
    appointment_date: string;
    appointment_time: string;
    notes?: string;
    notify_caregiver: boolean;
  }) => Promise<void>;
  onUpdateStatus: (
    appointmentId: number,
    payload: {
      status?: AppointmentStatus;
      next_follow_up_date?: string | null;
      notes?: string;
    }
  ) => Promise<void>;
}

const STATUS_BADGES: Record<AppointmentStatus, string> = {
  Scheduled: "border-sky-200 bg-sky-50 text-sky-900",
  Attended: "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]",
  Missed: "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]",
  Cancelled: "border-slate-300 bg-slate-100 text-slate-700",
};

export function AppointmentsManager({
  appointments,
  canManage,
  defaultDoctor = "",
  defaultHospital = "",
  onSchedule,
  onUpdateStatus,
}: AppointmentsManagerProps) {
  const [showForm, setShowForm] = useState(false);
  const [doctorName, setDoctorName] = useState(defaultDoctor);
  const [hospitalName, setHospitalName] = useState(defaultHospital);
  const [location, setLocation] = useState("");
  const [appointmentDate, setAppointmentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [appointmentTime, setAppointmentTime] = useState("10:30 AM");
  const [notes, setNotes] = useState("");
  const [notifyCaregiver, setNotifyCaregiver] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [followUpDates, setFollowUpDates] = useState<Record<number, string>>({});

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!doctorName.trim() || !hospitalName.trim() || !location.trim() || !appointmentDate.trim()) {
      setError("Doctor, hospital, location, and date are required.");
      return;
    }
    try {
      setSaving(true);
      await onSchedule({
        doctor_name: doctorName.trim(),
        hospital_name: hospitalName.trim(),
        location: location.trim(),
        appointment_date: appointmentDate.trim(),
        appointment_time: appointmentTime.trim(),
        notes: notes.trim(),
        notify_caregiver: notifyCaregiver,
      });
      setShowForm(false);
      setLocation("");
      setNotes("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to schedule appointment.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-[#0D4F4C]" aria-hidden="true" />
          <div>
            <h3 className="text-base font-bold text-[#0D4F4C]">
              Appointments &amp; Follow-Up Schedule
            </h3>
            <p className="text-xs text-slate-600">
              Automatic in-app reminders sent before and on appointment day to Patient and
              optionally Caregiver.
            </p>
          </div>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D4F4C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F6661]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {showForm ? "Close Form" : "Schedule Appointment"}
          </button>
        )}
      </div>

      {showForm && canManage && (
        <form
          onSubmit={handleSubmit}
          className="mb-5 space-y-3 rounded-xl border border-teal-900/15 bg-[#F9FCFB] p-4"
        >
          {error && (
            <p className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
              {error}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Doctor *</label>
              <input
                type="text"
                value={doctorName}
                onChange={(e) => setDoctorName(e.target.value)}
                placeholder="e.g., Dr. Meera Joshi"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Hospital *</label>
              <input
                type="text"
                value={hospitalName}
                onChange={(e) => setHospitalName(e.target.value)}
                placeholder="Hospital name"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Location / OPD *</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., OPD Room 4, Wing B"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Date *</label>
              <input
                type="date"
                value={appointmentDate}
                onChange={(e) => setAppointmentDate(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Time *</label>
              <input
                type="text"
                value={appointmentTime}
                onChange={(e) => setAppointmentTime(e.target.value)}
                placeholder="e.g., 10:30 AM"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={notifyCaregiver}
                  onChange={(e) => setNotifyCaregiver(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Notify caregiver on reminders
              </label>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional follow-up instructions"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#0D4F4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F6661] disabled:opacity-60"
          >
            {saving ? "Scheduling..." : "Save Appointment & Generate Reminders"}
          </button>
        </form>
      )}

      {appointments.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-[#F9FCFB] p-6 text-center text-xs text-slate-600">
          No follow-up appointments scheduled yet.
        </p>
      ) : (
        <div className="space-y-3">
          {appointments.map((appt) => (
            <div
              key={appt.id}
              className="rounded-xl border border-slate-200 bg-[#F9FCFB] p-4"
            >
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#0F2A2A]">
                      {appt.appointment_date} at {appt.appointment_time} — {appt.doctor_name}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGES[appt.status]}`}
                    >
                      {appt.status}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#0D4F4C]">{appt.hospital_name}</p>
                  <p className="flex items-center gap-1 text-xs text-slate-600">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {appt.location}
                  </p>
                  {appt.notes && <p className="text-xs text-slate-700">Notes: {appt.notes}</p>}
                  {appt.next_follow_up_date && (
                    <p className="text-xs font-semibold text-[#065F46]">
                      Next Follow-Up Recorded: {appt.next_follow_up_date}
                    </p>
                  )}
                </div>

                {appt.status === "Scheduled" && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateStatus(appt.id, {
                          status: "Attended",
                          next_follow_up_date: followUpDates[appt.id] || null,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[#065F46] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#047857]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Mark Attended
                    </button>
                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => void onUpdateStatus(appt.id, { status: "Missed" })}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] bg-white px-3 py-1.5 text-xs font-semibold text-[#991B1B]"
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Mark Missed
                        </button>
                        <button
                          type="button"
                          onClick={() => void onUpdateStatus(appt.id, { status: "Cancelled" })}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {appt.status === "Scheduled" && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2.5 text-xs">
                  <label className="font-medium text-slate-600">
                    Optional Next Follow-Up Date (after visit):
                  </label>
                  <input
                    type="date"
                    value={followUpDates[appt.id] ?? ""}
                    onChange={(e) =>
                      setFollowUpDates((prev) => ({ ...prev, [appt.id]: e.target.value }))
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
