import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Lock, MessageSquarePlus, ShieldAlert, Store } from "lucide-react";
import { apiClient } from "../../api/client";
import type {
  AdherenceHistoryResponse,
  CareTeamObservation,
  DemoPatientProfile,
  DemoPatientSummary,
  PrescribedMedicineAvailability,
} from "../../types/api";
import { PatientMedicationsSection } from "../adhere/PatientMedicationsSection";

interface PharmacistWorkspaceProps {
  patients: DemoPatientSummary[];
  selectedPatientId: number;
  onSelectPatientId: (id: number) => void;
}

export function PharmacistWorkspace({
  patients,
  selectedPatientId,
  onSelectPatientId,
}: PharmacistWorkspaceProps) {
  const [profile, setProfile] = useState<DemoPatientProfile | null>(null);
  const [adherence, setAdherence] = useState<AdherenceHistoryResponse | null>(null);
  const [availability, setAvailability] = useState<PrescribedMedicineAvailability[]>([]);
  const [observations, setObservations] = useState<CareTeamObservation[]>([]);
  const [pharmacistName, setPharmacistName] = useState("Pharmacist (Demo)");
  const [counselingNote, setCounselingNote] = useState("");
  const [loading, setLoading] = useState(true);

  const loadPharmacistData = useCallback(async () => {
    if (!selectedPatientId) return;
    try {
      const [prof, adh, avail, obs] = await Promise.all([
        apiClient.getPatientProfile(selectedPatientId),
        apiClient.getAdherenceHistory(selectedPatientId),
        apiClient.getApprovedMedicineAvailability(selectedPatientId),
        apiClient.listObservations(selectedPatientId),
      ]);
      setProfile(prof);
      setAdherence(adh);
      setAvailability(avail);
      setObservations(obs);
    } finally {
      setLoading(false);
    }
  }, [selectedPatientId]);

  useEffect(() => {
    setLoading(true);
    void loadPharmacistData();
  }, [loadPharmacistData]);

  const handleSaveCounselingNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!pharmacistName.trim() || !counselingNote.trim()) return;
    await apiClient.addObservation(selectedPatientId, {
      author_role: "Pharmacist",
      author_name: pharmacistName.trim(),
      note: counselingNote.trim(),
    });
    setCounselingNote("");
    await loadPharmacistData();
  };

  return (
    <div className="space-y-5">
      {/* Pharmacist Header & Read-Only Safety Guard */}
      <section className="rounded-2xl border border-teal-900/15 bg-white p-5 shadow-xs">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#0D4F4C]">
              Pharmacist Workspace (Demo Simulation • Read-Only Prescriptions)
            </p>
            <h2 className="text-xl font-bold text-[#0F2A2A]">
              Medication Safety &amp; Counseling — {profile?.full_name ?? "Patient"}
            </h2>
          </div>

          <select
            aria-label="Select patient for pharmacist review"
            value={selectedPatientId}
            onChange={(e) => onSelectPatientId(Number(e.target.value))}
            className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
          >
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                #{p.id} — {p.full_name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs text-[#065F46]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Read-Only Prescription Policy:</strong> Pharmacists view clinician-approved
            prescriptions only and cannot modify, substitute, or approve medication plans directly.
          </span>
        </div>

        {!loading && profile && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#991B1B]">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                Known Allergies
              </div>
              <p className="mt-1.5 text-sm font-bold text-[#991B1B]">{profile.known_allergies}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F9FCFB] p-4">
              <p className="text-xs font-bold uppercase text-slate-600">
                Existing Medical Conditions
              </p>
              <p className="mt-1.5 text-sm font-semibold text-[#0F2A2A]">
                {profile.existing_conditions}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Approved Prescriptions Only (Read-Only) */}
      <PatientMedicationsSection patientId={selectedPatientId} />

      {/* Adherence & Stock Safety Reference */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
          <h3 className="mb-2 text-base font-bold text-[#0D4F4C]">
            Adherence &amp; Discrepancy Context
          </h3>
          {adherence ? (
            <p className="text-xs text-slate-700">
              Adherence Rate: <strong>{adherence.adherence_rate_pct}%</strong> &bull; Unable to
              Take: {adherence.unable_count} &bull; Missed: {adherence.missed_count} &bull;
              Discrepancies: {adherence.discrepancy_count}
            </p>
          ) : (
            <p className="text-xs text-slate-500">Loading adherence summary...</p>
          )}
        </section>

        <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
          <div className="mb-2 flex items-center gap-2">
            <Store className="h-4 w-4 text-[#0D4F4C]" aria-hidden="true" />
            <h3 className="text-base font-bold text-[#0D4F4C]">
              Pharmacy Availability Reference
            </h3>
          </div>
          {availability.length === 0 ? (
            <p className="text-xs text-slate-600">No approved prescriptions to cross-check.</p>
          ) : (
            <ul className="space-y-1.5 text-xs">
              {availability.map((item) => (
                <li key={item.prescribed_medicine}>
                  <strong>
                    {item.prescribed_medicine} ({item.prescribed_strength}):
                  </strong>{" "}
                  {item.matches.map((m) => `${m.pharmacy_name}: ${m.status}`).join(" | ")}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Pharmacist Counseling Notes */}
      <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
          <MessageSquarePlus className="h-4 w-4 text-[#0D4F4C]" aria-hidden="true" />
          <h3 className="text-base font-bold text-[#0D4F4C]">
            Pharmacist Counseling &amp; Safety Notes
          </h3>
        </div>
        <form onSubmit={handleSaveCounselingNote} className="mb-3 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={pharmacistName}
            onChange={(e) => setPharmacistName(e.target.value)}
            className="min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-xs sm:w-48"
          />
          <input
            type="text"
            value={counselingNote}
            onChange={(e) => setCounselingNote(e.target.value)}
            placeholder="Record counseling guidance or safety check note..."
            className="min-h-[44px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#0D4F4C] px-4 py-2 text-xs font-semibold text-white"
          >
            Save Counseling Note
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
