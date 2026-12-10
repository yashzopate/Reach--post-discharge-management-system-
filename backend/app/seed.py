"""Fictional demo seed data and safe SQLite schema evolution for PostCare AI.

Provides a deterministic baseline in SQLite so all dashboards share the same source of truth.
"""

from sqlalchemy import Engine, text
from sqlalchemy.orm import Session

from .models import (
    DemoPatient,
    MedicationEntry,
    MedicationPlan,
    PrescriptionApprovalHistory,
)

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

# Columns added after Milestone 2, paired with safe SQLite DDL definitions.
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


def seed_if_empty(db: Session) -> int:
    """Populate fictional baseline patients or backfill profile fields safely."""
    existing_patients = db.query(DemoPatient).all()
    if not existing_patients:
        for record in FICTIONAL_PATIENTS:
            db.add(DemoPatient(**record))
        db.commit()
        return len(FICTIONAL_PATIENTS)

    # Backfill newly added profile fields on existing fictional records without overwriting IDs.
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

    return len(existing_patients)


def reset_demo_data(db: Session) -> int:
    """Clear existing demo patients and medication plans, then restore the fictional baseline."""
    db.query(PrescriptionApprovalHistory).delete()
    db.query(MedicationEntry).delete()
    db.query(MedicationPlan).delete()
    db.query(DemoPatient).delete()
    db.commit()
    for record in FICTIONAL_PATIENTS:
        db.add(DemoPatient(**record))
    db.commit()
    return len(FICTIONAL_PATIENTS)
