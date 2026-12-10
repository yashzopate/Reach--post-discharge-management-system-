"""REACH Connect endpoints: doctor/service discovery, pharmacies, and approved-prescription availability."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from ..models import DemoPatient, HealthcareService, MedicationPlan, Pharmacy
from ..schemas import (
    HealthcareServiceResponse,
    MedicineAvailabilityItem,
    PharmacyResponse,
    PrescribedMedicineAvailability,
)

router = APIRouter(prefix="/api/connect", tags=["reach-connect"])


@router.get("/services", response_model=list[HealthcareServiceResponse])
def list_healthcare_services(
    service_type: str | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[HealthcareServiceResponse]:
    """List fictional doctors, hospitals, diagnostic centres, and clinics."""
    query = db.query(HealthcareService)
    if service_type and service_type != "ALL":
        query = query.filter(HealthcareService.service_type == service_type)
    items = query.order_by(HealthcareService.id.asc()).all()
    if q and q.strip():
        needle = q.strip().lower()
        items = [
            item
            for item in items
            if needle in item.name.lower()
            or needle in item.specialty.lower()
            or needle in item.location.lower()
            or needle in item.hospital_or_clinic.lower()
        ]
    return [HealthcareServiceResponse.model_validate(i) for i in items]


@router.get("/pharmacies", response_model=list[PharmacyResponse])
def list_pharmacies(db: Session = Depends(get_db)) -> list[PharmacyResponse]:
    """List fictional pharmacies and explicitly labeled example referral cards."""
    pharmacies = (
        db.query(Pharmacy)
        .options(joinedload(Pharmacy.inventory))
        .order_by(Pharmacy.is_referral_example.asc(), Pharmacy.id.asc())
        .all()
    )
    return [
        PharmacyResponse(
            id=ph.id,
            name=ph.name,
            location=ph.location,
            contact_number=ph.contact_number,
            is_referral_example=ph.is_referral_example,
            partnership_disclaimer=ph.partnership_disclaimer,
            inventory=[
                MedicineAvailabilityItem(
                    medicine_name=inv.medicine_name,
                    strength=inv.strength,
                    in_stock=inv.in_stock,
                    fictional_price_inr=inv.fictional_price_inr,
                )
                for inv in ph.inventory
            ],
        )
        for ph in pharmacies
    ]


@router.get(
    "/patients/{patient_id}/medicine-availability",
    response_model=list[PrescribedMedicineAvailability],
)
def check_approved_medicine_availability(
    patient_id: int,
    db: Session = Depends(get_db),
) -> list[PrescribedMedicineAvailability]:
    """Compare fictional pharmacy stock against the patient's Approved prescriptions only.

    Never substitutes medications or modifies approved prescriptions.
    """
    patient = db.query(DemoPatient).filter(DemoPatient.id == patient_id).first()
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient with id {patient_id} was not found.",
        )

    approved_plans = (
        db.query(MedicationPlan)
        .options(joinedload(MedicationPlan.entries))
        .filter(
            MedicationPlan.patient_id == patient_id,
            MedicationPlan.status == "Approved",
        )
        .all()
    )
    if not approved_plans:
        return []

    pharmacies = (
        db.query(Pharmacy)
        .options(joinedload(Pharmacy.inventory))
        .order_by(Pharmacy.is_referral_example.asc(), Pharmacy.id.asc())
        .all()
    )

    results: list[PrescribedMedicineAvailability] = []
    seen_meds: set[tuple[str, str]] = set()

    for plan in approved_plans:
        for entry in plan.entries:
            key = (entry.medicine_name.strip().lower(), entry.strength.strip().lower())
            if key in seen_meds:
                continue
            seen_meds.add(key)

            matches = []
            for ph in pharmacies:
                matched_inv = next(
                    (
                        inv
                        for inv in ph.inventory
                        if inv.medicine_name.lower() in entry.medicine_name.lower()
                        or entry.medicine_name.lower() in inv.medicine_name.lower()
                    ),
                    None,
                )
                matches.append(
                    {
                        "pharmacy_id": ph.id,
                        "pharmacy_name": ph.name,
                        "location": ph.location,
                        "contact_number": ph.contact_number,
                        "is_referral_example": ph.is_referral_example,
                        "partnership_disclaimer": ph.partnership_disclaimer,
                        "status": (
                            "In Stock (Demo)"
                            if matched_inv and matched_inv.in_stock
                            else "Out of Stock (Demo)"
                            if matched_inv
                            else "Confirm Availability Directly"
                        ),
                        "fictional_price_inr": (
                            matched_inv.fictional_price_inr if matched_inv else "Call Pharmacy"
                        ),
                    }
                )

            results.append(
                PrescribedMedicineAvailability(
                    prescribed_medicine=entry.medicine_name,
                    prescribed_strength=entry.strength,
                    matches=matches,
                )
            )

    return results
