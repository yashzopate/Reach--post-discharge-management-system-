import type {
  DemoPatientProfile,
  HealthResponse,
  MedicationPlan,
  MedicationPlanCreatePayload,
  MedicationPlanUpdateDraftPayload,
  OverviewResponse,
  PlanStatus,
  ResetResponse,
} from "../types/api";

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    let message = response.statusText;
    try {
      const body = (await response.json()) as { detail?: unknown };
      if (typeof body.detail === "string") {
        message = body.detail;
      } else if (Array.isArray(body.detail)) {
        message = body.detail
          .map((item) =>
            typeof item === "object" && item !== null && "msg" in item
              ? String((item as { msg: unknown }).msg)
              : JSON.stringify(item)
          )
          .join("; ");
      }
    } catch {
      const text = await response.text();
      if (text) message = text;
    }
    throw new Error(`API ${response.status}: ${message}`);
  }

  return (await response.json()) as T;
}

export const apiClient = {
  getHealth: () => requestJson<HealthResponse>("/api/health"),
  getOverview: () => requestJson<OverviewResponse>("/api/overview"),
  getPatientProfile: (patientId: number) =>
    requestJson<DemoPatientProfile>(`/api/patients/${patientId}`),
  resetDemo: () => requestJson<ResetResponse>("/api/demo/reset", { method: "POST" }),

  // REACH Adhere endpoints
  listAllMedicationPlans: (params?: { patientId?: number; status?: PlanStatus }) => {
    const query = new URLSearchParams();
    if (params?.patientId !== undefined) {
      query.set("patient_id", String(params.patientId));
    }
    if (params?.status) {
      query.set("status", params.status);
    }
    const qs = query.toString();
    return requestJson<MedicationPlan[]>(`/api/medications/plans${qs ? `?${qs}` : ""}`);
  },
  listPatientMedicationPlans: (patientId: number, approvedOnly = false) =>
    requestJson<MedicationPlan[]>(
      `/api/patients/${patientId}/medications${approvedOnly ? "?approved_only=true" : ""}`
    ),
  getMedicationPlan: (planId: number) =>
    requestJson<MedicationPlan>(`/api/medications/plans/${planId}`),
  createDraftPlan: (payload: MedicationPlanCreatePayload) =>
    requestJson<MedicationPlan>("/api/medications/plans", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateDraftPlan: (planId: number, payload: MedicationPlanUpdateDraftPayload) =>
    requestJson<MedicationPlan>(`/api/medications/plans/${planId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  submitPlanForApproval: (planId: number, actorName?: string) =>
    requestJson<MedicationPlan>(`/api/medications/plans/${planId}/submit`, {
      method: "POST",
      body: JSON.stringify({ actor_name: actorName ?? null }),
    }),
  approveMedicationPlan: (planId: number, doctorName: string, notes?: string) =>
    requestJson<MedicationPlan>(`/api/medications/plans/${planId}/approve`, {
      method: "POST",
      body: JSON.stringify({ doctor_name: doctorName, notes: notes ?? null }),
    }),
  rejectMedicationPlan: (planId: number, doctorName: string, rejectionReason: string) =>
    requestJson<MedicationPlan>(`/api/medications/plans/${planId}/reject`, {
      method: "POST",
      body: JSON.stringify({
        doctor_name: doctorName,
        rejection_reason: rejectionReason,
      }),
    }),
};
