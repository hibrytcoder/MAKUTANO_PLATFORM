"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BellRing,
  Building2,
  CheckCircle2,
  Clock3,
  FileCheck2,
  ShieldCheck,
  Truck,
} from "lucide-react";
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
  application_status: string;
  rejection_reason?: string | null;
};

export default function ApplicationPendingPage() {
  const router = useRouter();

  const [applicationType, setApplicationType] =
    useState<ApplicationType | null>(null);
  const [companyName, setCompanyName] = useState("");
  const [applicationStatus, setApplicationStatus] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const params = new URLSearchParams(window.location.search);
    const type = params.get("type");

    if (type !== "supplier" && type !== "transporter") {
      setError("Invalid application type.");
      setLoading(false);
      return;
    }

    setApplicationType(type);

    async function loadApplication() {
      try {
        const endpoint =
          type === "supplier" ? "/suppliers/me" : "/transporters/me";

        const response =
          await apiRequest<ApiEnvelope<ApplicationData>>(endpoint);

        if (cancelled) return;

        setCompanyName(response.data.company_name || "");
        setApplicationStatus(
          (response.data.application_status || "").toLowerCase()
        );
        setRejectionReason(response.data.rejection_reason || "");
        setError("");
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to retrieve your application status."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadApplication();

    const interval = window.setInterval(() => {
      void loadApplication();
    }, 30000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  const isSupplier = applicationType === "supplier";
  const isApproved = applicationStatus === "approved";
  const isRejected = applicationStatus === "rejected";
  const isPending =
    applicationStatus === "pending" ||
    applicationStatus === "pending_verification";

  const dashboardPath = isSupplier ? "/seller" : "/transporter/services";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950
    dark:text-white bg-gradient-to-br from-ambient-yellow/20
     via-ambient-blue/15 to-ambient-pink/20">

        <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-20 w-96 h-96 scale-150
        rounded-full bg-gradient-to-br from-ambient-yellow/45 via-ambient-pink/25 to-transparent blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 right-0 w-96 h-96 scale-150 rounded-full bg-gradient-to-bl from-ambient-blue/45 via-ambient-pink/30 to-transparent blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/3 w-96 h-96 scale-150 rounded-full bg-gradient-to-tr from-ambient-pink/30 via-ambient-blue/30 to-ambient-yellow/25 blur-3xl"
      />

      <MarketplaceHeader />

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="bg-gradient-to-br from-blue-950 via-blue-900 to-indigo-800 px-6 py-10 text-white sm:px-10">
            <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15">
              {isSupplier ? (
                <Building2 className="h-8 w-8" />
              ) : (
                <Truck className="h-8 w-8" />
              )}
            </div>

            <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-blue-200">
              MakutanoSys Partner Registration
            </p>

            <h1 className="text-3xl font-bold sm:text-4xl">
              {isSupplier ? "Welcome, Supplier!" : "Welcome, Transport Partner!"}
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-7 text-blue-100 sm:text-base">
              Your business journey with MakutanoSys starts here. We are
              preparing your account so you can access the right tools and
              opportunities after verification.
            </p>

            {companyName && (
              <p className="mt-5 text-sm text-blue-100">
                Business: <strong className="text-white">{companyName}</strong>
              </p>
            )}
          </div>

          <div className="p-6 sm:p-10">
            {loading ? (
              <div className="flex items-center gap-3 py-8 text-slate-500">
                <Clock3 className="h-5 w-5 animate-pulse" />
                Checking your application status...
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertCircle className="h-5 w-5" />
                  Unable to load application status
                </div>
                <p className="mt-2">{error}</p>
                <p className="mt-2">
                  Please refresh this page or check your internet connection.
                </p>
              </div>
            ) : isApproved ? (
              <div className="rounded-2xl border border-green-200 bg-green-50 p-6 dark:border-green-900 dark:bg-green-950/30">
                <CheckCircle2 className="mb-3 h-10 w-10 text-green-600" />
                <h2 className="text-xl font-bold text-green-800 dark:text-green-300">
                  Your application has been approved!
                </h2>
                <p className="mt-2 text-sm leading-6 text-green-700 dark:text-green-200">
                  Congratulations. Your {applicationType} privileges have been
                  approved. You can now access your business dashboard.
                </p>
                <button
                  onClick={() => router.push(dashboardPath)}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-green-700 px-5 py-3 text-sm font-semibold text-white hover:bg-green-800"
                >
                  Open Your Dashboard <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            ) : isRejected ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-6 dark:border-red-900 dark:bg-red-950/30">
                <AlertCircle className="mb-3 h-10 w-10 text-red-600" />
                <h2 className="text-xl font-bold text-red-800 dark:text-red-300">
                  Application Requires Attention
                </h2>
                <p className="mt-2 text-sm text-red-700 dark:text-red-200">
                  Your application was not approved. Review the administrator's
                  feedback and correct the information before resubmitting.
                </p>
                {rejectionReason && (
                  <div className="mt-4 rounded-xl bg-white p-4 text-sm text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    <strong>Administrator's feedback:</strong>
                    <p className="mt-2">{rejectionReason}</p>
                  </div>
                )}
                <button
                  onClick={() =>
                    router.push(`/application-review?type=${applicationType}`)
                  }
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-red-700 px-5 py-3 text-sm font-semibold text-white hover:bg-red-800"
                >
                  Review and Resubmit <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-900 dark:bg-amber-950/30">
                <div className="flex items-center gap-3">
                  <Clock3 className="h-9 w-9 text-amber-600" />
                  <div>
                    <h2 className="text-xl font-bold text-amber-900 dark:text-amber-200">
                      Application Pending Verification
                    </h2>
                    <p className="mt-1 text-sm text-amber-800 dark:text-amber-300">
                      Your application is awaiting administrator approval.
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-sm leading-7 text-amber-900 dark:text-amber-200">
                  Our administration team will review your submitted business
                  information. You will receive a notification when a decision
                  is made. This page automatically checks for status updates.
                </p>
              </div>
            )}
          </div>
        </section>

        {!loading && !error && (
          <>
            <section className="grid gap-5 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-4 flex items-center gap-3">
                  <FileCheck2 className="h-6 w-6 text-blue-600" />
                  <h2 className="text-lg font-bold">Verification Requirements</h2>
                </div>

                {isSupplier ? (
                  <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
                    <li>â€¢ Registered business and company information.</li>
                    <li>â€¢ Valid TIN information.</li>
                    <li>â€¢ BRELA registration information.</li>
                    <li>â€¢ Depot location and business region.</li>
                    <li>â€¢ Complete and accurate settlement details.</li>
                  </ul>
                ) : (
                  <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
                    <li>â€¢ Registered transport business information.</li>
                    <li>â€¢ Valid TIN information.</li>
                    <li>â€¢ Fleet type and carrying capacity.</li>
                    <li>â€¢ Primary transport corridors.</li>
                    <li>â€¢ Accurate settlement details and vehicle information where applicable.</li>
                  </ul>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-4 flex items-center gap-3">
                  <ShieldCheck className="h-6 w-6 text-green-600" />
                  <h2 className="text-lg font-bold">Why Join MakutanoSys?</h2>
                </div>

                {isSupplier ? (
                  <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
                    <li>â€¢ Reach buyers searching for your products.</li>
                    <li>â€¢ Manage product listings and incoming orders.</li>
                    <li>â€¢ Prepare and send proforma invoices.</li>
                    <li>â€¢ Track payments secured through the platform's escrow workflow.</li>
                    <li>â€¢ Connect with transport partners for deliveries.</li>
                  </ul>
                ) : (
                  <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
                    <li>â€¢ Connect with businesses needing transportation.</li>
                    <li>â€¢ Receive and manage delivery assignments.</li>
                    <li>â€¢ Manage your fleet and transport services.</li>
                    <li>â€¢ Track delivery progress.</li>
                    <li>â€¢ Submit proof of delivery for completed jobs.</li>
                  </ul>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-8">
              <h2 className="text-xl font-bold">How It Works</h2>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Your journey as a MakutanoSys {applicationType} partner.
              </p>

              <div className="mt-6 grid gap-6 sm:grid-cols-3">
                <div>
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    <FileCheck2 className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold">1. Submit Application</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                    Provide your business details and settlement information.
                  </p>
                </div>

                <div>
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold">2. Admin Verification</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                    Our administration team reviews your application.
                  </p>
                </div>

                <div>
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300">
                    {isSupplier ? (
                      <Building2 className="h-5 w-5" />
                    ) : (
                      <Truck className="h-5 w-5" />
                    )}
                  </div>
                  <h3 className="font-semibold">3. Start Using MakutanoSys</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                    After approval, access your dashboard and start managing
                    your business activities.
                  </p>
                </div>
              </div>
            </section>
          </>
        )}

        <section className="flex flex-col items-center gap-3 rounded-2xl bg-slate-100 p-6 text-center dark:bg-slate-900 sm:flex-row sm:justify-between sm:text-left">
          <div>
            <div className="flex items-center justify-center gap-2 font-semibold sm:justify-start">
              <BellRing className="h-5 w-5 text-blue-600" />
              Stay Updated
            </div>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Check the notification bell in the header for updates from MakutanoSys.
            </p>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Application status refreshes automatically every 30 seconds.
          </p>
        </section>
      </main>
    </div>
  );
}
