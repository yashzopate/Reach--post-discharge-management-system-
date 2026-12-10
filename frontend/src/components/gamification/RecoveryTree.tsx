import { CalendarCheck, Leaf, Sprout } from "lucide-react";
import type { RecoveryTreeData } from "../../types/api";

interface RecoveryTreeProps {
  data: RecoveryTreeData | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

const STAGE_COPY: Record<RecoveryTreeData["current_stage"], string> = {
  Seed: "A small beginning — every eligible step adds to your journey.",
  Sprout: "Your engagement is taking root. Keep moving steadily.",
  Sapling: "Your recovery routine is growing stronger.",
  "Growing Tree": "Your consistent engagement is creating a healthy pattern.",
  "Flourishing Tree": "A flourishing tree reflects strong participation in your recovery plan.",
};

function stageIndex(stage: RecoveryTreeData["current_stage"]): number {
  return { Seed: 0, Sprout: 1, Sapling: 2, "Growing Tree": 3, "Flourishing Tree": 4 }[stage];
}

function RecoveryIllustration({ stage, progress }: { stage: RecoveryTreeData["current_stage"]; progress: number }) {
  const index = stageIndex(stage);
  const trunkScale = 0.45 + index * 0.14;

  return (
    <svg
      viewBox="0 0 240 190"
      role="img"
      aria-label={`${stage}, ${Math.round(progress)} percent overall progress`}
      className="h-[190px] w-full max-w-[240px]"
    >
      <ellipse cx="120" cy="174" rx="78" ry="10" fill="#DCEBE7" />
      <ellipse cx="120" cy="171" rx="48" ry="7" fill="#B8D9CF" />

      {index === 0 ? (
        <>
          <path d="M120 168 C120 152 120 140 120 128" fill="none" stroke="#8A6745" strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="120" cy="171" rx="19" ry="7" fill="#9A7957" />
          <ellipse cx="120" cy="125" rx="12" ry="8" fill="#A66B3F" />
          <path d="M120 124 C121 116 126 112 132 109" fill="none" stroke="#6DAE78" strokeWidth="4" strokeLinecap="round" />
          <ellipse cx="134" cy="107" rx="10" ry="5" fill="#77B98A" transform="rotate(-28 134 107)" />
        </>
      ) : (
        <>
          <path
            d="M120 170 C116 145 120 118 120 94"
            fill="none"
            stroke="#806040"
            strokeWidth={10 * trunkScale}
            strokeLinecap="round"
            className="transition-all duration-700"
          />
          {index >= 1 && (
            <g className="transition-opacity duration-700">
              <ellipse cx="120" cy="132" rx="28" ry="13" fill="#79B989" transform="rotate(-30 120 132)" />
              <ellipse cx="120" cy="132" rx="28" ry="13" fill="#98C99E" transform="rotate(30 120 132)" />
            </g>
          )}
          {index >= 2 && (
            <g>
              <circle cx="120" cy="88" r="38" fill="#65A879" />
              <circle cx="92" cy="101" r="29" fill="#78B98A" />
              <circle cx="148" cy="101" r="29" fill="#86C395" />
            </g>
          )}
          {index >= 3 && (
            <g>
              <circle cx="120" cy="61" r="35" fill="#559B6A" />
              <circle cx="86" cy="78" r="24" fill="#72AF80" />
              <circle cx="154" cy="78" r="24" fill="#7EB98A" />
              <circle cx="120" cy="96" r="31" fill="#86C493" />
            </g>
          )}
          {index >= 4 && (
            <g>
              <circle cx="120" cy="48" r="24" fill="#3F8358" />
              <circle cx="94" cy="58" r="20" fill="#54986A" />
              <circle cx="146" cy="58" r="20" fill="#649F73" />
              <circle cx="72" cy="92" r="18" fill="#86BE91" />
              <circle cx="168" cy="92" r="18" fill="#78B184" />
            </g>
          )}
        </>
      )}

      <path d="M120 170 C109 174 99 174 88 171" fill="none" stroke="#806040" strokeWidth="3" strokeLinecap="round" />
      <path d="M120 170 C131 174 141 174 152 171" fill="none" stroke="#806040" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function RecoveryTree({ data, loading, error, onRetry }: RecoveryTreeProps) {
  if (loading) {
    return (
      <section className="rounded-2xl border border-teal-900/10 bg-white p-5 shadow-xs" aria-label="Loading Recovery Tree">
        <div className="h-52 animate-pulse rounded-xl bg-[#EEF6F3]" />
      </section>
    );
  }

  if (error) {
    return (
      <section className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-5" role="alert">
        <p className="text-sm font-semibold text-[#991B1B]">Unable to load your Recovery Tree</p>
        <p className="mt-1 text-xs text-[#991B1B]">{error}</p>
        <button type="button" onClick={onRetry} className="mt-3 rounded-lg bg-[#991B1B] px-3 py-2 text-xs font-semibold text-white">
          Retry
        </button>
      </section>
    );
  }

  if (!data) return null;

  const progress = Math.round(data.overall_progress_pct);

  if (!data.has_eligible_records) {
    return (
      <section className="rounded-2xl border border-teal-900/10 bg-white p-5 shadow-xs" aria-label="Recovery Tree">
        <div className="grid items-center gap-4 md:grid-cols-[240px_1fr]">
          <div className="mx-auto w-full"><RecoveryIllustration stage="Seed" progress={0} /></div>
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E3F2F0] px-3 py-1 text-xs font-bold text-[#0D4F4C]">
              <Sprout className="h-3.5 w-3.5" /> Seed
            </span>
            <h3 className="mt-3 text-xl font-bold text-[#0F2A2A]">Your recovery tree is ready to begin</h3>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
              There are no eligible due activities or clinician-approved milestones yet. Future tasks and unapproved records do not add progress.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-teal-900/10 bg-white shadow-xs" aria-label="Recovery Tree">
      <div className="grid items-center gap-4 p-5 md:grid-cols-[240px_1fr]">
        <div className="mx-auto w-full rounded-2xl bg-gradient-to-b from-[#F2F8F5] to-[#DDEEE8] px-2 py-1">
          <RecoveryIllustration stage={data.current_stage} progress={progress} />
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E3F2F0] px-3 py-1 text-xs font-bold text-[#0D4F4C]">
                <Leaf className="h-3.5 w-3.5" /> {data.current_stage}
              </span>
              <h3 className="mt-2 text-xl font-bold text-[#0F2A2A]">{progress}% overall engagement</h3>
            </div>
            <div className="rounded-xl border border-[#BFDCD3] bg-[#F5FAF8] px-3 py-2 text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Highest earned stage</p>
              <p className="text-sm font-bold text-[#0D4F4C]">{Math.round(data.highest_progress_pct)}%</p>
            </div>
          </div>

          <p className="mt-2 text-sm leading-relaxed text-slate-600">{STAGE_COPY[data.current_stage]}</p>

          <div
            className="mt-4 h-3 overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-label="Overall recovery engagement progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#147D76] to-[#65A879] transition-[width] duration-700"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-[#F9FCFB] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700"><CalendarCheck className="h-4 w-4 text-[#0D4F4C]" />Daily activities</span>
                <strong className="text-sm text-[#0D4F4C]">{data.daily_activity_available ? `${Math.round(data.daily_activity_score_pct)}%` : "Not available"}</strong>
              </div>
              <p className="mt-1 text-xs text-slate-500">{data.completed_eligible_activities} of {data.total_eligible_activities} eligible activities complete</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F9FCFB] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700"><Sprout className="h-4 w-4 text-[#0D4F4C]" />Clinician milestones</span>
                <strong className="text-sm text-[#0D4F4C]">{data.milestone_available ? `${Math.round(data.milestone_score_pct)}%` : "Not available"}</strong>
              </div>
              <p className="mt-1 text-xs text-slate-500">{data.completed_applicable_milestones} of {data.total_applicable_milestones} applicable milestones complete</p>
            </div>
          </div>

          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            Daily activities use a {Math.round(data.daily_activity_weight * 100)}% contribution and clinician-approved milestones use {Math.round(data.milestone_weight * 100)}% when both are available. Missing data is shown rather than assumed complete.
          </p>
          <p className="mt-2 text-[11px] font-medium text-slate-500">
            Your tree reflects engagement with your recovery plan, not a medical assessment of your healing.
          </p>
        </div>
      </div>
    </section>
  );
}
