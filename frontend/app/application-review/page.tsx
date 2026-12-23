"use client";

import { useEffect, useState } from "react";
import { MarketplaceHeader } from "@/components/layout/MarketplaceHeader";
import { apiRequest } from "@/src/lib/api";

type ApplicationType = "supplier" | "transporter";

type ApiEnvelope<T> = {
  success: boolean;
  message?: string;
  data: T;
};

type ApplicationData = {
  company_name: string;
  tin_number: string;
  brela_number?: string;
  depot_location?: string;
  region?: string;
  fleet_type?: string;
  capacity_tons?: number;
  primary_corridors?: string[];
  vehicle_plate?: string | null;
  settlement_method?: string | null;
  settlement_bank?: string | null;
  settlement_account?: string | null;
  settlement_provider?: string | null;
  settlement_phone?: string | null;
  application_status: string;
  rejection_reason?: string | null;
};

type ApplicationForm = {
  company_name: string;
  tin_number: string;
  brela_number: string;
  depot_location: string;
  region: string;
  fleet_type: string;
  capacity_tons: string;
  primary_corridors: string;
  vehicle_plate: string;
  settlement_method: string;
  settlement_bank: string;
  settlement_account: string;
  settlement_provider: string;
  settlement_phone: string;
};

const emptyForm: ApplicationForm = {
  company_name: "",
  tin_number: "",
  brela_number: "",
  depot_location: "",
  region: "",
  fleet_type: "",
  capacity_tons: "",
  primary_corridors: "",
  vehicle_plate: "",
  settlement_method: "bank",
  settlement_bank: "",
  settlement_account: "",
  settlement_provider: "",
  settlement_phone: "",
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

export default function ApplicationReviewPage() {
  const [applicationType, setApplicationType] =
    useState<ApplicationType | null>(null);
  const [form, setForm] = useState<ApplicationForm>(emptyForm);
  const [applicationStatus, setApplicationStatus] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadApplication() {
      const params = new URLSearchParams(window.location.search);
      const type = params.get("type");

      if (type !== "supplier" && type !== "transporter") {
        setError("Invalid application type.");
        setLoading(false);
        return;
      }

      setApplicationType(type);

      try {
        const endpoint =
          type === "supplier" ? "/suppliers/me" : "/transporters/me";

        const response =
          await apiRequest<ApiEnvelope<ApplicationData>>(endpoint);

        if (cancelled) return;

        const application = response.data;

        setApplicationStatus(application.application_status || "");
        setRejectionReason(application.rejection_reason || "");

        setForm({
          ...emptyForm,
          company_name: application.company_name || "",
          tin_number: application.tin_number || "",
          brela_number: application.brela_number || "",
          depot_location: application.depot_location || "",
          region: application.region || "",
          fleet_type: application.fleet_type || "",
          capacity_tons: application.capacity_tons?.toString() || "",
          primary_corridors: application.primary_corridors?.join(", ") || "",
          vehicle_plate: application.vehicle_plate || "",
          settlement_method: application.settlement_method || "bank",
          settlement_bank: application.settlement_bank || "",
          settlement_account: application.settlement_account || "",
          settlement_provider: application.settlement_provider || "",
          settlement_phone: application.settlement_phone || "",
        });
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load your application."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadApplication();

    return () => {
      cancelled = true;
    };
  }, []);

  function updateField(
    field: keyof ApplicationForm,
    value: string
  ) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    // The backend status is the authority for allowing resubmission.
    if (applicationStatus !== "rejected") {
      setError("Only rejected applications can be resubmitted.");
      return;
    }

    if (!applicationType) return;

    const settlementFields =
      form.settlement_method === "bank"
        ? {
            settlement_bank: form.settlement_bank.trim(),
            settlement_account: form.settlement_account.trim(),
            settlement_provider: null,
            settlement_phone: null,
          }
        : {
            settlement_bank: null,
            settlement_account: null,
            settlement_provider: form.settlement_provider.trim(),
            settlement_phone: form.settlement_phone.trim(),
          };

    const commonFields = {
      company_name: form.company_name.trim(),
      tin_number: form.tin_number.trim(),
      settlement_method: form.settlement_method,
      ...settlementFields,
    };

    const body =
      applicationType === "supplier"
        ? {
            ...commonFields,
            brela_number: form.brela_number.trim(),
            depot_location: form.depot_location.trim(),
            region: form.region.trim(),
          }
        : {
            ...commonFields,
            fleet_type: form.fleet_type.trim(),
            capacity_tons: Number(form.capacity_tons),
            primary_corridors: form.primary_corridors
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean),
            vehicle_plate: form.vehicle_plate.trim() || null,
          };

    setSubmitting(true);

    try {
      const endpoint =
        applicationType === "supplier"
          ? "/suppliers/me/resubmit"
          : "/transporters/me/resubmit";

      await apiRequest<ApiEnvelope<ApplicationData>>(endpoint, {
        method: "PATCH",
        body,
      });

      setApplicationStatus("pending");
      setRejectionReason("");
      setSuccess(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Application resubmission failed."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const isRejected = applicationStatus === "rejected";

  return (
    <>
      <MarketplaceHeader />

      <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 px-4 py-10">
        <div className="mx-auto max-w-3xl">
          <div className="mb-7">
            <p className="text-sm font-semibold uppercase tracking-wider text-blue-600">
              Application review
            </p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">
              Review your application
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Review the administrator's feedback and update your application
              details where necessary.
            </p>
          </div>

          {loading ? (
            <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
              Loading your application...
            </div>
          ) : error && !applicationType ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
              {error}
            </div>
          ) : success ? (
            <div className="rounded-2xl border border-emerald-200 bg-white p-7 shadow-sm">
              <h2 className="text-xl font-bold text-emerald-700">
                Application resubmitted successfully
              </h2>
              <p className="mt-3 text-sm text-slate-600">
                Your updated application is now pending administrator
                verification. You can continue using buyer features while
                waiting for the decision.
              </p>
              <a
                href="/"
                className="mt-6 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Continue to Marketplace
              </a>
            </div>
          ) : !isRejected ? (
            <div className="rounded-2xl border border-amber-200 bg-white p-7 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">
                {applicationStatus === "approved"
                  ? "Your application is approved"
                  : applicationStatus === "pending"
                    ? "Your application is pending verification"
                    : "Resubmission is unavailable"}
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                {applicationStatus === "approved"
                  ? "This application has already been approved. Editing and resubmission are not permitted."
                  : applicationStatus === "pending"
                    ? "Your application is still being reviewed. You can edit and resubmit only if the administrator rejects it."
                    : "The backend has not reported this application as rejected. Resubmission is not permitted."}
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="space-y-6 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm sm:p-8"
            >
              {rejectionReason && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                  <h2 className="font-semibold text-red-800">
                    Administrator's rejection reason
                  </h2>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-red-700">
                    {rejectionReason}
                  </p>
                </div>
              )}

              <section className="space-y-4">
                <h2 className="text-lg font-bold text-slate-900">
                  Company information
                </h2>

                <label className="block text-sm font-medium text-slate-700">
                  Company name
                  <input
                    required
                    className={inputClass}
                    value={form.company_name}
                    onChange={(e) => updateField("company_name", e.target.value)}
                  />
                </label>

                <label className="block text-sm font-medium text-slate-700">
                  TIN number
                  <input
                    required
                    className={inputClass}
                    value={form.tin_number}
                    onChange={(e) => updateField("tin_number", e.target.value)}
                  />
                </label>

                {applicationType === "supplier" ? (
                  <>
                    <label className="block text-sm font-medium text-slate-700">
                      BRELA number
                      <input
                        required
                        className={inputClass}
                        value={form.brela_number}
                        onChange={(e) => updateField("brela_number", e.target.value)}
                      />
                    </label>

                    <label className="block text-sm font-medium text-slate-700">
                      Depot location
                      <input
                        required
                        className={inputClass}
                        value={form.depot_location}
                        onChange={(e) => updateField("depot_location", e.target.value)}
                      />
                    </label>

                    <label className="block text-sm font-medium text-slate-700">
                      Region
                      <input
                        required
                        className={inputClass}
                        value={form.region}
                        onChange={(e) => updateField("region", e.target.value)}
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <label className="block text-sm font-medium text-slate-700">
                      Fleet type
                      <input
                        required
                        className={inputClass}
                        value={form.fleet_type}
                        onChange={(e) => updateField("fleet_type", e.target.value)}
                      />
                    </label>

                    <label className="block text-sm font-medium text-slate-700">
                      Capacity in tons
                      <input
                        required
                        min="1"
                        type="number"
                        className={inputClass}
                        value={form.capacity_tons}
                        onChange={(e) => updateField("capacity_tons", e.target.value)}
                      />
                    </label>

                    <label className="block text-sm font-medium text-slate-700">
                      Primary corridors (separate with commas)
                      <input
                        required
                        className={inputClass}
                        value={form.primary_corridors}
                        onChange={(e) => updateField("primary_corridors", e.target.value)}
                      />
                    </label>

                    <label className="block text-sm font-medium text-slate-700">
                      Vehicle plate (optional)
                      <input
                        className={inputClass}
                        value={form.vehicle_plate}
                        onChange={(e) => updateField("vehicle_plate", e.target.value)}
                      />
                    </label>
                  </>
                )}
              </section>

              <section className="space-y-4 border-t border-slate-100 pt-6">
                <h2 className="text-lg font-bold text-slate-900">
                  Settlement details
                </h2>

                <label className="block text-sm font-medium text-slate-700">
                  Settlement method
                  <select
                    required
                    className={inputClass}
                    value={form.settlement_method}
                    onChange={(e) => updateField("settlement_method", e.target.value)}
                  >
                    <option value="bank">Bank Account</option>
                    <option value="mobile_money">Mobile Money</option>
                    <option value="mpesa">M-Pesa</option>
                    <option value="mixx_by_yas">Mixx by Yas</option>
                    <option value="airtel_money">Airtel Money</option>
                    <option value="halopesa">HaloPesa</option>
                    <option value="azampesa">AzamPesa</option>
                  </select>
                </label>

                {form.settlement_method === "bank" ? (
                  <>
                    <label className="block text-sm font-medium text-slate-700">
                      Bank name
                      <input
                        required
                        className={inputClass}
                        value={form.settlement_bank}
                        onChange={(e) => updateField("settlement_bank", e.target.value)}
                      />
                    </label>

                    <label className="block text-sm font-medium text-slate-700">
                      Bank account number
                      <input
                        required
                        className={inputClass}
                        value={form.settlement_account}
                        onChange={(e) => updateField("settlement_account", e.target.value)}
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <label className="block text-sm font-medium text-slate-700">
                      Mobile money provider
                      <input
                        required
                        className={inputClass}
                        value={form.settlement_provider}
                        onChange={(e) => updateField("settlement_provider", e.target.value)}
                      />
                    </label>

                    <label className="block text-sm font-medium text-slate-700">
                      Mobile money phone number
                      <input
                        required
                        className={inputClass}
                        value={form.settlement_phone}
                        onChange={(e) => updateField("settlement_phone", e.target.value)}
                      />
                    </label>
                  </>
                )}
              </section>

              {error && (
                <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || !isRejected}
                className="w-full rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? "Resubmitting..." : "Resubmit Application"}
              </button>
            </form>
          )}
        </div>
      </main>
    </>
  );
}
