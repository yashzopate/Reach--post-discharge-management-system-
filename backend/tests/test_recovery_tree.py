import unittest
from datetime import date, datetime, timezone

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models import DemoPatient, MedicationEntry, MedicationPlan, RecoveryMilestone
from app.services.gamification_service import (
    build_recovery_tree,
    calculate_percentage,
    get_tree_stage,
)


class RecoveryTreeCalculationTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(self.engine)
        Session = sessionmaker(bind=self.engine)
        self.db = Session()

        self.patient = DemoPatient(
            full_name="Test Patient",
            age=40,
            sex="F",
            contact_number="",
            guardian_name="",
            guardian_contact="",
            admission_date="2026-12-01",
            discharge_date="2026-12-01",
            diagnosis="Test",
            procedure="Test",
            hospital_name="Test",
            ward_bed="Test",
        )
        self.db.add(self.patient)
        self.db.flush()

    def tearDown(self):
        self.db.close()

    def test_stage_boundaries(self):
        self.assertEqual(get_tree_stage(0), "Seed")
        self.assertEqual(get_tree_stage(19.9), "Seed")
        self.assertEqual(get_tree_stage(20), "Sprout")
        self.assertEqual(get_tree_stage(39.9), "Sprout")
        self.assertEqual(get_tree_stage(40), "Sapling")
        self.assertEqual(get_tree_stage(59.9), "Sapling")
        self.assertEqual(get_tree_stage(60), "Growing Tree")
        self.assertEqual(get_tree_stage(79.9), "Growing Tree")
        self.assertEqual(get_tree_stage(80), "Flourishing Tree")

    def test_zero_denominators_are_not_filled_with_hundred(self):
        self.assertEqual(calculate_percentage(0, 0), 0.0)
        tree = build_recovery_tree(self.db, self.patient.id)
        self.assertFalse(tree["has_eligible_records"])
        self.assertEqual(tree["daily_activity_score_pct"], 0.0)
        self.assertEqual(tree["milestone_score_pct"], 0.0)

    def test_unapproved_milestone_never_counts(self):
        milestone = RecoveryMilestone(
            patient_id=self.patient.id,
            title="Pending objective",
            status="Pending",
            is_active=True,
        )
        self.db.add(milestone)
        self.db.commit()

        tree = build_recovery_tree(self.db, self.patient.id)
        self.assertEqual(tree["total_applicable_milestones"], 0)
        self.assertFalse(tree["milestone_available"])

    def test_future_and_unapproved_medication_occurrences_are_excluded(self):
        plan = MedicationPlan(
            patient_id=self.patient.id,
            prescribing_doctor_name="Test Doctor",
            prescription_date="2026-12-01",
            status="Draft",
        )
        self.db.add(plan)
        self.db.flush()
        self.db.add(
            MedicationEntry(
                plan_id=plan.id,
                medicine_name="Test medicine",
                strength="10 mg",
                dosage="1 tablet",
                route="Oral",
                frequency="Once daily",
                timing="Morning",
                duration="1 day",
                start_date="2026-12-01",
                end_date="2099-12-31",
            )
        )
        self.db.commit()

        tree = build_recovery_tree(self.db, self.patient.id)
        self.assertEqual(tree["total_eligible_activities"], 0)

    def test_approved_milestone_completion_counts(self):
        milestone = RecoveryMilestone(
            patient_id=self.patient.id,
            title="Review completed",
            status="Approved",
            is_active=True,
            due_date=date.today().isoformat(),
            approved_by_name="Dr. Test",
            approved_at=datetime.now(timezone.utc),
        )
        milestone.completed_at = datetime.now(timezone.utc)
        milestone.completed_by_role = "Patient"
        self.db.add(milestone)
        self.db.commit()

        tree = build_recovery_tree(self.db, self.patient.id)
        self.assertTrue(tree["milestone_available"])
        self.assertEqual(tree["completed_applicable_milestones"], 1)
        self.assertEqual(tree["total_applicable_milestones"], 1)


if __name__ == "__main__":
    unittest.main()
