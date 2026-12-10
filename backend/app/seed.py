"""Fictional demo seed data and safe SQLite schema evolution for REACH / PostCare AI.

Provides a deterministic baseline in SQLite so all role workspaces share the same
single source of truth. Never invents approved prescriptions.
"""

from datetime import date, datetime, timedelta, timezone
from sqlalchemy import Engine, text
from sqlalchemy.orm import Session

from .models import (
    Achievement,
    AdherenceLog,
    Appointment,
    CaregiverLink,
    CaregiverMedicationConfirmation,
    CareTeamObservation,
    DemoMedicineAvailability,
    DemoPatient,
    GamificationProfile,
    HealthcareService,
    MedicationEntry,
    MedicationPlan,
    Notification,
    Pharmacy,
    PrescriptionApprovalHistory,
    RecoveryLog,
    RecoveryMilestone,
    RecoveryTask,
    RedFlagEvent,
    RewardCatalogueItem,
    RewardRedemption,
    RewardTransaction,
)
from .services.notifications_service import create_notification

FICTIONAL_PATIENTS = [
    {
        "full_name": "Sunita Patil",
        "age": 32,
        "sex": "F",
        "contact_number": "+91 98200 00101",
        "guardian_name": "Rajesh Patil (Spouse)",
        "guardian_contact": "+91 98200 00102",
        "admission_date": "2026-12-04",
        "discharge_date": "2026-12-07",
        "diagnosis": "Term pregnancy with obstructed labor (post-LSCS)",
        "procedure": "Emergency LSCS (C-Section)",
        "hospital_name": "REACH Maternal & Surgical Care Unit",
        "ward_bed": "Ward Bed 4B",
        "assigned_doctor": "Dr. Meera Joshi (OBGYN)",
        "known_allergies": "No known drug allergies (NKDA)",
        "existing_conditions": "Mild postpartum iron-deficiency anemia",
        "medical_history": "Gravida 1, Para 1; uncomplicated antenatal course prior to emergency delivery.",
        "discharge_summary": (
            "Delivered via emergency lower-segment caesarean section. Post-operative vitals stable, "
            "surgical dressing clean and dry, ambulating comfortably at discharge."
        ),
        "follow_up_instructions": (
            "Keep surgical incision clean and dry. Walk gently indoors for 10 minutes twice daily. "
            "Report fever, wound redness, or heavy bleeding immediately. OBGYN wound review on Day 7."
        ),
        "discharge_status": "Discharged to Home Care",
        "day_at_home": 3,
        "recovery_status": "Stable — Routine Post-Op Recovery",
        "risk_level": "GREEN",
        "teach_back_verified": True,
    },
    {
        "full_name": "Ramesh Kulkarni",
        "age": 58,
        "sex": "M",
        "contact_number": "+91 98200 00201",
        "guardian_name": "Kavita Kulkarni (Spouse)",
        "guardian_contact": "+91 98200 00202",
        "admission_date": "2026-12-06",
        "discharge_date": "2026-12-08",
        "diagnosis": "Single-vessel coronary artery disease (LAD stenosis)",
        "procedure": "Post-PTCA (Angioplasty)",
        "hospital_name": "REACH Cardiac Step-Down Center",
        "ward_bed": "Cardiology Step-Down 2A",
        "assigned_doctor": "Dr. Arvind Gokhale (Interventional Cardiology)",
        "known_allergies": "Sulfa drugs (mild rash)",
        "existing_conditions": "Hypertension (8 years), Type 2 Diabetes Mellitus",
        "medical_history": (
            "Ex-smoker; presented with exertional angina and underwent successful right radial PTCA "
            "with drug-eluting stent placement."
        ),
        "discharge_summary": (
            "Successful percutaneous transluminal coronary angioplasty via right radial access. "
            "Hemodynamically stable post-procedure with intact radial pulse and no hematoma."
        ),
        "follow_up_instructions": (
            "Avoid heavy lifting with the right arm for 7 days. Monitor blood pressure and blood glucose daily. "
            "Report chest discomfort, breathlessness, or puncture-site swelling immediately. Cardiology OPD review on Day 5."
        ),
        "discharge_status": "Discharged — Active Monitoring",
        "day_at_home": 2,
        "recovery_status": "Requires Attention — Missed Evening Check-In",
        "risk_level": "AMBER",
        "teach_back_verified": True,
    },
    {
        "full_name": "Ananya Deshmukh",
        "age": 26,
        "sex": "F",
        "contact_number": "+91 98200 00301",
        "guardian_name": "Suresh Deshmukh (Father)",
        "guardian_contact": "+91 98200 00302",
        "admission_date": "2026-12-04",
        "discharge_date": "2026-12-06",
        "diagnosis": "Acute uncomplicated appendicitis",
        "procedure": "Laparoscopic Appendectomy",
        "hospital_name": "REACH General & Laparoscopic Surgery Wing",
        "ward_bed": "Surgical Ward 1C",
        "assigned_doctor": "Dr. Vikram Rao (General Surgery)",
        "known_allergies": "No known drug allergies (NKDA)",
        "existing_conditions": "None reported",
        "medical_history": (
            "No prior abdominal surgeries; presented with right lower quadrant pain and low-grade fever, "
            "treated via 3-port laparoscopy."
        ),
        "discharge_summary": (
            "Uneventful laparoscopic appendectomy. Tolerating soft oral diet, bowel sounds normal, "
            "and port sites clean and dry at discharge."
        ),
        "follow_up_instructions": (
            "Resume light normal diet gradually and maintain 2–2.5L daily hydration. Keep port dressings dry. "
            "Report persistent vomiting, severe abdominal pain, or wound discharge. Suture inspection on Day 7."
        ),
        "discharge_status": "Discharged to Home Care",
        "day_at_home": 4,
        "recovery_status": "Stable — Progressive Ambulation",
        "risk_level": "GREEN",
        "teach_back_verified": True,
    },
]

MIGRATION_COLUMNS: list[tuple[str, str]] = [
    ("contact_number", "VARCHAR(32) NOT NULL DEFAULT ''"),
    ("guardian_name", "VARCHAR(120) NOT NULL DEFAULT ''"),
    ("guardian_contact", "VARCHAR(32) NOT NULL DEFAULT ''"),
    ("admission_date", "VARCHAR(20) NOT NULL DEFAULT ''"),
    ("discharge_date", "VARCHAR(20) NOT NULL DEFAULT ''"),
    ("diagnosis", "VARCHAR(240) NOT NULL DEFAULT ''"),
    ("hospital_name", "VARCHAR(160) NOT NULL DEFAULT ''"),
    ("assigned_doctor", "VARCHAR(120) NOT NULL DEFAULT ''"),
    ("known_allergies", "TEXT NOT NULL DEFAULT ''"),
    ("existing_conditions", "TEXT NOT NULL DEFAULT ''"),
    ("medical_history", "TEXT NOT NULL DEFAULT ''"),
    ("discharge_summary", "TEXT NOT NULL DEFAULT ''"),
    ("follow_up_instructions", "TEXT NOT NULL DEFAULT ''"),
    ("discharge_status", "VARCHAR(80) NOT NULL DEFAULT ''"),
    ("recovery_status", "VARCHAR(120) NOT NULL DEFAULT ''"),
]

REWARD_CATALOGUE = [
    {
        "code": "MILESTONE_CERT",
        "title": "Recovery Milestone Digital Certificate",
        "description": "Printable achievement certificate celebrating consistent recovery engagement.",
        "points_cost": 30,
        "disclaimer": "Simulated Hackathon Reward — No Commercial Partnership",
    },
    {
        "code": "WELLNESS_BADGE_PACK",
        "title": "Gold Care Champion Profile Frame",
        "description": "Unlocks a simulated Gold Champion badge inside your REACH Patient Dashboard.",
        "points_cost": 50,
        "disclaimer": "Simulated Hackathon Reward — No Commercial Partnership",
    },
    {
        "code": "CHECKIN_STREAK_TOKEN",
        "title": "Simulated Step-Down Care Recognition Token",
        "description": "Demo-only milestone reward recognizing 3+ days of post-discharge follow-through.",
        "points_cost": 80,
        "disclaimer": "Simulated Hackathon Reward — No Commercial Partnership",
    },
]

FICTIONAL_SERVICES = [
    {
        "service_type": "Doctor",
        "name": "Dr. Meera Joshi (Demo)",
        "specialty": "Obstetrics & Gynecology (OBGYN)",
        "hospital_or_clinic": "REACH Maternal & Surgical Care Unit",
        "location": "Shivajinagar, Pune (Fictional Demo Campus)",
        "appointment_info": "Mon–Sat • 10:00 AM – 1:30 PM (OPD Wing B)",
        "contact_number": "+91 20 5550 0110",
    },
    {
        "service_type": "Doctor",
        "name": "Dr. Arvind Gokhale (Demo)",
        "specialty": "Interventional Cardiology",
        "hospital_or_clinic": "REACH Cardiac Step-Down Center",
        "location": "Deccan Gymkhana, Pune (Fictional Demo Campus)",
        "appointment_info": "Mon–Fri • 2:00 PM – 5:30 PM (Cardiology OPD 2)",
        "contact_number": "+91 20 5550 0220",
    },
    {
        "service_type": "Doctor",
        "name": "Dr. Vikram Rao (Demo)",
        "specialty": "General & Laparoscopic Surgery",
        "hospital_or_clinic": "REACH General & Laparoscopic Surgery Wing",
        "location": "Kothrud, Pune (Fictional Demo Campus)",
        "appointment_info": "Tue–Sat • 11:00 AM – 3:00 PM (Surgical OPD 1)",
        "contact_number": "+91 20 5550 0330",
    },
    {
        "service_type": "Hospital",
        "name": "REACH Maternal & Surgical Care Unit",
        "specialty": "Post-Op Step-Down & Maternity Care",
        "hospital_or_clinic": "REACH Demo Hospital Network",
        "location": "Shivajinagar, Pune (Fictional Demo Campus)",
        "appointment_info": "24x7 Triage Desk • OPD 9:00 AM – 6:00 PM",
        "contact_number": "+91 20 5550 0100",
    },
    {
        "service_type": "Diagnostic Centre",
        "name": "REACH Diagnostics & Pathology Hub (Demo)",
        "specialty": "CBC, HbA1c, Lipid Profile & Wound Culture",
        "hospital_or_clinic": "REACH Outpatient Diagnostics",
        "location": "FC Road, Pune (Fictional Demo Location)",
        "appointment_info": "Daily • 7:00 AM – 7:00 PM (Walk-in & Scheduled)",
        "contact_number": "+91 20 5550 0440",
    },
    {
        "service_type": "Clinic",
        "name": "Sahyadri Neighbourhood Recovery Clinic (Demo)",
        "specialty": "Dressing Review & Vitals Monitoring",
        "hospital_or_clinic": "Community Step-Down Clinic",
        "location": "Karve Nagar, Pune (Fictional Demo Location)",
        "appointment_info": "Mon–Sat • 9:00 AM – 8:00 PM",
        "contact_number": "+91 20 5550 0550",
    },
]

FICTIONAL_PHARMACIES = [
    {
        "name": "REACH Campus Pharmacy (Demo)",
        "location": "Ground Floor, REACH Care Unit, Shivajinagar, Pune",
        "contact_number": "+91 20 5550 0601",
        "is_referral_example": False,
        "partnership_disclaimer": "Fictional Demo Listing",
        "inventory": [
            ("Cefixime", "200 mg", True, "₹110 (Demo)"),
            ("Paracetamol", "650 mg", True, "₹32 (Demo)"),
            ("Iron + Folic Acid", "100 mg + 0.5 mg", True, "₹48 (Demo)"),
            ("Clopidogrel", "75 mg", True, "₹85 (Demo)"),
            ("Atorvastatin", "40 mg", True, "₹140 (Demo)"),
            ("Metformin", "500 mg", True, "₹40 (Demo)"),
        ],
    },
    {
        "name": "Arogya Neighbourhood Chemist (Demo)",
        "location": "Lane 4, Deccan Gymkhana, Pune",
        "contact_number": "+91 20 5550 0602",
        "is_referral_example": False,
        "partnership_disclaimer": "Fictional Demo Listing",
        "inventory": [
            ("Cefixime", "200 mg", True, "₹115 (Demo)"),
            ("Paracetamol", "650 mg", True, "₹30 (Demo)"),
            ("Clopidogrel", "75 mg", False, "Out of Stock (Demo)"),
            ("Atorvastatin", "40 mg", True, "₹145 (Demo)"),
            ("Metformin", "500 mg", True, "₹42 (Demo)"),
        ],
    },
    {
        "name": "Tata 1mg (Example Online Pharmacy Referral)",
        "location": "Online Home Delivery Platform (Demo Placeholder)",
        "contact_number": "Demo Referral Portal",
        "is_referral_example": True,
        "partnership_disclaimer": "Demo / Unconfirmed Partnership — Example Referral Only",
        "inventory": [
            ("Cefixime", "200 mg", True, "₹105 (Demo Est.)"),
            ("Paracetamol", "650 mg", True, "₹28 (Demo Est.)"),
            ("Iron + Folic Acid", "100 mg + 0.5 mg", True, "₹45 (Demo Est.)"),
            ("Clopidogrel", "75 mg", True, "₹79 (Demo Est.)"),
            ("Atorvastatin", "40 mg", True, "₹132 (Demo Est.)"),
        ],
    },
]


def ensure_demo_patients_columns(engine: Engine) -> None:
    """Safely add new profile columns to an existing SQLite demo_patients table."""
    with engine.begin() as conn:
        rows = conn.execute(text("PRAGMA table_info(demo_patients)")).fetchall()
        existing_columns = {row[1] for row in rows}
        for column_name, ddl_type in MIGRATION_COLUMNS:
            if column_name not in existing_columns:
                conn.execute(
                    text(f"ALTER TABLE demo_patients ADD COLUMN {column_name} {ddl_type}")
                )


def ensure_recovery_tree_columns(engine: Engine) -> None:
    """Safely add the highest earned tree percentage to existing gamification profiles."""
    with engine.begin() as conn:
        rows = conn.execute(text("PRAGMA table_info(gamification_profiles)")).fetchall()
        existing_columns = {row[1] for row in rows}
        if "highest_tree_progress_pct" not in existing_columns:
            conn.execute(
                text(
                    "ALTER TABLE gamification_profiles "
                    "ADD COLUMN highest_tree_progress_pct FLOAT NOT NULL DEFAULT 0.0"
                )
            )


def _seed_supporting_domain_data(db: Session) -> None:
    """Seed caregiver links, tasks, gamification defaults, appointments, and REACH Connect."""
    today = date.today()
    today_iso = today.isoformat()
    tomorrow_iso = (today + timedelta(days=1)).isoformat()
    in_three_days_iso = (today + timedelta(days=3)).isoformat()

    # 1. Reward catalogue
    if db.query(RewardCatalogueItem).count() == 0:
        for item in REWARD_CATALOGUE:
            db.add(RewardCatalogueItem(**item))
        db.flush()

    # 2. Healthcare services & pharmacies
    if db.query(HealthcareService).count() == 0:
        for svc in FICTIONAL_SERVICES:
            db.add(HealthcareService(**svc))
        db.flush()

    if db.query(Pharmacy).count() == 0:
        for ph in FICTIONAL_PHARMACIES:
            pharmacy = Pharmacy(
                name=ph["name"],
                location=ph["location"],
                contact_number=ph["contact_number"],
                is_referral_example=ph["is_referral_example"],
                partnership_disclaimer=ph["partnership_disclaimer"],
            )
            db.add(pharmacy)
            db.flush()
            for med_name, strength, in_stock, price in ph["inventory"]:
                db.add(
                    DemoMedicineAvailability(
                        pharmacy_id=pharmacy.id,
                        medicine_name=med_name,
                        strength=strength,
                        in_stock=in_stock,
                        fictional_price_inr=price,
                    )
                )
        db.flush()

    # 3. Per-patient caregiver links, gamification profiles, discharge-derived tasks, & appointments
    patients = db.query(DemoPatient).order_by(DemoPatient.id.asc()).all()
    for patient in patients:
        # CaregiverLink
        existing_link = (
            db.query(CaregiverLink).filter(CaregiverLink.patient_id == patient.id).first()
        )
        if existing_link is None:
            if patient.full_name == "Ramesh Kulkarni":
                # Demonstrates Non-Family Caregiver + separately linked Family Contact
                db.add(
                    CaregiverLink(
                        patient_id=patient.id,
                        caregiver_enabled=True,
                        caregiver_name="Prakash More (Home Nurse Aide)",
                        caregiver_contact="+91 98200 00299",
                        relationship_type="Non-Family Caregiver",
                        family_contact_name="Kavita Kulkarni (Spouse)",
                        family_contact_phone="+91 98200 00202",
                        notify_caregiver_missed_dose=True,
                        notify_family_missed_dose=True,
                        notify_family_red_flag=True,
                        notify_caregiver_appointments=True,
                    )
                )
            else:
                db.add(
                    CaregiverLink(
                        patient_id=patient.id,
                        caregiver_enabled=True,
                        caregiver_name=patient.guardian_name or "Family Caregiver",
                        caregiver_contact=patient.guardian_contact or "+91 98200 00999",
                        relationship_type="Family",
                        family_contact_name=None,
                        family_contact_phone=None,
                        notify_caregiver_missed_dose=True,
                        notify_family_missed_dose=True,
                        notify_family_red_flag=True,
                        notify_caregiver_appointments=True,
                    )
                )

        # GamificationProfile
        existing_gp = (
            db.query(GamificationProfile)
            .filter(GamificationProfile.patient_id == patient.id)
            .first()
        )
        if existing_gp is None:
            db.add(
                GamificationProfile(
                    patient_id=patient.id,
                    total_points=0,
                    current_streak_days=0,
                    longest_streak_days=0,
                    last_active_date=None,
                )
            )

        # Discharge-derived recovery tasks for today
        existing_tasks = (
            db.query(RecoveryTask)
            .filter(RecoveryTask.patient_id == patient.id)
            .count()
        )
        if existing_tasks == 0:
            discharge_tasks = [
                (
                    "Recovery Check-In",
                    "Complete Today's Recovery & Symptom Check-In",
                    "Record how you are feeling, pain level, and any symptoms.",
                    15,
                    f"task:checkin:{patient.id}:{today_iso}",
                ),
                (
                    "Approved Activity",
                    "Follow Discharge Home Care Instructions",
                    patient.follow_up_instructions,
                    15,
                    f"task:discharge:{patient.id}:{today_iso}",
                ),
                (
                    "Wound Observation",
                    "Inspect Incision / Procedure Site",
                    "Follow discharge dressing hygiene instructions and note any changes.",
                    10,
                    f"task:wound:{patient.id}:{today_iso}",
                ),
            ]
            for task_type, title, desc, pts, dkey in discharge_tasks:
                db.add(
                    RecoveryTask(
                        patient_id=patient.id,
                        source_type="DischargeInstruction",
                        source_ref_id=patient.id,
                        task_type=task_type,
                        title=title,
                        description=desc,
                        scheduled_date=today_iso,
                        requires_caregiver_confirmation=False,
                        status="Pending",
                        points_value=pts,
                        dedupe_key=dkey,
                    )
                )

        # Initial follow-up appointment if none exists
        existing_appt = (
            db.query(Appointment).filter(Appointment.patient_id == patient.id).count()
        )
        if existing_appt == 0:
            appt_date = today_iso if patient.risk_level == "AMBER" else in_three_days_iso
            if patient.full_name == "Sunita Patil":
                appt_date = tomorrow_iso
            appt = Appointment(
                patient_id=patient.id,
                doctor_name=patient.assigned_doctor or "Assigned Clinician",
                hospital_name=patient.hospital_name or "REACH Care Unit",
                location=f"{patient.ward_bed} / Outpatient Follow-Up Clinic",
                appointment_date=appt_date,
                appointment_time="10:30 AM",
                status="Scheduled",
                notes="Routine post-discharge follow-up review.",
                notify_caregiver=True,
            )
            db.add(appt)
            db.flush()

            # Pre-appointment / day-of reminder notifications (strictly to Patient & Caregiver)
            reminder_prefix = (
                "Appointment Today"
                if appt_date == today_iso
                else "Upcoming Follow-Up Reminder"
            )
            msg = (
                f"{reminder_prefix}: {appt.appointment_date} at {appt.appointment_time} with "
                f"{appt.doctor_name} at {appt.hospital_name} ({appt.location})."
            )
            create_notification(
                db,
                patient_id=patient.id,
                recipient_role="Patient",
                recipient_name=patient.full_name,
                notification_type="APPOINTMENT_REMINDER",
                title=f"{reminder_prefix} — {appt.doctor_name}",
                message=msg,
                related_event_type="Appointment",
                related_event_id=appt.id,
                dedupe_key=f"appt:seed:patient:{appt.id}:{appt_date}",
            )
            create_notification(
                db,
                patient_id=patient.id,
                recipient_role="Caregiver",
                recipient_name=patient.guardian_name or "Assigned Caregiver",
                notification_type="APPOINTMENT_REMINDER",
                title=f"{reminder_prefix} for {patient.full_name}",
                message=msg,
                related_event_type="Appointment",
                related_event_id=appt.id,
                dedupe_key=f"appt:seed:cg:{appt.id}:{appt_date}",
            )

    db.commit()


def seed_if_empty(db: Session) -> int:
    """Populate fictional baseline patients or backfill profile/domain tables safely."""
    existing_patients = db.query(DemoPatient).all()
    if not existing_patients:
        for record in FICTIONAL_PATIENTS:
            db.add(DemoPatient(**record))
        db.commit()
    else:
        baseline_by_name = {item["full_name"]: item for item in FICTIONAL_PATIENTS}
        updated = False
        for patient in existing_patients:
            template = baseline_by_name.get(patient.full_name)
            if not template:
                continue
            for field_name, default_value in template.items():
                current_value = getattr(patient, field_name)
                if isinstance(current_value, str) and current_value.strip() == "":
                    setattr(patient, field_name, default_value)
                    updated = True
        if updated:
            db.commit()

    _seed_supporting_domain_data(db)
    return db.query(DemoPatient).count()


def reset_demo_data(db: Session) -> int:
    """Clear all demo and dependent tables in FK order, then restore the fictional baseline."""
    db.query(RewardRedemption).delete()
    db.query(RewardTransaction).delete()
    db.query(Achievement).delete()
    db.query(GamificationProfile).delete()
    db.query(Notification).delete()
    db.query(RedFlagEvent).delete()
    db.query(RecoveryLog).delete()
    db.query(CaregiverMedicationConfirmation).delete()
    db.query(AdherenceLog).delete()
    db.query(RecoveryTask).delete()
    db.query(Appointment).delete()
    db.query(RecoveryMilestone).delete()
    db.query(CareTeamObservation).delete()
    db.query(CaregiverLink).delete()
    db.query(PrescriptionApprovalHistory).delete()
    db.query(MedicationEntry).delete()
    db.query(MedicationPlan).delete()
    db.query(DemoMedicineAvailability).delete()
    db.query(Pharmacy).delete()
    db.query(HealthcareService).delete()
    db.query(RewardCatalogueItem).delete()
    db.query(DemoPatient).delete()
    db.commit()

    for record in FICTIONAL_PATIENTS:
        db.add(DemoPatient(**record))
    db.commit()

    _seed_supporting_domain_data(db)
    return len(FICTIONAL_PATIENTS)
