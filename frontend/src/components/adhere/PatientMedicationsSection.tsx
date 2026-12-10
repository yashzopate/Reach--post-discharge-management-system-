import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Pill } from "lucide-react";
import { apiClient } from "../../api/client";
import type { MedicationPlan } from "../../types/api";

interface PatientMedicationsSectionProps {
  patientId: number;
}

export function PatientMedicationsSection({ patientId }: PatientMedicationsSectionProps) {
  const [approvedPlans, setApprovedPlans] = useState<MedicationPlan[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadApprovedPlans = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiClient.listPatientMedicationPlans(patientId, true);
      setApprovedPlans(data.filter((plan) => plan.status === "Approved"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load approved medications.");
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    void loadApprovedPlans();
  }, [loadApprovedPlans]);

  return (
    <section
      aria-labelledby="section-patient-medications"
      className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs"
    >
      <div className="mb-4 flex flex-col justify-between gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2">
          <Pill className="h-5 w-5 text-[#0D4F4C]" aria-hidden="true" />
          <h3 id="section-patient-medications" className="text-base font-bold text-[#0D4F4C]">
            6. Active Medications (Patient View)
          </h3>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#065F46]">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Approved Plans Only
        </span>
      </div>

      <p className="mb-4 rounded-lg bg-[#F3F7F6] px-3.5 py-2.5 text-xs text-slate-600">
        Patient View displays clinician-approved medication plans only. Draft, pending approval, and
        rejected plans are hidden from active patient prescriptions.
      </p>

      {loading ? (
        <div className="rounded-lg border border-slate-200 bg-[#F9FCFB] p-6 text-center text-sm text-slate-600">
          Loading approved medication plans...
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs text-[#991B1B] sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadApprovedPlans()}
            className="rounded-lg bg-[#991B1B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#7F1D1D]"
          >
            Retry
          </button>
        </div>
      ) : approvedPlans.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-[#F9FCFB] p-6 text-center">
          <p className="text-sm font-semibold text-slate-700">
            No approved medication plans available for this patient yet.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Once a clinician creates, submits, and approves a plan in REACH Adhere, it will appear
            here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {approvedPlans.map((plan) => (
            <div
              key={plan.id}
              className="space-y-3 rounded-xl border border-teal-900/10 bg-[#F9FCFB] p-4"
            >
              <div className="flex flex-col justify-between gap-2 border-b border-slate-200 pb-2.5 sm:flex-row sm:items-center">
                <div>
                  <h4 className="text-sm font-bold text-[#0F2A2A]">
                    Approved Prescription Plan #{plan.id} (v{plan.version})
                  </h4>
                  <p className="text-xs text-slate-600">
                    Prescribed by <strong>{plan.prescribing_doctor_name}</strong> ({plan.prescription_date})
                    {plan.reviewed_by_doctor && plan.reviewed_at && (
                      <>
                        {" "}
                        &bull; Approved by <strong>{plan.reviewed_by_doctor}</strong> on{" "}
                        {new Date(plan.reviewed_at).toLocaleDateString()}
                      </>
                    )}
                  </p>
                </div>
              </div>

              {plan.doctor_notes.trim() && (
                <p className="rounded-lg bg-white px-3 py-2 text-xs text-slate-700 border border-slate-200">
                  <strong>Doctor&apos;s Note:</strong> {plan.doctor_notes}
                </p>
              )}

              <div className="grid gap-3 md:grid-cols-2">
                {plan.entries.map((entry) => (
                  <article
                    key={entry.id}
                    className="rounded-lg border border-slate-200 bg-white p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h5 className="text-sm font-bold text-[#0D4F4C]">
                        {entry.medicine_name} &bull; {entry.strength}
                      </h5>
                      <span className="rounded-md bg-[#E3F2F0] px-2 py-0.5 text-xs font-semibold text-[#0D4F4C]">
                        {entry.route}
                      </span>
                    </div>

                    <p className="mt-1.5 text-xs font-medium text-[#0F2A2A]">
                      {entry.dosage} &bull; {entry.frequency} &bull; {entry.timing}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Duration: <strong>{entry.duration}</strong> ({entry.start_date} to{" "}
                      {entry.end_date})
                    </p>
                    {entry.additional_instructions.trim() && (
                      <p className="mt-2 rounded-md bg-[#F3F7F6] px-2.5 py-1.5 text-xs text-slate-700">
                        {entry.additional_instructions}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
