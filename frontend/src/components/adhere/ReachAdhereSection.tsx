import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, ChevronRight, ClipboardList, Pill, Plus } from "lucide-react";
import { apiClient } from "../../api/client";
import type {
  DemoPatientSummary,
  MedicationPlan,
  MedicationPlanCreatePayload,
  MedicationPlanUpdateDraftPayload,
  PlanStatus,
} from "../../types/api";
import { PlanStatusBadge } from "./PlanStatusBadge";
import { PrescriptionFormPanel } from "./PrescriptionFormModal";
import { PrescriptionReviewPanel } from "./PrescriptionReviewPanel";

interface ReachAdhereSectionProps {
  patients: DemoPatientSummary[];
  activeRole: "Doctor" | "Duty Nurse";
  quickCreatePatientId?: number | null;
  onQuickCreateHandled?: () => void;
  onSwitchToDoctor?: () => void;
}

type StatusFilter = "ALL" | PlanStatus;

const STATUS_FILTERS: StatusFilter[] = [
  "ALL",
  "Draft",
  "Pending Approval",
  "Approved",
  "Rejected",
];

export function ReachAdhereSection({
  patients,
  activeRole,
  quickCreatePatientId,
  onQuickCreateHandled,
  onSwitchToDoctor,
}: ReachAdhereSectionProps) {
  const [plans, setPlans] = useState<MedicationPlan[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [patientFilter, setPatientFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");

  const [viewMode, setViewMode] = useState<"list" | "create" | "edit-draft" | "new-version" | "review">("list");
  const [selectedPlan, setSelectedPlan] = useState<MedicationPlan | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadPlans = useCallback(async () => {
    try {
      setError(null);
      const data = await apiClient.listAllMedicationPlans();
      setPlans(data);
      setSelectedPlan((prev) => {
        if (!prev) return null;
        return data.find((p) => p.id === prev.id) ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load medication plans.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPlans();
  }, [loadPlans]);

  // Reset form/review if cohort resets to empty
  useEffect(() => {
    if (patients.length === 0) {
      setViewMode("list");
      setSelectedPlan(null);
    }
  }, [patients.length]);

  useEffect(() => {
    if (quickCreatePatientId) {
      setPatientFilter(String(quickCreatePatientId));
      setActionError(null);
      setFeedback(null);
      setSelectedPlan(null);
      setViewMode("create");
      onQuickCreateHandled?.();
    }
  }, [quickCreatePatientId, onQuickCreateHandled]);

  // Scroll the section into view (and move keyboard focus to it) ONLY when the
  // user explicitly opens a create / edit-draft / new-version / review view.
  // The previous-viewMode guard means dashboard polling, patient-list refreshes,
  // and other unrelated state updates never trigger scrolling or focus jumps.
  const sectionRef = useRef<HTMLElement | null>(null);
  const previousViewModeRef = useRef<string>("list");

  useEffect(() => {
    const previousViewMode = previousViewModeRef.current;
    previousViewModeRef.current = viewMode;

    if (viewMode === previousViewMode || viewMode === "list") {
      return;
    }

    const section = sectionRef.current;
    if (!section) {
      return;
    }

    section.scrollIntoView({ behavior: "smooth", block: "start" });
    section.focus({ preventScroll: true });
  }, [viewMode]);

  const filteredPlans = plans.filter((plan) => {
    const matchesPatient =
      patientFilter === "ALL" || plan.patient_id === Number(patientFilter);
    const matchesStatus = statusFilter === "ALL" || plan.status === statusFilter;
    return matchesPatient && matchesStatus;
  });

  const handleCreateOrVersion = async (payload: MedicationPlanCreatePayload) => {
    try {
      setSubmitting(true);
      setActionError(null);
      const created = await apiClient.createDraftPlan(payload);
      await loadPlans();
      setSelectedPlan(created);
      setViewMode("review");
      setFeedback(
        `Saved Draft Plan #${created.id} (v${created.version}) for ${created.patient_name}.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to create draft plan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateDraft = async (
    planId: number,
    payload: MedicationPlanUpdateDraftPayload
  ) => {
    try {
      setSubmitting(true);
      setActionError(null);
      const updated = await apiClient.updateDraftPlan(planId, payload);
      await loadPlans();
      setSelectedPlan(updated);
      setViewMode("review");
      setFeedback(`Updated Draft Plan #${updated.id}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to update draft plan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitForApproval = async (planId: number) => {
    try {
      setSubmitting(true);
      setActionError(null);
      const updated = await apiClient.submitPlanForApproval(planId);
      await loadPlans();
      setSelectedPlan(updated);
      setFeedback(`Plan #${updated.id} submitted for Doctor approval.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to submit plan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (planId: number, doctorName: string, notes?: string) => {
    try {
      setSubmitting(true);
      setActionError(null);
      const updated = await apiClient.approveMedicationPlan(planId, doctorName, notes);
      await loadPlans();
      setSelectedPlan(updated);
      setFeedback(`Plan #${updated.id} approved by ${doctorName}. Now visible in Patient View.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to approve plan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async (
    planId: number,
    doctorName: string,
    rejectionReason: string
  ) => {
    try {
      setSubmitting(true);
      setActionError(null);
      const updated = await apiClient.rejectMedicationPlan(
        planId,
        doctorName,
        rejectionReason
      );
      await loadPlans();
      setSelectedPlan(updated);
      setFeedback(`Plan #${updated.id} rejected with recorded reason.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to reject plan.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="reach-adhere-section"
      ref={sectionRef}
      tabIndex={-1}
      aria-label="REACH Adhere digital prescription management"
      className="scroll-mt-4 rounded-xl border border-teal-900/10 bg-white shadow-xs"
    >
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E3F2F0] text-[#0D4F4C]">
            <Pill className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-[#0D4F4C]">
                REACH Adhere — Digital Prescription Management
              </h2>
              <span className="rounded-full bg-[#E3F2F0] px-2.5 py-0.5 text-xs font-semibold text-[#0D4F4C]">
                Demo Simulation
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Clinician-authored medication plans, approval workflow, and version history. Role
              switching and approvals simulate clinician review without real authentication.
            </p>
          </div>
        </div>

        {viewMode === "list" && (
          <div className="flex flex-wrap items-center gap-2">
            {activeRole === "Doctor" ? (
              <button
                type="button"
                disabled={patients.length === 0}
                onClick={() => {
                  setActionError(null);
                  setFeedback(null);
                  setSelectedPlan(null);
                  setViewMode("create");
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0D4F4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F6661] disabled:opacity-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                New Draft Plan
              </button>
            ) : (
              <button
                type="button"
                disabled={patients.length === 0}
                onClick={() => {
                  onSwitchToDoctor?.();
                  setActionError(null);
                  setFeedback(null);
                  setSelectedPlan(null);
                  setViewMode("create");
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-[#0D4F4C] bg-[#E3F2F0] px-4 py-2 text-xs font-semibold text-[#0D4F4C] hover:bg-[#d3ebe8] disabled:opacity-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Switch to Doctor &amp; Create Prescription
              </button>
            )}
          </div>
        )}
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        {feedback && (
          <div
            role="status"
            className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs font-medium text-[#065F46]"
          >
            {feedback}
          </div>
        )}

        {viewMode === "create" || viewMode === "edit-draft" || viewMode === "new-version" ? (
          <PrescriptionFormPanel
            patients={patients}
            mode={viewMode}
            initialPlan={selectedPlan}
            defaultPatientId={
              patientFilter !== "ALL" ? Number(patientFilter) : patients[0]?.id
            }
            submitting={submitting}
            serverError={actionError}
            onCreateOrVersion={handleCreateOrVersion}
            onUpdateDraft={handleUpdateDraft}
            onCancel={() => {
              setActionError(null);
              setViewMode(selectedPlan ? "review" : "list");
            }}
          />
        ) : viewMode === "review" && selectedPlan ? (
          <PrescriptionReviewPanel
            plan={selectedPlan}
            activeRole={activeRole}
            busy={submitting}
            actionError={actionError}
            onBack={() => {
              setActionError(null);
              setSelectedPlan(null);
              setViewMode("list");
            }}
            onEditDraft={(plan) => {
              setActionError(null);
              setSelectedPlan(plan);
              setViewMode("edit-draft");
            }}
            onCreateNewVersion={(plan) => {
              setActionError(null);
              setSelectedPlan(plan);
              setViewMode("new-version");
            }}
            onSubmitForApproval={handleSubmitForApproval}
            onApprove={handleApprove}
            onReject={handleReject}
          />
        ) : (
          <>
            {/* Filter bar */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="adhere-patient-filter" className="text-xs font-semibold text-slate-600">
                  Patient:
                </label>
                <select
                  id="adhere-patient-filter"
                  value={patientFilter}
                  onChange={(e) => setPatientFilter(e.target.value)}
                  className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-[#0F2A2A]"
                >
                  <option value="ALL">All Discharged Patients</option>
                  {patients.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      #{p.id} — {p.full_name}
                    </option>
                  ))}
                </select>
              </div>

              <div
                role="group"
                aria-label="Filter medication plans by status"
                className="flex flex-wrap items-center gap-1.5"
              >
                {STATUS_FILTERS.map((status) => {
                  const active = statusFilter === status;
                  return (
                    <button
                      key={status}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStatusFilter(status)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                        active
                          ? "border-[#0D4F4C] bg-[#0D4F4C] text-white"
                          : "border-slate-300 bg-white text-slate-700 hover:bg-[#F3F7F6]"
                      }`}
                    >
                      {status === "ALL" ? "All Statuses" : status}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Loading / Error / Empty / List states */}
            {loading ? (
              <div className="rounded-xl border border-slate-200 bg-[#F9FCFB] p-8 text-center text-sm text-slate-600">
                Loading REACH Adhere medication plans...
              </div>
            ) : error ? (
              <div
                role="alert"
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B] sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="text-xs">{error}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void loadPlans()}
                  className="rounded-lg bg-[#991B1B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#7F1D1D]"
                >
                  Retry
                </button>
              </div>
            ) : filteredPlans.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-[#F9FCFB] p-8 text-center">
                <ClipboardList className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
                <p className="mt-2 text-sm font-semibold text-slate-700">
                  {plans.length === 0
                    ? "No digital medication plans created yet."
                    : "No medication plans match the selected filter."}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {plans.length === 0
                    ? "Use Doctor view to author a Draft plan, submit it for review, and approve or reject it."
                    : "Adjust the patient or status filter to view other plans."}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredPlans.map((plan) => (
                  <div
                    key={plan.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-[#F9FCFB] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#0F2A2A]">
                          Plan #{plan.id} (v{plan.version}) — {plan.patient_name}
                        </span>
                        <PlanStatusBadge status={plan.status} />
                      </div>
                      <p className="text-xs text-slate-600">
                        Prescribed by <strong>{plan.prescribing_doctor_name}</strong> on{" "}
                        {plan.prescription_date} &bull; {plan.entries.length}{" "}
                        {plan.entries.length === 1 ? "medication" : "medications"}
                      </p>
                      {plan.status === "Rejected" && plan.rejection_reason && (
                        <p className="text-xs font-medium text-[#991B1B]">
                          Rejection reason: {plan.rejection_reason}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setActionError(null);
                        setFeedback(null);
                        setSelectedPlan(plan);
                        setViewMode("review");
                      }}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-teal-900/20 bg-white px-4 py-2 text-xs font-semibold text-[#0D4F4C] hover:bg-[#E3F2F0]"
                    >
                      {plan.status === "Pending Approval" ? "Review Plan" : "View Plan"}
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
