
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Smartphone,
  Landmark,
  CreditCard,
  ShieldCheck,
  LockKeyhole,
  CircleCheck,
  X,
  Check,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { MarketplaceHeader } from "@/components/layout/MarketplaceHeader";
import { apiRequest } from "@/src/lib/api";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

type PaymentInvoice = {
  id: string;
  invoice_number: string;
  material_subtotal_tzs: number;
  transport_fee_tzs: number;
  platform_fee_tzs: number;
  total_payable_tzs: number;
  status: string;
};

type PaymentInvoiceItem = {
  id: string;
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

type PaymentMethod = "momo" | "bank" | "card" | "escrow";

const providers = [
  {
    name: "M-Pesa",
    sample: "+255 754 345 678",
    background: "bg-[#E60000]",
    color: "text-white",
  },
  {
    name: "Mixx by Yas",
    sample: "+255 712 345 678",
    background: "bg-[#00377B]",
    color: "text-[#FACC15]",
  },
  {
    name: "Airtel Money",
    sample: "+255 784 345 678",
    background: "bg-[#B91C1C]",
    color: "text-white",
  },
  {
    name: "HaloPesa",
    sample: "+255 622 345 678",
    background: "bg-[#EA580C]",
    color: "text-white",
  },
];

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-black focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-50";

const paymentMethods: {
  id: PaymentMethod;
  icon: LucideIcon;
  title: string;
  description: string;
}[] = [
  {
    id: "momo",
    icon: Smartphone,
    title: "Mobile Money",
    description: "M-Pesa, Mixx by Yas (Tigo Pesa), Airtel Money, HaloPesa",
  },
  {
    id: "bank",
    icon: Landmark,
    title: "Bank Transfer",
    description: "CRDB, NMB, NBC, Stanbic, Equity",
  },
  {
    id: "card",
    icon: CreditCard,
    title: "Card Payment",
    description: "Visa / Mastercard",
  },
  {
    id: "escrow",
    icon: ShieldCheck,
    title: "Escrow / Invoice Reference",
    description: "Split-Payment Escrow Protection",
  },
];

export default function PaymentTrackingPage() {
  const router = useRouter();

  const [invoice, setInvoice] = useState<PaymentInvoice | null>(null);
  const [invoiceItems, setInvoiceItems] = useState<PaymentInvoiceItem[]>([]);
  const [invoiceLoading, setInvoiceLoading] = useState(true);
  const [invoiceError, setInvoiceError] = useState("");

  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("momo");

  const [selectedProvider, setSelectedProvider] =
    useState("M-Pesa");

  const [phone, setPhone] = useState("+255 754 345 678");
  const [bank, setBank] = useState("CRDB Bank Tanzania");

  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");

  const [trackingModalOpen, setTrackingModalOpen] = useState(false);
  const [paymentSubmitting, setPaymentSubmitting] = useState(false);
  const [paymentError, setPaymentError] = useState("");

  const handleProviderChange = (providerName: string) => {
    const provider = providers.find(
      (item) => item.name === providerName
    );

    if (!provider) return;

    setSelectedProvider(provider.name);
    setPhone(provider.sample);
  };

  const handlePaymentSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPaymentError("");

    if (!invoice?.id) {
      setPaymentError("Invoice details are not available.");
      return;
    }

    if (paymentMethod !== "momo" && paymentMethod !== "bank") {
      setPaymentError("Select Mobile Money or Bank Transfer. Card and standalone escrow payments are not enabled in test mode.");
      return;
    }

    const paymentRail =
      paymentMethod === "momo" ? "mobile_money" : "bank_transfer";

    setPaymentSubmitting(true);

    try {
      const response = await apiRequest<ApiResponse<{
        payment_id: string;
        invoice_id: string;
        order_id: string;
        merchant_reference: string;
        provider_reference?: string;
        payment_rail: string;
        amount_tzs: number;
        currency: string;
        status: string;
      }>>("/payments/test-complete", {
        method: "POST",
        body: {
          invoice_id: invoice.id,
          payment_rail: paymentRail,
        },
      });

      if (!response.success || !response.data?.order_id) {
        throw new Error(response.message || "Payment confirmation failed.");
      }

      sessionStorage.setItem(
        "makutano_payment_receipt",
        JSON.stringify(response.data)
      );

      router.push(`/orders/${response.data.order_id}`);
    } catch (error) {
      setPaymentError(
        error instanceof Error ? error.message : "Unable to complete test payment."
      );
    } finally {
      setPaymentSubmitting(false);
    }
  };
  useEffect(() => {
    const invoiceId = new URLSearchParams(window.location.search).get("invoiceId");

    if (!invoiceId) {
      setInvoiceError("No invoice was selected. Please return to your invoice and try again.");
      setInvoiceLoading(false);
      return;
    }

    let cancelled = false;

    async function loadSelectedInvoice() {
      try {
        const [invoiceResponse, itemsResponse] = await Promise.all([
          apiRequest<ApiResponse<PaymentInvoice>>(`/proformas/id/${invoiceId}`),
          apiRequest<ApiResponse<PaymentInvoiceItem[]>>(`/proformas/id/${invoiceId}/items`),
        ]);

        if (!invoiceResponse.success || !invoiceResponse.data) {
          throw new Error(invoiceResponse.message || "Unable to load the selected invoice.");
        }

        if (!itemsResponse.success) {
          throw new Error(itemsResponse.message || "Unable to load invoice products.");
        }

        if (!cancelled) {
          setInvoice(invoiceResponse.data);
          setInvoiceItems(itemsResponse.data ?? []);
        }
      } catch (error) {
        if (!cancelled) {
          setInvoiceError(
            error instanceof Error ? error.message : "Unable to load invoice details."
          );
        }
      } finally {
        if (!cancelled) setInvoiceLoading(false);
      }
    }

    void loadSelectedInvoice();

    return () => {
      cancelled = true;
    };
  }, []);
  const selectedProviderData = providers.find(
    (provider) => provider.name === selectedProvider
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-poppins text-[#0F172A] antialiased
     bg-gradient-to-br from-ambient-yellow/20 via-ambient-blue/15 to-ambient-pink/20
     dark:bg-[#0B1120] dark:text-slate-50">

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


      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8">
        {/* Breadcrumb and delivery tracker link */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/cart-checkout"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#2563EB] dark:border-slate-700 dark:bg-[#111827] dark:text-slate-100"
            >
              â† Back to Cart
            </Link>

            <span className="text-xs text-slate-600 dark:text-slate-400">
              Checkout /{" "}
              <strong className="text-black dark:text-slate-50">
                Payment
              </strong>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setTrackingModalOpen(true)}
            className="text-xs font-semibold text-[#2563EB] hover:underline"
          >
            Preview Delivery Tracker
          </button>
        </div>

        {/* Main two-column layout */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Payment form */}
          <form
            onSubmit={handlePaymentSubmit}
            className="flex w-full flex-col gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#111827] lg:col-span-7"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <h1 className="text-2xl font-bold text-black dark:text-slate-50">
                Choose Means of Payment
              </h1>

              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#2563EB] dark:bg-blue-950/80 dark:text-blue-300">
                <LockKeyhole size={14} />
                Escrow Secured
              </span>
            </div>

            <div className="flex flex-col gap-3">
              {paymentMethods.map((method) => {
                const active = paymentMethod === method.id;
                const MethodIcon = method.icon;

                return (
                  <div
                    key={method.id}
                    onClick={() => setPaymentMethod(method.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setPaymentMethod(method.id);
                      }
                    }}
                    role="radio"
                    aria-checked={active}
                    tabIndex={0}
                    className={`cursor-pointer rounded-xl border-2 p-4 transition-colors ${
                      active
                        ? "border-[#2563EB] bg-transparent"
                        : "border-slate-200 bg-white hover:border-[#2563EB] dark:border-slate-800 dark:bg-[#0F172A]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <MethodIcon
                          size={20}
                          strokeWidth={2}
                          className="text-[#2563EB] dark:text-blue-400"
                        />

                        <div>
                          <span className="block text-[13px] font-semibold text-black dark:text-slate-50">
                            {method.title}
                          </span>

                          <span className="block text-xs text-slate-600 dark:text-slate-400">
                            {method.description}
                          </span>
                        </div>
                      </div>

                      <input
                        type="radio"
                        name="pay_method"
                        checked={active}
                        onChange={() => setPaymentMethod(method.id)}
                        className="h-4 w-4 accent-[#2563EB]"
                        aria-label={method.title}
                      />
                    </div>

                    {/* Mobile Money fields */}
                    {method.id === "momo" && active && (
                      <div
                        className="mt-4 flex flex-col gap-3"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <div className="flex flex-wrap gap-2">
                          {providers.map((provider) => {
                            const providerActive =
                              selectedProvider === provider.name;

                            return (
                              <button
                                key={provider.name}
                                type="button"
                                onClick={() =>
                                  handleProviderChange(provider.name)
                                }
                                className={`rounded-lg border-2 px-3.5 py-1.5 text-xs font-semibold transition-all ${
                                  providerActive
                                    ? "border-[#E60000] bg-transparent text-black dark:text-slate-50"
                                    : `border-transparent ${provider.background} ${provider.color} opacity-85 hover:opacity-100`
                                }`}
                              >
                                {provider.name}
                              </button>
                            );
                          })}
                        </div>

                        <div>
                          <label
                            htmlFor="pt-phone"
                            className="mb-1 block text-xs font-semibold text-black dark:text-slate-200"
                          >
                            {selectedProvider} Mobile Number (+255)
                          </label>

                          <input
                            id="pt-phone"
                            type="tel"
                            value={phone}
                            onChange={(event) =>
                              setPhone(event.target.value)
                            }
                            placeholder="+255 75X XXX XXX"
                            className={inputClass}
                          />
                        </div>
                      </div>
                    )}

                    {/* Bank Transfer fields */}
                    {method.id === "bank" && active && (
                      <div
                        className="mt-4 flex flex-col gap-2.5"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                          Select your bank
                        </p>

                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { name: "CRDB Bank Tanzania", logo: "/banks/crdb.png" },
                            { name: "NMB Bank", logo: "/banks/nmb.png" },
                            { name: "NBC Bank", logo: "/banks/nbc.png" },
                            { name: "Stanbic Bank", logo: "/banks/stanbic.png" },
                            { name: "Equity Bank", logo: "/banks/equity.png" },
                          ].map((item) => {
                            const selected = bank === item.name;

                            return (
                              <button
                                key={item.name}
                                type="button"
                                onClick={() => setBank(item.name)}
                                className={`flex items-center gap-2 rounded-xl border p-2.5 text-left transition-all ${
                                  selected
                                    ? "border-blue-500 bg-blue-50 ring-2 ring-blue-500/10 dark:bg-blue-500/10"
                                    : "border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-[#111827] dark:hover:bg-slate-800"
                                }`}
                              >
                                <div className="flex h-9 w-12 shrink-0 items-center justify-center rounded-md bg-white p-1">
                                  <img
                                    src={item.logo}
                                    alt={`${item.name} logo`}
                                    className="h-full w-full object-contain"
                                  />
                                </div>

                                <span className="min-w-0 text-xs font-semibold text-slate-700 dark:text-slate-200">
                                  {item.name}
                                </span>

                                {selected && (
                                  <span className="ml-auto text-blue-600 dark:text-blue-400">
                                    <Check size={16} />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>

                        <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300">
                          Escrow Account:{" "}
                          <strong className="text-black dark:text-slate-50">
                            0150-8842-99100
                          </strong>{" "}
                          â€¢ Reference:{" "}
                          <strong className="text-black dark:text-slate-50">
                            SG-2026-5108
                          </strong>
                        </div>
                      </div>
                    )}

                    {/* Card Payment fields */}
                    {method.id === "card" && active && (
                      <div
                        className="mt-4 grid grid-cols-2 gap-2.5"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <input
                          type="text"
                          value={cardNumber}
                          onChange={(event) => setCardNumber(event.target.value)}
                          placeholder="Card number (4532 â€¢â€¢â€¢â€¢ â€¢â€¢â€¢â€¢ 8841)"
                          className={`${inputClass} col-span-2`}
                        />

                        <input
                          type="text"
                          value={expiry}
                          onChange={(event) => setExpiry(event.target.value)}
                          placeholder="MM / YY"
                          className={inputClass}
                        />

                        <input
                          type="password"
                          value={cvv}
                          onChange={(event) => setCvv(event.target.value)}
                          placeholder="CVV"
                          className={inputClass}
                        />
                      </div>
                    )}

                    {/* Escrow fields */}
                    {method.id === "escrow" && active && (
                      <p className="mt-4 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300">
                        Funds are held safely in makutano Escrow until
                        Proof of Delivery (POD) is confirmed on site.
                        Invoice Ref:{" "}
                        <strong className="text-black dark:text-slate-50">
                          INV-SG-2026-5108
                        </strong>
                        .
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {paymentError && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"
              >
                {paymentError}
              </p>
            )}

            <button
              type="submit"
              disabled={paymentSubmitting || invoiceLoading || !invoice}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <CircleCheck size={18} />
              {paymentSubmitting ? "Confirming Payment..." : "Complete Payment (Test Mode)"}
            </button>
          </form>
          {/* Product breakdown sidebar */}
          <aside
            aria-label="Product breakdown"
            className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#111827] lg:col-span-5"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <h2 className="text-[22px] font-bold text-black dark:text-slate-50">
                Product Breakdown
              </h2>

              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                {invoiceLoading ? "Loading..." : `${invoiceItems.length} Items`}
              </span>
            </div>

            {invoiceLoading ? (
              <p className="py-6 text-center text-sm text-slate-500">
                Loading invoice products...
              </p>
            ) : invoiceError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
                {invoiceError}
              </div>
            ) : invoice ? (
              <>
                <div className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-900">
                  <span className="text-slate-500">Invoice reference: </span>
                  <strong className="text-slate-900 dark:text-slate-100">
                    {invoice.invoice_number}
                  </strong>
                </div>

                <div className="flex flex-col gap-3">
                  {invoiceItems.length > 0 ? invoiceItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 dark:border-slate-800 dark:bg-[#0F172A]"
                    >
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className="text-[13px] font-semibold text-black dark:text-slate-50">
                          {item.description}
                        </span>
                        <span className="text-xs text-slate-600 dark:text-slate-400">
                          {item.quantity} Ã— {formatTZS(item.unit_price_tzs)}
                        </span>
                      </div>

                      <span className="shrink-0 text-[13px] font-bold text-black dark:text-slate-50">
                        {formatTZS(item.line_total_tzs)}
                      </span>
                    </div>
                  )) : (
                    <p className="py-4 text-center text-sm text-slate-500">
                      No products were found on this invoice.
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-2 border-t border-slate-200 pt-3 text-sm dark:border-slate-800">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-600 dark:text-slate-400">
                      Materials Subtotal
                    </span>
                    <span className="font-semibold text-black dark:text-slate-50">
                      {formatTZS(invoice.material_subtotal_tzs)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-600 dark:text-slate-400">
                      Transport / Delivery Fee
                    </span>
                    <span className="font-semibold text-black dark:text-slate-50">
                      {formatTZS(invoice.transport_fee_tzs)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-600 dark:text-slate-400">
                      Platform Fee
                    </span>
                    <span className="font-semibold text-black dark:text-slate-50">
                      {formatTZS(invoice.platform_fee_tzs)}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                    <span className="text-base font-semibold text-black dark:text-slate-50">
                      Total Payable
                    </span>
                    <span className="text-xl font-bold text-black dark:text-slate-50">
                      {formatTZS(invoice.total_payable_tzs)}
                    </span>
                  </div>
                </div>
              </>
            ) : null}
          </aside>
        </div>
      </main>

      {/* Delivery tracking modal */}
      {trackingModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tracking-modal-title"
          onClick={() => setTrackingModalOpen(false)}
        >
          <div
            className="my-auto flex w-full max-w-2xl flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-[#111827]"
            onClick={(event) => event.stopPropagation()}
          >
            {/* Confirmation header */}
            <div className="flex flex-col gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    <CircleCheck size={14} />
                    Payment Confirmed
                  </span>

                  <span className="rounded-full border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-black dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-50">
                    Order #SG-2026-5108
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setTrackingModalOpen(false)}
                  aria-label="Close delivery tracker"
                  className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-black dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>

              <h2
                id="tracking-modal-title"
                className="text-[22px] font-bold text-black dark:text-slate-50"
              >
                Payment Confirmed â€” Live Delivery Tracker
              </h2>

              <p className="text-xs text-slate-600 dark:text-slate-400">
                Paid:{" "}
                <strong className="text-black dark:text-slate-50">
                  09 Dec 2026, 11:45 AM EAT
                </strong>{" "}
                â€¢ Est. Delivery:{" "}
                <strong className="text-[#2563EB]">
                  Today, 03:30 PM EAT
                </strong>
              </p>
            </div>

            {/* Shipment products */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-black dark:text-slate-50">
                Product Types in This Shipment
              </span>

              <div className="flex flex-wrap gap-2">
                <span className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#2563EB] dark:border-blue-900 dark:bg-blue-950/80 dark:text-blue-300">
                  Construction Materials â€¢ 50 Bags Cement
                </span>

                <span className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#2563EB] dark:border-blue-900 dark:bg-blue-950/80 dark:text-blue-300">
                  Construction Materials â€¢ 30 Steel Rebars
                </span>

                <span className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/80 dark:text-amber-300">
                  Building Supplies â€¢ 20 PVC Pipes
                </span>
              </div>
            </div>

            {/* Five-stage progress */}
            <ol className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              <li className="flex flex-col gap-1 rounded-xl border border-[#2563EB] bg-blue-50/60 p-2.5 dark:bg-blue-950/30">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#2563EB] text-xs font-semibold text-white">
                  <Check size={14} />
                </span>
                <span className="text-xs font-semibold text-black dark:text-slate-50">
                  Escrow Paid
                </span>
              </li>

              <li className="flex flex-col gap-1 rounded-xl border border-[#2563EB] bg-blue-50/60 p-2.5 dark:bg-blue-950/30">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#2563EB] text-xs font-semibold text-white">
                  <Check size={14} />
                </span>
                <span className="text-xs font-semibold text-black dark:text-slate-50">
                  Packed at Yard
                </span>
              </li>

              <li className="flex flex-col gap-1 rounded-xl border-2 border-[#F59E0B] bg-amber-50 p-2.5 dark:bg-amber-950/40">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#FACC15] text-xs font-semibold text-black">
                  3
                </span>
                <span className="text-xs font-semibold text-black dark:text-slate-50">
                  Truck Assigned
                </span>
              </li>

              <li className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-[#F8FAFC] p-2.5 dark:border-slate-800 dark:bg-[#0F172A]">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                  4
                </span>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  In Transit
                </span>
              </li>

              <li className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-[#F8FAFC] p-2.5 dark:border-slate-800 dark:bg-[#0F172A]">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                  5
                </span>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Delivered &amp; POD
                </span>
              </li>
            </ol>

            {/* Status log */}
            <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs dark:border-slate-800 dark:bg-[#0F172A]">
              <div className="flex items-center gap-2">
                <span className="w-20 shrink-0 font-semibold text-[#2563EB]">
                  11:45 AM
                </span>
                <span className="text-black dark:text-slate-200">
                  Payment secured in escrow (TZS 1,850,000)
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-20 shrink-0 font-semibold text-[#2563EB]">
                  11:48 AM
                </span>
                <span className="text-black dark:text-slate-200">
                  Order queued at Ilala yard
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-20 shrink-0 font-semibold text-amber-700 dark:text-amber-400">
                  11:52 AM
                </span>
                <span className="text-black dark:text-slate-200">
                  Awaiting truck dispatch (10T Flatbed â€¢ T 482 DQR)
                </span>
              </div>
            </div>

            {/* Modal actions */}
            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <Link
                href="/"
                onClick={() => setTrackingModalOpen(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-[#111827] dark:text-slate-100 dark:hover:bg-slate-800"
              >
                Continue Browsing
              </Link>

              <Link
                href="/order-tracking"
                className="rounded-xl bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
              >
                Open Full Delivery Page
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


