export type RiskLevel = "RED" | "AMBER" | "GREEN";
export type PlanStatus = "Draft" | "Pending Approval" | "Approved" | "Rejected";
export type WorkspaceRole = "Patient" | "Caregiver" | "Doctor" | "Duty Nurse" | "Pharmacist";
export type RelationshipType = "Family" | "Non-Family Caregiver";
export type AppointmentStatus = "Scheduled" | "Attended" | "Missed" | "Cancelled";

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

export interface CaregiverLink {
  id: number;
  patient_id: number;
  caregiver_enabled: boolean;
  caregiver_name: string;
  caregiver_contact: string;
  relationship_type: RelationshipType;
  family_contact_name: string | null;
  family_contact_phone: string | null;
  notify_caregiver_missed_dose: boolean;
  notify_family_missed_dose: boolean;
  notify_family_red_flag: boolean;
  notify_caregiver_appointments: boolean;
  updated_at: string;
}

export interface CaregiverLinkUpdatePayload {
  caregiver_enabled: boolean;
  caregiver_name: string;
  caregiver_contact: string;
  relationship_type: RelationshipType;
  family_contact_name: string | null;
  family_contact_phone: string | null;
  notify_caregiver_missed_dose: boolean;
  notify_family_missed_dose: boolean;
  notify_family_red_flag: boolean;
  notify_caregiver_appointments: boolean;
}

export interface NotificationItem {
  id: number;
  patient_id: number;
  recipient_role: string;
  recipient_name: string;
  notification_type: string;
  title: string;
  message: string;
  related_event_type: string;
  related_event_id: number | null;
  is_read: boolean;
  created_at: string;
}

export interface AdherenceLog {
  id: number;
  patient_id: number;
  plan_id: number;
  entry_id: number;
  scheduled_date: string;
  scheduled_slot: string;
  action: string;
  snooze_until: string | null;
  unable_reason: string | null;
  acted_by_role: string;
  acted_at: string;
}

export interface CaregiverConfirmation {
  id: number;
  patient_id: number;
  plan_id: number;
  entry_id: number;
  scheduled_date: string;
  scheduled_slot: string;
  confirmation_status: string;
  caregiver_name: string;
  notes: string;
  confirmed_at: string;
}

export interface ScheduledDoseItem {
  plan_id: number;
  entry_id: number;
  medicine_name: string;
  strength: string;
  dosage: string;
  route: string;
  frequency: string;
  timing: string;
  additional_instructions: string;
  start_date: string;
  end_date: string;
  scheduled_date: string;
  scheduled_slot: string;
  patient_log: AdherenceLog | null;
  caregiver_confirmation: CaregiverConfirmation | null;
  has_discrepancy: boolean;
  discrepancy_note: string | null;
}

export interface AdherenceHistoryEntry {
  entry_id: number;
  medicine_name: string;
  strength: string;
  scheduled_date: string;
  scheduled_slot: string;
  patient_action: string | null;
  unable_reason: string | null;
  patient_acted_at: string | null;
  caregiver_status: string | null;
  caregiver_name: string | null;
  caregiver_confirmed_at: string | null;
  has_discrepancy: boolean;
}

export interface AdherenceHistoryResponse {
  patient_id: number;
  total_logged_events: number;
  taken_count: number;
  unable_count: number;
  missed_count: number;
  snoozed_count: number;
  caregiver_confirmed_count: number;
  discrepancy_count: number;
  adherence_rate_pct: number;
  records: AdherenceHistoryEntry[];
}

export interface RecoveryTask {
  id: number;
  patient_id: number;
  source_type: string;
  source_ref_id: number | null;
  task_type: string;
  title: string;
  description: string;
  scheduled_date: string;
  requires_caregiver_confirmation: boolean;
  status: string;
  points_value: number;
  completed_at: string | null;
}

export interface Achievement {
  id: number;
  badge_code: string;
  title: string;
  description: string;
  unlocked_at: string;
}

export interface RewardCatalogueItem {
  id: number;
  code: string;
  title: string;
  description: string;
  points_cost: number;
  disclaimer: string;
}

export interface RewardRedemption {
  id: number;
  item_id: number;
  item_title: string;
  points_spent: number;
  redeemed_at: string;
}

export interface RewardTransaction {
  id: number;
  event_key: string;
  points: number;
  reason: string;
  created_at: string;
}

export interface GamificationDashboard {
  patient_id: number;
  total_points: number;
  current_streak_days: number;
  longest_streak_days: number;
  daily_completion_pct: number;
  weekly_completed_count: number;
  today_tasks: RecoveryTask[];
  upcoming_tasks: RecoveryTask[];
  completed_tasks: RecoveryTask[];
  achievements: Achievement[];
  reward_catalogue: RewardCatalogueItem[];
  redemptions: RewardRedemption[];
  transactions: RewardTransaction[];
}

export interface RecoveryLog {
  id: number;
  patient_id: number;
  logged_by_role: string;
  overall_condition: string;
  pain_level: number;
  temperature_c: number | null;
  symptoms: string[];
  wound_observation: string;
  notes: string;
  logged_at: string;
}

export interface RedFlagEvent {
  id: number;
  patient_id: number;
  recovery_log_id: number | null;
  symptom_detected: string;
  rule_matched: string;
  severity: string;
  emergency_guidance_displayed: string;
  caregiver_notified: boolean;
  family_notified: boolean;
  recorded_response: string | null;
  detected_at: string;
}

export interface RecoveryCheckInResult {
  log: RecoveryLog;
  red_flag_triggered: boolean;
  red_flags: RedFlagEvent[];
  emergency_guidance: string | null;
  points_awarded: number;
}

export interface AppointmentItem {
  id: number;
  patient_id: number;
  doctor_name: string;
  hospital_name: string;
  location: string;
  appointment_date: string;
  appointment_time: string;
  status: AppointmentStatus;
  notes: string;
  next_follow_up_date: string | null;
  notify_caregiver: boolean;
  created_at: string;
  updated_at: string;
}

export interface CareTeamObservation {
  id: number;
  patient_id: number;
  author_role: string;
  author_name: string;
  note: string;
  created_at: string;
}

export interface DoctorFollowUpSummary {
  patient: DemoPatientProfile;
  caregiver_link: CaregiverLink | null;
  medication_plans: MedicationPlan[];
  adherence_summary: AdherenceHistoryResponse;
  gamification_summary: GamificationDashboard;
  recovery_logs: RecoveryLog[];
  red_flags: RedFlagEvent[];
  appointments: AppointmentItem[];
  observations: CareTeamObservation[];
}

export interface HealthcareService {
  id: number;
  service_type: string;
  name: string;
  specialty: string;
  hospital_or_clinic: string;
  location: string;
  appointment_info: string;
  contact_number: string;
}

export interface MedicineAvailabilityItem {
  medicine_name: string;
  strength: string;
  in_stock: boolean;
  fictional_price_inr: string;
}

export interface PharmacyItem {
  id: number;
  name: string;
  location: string;
  contact_number: string;
  is_referral_example: boolean;
  partnership_disclaimer: string;
  inventory: MedicineAvailabilityItem[];
}

export interface PrescribedMedicineAvailability {
  prescribed_medicine: string;
  prescribed_strength: string;
  matches: Array<{
    pharmacy_id: number;
    pharmacy_name: string;
    location: string;
    contact_number: string;
    is_referral_example: boolean;
    partnership_disclaimer: string;
    status: string;
    fictional_price_inr: string;
  }>;
}

export interface RecoveryTreeData {
  patient_id: number;
  overall_progress_pct: number;
  daily_activity_score_pct: number;
  milestone_score_pct: number;
  current_stage: "Seed" | "Sprout" | "Sapling" | "Growing Tree" | "Flourishing Tree";
  highest_progress_pct: number;
  completed_eligible_activities: number;
  total_eligible_activities: number;
  completed_applicable_milestones: number;
  total_applicable_milestones: number;
  daily_activity_available: boolean;
  milestone_available: boolean;
  has_eligible_records: boolean;
  last_updated_at: string;
  calculation_version: string;
  daily_activity_weight: number;
  milestone_weight: number;
}
