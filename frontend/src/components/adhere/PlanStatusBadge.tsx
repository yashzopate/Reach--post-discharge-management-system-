import { CheckCircle2, Clock, FileEdit, XCircle } from "lucide-react";
import type { PlanStatus } from "../../types/api";

interface PlanStatusBadgeProps {
  status: PlanStatus;
}

const STATUS_STYLES: Record<PlanStatus, string> = {
  Draft: "border-slate-300 bg-slate-100 text-slate-800",
  "Pending Approval": "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
  Approved: "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]",
  Rejected: "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]",
};

export function PlanStatusBadge({ status }: PlanStatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${STATUS_STYLES[status]}`}
    >
      {status === "Draft" && <FileEdit className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      {status === "Pending Approval" && (
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      {status === "Approved" && (
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      {status === "Rejected" && <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      <span>{status}</span>
    </span>
  );
}
