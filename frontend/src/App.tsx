import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Globe,
  HeartHandshake,
  Pill,
  Plus,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  User,
  UserCheck,
} from "lucide-react";
import { apiClient } from "./api/client";
import { ReachAdhereSection } from "./components/adhere/ReachAdhereSection";
import { OverviewCards } from "./components/clinic/OverviewCards";
import { PatientDetailPanel } from "./components/clinic/PatientDetailPanel";
import {
  PatientListSection,
  type RiskFilterOption,
} from "./components/clinic/PatientListSection";
import { CaregiverWorkspace } from "./components/workspaces/CaregiverWorkspace";
import { DutyNurseWorkspace } from "./components/workspaces/DutyNurseWorkspace";
import { PatientWorkspace } from "./components/workspaces/PatientWorkspace";
import { PharmacistWorkspace } from "./components/workspaces/PharmacistWorkspace";
import { getTranslation, LANGUAGE_OPTIONS, type SupportedLanguage } from "./i18n";
import type {
  DemoPatientProfile,
  DemoPatientSummary,
  HealthResponse,
  OverviewResponse,
  WorkspaceRole,
} from "./types/api";

const WORKSPACE_ROLES: Array<{ role: WorkspaceRole; icon: typeof User }> = [
  { role: "Patient", icon: User },
  { role: "Caregiver", icon: HeartHandshake },
  { role: "Doctor", icon: Stethoscope },
  { role: "Duty Nurse", icon: UserCheck },
  { role: "Pharmacist", icon: Pill },
];

function formatCurrentDate(): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date());
}

export default function App() {
  const [activeRole, setActiveRole] = useState<WorkspaceRole>("Doctor");
  const [language, setLanguage] = useState<SupportedLanguage>("en");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [resetting, setResetting] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Shared active patient for Patient / Caregiver / Duty Nurse / Pharmacist workspaces
  const [activePatientId, setActivePatientId] = useState<number>(1);

  // Doctor clinic dashboard state
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [riskFilter, setRiskFilter] = useState<RiskFilterOption>("ALL");
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<DemoPatientProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [quickCreatePatientId, setQuickCreatePatientId] = useState<number | null>(null);

  const currentDate = formatCurrentDate();
  const t = getTranslation(language);

  const loadClinicData = useCallback(async () => {
    try {
      setError(null);
      const [healthRes, overviewRes] = await Promise.all([
        apiClient.getHealth(),
        apiClient.getOverview(),
      ]);
      setHealth(healthRes);
      setOverview(overviewRes);
      if (overviewRes.patients.length > 0) {
        setActivePatientId((prev) =>
          overviewRes.patients.some((p) => p.id === prev) ? prev : overviewRes.patients[0].id
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reach the REACH / PostCareAI backend service."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadClinicData();
    const pollTimer = window.setInterval(() => {
      void loadClinicData();
    }, 10000);
    return () => window.clearInterval(pollTimer);
  }, [loadClinicData]);

  const loadPatientProfile = useCallback(async (patientId: number) => {
    setProfileLoading(true);
    setProfileError(null);
    try {
      const profile = await apiClient.getPatientProfile(patientId);
      setSelectedProfile(profile);
    } catch (err) {
      setSelectedProfile(null);
      setProfileError(err instanceof Error ? err.message : "Unable to load patient profile.");
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedPatientId === null) {
      setSelectedProfile(null);
      setProfileError(null);
      setProfileLoading(false);
      return;
    }

    void loadPatientProfile(selectedPatientId);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedPatientId(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedPatientId, loadPatientProfile]);

  const handleQuickCreateHandled = useCallback(() => {
    setQuickCreatePatientId(null);
  }, []);

  const handleResetDemo = async () => {
    try {
      setResetting(true);
      setStatusMessage(null);
      const res = await apiClient.resetDemo();
      await loadClinicData();
      setSelectedPatientId(null);
      setSelectedProfile(null);
      setProfileError(null);
      setSearchQuery("");
      setRiskFilter("ALL");
      setQuickCreatePatientId(null);
      setStatusMessage(`${res.message} (${res.patient_count} fictional demo patients restored)`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset demo data.");
    } finally {
      setResetting(false);
    }
  };

  const patients: DemoPatientSummary[] = overview?.patients ?? [];

  return (
    <div className="min-h-screen bg-[#F3F7F6] text-[#0F2A2A]">
      {/* REACH Platform Header */}
      <header className="bg-[#0D4F4C] text-white">
        <div className="mx-auto max-w-6xl space-y-4 px-4 py-4 sm:px-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/15">
                <ShieldCheck className="h-6 w-6 text-white" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-bold tracking-tight">REACH</h1>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-teal-50">
                    Recovery, Engagement, Adherence, Continuity &amp; Health
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-teal-100">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    {currentDate}
                  </span>
                  {health && (
                    <span className="rounded-md bg-white/10 px-2 py-0.5 font-medium text-teal-50">
                      Backend: {health.database}
                    </span>
                  )}
                  <span className="rounded-md bg-white/10 px-2 py-0.5 font-medium text-teal-50">
                    Hackathon Demo Simulation
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Language Scaffolding Selector */}
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5">
                <Globe className="h-4 w-4 text-teal-100" aria-hidden="true" />
                <select
                  aria-label="Select interface language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                  className="bg-transparent py-2 pr-1 text-xs font-medium text-white focus:outline-none"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code} className="text-[#0F2A2A]">
                      {opt.nativeLabel}
                    </option>
                  ))}
                </select>
              </div>

              {activeRole === "Doctor" && selectedPatientId === null && (
                <button
                  type="button"
                  onClick={() => {
                    const section = document.getElementById("reach-adhere-section");
                    section?.scrollIntoView({ behavior: "smooth", block: "start" });
                    section?.focus({ preventScroll: true });
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-[#0D4F4C] hover:bg-teal-50"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Create Prescription
                </button>
              )}

              <button
                type="button"
                onClick={handleResetDemo}
                disabled={resetting}
                className="inline-flex items-center gap-2 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-[#0D4F4C] hover:bg-teal-50 disabled:opacity-60"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                {resetting ? "Resetting..." : "Reset Demo Data"}
              </button>
            </div>
          </div>

          {/* 5 Simulated Role Workspaces Switcher */}
          <div
            role="group"
            aria-label="Simulated role workspace switcher"
            className="flex flex-wrap items-center gap-1.5 border-t border-white/15 pt-3"
          >
            <span className="mr-1 text-xs font-semibold text-teal-100">
              Simulated Role Workspace:
            </span>
            {WORKSPACE_ROLES.map(({ role, icon: Icon }) => {
              const active = activeRole === role;
              return (
                <button
                  key={role}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setActiveRole(role);
                    setSelectedPatientId(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
                    active
                      ? "bg-white text-[#0D4F4C]"
                      : "bg-white/10 text-teal-50 hover:bg-white/20"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {role}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        {/* Pending clinical translation review notice */}
        {t.meta.medicalReviewStatus === "pending_clinical_review" && (
          <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
            <strong>Medical Translation Review Notice:</strong> {t.meta.englishLabel} medical
            terminology is currently marked <code>pending_clinical_review</code> and has not yet
            been clinically validated. English fallback remains active for clinical records.
          </div>
        )}

        {/* Role simulation disclaimer */}
        <div className="flex flex-col justify-between gap-2 rounded-xl border border-teal-900/10 bg-white px-4 py-3 text-xs text-slate-600 sm:flex-row sm:items-center">
          <span>
            Active Workspace: <strong className="text-[#0D4F4C]">{activeRole}</strong> &bull;
            Simulated role switching for hackathon demonstration (not production authentication)
            &bull; Fictional patients only
          </span>
          {overview && (
            <span>Last synced: {new Date(overview.last_synced_at).toLocaleTimeString()}</span>
          )}
        </div>

        {statusMessage && (
          <div
            role="status"
            className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs font-medium text-[#065F46]"
          >
            {statusMessage}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex flex-col justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B] sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Unable to load REACH data</p>
                <p className="mt-0.5 text-xs">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadClinicData()}
              className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#991B1B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7F1D1D]"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <section
            aria-label="Loading REACH workspace"
            className="rounded-xl border border-teal-900/10 bg-white p-8 text-center text-sm text-slate-600"
          >
            Loading shared REACH cohort from FastAPI...
          </section>
        ) : activeRole === "Patient" ? (
          <PatientWorkspace
            patients={patients}
            selectedPatientId={activePatientId}
            onSelectPatientId={setActivePatientId}
          />
        ) : activeRole === "Caregiver" ? (
          <CaregiverWorkspace
            patients={patients}
            selectedPatientId={activePatientId}
            onSelectPatientId={setActivePatientId}
          />
        ) : activeRole === "Duty Nurse" ? (
          <DutyNurseWorkspace
            patients={patients}
            selectedPatientId={activePatientId}
            onSelectPatientId={setActivePatientId}
          />
        ) : activeRole === "Pharmacist" ? (
          <PharmacistWorkspace
            patients={patients}
            selectedPatientId={activePatientId}
            onSelectPatientId={setActivePatientId}
          />
        ) : selectedPatientId !== null ? (
          <PatientDetailPanel
            profile={selectedProfile}
            loading={profileLoading}
            error={profileError}
            activeRole="Doctor"
            onCreatePrescriptionForPatient={(pid) => {
              setSelectedPatientId(null);
              setQuickCreatePatientId(pid);
            }}
            onRetry={() => void loadPatientProfile(selectedPatientId)}
            onBack={() => setSelectedPatientId(null)}
          />
        ) : (
          <>
            <OverviewCards patients={patients} />
            <ReachAdhereSection
              patients={patients}
              activeRole="Doctor"
              quickCreatePatientId={quickCreatePatientId}
              onQuickCreateHandled={handleQuickCreateHandled}
              onSwitchToDoctor={() => setActiveRole("Doctor")}
            />
            <PatientListSection
              patients={patients}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              riskFilter={riskFilter}
              onRiskFilterChange={setRiskFilter}
              onSelectPatient={(patient) => setSelectedPatientId(patient.id)}
            />
          </>
        )}
      </main>
    </div>
  );
}
