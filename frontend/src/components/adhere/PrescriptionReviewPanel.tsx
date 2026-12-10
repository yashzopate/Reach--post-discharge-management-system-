import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CopyPlus,
  FileEdit,
  History,
  Lock,
  Send,
  XCircle,
} from "lucide-react";
import type { MedicationPlan } from "../../types/api";
import { PlanStatusBadge } from "./PlanStatusBadge";

interface PrescriptionReviewPanelProps {
  plan: MedicationPlan;
  activeRole: "Doctor" | "Duty Nurse";
  busy: boolean;
  actionError: string | null;
  onBack: () => void;
  onEditDraft: (plan: MedicationPlan) => void;
  onCreateNewVersion: (plan: MedicationPlan) => void;
  onSubmitForApproval: (planId: number) => Promise<void>;
  onApprove: (planId: number, doctorName: string, notes?: string) => Promise<void>;
  onReject: (planId: number, doctorName: string, rejectionReason: string) => Promise<void>;
}

export function PrescriptionReviewPanel({
  plan,
  activeRole,
  busy,
  actionError,
  onBack,
  onEditDraft,
  onCreateNewVersion,
  onSubmitForApproval,
  onApprove,
  onReject,
}: PrescriptionReviewPanelProps) {
  const [reviewerName, setReviewerName] = useState<string>(plan.prescribing_doctor_name);
  const [approvalNotes, setApprovalNotes] = useState<string>("");
  const [showRejectBox, setShowRejectBox] = useState<boolean>(false);
  const [rejectionReason, setRejectionReason] = useState<string>("");
  const [localError, setLocalError] = useState<string | null>(null);

  const isDoctorRole = activeRole === "Doctor";

  const handleApproveClick = async () => {
    setLocalError(null);
    if (!reviewerName.trim()) {
      setLocalError("Enter the reviewing doctor's name or identifier before approving.");
      return;
    }
    await onApprove(plan.id, reviewerName.trim(), approvalNotes.trim() || undefined);
  };

  const handleRejectSubmit = async () => {
    setLocalError(null);
    if (!reviewerName.trim()) {
      setLocalError("Enter the reviewing doctor's name or identifier before rejecting.");
      return;
    }
    if (rejectionReason.trim().length < 3) {
      setLocalError("A rejection reason (at least 3 characters) is required.");
      return;
    }
    await onReject(plan.id, reviewerName.trim(), rejectionReason.trim());
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-lg border border-teal-900/20 bg-white px-4 py-2 text-xs font-semibold text-[#0D4F4C] hover:bg-[#E3F2F0]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Medication Plans
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {plan.status === "Draft" && isDoctorRole && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => onEditDraft(plan)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D4F4C] bg-white px-3.5 py-2 text-xs font-semibold text-[#0D4F4C] hover:bg-[#E3F2F0] disabled:opacity-60"
              >
                <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
                Edit Draft
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onSubmitForApproval(plan.id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D4F4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F6661] disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Submit for Approval
              </button>
            </>
          )}

          {(plan.status === "Approved" || plan.status === "Rejected") && isDoctorRole && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onCreateNewVersion(plan)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D4F4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F6661] disabled:opacity-60"
            >
              <CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />
              Create New Plan Version
            </button>
          )}
        </div>
      </div>

      {/* Immutability / role notice */}
      {plan.status === "Approved" && (
        <div className="flex items-start gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs text-[#065F46]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Approved Prescription Locked:</strong> Approved plans cannot be edited directly.
            Any clinical modification must create a new plan version requiring fresh approval.
          </span>
        </div>
      )}

      {!isDoctorRole && (plan.status === "Draft" || plan.status === "Pending Approval") && (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
          <strong>Demo Role Notice:</strong> You are viewing as <strong>Duty Nurse</strong>. Switch
          the header role selector to <strong>Doctor</strong> to submit, approve, reject, or version
          prescriptions (demo simulation without real authentication).
        </div>
      )}

      {(localError || actionError) && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#991B1B]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{localError ?? actionError}</span>
        </div>
      )}

      {/* Plan Summary Header */}
      <div className="rounded-xl border border-slate-200 bg-[#F9FCFB] p-4">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-[#0F2A2A]">
                Plan #{plan.id} (v{plan.version}) — {plan.patient_name}
              </h3>
              <PlanStatusBadge status={plan.status} />
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Patient ID #{plan.patient_id} &bull; Prescribing Doctor:{" "}
              <strong>{plan.prescribing_doctor_name}</strong> &bull; Created:{" "}
              <strong>{plan.prescription_date}</strong>
              {plan.parent_plan_id !== null && (
                <> &bull; Derived from Plan #{plan.parent_plan_id}</>
              )}
            </p>
          </div>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Doctor&apos;s Notes
            </p>
            <p className="mt-1 text-sm text-[#0F2A2A]">
              {plan.doctor_notes.trim() ? plan.doctor_notes : "No clinical notes recorded."}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Review Outcome
            </p>
            {plan.reviewed_by_doctor && plan.reviewed_at ? (
              <div className="mt-1 space-y-1 text-sm text-[#0F2A2A]">
                <p>
                  Reviewed by <strong>{plan.reviewed_by_doctor}</strong> on{" "}
                  {new Date(plan.reviewed_at).toLocaleString()}
                </p>
                {plan.rejection_reason && (
                  <p className="text-xs font-medium text-[#991B1B]">
                    Rejection reason: {plan.rejection_reason}
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-1 text-sm text-slate-600">Awaiting doctor review</p>
            )}
          </div>
        </div>
      </div>

      {/* Complete Medication Entries */}
      <div className="space-y-3">
        <h4 className="text-sm font-bold text-[#0D4F4C]">
          Prescribed Medications ({plan.entries.length})
        </h4>

        <div className="space-y-3">
          {plan.entries.map((entry, idx) => (
            <div
              key={entry.id}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-2">
                <h5 className="text-sm font-bold text-[#0F2A2A]">
                  {idx + 1}. {entry.medicine_name}{" "}
                  <span className="font-semibold text-[#0D4F4C]">({entry.strength})</span>
                </h5>
                <span className="rounded-md bg-[#E3F2F0] px-2.5 py-0.5 text-xs font-semibold text-[#0D4F4C]">
                  {entry.route}
                </span>
              </div>

              <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-3 lg:grid-cols-6">
                <div>
                  <dt className="font-semibold uppercase text-slate-500">Dosage</dt>
                  <dd className="mt-0.5 font-medium text-[#0F2A2A]">{entry.dosage}</dd>
                </div>
                <div>
                  <dt className="font-semibold uppercase text-slate-500">Frequency</dt>
                  <dd className="mt-0.5 font-medium text-[#0F2A2A]">{entry.frequency}</dd>
                </div>
                <div>
                  <dt className="font-semibold uppercase text-slate-500">Timing</dt>
                  <dd className="mt-0.5 font-medium text-[#0F2A2A]">{entry.timing}</dd>
                </div>
                <div>
                  <dt className="font-semibold uppercase text-slate-500">Duration</dt>
                  <dd className="mt-0.5 font-medium text-[#0F2A2A]">{entry.duration}</dd>
                </div>
                <div>
                  <dt className="font-semibold uppercase text-slate-500">Start Date</dt>
                  <dd className="mt-0.5 font-medium tabular-nums text-[#0F2A2A]">
                    {entry.start_date}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold uppercase text-slate-500">End Date</dt>
                  <dd className="mt-0.5 font-medium tabular-nums text-[#0F2A2A]">
                    {entry.end_date}
                  </dd>
                </div>
              </dl>

              {entry.additional_instructions.trim() && (
                <p className="mt-3 rounded-lg bg-[#F3F7F6] px-3 py-2 text-xs text-slate-700">
                  <strong>Instructions:</strong> {entry.additional_instructions}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Doctor Approval / Rejection Controls (Pending Approval + Doctor View) */}
      {plan.status === "Pending Approval" && isDoctorRole && (
        <div className="space-y-4 rounded-xl border border-teal-900/15 bg-[#F3F7F6] p-4">
          <div>
            <h4 className="text-sm font-bold text-[#0D4F4C]">
              Clinician Prescription Review (Demo Simulation)
            </h4>
            <p className="text-xs text-slate-600">
              Review all entries above before approving for patient visibility or rejecting with a
              reason.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="review-doctor-name"
                className="block text-xs font-semibold text-slate-700"
              >
                Reviewing Doctor Name / Identifier *
              </label>
              <input
                id="review-doctor-name"
                type="text"
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                placeholder="Enter reviewing doctor name"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="review-notes"
                className="block text-xs font-semibold text-slate-700"
              >
                Approval Sign-off Note (Optional)
              </label>
              <input
                id="review-notes"
                type="text"
                value={approvalNotes}
                onChange={(e) => setApprovalNotes(e.target.value)}
                placeholder="Optional verification note"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          {showRejectBox && (
            <div className="rounded-lg border border-[#FECACA] bg-white p-3">
              <label
                htmlFor="rejection-reason"
                className="block text-xs font-semibold text-[#991B1B]"
              >
                Rejection Reason (Required) *
              </label>
              <textarea
                id="rejection-reason"
                rows={2}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Explain why this prescription plan is being rejected..."
                className="mt-1 w-full rounded-lg border border-[#FECACA] px-3 py-2 text-sm"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleApproveClick()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#065F46] px-4 py-2 text-xs font-semibold text-white hover:bg-[#047857] disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Approve Plan
            </button>

            {!showRejectBox ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => setShowRejectBox(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-[#FECACA] bg-white px-4 py-2 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] disabled:opacity-60"
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                Reject Plan
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRejectSubmit()}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#991B1B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7F1D1D] disabled:opacity-60"
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  Confirm Rejection
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setShowRejectBox(false);
                    setRejectionReason("");
                    setLocalError(null);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cancel Rejection
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Approval History Audit Trail */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
          <History className="h-4 w-4 text-[#0D4F4C]" aria-hidden="true" />
          <h4 className="text-sm font-bold text-[#0D4F4C]">Approval History</h4>
        </div>

        {plan.approval_history.length === 0 ? (
          <p className="text-xs text-slate-600">No history entries recorded.</p>
        ) : (
          <ul className="space-y-2.5">
            {plan.approval_history.map((item) => (
              <li
                key={item.id}
                className="flex flex-col justify-between gap-1 rounded-lg border border-slate-100 bg-[#F9FCFB] px-3 py-2.5 text-xs sm:flex-row sm:items-center"
              >
                <div>
                  <span className="font-bold text-[#0F2A2A]">{item.action}</span>
                  {item.from_status && (
                    <span className="text-slate-600">
                      {" "}
                      ({item.from_status} &rarr; {item.to_status})
                    </span>
                  )}
                  <span className="text-slate-600">
                    {" "}
                    by <strong>{item.actor_name}</strong> ({item.actor_role})
                  </span>
                  {item.reason && (
                    <p className="mt-0.5 text-slate-700">Note/Reason: {item.reason}</p>
                  )}
                </div>
                <span className="shrink-0 tabular-nums text-slate-500">
                  {new Date(item.action_at).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
