import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Calendar, RefreshCw, ShieldCheck, Stethoscope, UserCheck } from "lucide-react";
import { apiClient } from "./api/client";
import { ReachAdhereSection } from "./components/adhere/ReachAdhereSection";
import { OverviewCards } from "./components/clinic/OverviewCards";
import { PatientDetailPanel } from "./components/clinic/PatientDetailPanel";
import {
  PatientListSection,
  type RiskFilterOption,
} from "./components/clinic/PatientListSection";
import type {
  DemoPatientProfile,
  DemoPatientSummary,
  HealthResponse,
  OverviewResponse,
} from "./types/api";

type ClinicRole = "Doctor" | "Duty Nurse";

function formatCurrentDate(): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date());
}

export default function App() {
  const [activeRole, setActiveRole] = useState<ClinicRole>("Duty Nurse");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [resetting, setResetting] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [riskFilter, setRiskFilter] = useState<RiskFilterOption>("ALL");
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<DemoPatientProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const currentDate = formatCurrentDate();

  const loadClinicData = useCallback(async () => {
    try {
      setError(null);
      const [healthRes, overviewRes] = await Promise.all([
        apiClient.getHealth(),
        apiClient.getOverview(),
      ]);
      setHealth(healthRes);
      setOverview(overviewRes);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reach the PostCareAI backend service."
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
      setProfileError(
        err instanceof Error ? err.message : "Unable to load patient profile."
      );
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
      setStatusMessage(`${res.message} (${res.patient_count} patients loaded)`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset demo data.");
    } finally {
      setResetting(false);
    }
  };

  const patients: DemoPatientSummary[] = overview?.patients ?? [];

  return (
    <div className="min-h-screen bg-[#F3F7F6] text-[#0F2A2A]">
      {/* Clinic Dashboard Header */}
      <header className="bg-[#0D4F4C] text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/15">
              <ShieldCheck className="h-6 w-6 text-white" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-100">
                REACH / PostCareAI
              </p>
              <h1 className="text-xl font-bold tracking-tight">Clinic Dashboard</h1>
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
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Visual Doctor / Duty Nurse Role Selector */}
            <div
              role="group"
              aria-label="Clinical role view selector"
              className="inline-flex rounded-lg border border-white/25 bg-white/10 p-1"
            >
              <button
                type="button"
                aria-pressed={activeRole === "Doctor"}
                onClick={() => setActiveRole("Doctor")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                  activeRole === "Doctor"
                    ? "bg-white text-[#0D4F4C]"
                    : "text-teal-50 hover:bg-white/10"
                }`}
              >
                <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />
                Doctor
              </button>
              <button
                type="button"
                aria-pressed={activeRole === "Duty Nurse"}
                onClick={() => setActiveRole("Duty Nurse")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                  activeRole === "Duty Nurse"
                    ? "bg-white text-[#0D4F4C]"
                    : "text-teal-50 hover:bg-white/10"
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Duty Nurse
              </button>
            </div>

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
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Role context bar */}
        <div className="flex flex-col justify-between gap-2 rounded-xl border border-teal-900/10 bg-white px-4 py-3 text-xs text-slate-600 sm:flex-row sm:items-center">
          <span>
            Active view: <strong className="text-[#0D4F4C]">{activeRole}</strong> (demo role
            simulation &bull; not authenticated &bull; shared post-discharge cohort)
          </span>
          {overview && (
            <span>Last synced: {new Date(overview.last_synced_at).toLocaleTimeString()}</span>
          )}
        </div>

        {/* Status feedback banner */}
        {statusMessage && (
          <div
            role="status"
            className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-sm font-medium text-[#065F46]"
          >
            {statusMessage}
          </div>
        )}

        {/* Error state */}
        {error && (
          <div
            role="alert"
            className="flex flex-col justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B] sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Unable to load clinic patient data</p>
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

        {/* Loading state */}
        {loading ? (
          <section
            aria-label="Loading clinic dashboard"
            className="rounded-xl border border-teal-900/10 bg-white p-8 text-center text-sm text-slate-600"
          >
            Loading discharged patient cohort from FastAPI...
          </section>
        ) : selectedPatientId !== null ? (
          <PatientDetailPanel
            profile={selectedProfile}
            loading={profileLoading}
            error={profileError}
            activeRole={activeRole}
            onRetry={() => void loadPatientProfile(selectedPatientId)}
            onBack={() => setSelectedPatientId(null)}
          />
        ) : (
          <>
            <OverviewCards patients={patients} />
            <PatientListSection
              patients={patients}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              riskFilter={riskFilter}
              onRiskFilterChange={setRiskFilter}
              onSelectPatient={(patient) => setSelectedPatientId(patient.id)}
            />
            <ReachAdhereSection patients={patients} activeRole={activeRole} />
          </>
        )}
      </main>
    </div>
  );
}
