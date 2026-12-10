export interface TranslationDictionary {
  meta: {
    code: "en" | "hi" | "mr";
    nativeLabel: string;
    englishLabel: string;
    /** Tracks whether clinical/medical wording has been reviewed by a clinician. */
    medicalReviewStatus: "reviewed" | "pending_clinical_review";
  };
  header: {
    title: string;
    subtitle: string;
    badge: string;
    resetDemo: string;
    resetting: string;
  };
  status: {
    backendConnected: string;
    backendDisconnected: string;
    sqliteLabel: string;
    retry: string;
    pollingNote: string;
  };
  foundation: {
    cohortHeading: string;
    cohortSubheading: string;
    rolesHeading: string;
    rolesSubheading: string;
    dayAtHome: string;
    teachBackVerified: string;
    nextModuleNote: string;
  };
  risk: {
    RED: string;
    AMBER: string;
    GREEN: string;
  };
}

export const en: TranslationDictionary = {
  meta: {
    code: "en",
    nativeLabel: "English",
    englishLabel: "English",
    medicalReviewStatus: "reviewed",
  },
  header: {
    title: "PostCare AI",
    subtitle: "Post-Discharge Medication, Recovery & Explainable Triage Continuum",
    badge: "SurakshaPost Design • FastAPI + SQLite",
    resetDemo: "Reset Demo Data",
    resetting: "Resetting...",
  },
  status: {
    backendConnected: "Backend & SQLite Connected",
    backendDisconnected: "Backend Unreachable",
    sqliteLabel: "Shared Single Source of Truth",
    retry: "Retry Connection",
    pollingNote: "Auto-sync polling every 10s • Fictional Demo Patients Only",
  },
  foundation: {
    cohortHeading: "Shared Fictional Discharge Cohort (From SQLite)",
    cohortSubheading: "Live records served by FastAPI — no localStorage medical state.",
    rolesHeading: "Five-Role Architecture (Foundation Ready)",
    rolesSubheading: "Authentication & role-specific workspaces will be layered next, one module at a time.",
    dayAtHome: "Day at Home",
    teachBackVerified: "Teach-Back Verified",
    nextModuleNote: "Foundation verified. Next module: Authentication & Role-Based Authorization.",
  },
  risk: {
    RED: "RED • URGENT",
    AMBER: "AMBER • REVIEW",
    GREEN: "GREEN • ROUTINE",
  },
};
