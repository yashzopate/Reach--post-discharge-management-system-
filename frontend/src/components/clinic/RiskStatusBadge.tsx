import { AlertCircle, AlertTriangle, CheckCircle2 } from "lucide-react";
import type { RiskLevel } from "../../types/api";
import { RISK_METADATA } from "../../utils/risk";

interface RiskStatusBadgeProps {
  level: RiskLevel;
}

export function RiskStatusBadge({ level }: RiskStatusBadgeProps) {
  const { label, badgeClass } = RISK_METADATA[level];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${badgeClass}`}
    >
      {level === "RED" && <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      {level === "AMBER" && <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      {level === "GREEN" && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      <span>{label}</span>
    </span>
  );
}
