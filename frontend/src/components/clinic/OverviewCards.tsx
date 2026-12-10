import { AlertCircle, AlertTriangle, CalendarClock, Users } from "lucide-react";
import type { DemoPatientSummary } from "../../types/api";
import { isFollowUpPending, requiresAttention } from "../../utils/risk";

interface OverviewCardsProps {
  patients: DemoPatientSummary[];
}

export function OverviewCards({ patients }: OverviewCardsProps) {
  const totalDischarged = patients.length;
  const attentionCount = patients.filter(requiresAttention).length;
  const highRiskCount = patients.filter((p) => p.risk_level === "RED").length;
  const followUpsPending = patients.filter(isFollowUpPending).length;

  const cards = [
    {
      label: "Total Discharged Patients",
      value: totalDischarged,
      helper: "Active post-discharge cohort",
      icon: Users,
      accent: "bg-[#E3F2F0] text-[#0D4F4C]",
    },
    {
      label: "Patients Requiring Attention",
      value: attentionCount,
      helper: "Medium/High risk or unverified",
      icon: AlertTriangle,
      accent: "bg-[#FFFBEB] text-[#92400E]",
    },
    {
      label: "High-Risk Patients",
      value: highRiskCount,
      helper: "Priority clinician review",
      icon: AlertCircle,
      accent: "bg-[#FEF2F2] text-[#991B1B]",
    },
    {
      label: "Follow-Ups Pending",
      value: followUpsPending,
      helper: "Scheduled check-in required",
      icon: CalendarClock,
      accent: "bg-[#E3F2F0] text-[#0D4F4C]",
    },
  ];

  return (
    <section aria-label="Clinic overview metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-xl border border-teal-900/10 bg-white p-4 shadow-xs"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {card.label}
                </p>
                <p className="mt-2 text-3xl font-bold tabular-nums text-[#0F2A2A]">{card.value}</p>
              </div>
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${card.accent}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>
            <p className="mt-2 text-xs text-slate-600">{card.helper}</p>
          </div>
        );
      })}
    </section>
  );
}
