import { CheckCircle2, ChevronRight, Clock, Search } from "lucide-react";
import type { DemoPatientSummary } from "../../types/api";
import { RISK_METADATA, type ClinicRiskCategory } from "../../utils/risk";
import { RiskStatusBadge } from "./RiskStatusBadge";

export type RiskFilterOption = "ALL" | ClinicRiskCategory;

interface PatientListSectionProps {
  patients: DemoPatientSummary[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  riskFilter: RiskFilterOption;
  onRiskFilterChange: (value: RiskFilterOption) => void;
  onSelectPatient: (patient: DemoPatientSummary) => void;
}

const FILTER_OPTIONS: RiskFilterOption[] = ["ALL", "High", "Medium", "Low"];

export function PatientListSection({
  patients,
  searchQuery,
  onSearchChange,
  riskFilter,
  onRiskFilterChange,
  onSelectPatient,
}: PatientListSectionProps) {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredPatients = [...patients]
    .filter((patient) => {
      const matchesName = patient.full_name.toLowerCase().includes(normalizedQuery);
      const matchesRisk =
        riskFilter === "ALL" || RISK_METADATA[patient.risk_level].label === riskFilter;
      return matchesName && matchesRisk;
    })
    .sort((a, b) => RISK_METADATA[a.risk_level].order - RISK_METADATA[b.risk_level].order);

  const hasActiveFilters = normalizedQuery.length > 0 || riskFilter !== "ALL";

  return (
    <section
      aria-label="Discharged patient list"
      className="rounded-xl border border-teal-900/10 bg-white shadow-xs"
    >
      {/* Controls bar */}
      <div className="flex flex-col gap-4 border-b border-slate-200 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#0D4F4C]">Discharged Patients</h2>
          <p className="text-xs text-slate-600">
            Showing {filteredPatients.length} of {patients.length} patients. Select a patient to view
            details.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {/* Search by name */}
          <div className="relative flex-1 sm:w-64">
            <label htmlFor="patient-search" className="sr-only">
              Search patients by name
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="patient-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search patients by name..."
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-[#0F2A2A] placeholder:text-slate-400 focus:border-[#0D4F4C] focus:outline-2 focus:outline-[#0D4F4C]"
            />
          </div>

          {/* Filter by risk level */}
          <div
            role="group"
            aria-label="Filter patients by risk level"
            className="flex flex-wrap items-center gap-1.5"
          >
            {FILTER_OPTIONS.map((option) => {
              const active = riskFilter === option;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onRiskFilterChange(option)}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                    active
                      ? "border-[#0D4F4C] bg-[#0D4F4C] text-white"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-[#F3F7F6]"
                  }`}
                >
                  {option === "ALL" ? "All Risks" : option}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Empty states */}
      {patients.length === 0 ? (
        <div className="p-8 text-center">
          <p className="text-sm font-medium text-slate-700">
            No discharged patients found in the database.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Use Reset Demo Data to restore the baseline patient cohort.
          </p>
        </div>
      ) : filteredPatients.length === 0 ? (
        <div className="p-8 text-center">
          <p className="text-sm font-medium text-slate-700">
            No patients match your current search or risk filter.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                onSearchChange("");
                onRiskFilterChange("ALL");
              }}
              className="mt-3 inline-flex items-center rounded-lg border border-[#0D4F4C] px-4 py-2 text-xs font-semibold text-[#0D4F4C] hover:bg-[#E3F2F0]"
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop table view */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F9FCFB] text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <th className="px-5 py-3">Patient</th>
                  <th className="px-4 py-3">Procedure &amp; Ward/Bed</th>
                  <th className="px-4 py-3">Days Since Discharge</th>
                  <th className="px-4 py-3">Risk Status</th>
                  <th className="px-4 py-3">Teach-Back</th>
                  <th className="px-5 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredPatients.map((patient) => (
                  <tr
                    key={patient.id}
                    onClick={() => onSelectPatient(patient)}
                    className="cursor-pointer hover:bg-[#F3F7F6]"
                  >
                    <td className="px-5 py-4">
                      <div className="font-semibold text-[#0F2A2A]">{patient.full_name}</div>
                      <div className="text-xs text-slate-600">
                        Age {patient.age} ({patient.sex})
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="font-medium text-[#0D4F4C]">{patient.procedure}</div>
                      <div className="text-xs text-slate-600">{patient.ward_bed}</div>
                    </td>
                    <td className="px-4 py-4 tabular-nums text-slate-700">
                      {patient.day_at_home} {patient.day_at_home === 1 ? "day" : "days"}
                    </td>
                    <td className="px-4 py-4">
                      <RiskStatusBadge level={patient.risk_level} />
                    </td>
                    <td className="px-4 py-4">
                      {patient.teach_back_verified ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#065F46]">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#92400E]">
                          <Clock className="h-4 w-4" aria-hidden="true" />
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectPatient(patient);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-teal-900/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#0D4F4C] hover:bg-[#E3F2F0]"
                      >
                        View
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile card view */}
          <div className="divide-y divide-slate-200 md:hidden">
            {filteredPatients.map((patient) => (
              <button
                key={patient.id}
                type="button"
                onClick={() => onSelectPatient(patient)}
                className="flex w-full flex-col gap-3 p-4 text-left hover:bg-[#F3F7F6]"
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <div>
                    <div className="text-base font-bold text-[#0F2A2A]">
                      {patient.full_name}, {patient.age}
                      {patient.sex}
                    </div>
                    <div className="text-sm font-medium text-[#0D4F4C]">{patient.procedure}</div>
                    <div className="text-xs text-slate-600">{patient.ward_bed}</div>
                  </div>
                  <RiskStatusBadge level={patient.risk_level} />
                </div>

                <div className="flex w-full flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
                  <span>
                    Discharged: <strong>{patient.day_at_home}</strong>{" "}
                    {patient.day_at_home === 1 ? "day" : "days"} ago
                  </span>
                  {patient.teach_back_verified ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#065F46]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Teach-Back Verified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#92400E]">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      Teach-Back Pending
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
