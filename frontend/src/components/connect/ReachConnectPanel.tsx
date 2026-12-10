import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Building2, ExternalLink, MapPin, Phone, Search, Store } from "lucide-react";
import { apiClient } from "../../api/client";
import type {
  HealthcareService,
  PharmacyItem,
  PrescribedMedicineAvailability,
} from "../../types/api";

interface ReachConnectPanelProps {
  patientId: number;
  patientName: string;
}

const SERVICE_TYPES = ["ALL", "Doctor", "Hospital", "Diagnostic Centre", "Clinic"];

export function ReachConnectPanel({ patientId, patientName }: ReachConnectPanelProps) {
  const [services, setServices] = useState<HealthcareService[]>([]);
  const [pharmacies, setPharmacies] = useState<PharmacyItem[]>([]);
  const [availability, setAvailability] = useState<PrescribedMedicineAvailability[]>([]);
  const [serviceType, setServiceType] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadConnectData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [svcRes, pharmRes, availRes] = await Promise.all([
        apiClient.listHealthcareServices(),
        apiClient.listPharmacies(),
        apiClient.getApprovedMedicineAvailability(patientId),
      ]);
      setServices(svcRes);
      setPharmacies(pharmRes);
      setAvailability(availRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load REACH Connect data.");
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    void loadConnectData();
  }, [loadConnectData]);

  const filteredServices = services.filter((svc) => {
    const typeMatch = serviceType === "ALL" || svc.service_type === serviceType;
    const q = searchQuery.trim().toLowerCase();
    const textMatch =
      !q ||
      svc.name.toLowerCase().includes(q) ||
      svc.specialty.toLowerCase().includes(q) ||
      svc.location.toLowerCase().includes(q) ||
      svc.hospital_or_clinic.toLowerCase().includes(q);
    return typeMatch && textMatch;
  });

  if (loading) {
    return (
      <div className="rounded-xl border border-teal-900/10 bg-white p-8 text-center text-sm text-slate-600">
        Loading REACH Connect directory and pharmacy availability...
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex flex-col justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B] sm:flex-row sm:items-center"
      >
        <div className="flex items-center gap-2">
          <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
        <button
          type="button"
          onClick={() => void loadConnectData()}
          className="rounded-lg bg-[#991B1B] px-4 py-2 text-xs font-semibold text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Approved Prescription Medicine Availability */}
      <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
        <div className="mb-3 border-b border-slate-100 pb-3">
          <h3 className="text-base font-bold text-[#0D4F4C]">
            Approved Prescription Medicine Availability ({patientName})
          </h3>
          <p className="mt-0.5 text-xs text-slate-600">
            Compares your clinician-approved prescription entries against fictional demo pharmacy
            listings. Pharmacies never substitute medications autonomously; any change requires
            doctor/pharmacist approval.
          </p>
        </div>

        {availability.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-[#F9FCFB] p-6 text-center text-xs text-slate-600">
            No approved medication plans found for {patientName}. Once a doctor approves a plan in
            REACH Adhere, pharmacy availability matches will appear here.
          </div>
        ) : (
          <div className="space-y-4">
            {availability.map((item) => (
              <div
                key={`${item.prescribed_medicine}-${item.prescribed_strength}`}
                className="rounded-xl border border-slate-200 bg-[#F9FCFB] p-4"
              >
                <h4 className="text-sm font-bold text-[#0F2A2A]">
                  {item.prescribed_medicine}{" "}
                  <span className="text-[#0D4F4C]">({item.prescribed_strength})</span>
                </h4>
                <div className="mt-3 grid gap-3 md:grid-cols-3">
                  {item.matches.map((match) => (
                    <div
                      key={match.pharmacy_id}
                      className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-3"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-bold text-[#0F2A2A]">
                            {match.pharmacy_name}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              match.status.includes("In Stock")
                                ? "bg-[#ECFDF5] text-[#065F46]"
                                : match.status.includes("Out of Stock")
                                  ? "bg-[#FEF2F2] text-[#991B1B]"
                                  : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {match.status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">{match.location}</p>
                        <p className="mt-1 text-xs font-semibold text-[#0D4F4C]">
                          Est. Price: {match.fictional_price_inr}
                        </p>
                      </div>
                      <p className="mt-2 rounded bg-[#FFFBEB] px-2 py-1 text-[11px] font-medium text-[#92400E]">
                        {match.partnership_disclaimer}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. Pharmacy & Referral Directory */}
      <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-3">
          <Store className="h-5 w-5 text-[#0D4F4C]" aria-hidden="true" />
          <div>
            <h3 className="text-base font-bold text-[#0D4F4C]">
              Pharmacy Discovery &amp; Example Referral Cards
            </h3>
            <p className="text-xs text-slate-600">
              Fictional local chemists and prospective referral examples. No active commercial
              partnerships or live vendor APIs are claimed.
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {pharmacies.map((ph) => (
            <article
              key={ph.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F9FCFB] p-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-sm font-bold text-[#0F2A2A]">{ph.name}</h4>
                  {ph.is_referral_example && (
                    <ExternalLink className="h-4 w-4 shrink-0 text-[#92400E]" aria-hidden="true" />
                  )}
                </div>
                <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {ph.location}
                </p>
                <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                  <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {ph.contact_number}
                </p>

                <div className="mt-3 space-y-1">
                  <p className="text-[11px] font-semibold uppercase text-slate-500">
                    Sample Demo Stock
                  </p>
                  {ph.inventory.slice(0, 4).map((inv) => (
                    <div
                      key={`${inv.medicine_name}-${inv.strength}`}
                      className="flex items-center justify-between text-xs"
                    >
                      <span>
                        {inv.medicine_name} ({inv.strength})
                      </span>
                      <span
                        className={
                          inv.in_stock ? "font-semibold text-[#065F46]" : "text-[#991B1B]"
                        }
                      >
                        {inv.fictional_price_inr}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs font-semibold text-[#92400E]">
                {ph.partnership_disclaimer}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 3. Doctor & Healthcare Services Discovery */}
      <section className="rounded-xl border border-teal-900/10 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-col gap-3 border-b border-slate-100 pb-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-[#0D4F4C]" aria-hidden="true" />
            <div>
              <h3 className="text-base font-bold text-[#0D4F4C]">
                Doctor &amp; Healthcare Service Discovery (Demo)
              </h3>
              <p className="text-xs text-slate-600">
                Fictional doctors, hospitals, diagnostic centres, and step-down clinics.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search doctor, specialty, location..."
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs sm:w-64"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SERVICE_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setServiceType(type)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                    serviceType === type
                      ? "border-[#0D4F4C] bg-[#0D4F4C] text-white"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-[#F3F7F6]"
                  }`}
                >
                  {type === "ALL" ? "All Services" : type}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredServices.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-600">
            No healthcare services match your search.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {filteredServices.map((svc) => (
              <article
                key={svc.id}
                className="rounded-xl border border-slate-200 bg-[#F9FCFB] p-4"
              >
                <span className="rounded-full bg-[#E3F2F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#0D4F4C]">
                  {svc.service_type}
                </span>
                <h4 className="mt-2 text-sm font-bold text-[#0F2A2A]">{svc.name}</h4>
                <p className="text-xs font-medium text-[#0D4F4C]">{svc.specialty}</p>
                <p className="mt-1 text-xs text-slate-700">{svc.hospital_or_clinic}</p>
                <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {svc.location}
                </p>
                <p className="mt-1 text-xs text-slate-600">{svc.appointment_info}</p>
                <p className="mt-1 text-xs font-semibold text-slate-700">{svc.contact_number}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
