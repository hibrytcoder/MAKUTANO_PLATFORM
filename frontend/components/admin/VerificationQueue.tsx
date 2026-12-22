"use client";

import { useEffect, useState } from "react";
import { Check, Building2, Truck, Loader2, RefreshCw } from "lucide-react";
import { apiRequest } from "@/src/lib/api";

interface ApiEnvelope<T> {
  message: string;
  data: T;
}

interface SupplierApplication {
  id: string;
  company_name: string;
  tin_number: string;
  brela_number: string;
  depot_location: string;
  region: string;
}

interface TransporterApplication {
  id: string;
  company_name: string;
  tin_number: string;
  fleet_type: string;
  capacity_tons: number;
  primary_corridors: string[];
  vehicle_plate: string | null;
}

interface VerificationItem {
  id: string;
  name: string;
  type: "Supplier" | "Transporter";
  details: string;
}

export default function VerificationQueue() {
  const [items, setItems] = useState<VerificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadApplications() {
      setLoading(true);
      setError("");

      try {
        const [supplierResponse, transporterResponse] = await Promise.all([
          apiRequest<ApiEnvelope<SupplierApplication[]>>(
            "/suppliers/admin/applications"
          ),
          apiRequest<ApiEnvelope<TransporterApplication[]>>(
            "/transporters/admin/applications"
          ),
        ]);

        if (!active) return;

        const suppliers: VerificationItem[] = supplierResponse.data.map(
          (supplier) => ({
            id: supplier.id,
            name: supplier.company_name,
            type: "Supplier",
            details: `TIN: ${supplier.tin_number} · ${supplier.region} · ${supplier.depot_location}`,
          })
        );

        const transporters: VerificationItem[] =
          transporterResponse.data.map((transporter) => ({
            id: transporter.id,
            name: transporter.company_name,
            type: "Transporter",
            details: `${transporter.fleet_type} · ${transporter.capacity_tons} tons · ${transporter.primary_corridors.join(", ")}`,
          }));

        setItems([...suppliers, ...transporters]);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load verification applications."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadApplications();

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const approveApplication = async (item: VerificationItem) => {
    const endpoint =
      item.type === "Supplier" ? "/suppliers" : "/transporters";

    setApprovingId(`${item.type}-${item.id}`);
    setActionError("");

    try {
      await apiRequest<ApiEnvelope<unknown>>(
        `${endpoint}/${item.id}/approve`,
        { method: "PATCH" }
      );

      setItems((current) =>
        current.filter(
          (currentItem) =>
            !(currentItem.id === item.id && currentItem.type === item.type)
        )
      );
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Unable to approve this application."
      );
    } finally {
      setApprovingId(null);
    }
  };

  return (
    <section className="rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5 dark:border-gray-800">
        <div>
          <h3 className="font-bold text-gray-900 dark:text-white">
            Verification Requests
          </h3>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            Review supplier and transporter applications
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
            {items.length} pending
          </span>

          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            disabled={loading}
            className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            aria-label="Refresh applications"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {actionError && (
        <p className="border-b border-red-100 bg-red-50 px-5 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-500/10 dark:text-red-400">
          {actionError}
        </p>
      )}

      <div className="divide-y divide-gray-100 dark:divide-gray-800">
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-gray-500 dark:text-gray-400">
            <Loader2 size={18} className="animate-spin" />
            Loading verification applications...
          </div>
        ) : error ? (
          <div className="p-6 text-center">
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              Try again
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center">
            <Check size={28} className="mx-auto text-green-600" />
            <p className="mt-3 text-sm font-semibold text-gray-900 dark:text-white">
              No pending verification requests
            </p>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              New supplier and transporter applications will appear here.
            </p>
          </div>
        ) : (
          items.map((item) => {
            const itemKey = `${item.type}-${item.id}`;
            const isApproving = approvingId === itemKey;

            return (
              <div
                key={itemKey}
                className="flex flex-wrap items-center justify-between gap-4 p-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                    {item.type === "Supplier" ? (
                      <Building2 size={18} />
                    ) : (
                      <Truck size={18} />
                    )}
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                      {item.name}
                    </p>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {item.type}
                    </p>
                    <p className="mt-1 break-words text-xs text-gray-500 dark:text-gray-400">
                      {item.details}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={approvingId !== null}
                  onClick={() => approveApplication(item)}
                  className="flex shrink-0 items-center gap-1 rounded-lg bg-green-50 px-3 py-2 text-xs font-bold text-green-700 hover:bg-green-100 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20"
                >
                  {isApproving ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Check size={14} />
                  )}
                  {isApproving ? "Approving..." : "Approve"}
                </button>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}


