import type {
  AdherenceHistoryResponse,
  AdherenceLog,
  AppointmentItem,
  AppointmentStatus,
  CaregiverConfirmation,
  CaregiverLink,
  CaregiverLinkUpdatePayload,
  CareTeamObservation,
  DemoPatientProfile,
  DoctorFollowUpSummary,
  GamificationDashboard,
  HealthcareService,
  HealthResponse,
  MedicationPlan,
  MedicationPlanCreatePayload,
  MedicationPlanUpdateDraftPayload,
  NotificationItem,
  OverviewResponse,
  PharmacyItem,
  PlanStatus,
  PrescribedMedicineAvailability,
  RecoveryCheckInResult,
  RecoveryLog,
  RecoveryTask,
  RecoveryTreeData,
  RedFlagEvent,
  ResetResponse,
  RewardRedemption,
  ScheduledDoseItem,
} from "../types/api";

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "");
  const requestUrl = apiBaseUrl ? `${apiBaseUrl}${url}` : url;
  const response = await fetch(requestUrl, {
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
  // Foundation & Patients
  getHealth: () => requestJson<HealthResponse>("/api/health"),
  getOverview: () => requestJson<OverviewResponse>("/api/overview"),
  getPatientProfile: (patientId: number) =>
    requestJson<DemoPatientProfile>(`/api/patients/${patientId}`),
  resetDemo: () => requestJson<ResetResponse>("/api/demo/reset", { method: "POST" }),

  // REACH Adhere: Clinician Prescription Workflow
  listAllMedicationPlans: (params?: { patientId?: number; status?: PlanStatus }) => {
    const query = new URLSearchParams();
    if (params?.patientId !== undefined) query.set("patient_id", String(params.patientId));
    if (params?.status) query.set("status", params.status);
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

  // Notifications (In-App Only)
  listNotifications: (params?: {
    patientId?: number;
    recipientRole?: string;
    unreadOnly?: boolean;
  }) => {
    const q = new URLSearchParams();
    if (params?.patientId !== undefined) q.set("patient_id", String(params.patientId));
    if (params?.recipientRole) q.set("recipient_role", params.recipientRole);
    if (params?.unreadOnly) q.set("unread_only", "true");
    const qs = q.toString();
    return requestJson<NotificationItem[]>(`/api/notifications${qs ? `?${qs}` : ""}`);
  },
  markNotificationRead: (notificationId: number) =>
    requestJson<NotificationItem>(`/api/notifications/${notificationId}/read`, {
      method: "POST",
    }),
  markAllNotificationsRead: (patientId: number, recipientRole: string) =>
    requestJson<{ marked_read: number }>(
      `/api/notifications/mark-all-read?patient_id=${patientId}&recipient_role=${encodeURIComponent(recipientRole)}`,
      { method: "POST" }
    ),

  // Caregiver & Adherence
  getCaregiverLink: (patientId: number) =>
    requestJson<CaregiverLink>(`/api/patients/${patientId}/caregiver-link`),
  updateCaregiverLink: (patientId: number, payload: CaregiverLinkUpdatePayload) =>
    requestJson<CaregiverLink>(`/api/patients/${patientId}/caregiver-link`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  getMedicationSchedule: (patientId: number, targetDate?: string) =>
    requestJson<ScheduledDoseItem[]>(
      `/api/patients/${patientId}/medication-schedule${targetDate ? `?target_date=${targetDate}` : ""}`
    ),
  recordPatientDoseAction: (payload: {
    patient_id: number;
    plan_id: number;
    entry_id: number;
    scheduled_date: string;
    scheduled_slot: string;
    action: "Taken" | "Snoozed" | "Unable to Take";
    snooze_minutes?: number;
    unable_reason?: string;
  }) =>
    requestJson<AdherenceLog>("/api/adherence/patient-action", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  recordCaregiverConfirmation: (payload: {
    patient_id: number;
    plan_id: number;
    entry_id: number;
    scheduled_date: string;
    scheduled_slot: string;
    confirmation_status: "Witnessed" | "Assisted" | "Not Witnessed";
    caregiver_name: string;
    notes?: string;
  }) =>
    requestJson<CaregiverConfirmation>("/api/adherence/caregiver-confirm", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  checkMissedDoses: (payload: {
    patient_id: number;
    scheduled_date: string;
    entry_id?: number;
    scheduled_slot?: string;
  }) =>
    requestJson<{ missed_marked: number }>("/api/adherence/check-missed", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getAdherenceHistory: (patientId: number) =>
    requestJson<AdherenceHistoryResponse>(`/api/patients/${patientId}/adherence-history`),

  // Gamification
  getGamificationDashboard: (patientId: number) =>
    requestJson<GamificationDashboard>(`/api/gamification/${patientId}`),
  getRecoveryTree: (patientId: number) =>
    requestJson<RecoveryTreeData>(`/api/gamification/${patientId}/recovery-tree`),
  completeRecoveryTask: (patientId: number, taskId: number) =>
    requestJson<RecoveryTask>(`/api/gamification/${patientId}/tasks/${taskId}/complete`, {
      method: "POST",
    }),
  redeemReward: (patientId: number, itemId: number) =>
    requestJson<RewardRedemption>(`/api/gamification/${patientId}/redeem`, {
      method: "POST",
      body: JSON.stringify({ item_id: itemId }),
    }),

  // REACH Care: Recovery, Red Flags, Appointments, Observations, Doctor Follow-Up Summary
  listRecoveryLogs: (patientId: number) =>
    requestJson<RecoveryLog[]>(`/api/patients/${patientId}/recovery-logs`),
  submitRecoveryCheckIn: (
    patientId: number,
    payload: {
      logged_by_role: "Patient" | "Caregiver";
      overall_condition: "Feeling Good" | "Mild Discomfort" | "Unwell";
      pain_level: number;
      temperature_c?: number | null;
      symptoms: string[];
      wound_observation?: string;
      notes?: string;
    }
  ) =>
    requestJson<RecoveryCheckInResult>(`/api/patients/${patientId}/recovery-logs`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listRedFlags: (patientId: number) =>
    requestJson<RedFlagEvent[]>(`/api/patients/${patientId}/red-flags`),
  listAppointments: (patientId: number) =>
    requestJson<AppointmentItem[]>(`/api/patients/${patientId}/appointments`),
  scheduleAppointment: (
    patientId: number,
    payload: {
      doctor_name: string;
      hospital_name: string;
      location: string;
      appointment_date: string;
      appointment_time: string;
      notes?: string;
      notify_caregiver: boolean;
    }
  ) =>
    requestJson<AppointmentItem>(`/api/patients/${patientId}/appointments`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateAppointment: (
    appointmentId: number,
    payload: {
      status?: AppointmentStatus;
      appointment_date?: string;
      appointment_time?: string;
      notes?: string;
      next_follow_up_date?: string | null;
    }
  ) =>
    requestJson<AppointmentItem>(`/api/appointments/${appointmentId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  listObservations: (patientId: number) =>
    requestJson<CareTeamObservation[]>(`/api/patients/${patientId}/observations`),
  addObservation: (
    patientId: number,
    payload: {
      author_role: "Caregiver" | "Duty Nurse" | "Doctor" | "Pharmacist";
      author_name: string;
      note: string;
    }
  ) =>
    requestJson<CareTeamObservation>(`/api/patients/${patientId}/observations`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getDoctorFollowUpSummary: (patientId: number) =>
    requestJson<DoctorFollowUpSummary>(`/api/patients/${patientId}/follow-up-summary`),

  // REACH Connect
  listHealthcareServices: (params?: { serviceType?: string; q?: string }) => {
    const q = new URLSearchParams();
    if (params?.serviceType && params.serviceType !== "ALL") q.set("service_type", params.serviceType);
    if (params?.q) q.set("q", params.q);
    const qs = q.toString();
    return requestJson<HealthcareService[]>(`/api/connect/services${qs ? `?${qs}` : ""}`);
  },
  listPharmacies: () => requestJson<PharmacyItem[]>("/api/connect/pharmacies"),
  getApprovedMedicineAvailability: (patientId: number) =>
    requestJson<PrescribedMedicineAvailability[]>(
      `/api/connect/patients/${patientId}/medicine-availability`
    ),
};
