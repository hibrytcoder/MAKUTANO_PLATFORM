"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  FileText,
  Package,
  RefreshCw,
  CreditCard,
  AlertCircle,
  MapPin,
  CalendarDays,
} from "lucide-react";

import { MarketplaceHeader } from "@/components/layout/MarketplaceHeader";
import {
  apiRequest,
  getAuthUser,
  getAccessToken,
  type AuthUser,
} from "@/src/lib/api";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

type Invoice = {
  id: string;
  invoice_number: string;
  buyer_id: string;
  seller_id: string;
  seller_company: string;
  delivery_site: string;
  material_subtotal_tzs: number;
  transport_fee_tzs: number;
  platform_fee_tzs: number;
  total_payable_tzs: number;
  status: string;
  issued_at: string;
  expires_at: string | null;
};

type InvoiceItem = {
  id: string;
  proforma_id: string;
  product_id: string;
  description: string;
  quantity: number;
  unit_price_tzs: number;
  line_total_tzs: number;
};

function formatTZS(amount: number) {
  return new Intl.NumberFormat("en-TZ", {
    style: "currency",
    currency: "TZS",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

function formatDate(value: string | null) {
  if (!value) return "Not specified";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat("en-TZ", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export default function BuyerInvoicePage({ invoiceId }: { invoiceId: string }) {
  const router = useRouter();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadInvoice() {
    if (!invoiceId) return;

    setLoading(true);
    setError("");

    try {
      const [invoiceResponse, itemsResponse] = await Promise.all([
        apiRequest<ApiResponse<Invoice>>(`/proformas/id/${invoiceId}`),
        apiRequest<ApiResponse<InvoiceItem[]>>(
          `/proformas/id/${invoiceId}/items`
        ),
      ]);

      if (!invoiceResponse.success || !invoiceResponse.data) {
        throw new Error(invoiceResponse.message || "Invoice could not be retrieved.");
      }

      setInvoice(invoiceResponse.data);
      setItems(itemsResponse.data ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load this invoice."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const token = getAccessToken();
    const currentUser = getAuthUser();

    if (!token || !currentUser || currentUser.role.toLowerCase() !== "buyer") {
      router.replace("/Login");
      return;
    }

    setUser(currentUser);
    void loadInvoice();
  }, [invoiceId, router]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900
    bg-gradient-to-br from-ambient-yellow/20
     via-ambient-blue/15 to-ambient-pink/20
     dark:bg-[#0B1120] dark:text-slate-100">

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


      <div className="h-30"/>
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          href="/buyer/orders"
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400"
        >
          <ArrowLeft size={17} />
          Back to my orders
        </Link>

        <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <FileText size={17} />
              Buyer account / Invoice
            </div>
            <h1 className="text-2xl font-bold sm:text-3xl">
              Review proforma invoice
            </h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Review the supplier's invoice and charges before payment.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadInvoice()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh invoice
          </button>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
            <RefreshCw className="mx-auto mb-3 animate-spin text-blue-500" size={28} />
            <p className="text-sm text-slate-500">Loading invoice...</p>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-white p-6 dark:border-red-900 dark:bg-slate-900">
            <AlertCircle className="mb-3 text-red-500" size={26} />
            <h2 className="font-semibold">Unable to open invoice</h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{error}</p>
            <button
              type="button"
              onClick={() => void loadInvoice()}
              className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Try again
            </button>
          </div>
        ) : invoice ? (
          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Proforma invoice
                  </p>
                  <h2 className="mt-1 text-xl font-bold">
                    {invoice.invoice_number}
                  </h2>
                  <div className="mt-4 space-y-3">
  <div>
    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
      Issued by — Supplier
    </p>
    <p className="mt-1 text-base font-bold text-blue-700 dark:text-blue-400">
      {invoice.seller_company || "Supplier name unavailable"}
    </p>
  </div>

  <div>
    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
      Bill to — Buyer
    </p>
    <p className="mt-1 text-sm font-semibold">
      {user?.full_name || "Your account"}
    </p>
  </div>
</div>
                </div>
                <span className="rounded-full bg-amber-100 px-3 py-1.5 text-xs font-semibold capitalize text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                  {invoice.status.replace(/_/g, " ")}
                </span>
              </div>

              <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 dark:border-slate-800">
                <div className="flex items-start gap-3">
                  <CalendarDays size={19} className="mt-0.5 text-slate-400" />
                  <div>
                    <p className="text-xs text-slate-500">Issued date</p>
                    <p className="mt-1 text-sm font-semibold">{formatDate(invoice.issued_at)}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin size={19} className="mt-0.5 text-slate-400" />
                  <div>
                    <p className="text-xs text-slate-500">Delivery site</p>
                    <p className="mt-1 text-sm font-semibold">{invoice.delivery_site || "Not specified"}</p>
                  </div>
                </div>
                {invoice.expires_at && (
                  <div>
                    <p className="text-xs text-slate-500">Payment deadline</p>
                    <p className="mt-1 text-sm font-semibold">{formatDate(invoice.expires_at)}</p>
                  </div>
                )}
              </div>
            </section>

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-100 p-5 dark:border-slate-800">
                <h2 className="flex items-center gap-2 font-bold">
                  <Package size={19} />
                  Invoice items
                </h2>
              </div>

              {items.length === 0 ? (
                <p className="p-6 text-sm text-slate-500">No invoice items were returned.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                      <tr>
                        <th className="px-5 py-4">Description</th>
                        <th className="px-5 py-4 text-right">Quantity</th>
                        <th className="px-5 py-4 text-right">Unit price</th>
                        <th className="px-5 py-4 text-right">Line total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {items.map((item) => (
                        <tr key={item.id}>
                          <td className="px-5 py-4 font-medium">{item.description}</td>
                          <td className="px-5 py-4 text-right">{item.quantity}</td>
                          <td className="px-5 py-4 text-right">{formatTZS(item.unit_price_tzs)}</td>
                          <td className="px-5 py-4 text-right font-semibold">{formatTZS(item.line_total_tzs)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="ml-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-5 font-bold">Invoice summary</h2>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Material subtotal</span>
                  <span className="font-medium">{formatTZS(invoice.material_subtotal_tzs)}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Transport fee</span>
                  <span className="font-medium">{formatTZS(invoice.transport_fee_tzs)}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Platform fee</span>
                  <span className="font-medium">{formatTZS(invoice.platform_fee_tzs)}</span>
                </div>
                <div className="flex justify-between gap-4 border-t border-slate-100 pt-4 text-base dark:border-slate-800">
                  <span className="font-bold">Total payable</span>
                  <span className="font-bold text-blue-600 dark:text-blue-400">
                    {formatTZS(invoice.total_payable_tzs)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => router.push(`/payment-tracking?invoiceId=${invoiceId}`)}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
              >
                <CreditCard size={18} />
                Proceed to payment
              </button>
              <p className="mt-3 text-center text-xs text-slate-500 dark:text-slate-400">
                Continue to payment tracking to review your payment options.
              </p>
            </section>
          </div>
        ) : null}
      </main>
    </div>
  );
}