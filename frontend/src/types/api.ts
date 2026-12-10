export type RiskLevel = "RED" | "AMBER" | "GREEN";
export type PlanStatus = "Draft" | "Pending Approval" | "Approved" | "Rejected";

export interface HealthResponse {
  status: string;
  database: string;
  patient_count: number;
  timestamp: string;
}

export interface DemoPatientSummary {
  id: number;
  full_name: string;
  age: number;
  sex: string;
  procedure: string;
  ward_bed: string;
  day_at_home: number;
  risk_level: RiskLevel;
  teach_back_verified: boolean;
}

export interface DemoPatientProfile extends DemoPatientSummary {
  contact_number: string;
  guardian_name: string;
  guardian_contact: string;
  admission_date: string;
  discharge_date: string;
  diagnosis: string;
  hospital_name: string;
  assigned_doctor: string;
  known_allergies: string;
  existing_conditions: string;
  medical_history: string;
  discharge_summary: string;
  follow_up_instructions: string;
  discharge_status: string;
  recovery_status: string;
  updated_at: string;
}

export interface OverviewResponse {
  app_name: string;
  environment: string;
  roles: string[];
  supported_languages: string[];
  patients: DemoPatientSummary[];
  last_synced_at: string;
}

export interface ResetResponse {
  message: string;
  patient_count: number;
  reset_at: string;
}

export interface MedicationEntryInput {
  medicine_name: string;
  strength: string;
  dosage: string;
  route: string;
  frequency: string;
  timing: string;
  duration: string;
  start_date: string;
  end_date: string;
  additional_instructions: string;
}

export interface MedicationEntry extends MedicationEntryInput {
  id: number;
  plan_id: number;
}

export interface ApprovalHistoryItem {
  id: number;
  plan_id: number;
  action: string;
  from_status: string | null;
  to_status: string;
  actor_name: string;
  actor_role: string;
  reason: string | null;
  action_at: string;
}

export interface MedicationPlan {
  id: number;
  patient_id: number;
  patient_name: string;
  version: number;
  parent_plan_id: number | null;
  prescribing_doctor_name: string;
  prescription_date: string;
  status: PlanStatus;
  doctor_notes: string;
  reviewed_by_doctor: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
  entries: MedicationEntry[];
  approval_history: ApprovalHistoryItem[];
}

export interface MedicationPlanCreatePayload {
  patient_id: number;
  prescribing_doctor_name: string;
  prescription_date: string;
  doctor_notes: string;
  parent_plan_id?: number | null;
  entries: MedicationEntryInput[];
}

export interface MedicationPlanUpdateDraftPayload {
  prescribing_doctor_name: string;
  prescription_date: string;
  doctor_notes: string;
  entries: MedicationEntryInput[];
}
