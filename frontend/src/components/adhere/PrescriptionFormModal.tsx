import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Plus, Trash2, X } from "lucide-react";
import type {
  DemoPatientSummary,
  MedicationEntryInput,
  MedicationPlan,
  MedicationPlanCreatePayload,
  MedicationPlanUpdateDraftPayload,
} from "../../types/api";

interface PrescriptionFormPanelProps {
  patients: DemoPatientSummary[];
  mode: "create" | "edit-draft" | "new-version";
  initialPlan?: MedicationPlan | null;
  defaultPatientId?: number;
  submitting: boolean;
  serverError: string | null;
  onCreateOrVersion: (payload: MedicationPlanCreatePayload) => Promise<void>;
  onUpdateDraft: (planId: number, payload: MedicationPlanUpdateDraftPayload) => Promise<void>;
  onCancel: () => void;
}

function createBlankEntry(): MedicationEntryInput {
  return {
    medicine_name: "",
    strength: "",
    dosage: "",
    route: "",
    frequency: "",
    timing: "",
    duration: "",
    start_date: "",
    end_date: "",
    additional_instructions: "",
  };
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function PrescriptionFormPanel({
  patients,
  mode,
  initialPlan,
  defaultPatientId,
  submitting,
  serverError,
  onCreateOrVersion,
  onUpdateDraft,
  onCancel,
}: PrescriptionFormPanelProps) {
  const [patientId, setPatientId] = useState<number>(
    initialPlan?.patient_id ?? defaultPatientId ?? (patients[0]?.id ?? 0)
  );
  const [doctorName, setDoctorName] = useState<string>(
    initialPlan?.prescribing_doctor_name ?? ""
  );
  const [prescriptionDate, setPrescriptionDate] = useState<string>(
    initialPlan?.prescription_date ?? getTodayIso()
  );
  const [doctorNotes, setDoctorNotes] = useState<string>(initialPlan?.doctor_notes ?? "");
  const [entries, setEntries] = useState<MedicationEntryInput[]>(() =>
    initialPlan && initialPlan.entries.length > 0
      ? initialPlan.entries.map((entry) => ({
          medicine_name: entry.medicine_name,
          strength: entry.strength,
          dosage: entry.dosage,
          route: entry.route,
          frequency: entry.frequency,
          timing: entry.timing,
          duration: entry.duration,
          start_date: entry.start_date,
          end_date: entry.end_date,
          additional_instructions: entry.additional_instructions,
        }))
      : [createBlankEntry()]
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (mode === "create" && !patientId && patients.length > 0) {
      setPatientId(defaultPatientId ?? patients[0].id);
    }
  }, [mode, patientId, defaultPatientId, patients]);

  const updateEntry = (index: number, field: keyof MedicationEntryInput, value: string) => {
    setEntries((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const addEntry = () => {
    setEntries((prev) => [...prev, createBlankEntry()]);
  };

  const removeEntry = (index: number) => {
    setEntries((prev) => (prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== index)));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setValidationError(null);

    if (!patientId) {
      setValidationError("Select a patient before saving the draft prescription.");
      return;
    }
    if (!doctorName.trim()) {
      setValidationError("Prescribing doctor name is required.");
      return;
    }
    if (!prescriptionDate.trim()) {
      setValidationError("Prescription creation date is required.");
      return;
    }

    for (let i = 0; i < entries.length; i += 1) {
      const e = entries[i];
      const requiredFields: Array<[string, string]> = [
        ["Medicine name", e.medicine_name],
        ["Strength", e.strength],
        ["Dosage", e.dosage],
        ["Route of administration", e.route],
        ["Frequency", e.frequency],
        ["Timing", e.timing],
        ["Duration", e.duration],
        ["Start date", e.start_date],
        ["End date", e.end_date],
      ];
      for (const [label, val] of requiredFields) {
        if (!val.trim()) {
          setValidationError(`Medication #${i + 1}: ${label} is required.`);
          return;
        }
      }
      if (e.end_date < e.start_date) {
        setValidationError(`Medication #${i + 1}: End date cannot be earlier than start date.`);
        return;
      }
    }

    if (mode === "edit-draft" && initialPlan) {
      await onUpdateDraft(initialPlan.id, {
        prescribing_doctor_name: doctorName.trim(),
        prescription_date: prescriptionDate.trim(),
        doctor_notes: doctorNotes.trim(),
        entries,
      });
      return;
    }

    await onCreateOrVersion({
      patient_id: patientId,
      prescribing_doctor_name: doctorName.trim(),
      prescription_date: prescriptionDate.trim(),
      doctor_notes: doctorNotes.trim(),
      parent_plan_id: mode === "new-version" && initialPlan ? initialPlan.id : null,
      entries,
    });
  };

  const heading =
    mode === "edit-draft" && initialPlan
      ? `Edit Draft Plan #${initialPlan.id} (v${initialPlan.version})`
      : mode === "new-version" && initialPlan
        ? `Create New Plan Version (from Plan #${initialPlan.id} v${initialPlan.version})`
        : "Create New Draft Medication Plan";

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-xl border border-teal-900/15 bg-[#F9FCFB] p-5"
    >
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-base font-bold text-[#0D4F4C]">{heading}</h3>
          <p className="mt-0.5 text-xs text-slate-600">
            All medication details must be entered directly by the clinician. Plans are saved as{" "}
            <strong>Draft</strong> and require explicit review before approval.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close prescription form"
          className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white p-2 text-slate-600 hover:bg-slate-100"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {(validationError || serverError) && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-medium text-[#991B1B]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{validationError ?? serverError}</span>
        </div>
      )}

      {/* Plan metadata */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="rx-patient" className="block text-xs font-semibold text-slate-700">
            Patient
          </label>
          <select
            id="rx-patient"
            value={patientId}
            disabled={mode !== "create"}
            onChange={(e) => setPatientId(Number(e.target.value))}
            className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F2A2A] disabled:bg-slate-100"
          >
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                #{p.id} — {p.full_name} ({p.procedure})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="rx-doctor" className="block text-xs font-semibold text-slate-700">
            Prescribing Doctor Name
          </label>
          <input
            id="rx-doctor"
            type="text"
            value={doctorName}
            onChange={(e) => setDoctorName(e.target.value)}
            placeholder="Enter clinician full name"
            className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F2A2A]"
          />
        </div>

        <div>
          <label htmlFor="rx-date" className="block text-xs font-semibold text-slate-700">
            Prescription Creation Date
          </label>
          <input
            id="rx-date"
            type="date"
            value={prescriptionDate}
            onChange={(e) => setPrescriptionDate(e.target.value)}
            className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F2A2A]"
          />
        </div>
      </div>

      <div>
        <label htmlFor="rx-notes" className="block text-xs font-semibold text-slate-700">
          Doctor&apos;s Notes
        </label>
        <textarea
          id="rx-notes"
          rows={2}
          value={doctorNotes}
          onChange={(e) => setDoctorNotes(e.target.value)}
          placeholder="Clinical context or discharge pharmacy notes (optional)"
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F2A2A]"
        />
      </div>

      {/* Medication entries */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-[#0D4F4C]">
            Medication Entries ({entries.length})
          </h4>
          <button
            type="button"
            onClick={addEntry}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D4F4C] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D4F4C] hover:bg-[#E3F2F0]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Medication Entry
          </button>
        </div>

        {entries.map((entry, idx) => (
          <div
            key={idx}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs font-bold uppercase tracking-wide text-[#0D4F4C]">
                Medication #{idx + 1}
              </span>
              {entries.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeEntry(idx)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Remove
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label
                  htmlFor={`med-name-${idx}`}
                  className="block text-xs font-semibold text-slate-700"
                >
                  Medicine Name *
                </label>
                <input
                  id={`med-name-${idx}`}
                  type="text"
                  value={entry.medicine_name}
                  onChange={(e) => updateEntry(idx, "medicine_name", e.target.value)}
                  placeholder="Enter medicine name"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor={`med-strength-${idx}`}
                  className="block text-xs font-semibold text-slate-700"
                >
                  Strength *
                </label>
                <input
                  id={`med-strength-${idx}`}
                  type="text"
                  value={entry.strength}
                  onChange={(e) => updateEntry(idx, "strength", e.target.value)}
                  placeholder="e.g., 500 mg"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor={`med-dosage-${idx}`}
                  className="block text-xs font-semibold text-slate-700"
                >
                  Dosage *
                </label>
                <input
                  id={`med-dosage-${idx}`}
                  type="text"
                  value={entry.dosage}
                  onChange={(e) => updateEntry(idx, "dosage", e.target.value)}
                  placeholder="e.g., 1 tablet"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor={`med-route-${idx}`}
                  className="block text-xs font-semibold text-slate-700"
                >
                  Route of Administration *
                </label>
                <input
                  id={`med-route-${idx}`}
                  type="text"
                  value={entry.route}
                  onChange={(e) => updateEntry(idx, "route", e.target.value)}
                  placeholder="e.g., Oral"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor={`med-frequency-${idx}`}
                  className="block text-xs font-semibold text-slate-700"
                >
                  Frequency *
                </label>
                <input
                  id={`med-frequency-${idx}`}
                  type="text"
                  value={entry.frequency}
                  onChange={(e) => updateEntry(idx, "frequency", e.target.value)}
                  placeholder="e.g., Twice daily"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor={`med-timing-${idx}`}
                  className="block text-xs font-semibold text-slate-700"
                >
                  Timing *
                </label>
                <input
                  id={`med-timing-${idx}`}
                  type="text"
                  value={entry.timing}
                  onChange={(e) => updateEntry(idx, "timing", e.target.value)}
                  placeholder="e.g., After meals"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor={`med-duration-${idx}`}
                  className="block text-xs font-semibold text-slate-700"
                >
                  Duration *
                </label>
                <input
                  id={`med-duration-${idx}`}
                  type="text"
                  value={entry.duration}
                  onChange={(e) => updateEntry(idx, "duration", e.target.value)}
                  placeholder="e.g., 5 days"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor={`med-start-${idx}`}
                  className="block text-xs font-semibold text-slate-700"
                >
                  Start Date *
                </label>
                <input
                  id={`med-start-${idx}`}
                  type="date"
                  value={entry.start_date}
                  onChange={(e) => updateEntry(idx, "start_date", e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor={`med-end-${idx}`}
                  className="block text-xs font-semibold text-slate-700"
                >
                  End Date *
                </label>
                <input
                  id={`med-end-${idx}`}
                  type="date"
                  value={entry.end_date}
                  onChange={(e) => updateEntry(idx, "end_date", e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor={`med-instructions-${idx}`}
                className="block text-xs font-semibold text-slate-700"
              >
                Additional Instructions
              </label>
              <input
                id={`med-instructions-${idx}`}
                type="text"
                value={entry.additional_instructions}
                onChange={(e) => updateEntry(idx, "additional_instructions", e.target.value)}
                placeholder="Clinician instructions for patient or caregiver (optional)"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-[#0D4F4C] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0F6661] disabled:opacity-60"
        >
          {submitting
            ? "Saving Draft..."
            : mode === "edit-draft"
              ? "Save Draft Changes"
              : "Save as Draft Plan"}
        </button>
      </div>
    </form>
  );
}
