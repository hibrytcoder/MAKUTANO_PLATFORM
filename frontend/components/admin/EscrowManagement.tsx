
"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { apiRequest } from "@/src/lib/api";

interface EscrowItem {
  id: string;
  order_code: string;
  invoice_number: string | null;
  buyer_name: string;
  buyer_phone: string;
  seller_company: string;
  seller_name: string;
  gross_amount_tzs: number;
  owner_fee_tzs: number;
  seller_payout_tzs: number;
  fleet_payout_tzs: number;
  escrow_status: "held_in_escrow" | "disputed" | "released";
  dispute_reason: string | null;
  payment_rail: string;
  payment_reference: string | null;
  payment_status: string | null;
  payment_amount_tzs: number | null;
  merchant_reference: string | null;
  provider_reference: string | null;
  paid_at: string | null;
  created_at: string;
  released_at: string | null;
}

interface EscrowResponse {
  success: boolean;
  data: {
    items: EscrowItem[];
  };
}

const formatTZS = (amount: number) =>
  `TZS ${new Intl.NumberFormat("en-TZ").format(amount)}`;

export default function EscrowManagement() {
  const [items, setItems] = useState<EscrowItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadEscrow = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await apiRequest<EscrowResponse>(
        "/admin/dashboard/escrow"
      );

      setItems(response.data.items ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load escrow records."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadEscrow();
  }, []);

  const heldAmount = items
    .filter((item) => item.escrow_status === "held_in_escrow")
    .reduce((total, item) => total + item.gross_amount_tzs, 0);

  const disputedItems = items.filter(
    (item) => item.escrow_status === "disputed"
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Escrow currently held
          </p>
          <p className="mt-2 text-2xl font-black text-gray-900 dark:text-white">
            {loading ? "Loading..." : formatTZS(heldAmount)}
          </p>
          <p className="mt-2 text-xs text-gray-400">
            Total gross value of orders held in escrow
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Disputes under review
          </p>
          <p className="mt-2 text-2xl font-black text-gray-900 dark:text-white">
            {loading ? "..." : disputedItems.length}
          </p>
          <p className="mt-2 text-xs text-gray-400">
            Orders requiring operations attention
          </p>
        </div>
      </div>

      <section className="rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5 dark:border-gray-800">
          <div>
            <h3 className="font-bold text-gray-900 dark:text-white">
              Dispute Resolution Queue
            </h3>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Review actual order disputes and payment information
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadEscrow()}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        <div className="divide-y divide-gray-100 dark:divide-gray-800">
          {loading ? (
            <div className="p-8 text-center text-sm text-gray-500">
              Loading escrow records...
            </div>
          ) : error ? (
            <div className="space-y-3 p-8 text-center">
              <p className="text-sm text-red-600 dark:text-red-400">
                {error}
              </p>
              <button
                type="button"
                onClick={() => void loadEscrow()}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                Try again
              </button>
            </div>
          ) : disputedItems.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">
              No disputed orders found.
            </div>
          ) : (
            disputedItems.map((item) => (
              <div key={item.id} className="space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-gray-900 dark:text-white">
                      {item.order_code}
                      {item.invoice_number
                        ? ` · ${item.invoice_number}`
                        : ""}
                    </p>

                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      Buyer: {item.buyer_name} · Seller: {item.seller_company}
                    </p>

                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      Seller contact: {item.seller_name}
                    </p>
                  </div>

                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
                    Disputed
                  </span>
                </div>

                <div className="rounded-xl bg-gray-50 p-4 dark:bg-gray-950">
                  <p className="flex items-center gap-2 text-xs font-bold text-gray-700 dark:text-gray-300">
                    <AlertTriangle size={14} />
                    Dispute reason
                  </p>

                  <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                    {item.dispute_reason || "No dispute reason recorded."}
                  </p>

                  <p className="mt-3 text-sm font-bold text-gray-900 dark:text-white">
                    Disputed order amount: {formatTZS(item.gross_amount_tzs)}
                  </p>

                  <div className="mt-3 space-y-1 text-xs text-gray-500 dark:text-gray-400">
                    <p>Payment method: {item.payment_rail || "Not recorded"}</p>
                    <p>Payment status: {item.payment_status || "Not recorded"}</p>
                    <p>
                      Payment reference: {item.payment_reference || "Not recorded"}
                    </p>
                    <p>
                      Buyer contact: {item.buyer_phone || "Not recorded"}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-amber-700 dark:text-amber-400">
                  This dispute requires review. Resolution and refund actions
                  are not enabled until their backend workflows are implemented.
                </p>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
