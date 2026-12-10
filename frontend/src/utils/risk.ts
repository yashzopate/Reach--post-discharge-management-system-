import type { DemoPatientSummary, RiskLevel } from "../types/api";

export type ClinicRiskCategory = "Low" | "Medium" | "High";

export const RISK_METADATA: Record<
  RiskLevel,
  {
    label: ClinicRiskCategory;
    order: number;
    badgeClass: string;
  }
> = {
  RED: {
    label: "High",
    order: 0,
    badgeClass: "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]",
  },
  AMBER: {
    label: "Medium",
    order: 1,
    badgeClass: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
  },
  GREEN: {
    label: "Low",
    order: 2,
    badgeClass: "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]",
  },
};

export function getRiskLabel(level: RiskLevel): ClinicRiskCategory {
  return RISK_METADATA[level].label;
}

export function requiresAttention(patient: DemoPatientSummary): boolean {
  return patient.risk_level === "RED" || patient.risk_level === "AMBER" || !patient.teach_back_verified;
}

export function isFollowUpPending(patient: DemoPatientSummary): boolean {
  return patient.risk_level !== "GREEN" || !patient.teach_back_verified;
}
