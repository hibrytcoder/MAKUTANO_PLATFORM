"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MapPin,
  Package,
  Truck,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { MarketplaceHeader } from "@/components/layout/MarketplaceHeader";
import { useCart } from "@/components/cart/CartProvider";
import {
  apiRequest,
  getAuthUser,
  type AuthUser,
} from "@/src/lib/api";

type ApiEnvelope<T> = {
  success: boolean;
  message?: string;
  data: T;
};

type TransportService = {
  id: string;
  title: string;
  vehicle_type: string;
  capacity_tons: number;
  corridor_label: string;
  rate_tzs: number;
  is_available: boolean;
  status: string;
};

type CreatedOrder = {
  id: string;
  order_code?: string;
  status: string;
};

const formatTZS = (amount: number) =>
  new Intl.NumberFormat("en-TZ", {
    style: "currency",
    currency: "TZS",
    maximumFractionDigits: 0,
  }).format(amount);

export default function CheckoutPage() {
  const { items, clearCart, isHydrated } = useCart();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [deliverySite, setDeliverySite] = useState("");
  const [transportServices, setTransportServices] = useState<
    TransportService[]
  >([]);
  const [selectedTransportId, setSelectedTransportId] = useState("");
  const [loadingTransport, setLoadingTransport] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdOrder, setCreatedOrder] = useState<CreatedOrder | null>(null);

  const isBuyer = user?.role?.toLowerCase() === "buyer";

  const selectedTransport = transportServices.find(
    (service) => service.id === selectedTransportId
  );

  useEffect(() => {
    const refreshUser = () => setUser(getAuthUser());

    refreshUser();
    window.addEventListener("auth-change", refreshUser);

    return () => window.removeEventListener("auth-change", refreshUser);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadTransportServices() {
      try {
        const response =
          await apiRequest<ApiEnvelope<TransportService[]>>(
            "/transport-services/available"
          );

        if (!active) return;

        if (response.success && Array.isArray(response.data)) {
          setTransportServices(
            response.data.filter(
              (service) =>
                service.is_available &&
                service.status?.toLowerCase() === "approved"
            )
          );
        }
      } catch (err) {
        if (active) {
          console.error("Could not load transport services:", err);
        }
      } finally {
        if (active) setLoadingTransport(false);
      }
    }

    loadTransportServices();

    return () => {
      active = false;
    };
  }, []);

  async function handleSubmitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!isHydrated) {
      setError("Your cart is still loading. Please wait.");
      return;
    }

    if (!user || !isBuyer) {
      setError("Please sign in with a buyer account before placing an order.");
      return;
    }

    if (items.length === 0) {
      setError("Your cart is empty. Add products before placing an order.");
      return;
    }

    if (!deliverySite.trim()) {
      setError("Enter the delivery site.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await apiRequest<ApiEnvelope<CreatedOrder>>(
        "/orders",
        {
          method: "POST",
          body: {
            delivery_site: deliverySite.trim(),
            transport_service_id: selectedTransportId || null,
            items: items.map((item) => ({
              product_id: item.id,
              quantity: item.quantity,
            })),
          },
        }
      );

      if (!response.success || !response.data?.id) {
        throw new Error(
          response.message || "Your order could not be submitted."
        );
      }

      setCreatedOrder(response.data);
      clearCart();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while submitting your order."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const cartSubtotal = items.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-50
     text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-amber-300/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-40 h-96 w-96 rounded-full bg-blue-400/15 blur-3xl"
      />

      <MarketplaceHeader />

      <main className="relative mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <Link
          href="/building-materials"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Continue shopping
        </Link>

        <div>
          <div className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-blue-600 dark:text-blue-400">
            <Package className="h-5 w-5" />
            makutano Checkout
          </div>
          <h1 className="text-3xl font-bold tracking-tight">
            Place your order
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Submit your order to the supplier for review. The supplier will
            accept or reject it before issuing a proforma invoice.
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {createdOrder ? (
          <section className="space-y-6 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm dark:border-emerald-900 dark:bg-slate-900 sm:p-8">
            <div className="flex items-center gap-3 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-8 w-8" />
              <div>
                <h2 className="text-xl font-bold">Order submitted</h2>
                <p className="text-sm">
                  Your order has been sent to the supplier for review.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500">Order reference</p>
              <p className="mt-1 break-all font-semibold">
                {createdOrder.order_code || createdOrder.id}
              </p>
              <p className="mt-3 text-xs text-slate-500">Current status</p>
              <p className="mt-1 font-semibold capitalize">
                {createdOrder.status.replaceAll("_", " ")}
              </p>
            </div>

            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
              <p className="font-semibold">What happens next?</p>
              <p className="mt-1">
                The supplier will review your order. If accepted, the supplier
                will generate and send your proforma invoice. You can then
                review the invoice before proceeding to payment.
              </p>
            </div>

            <Link
              href="/building-materials"
              className="inline-flex w-full items-center justify-center rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700"
            >
              Continue shopping
            </Link>
          </section>
        ) : !isHydrated ? (
          <div className="flex items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-12 dark:border-slate-800 dark:bg-slate-900">
            <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
            <span className="text-sm text-slate-500">Loading your cart...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
            <Package className="mx-auto mb-4 h-12 w-12 text-slate-400" />
            <h2 className="text-xl font-bold">Your cart is empty</h2>
            <p className="mt-2 text-sm text-slate-500">
              Add building materials before placing an order.
            </p>
            <Link
              href="/building-materials"
              className="mt-6 inline-flex items-center justify-center rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
            >
              Browse materials
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmitOrder} className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
              <div className="space-y-6">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
                  <div className="mb-5 flex items-center justify-between">
                    <h2 className="text-lg font-bold">Order items</h2>
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
                      {items.length} products
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-slate-700">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-4 py-4 first:pt-0 last:pb-0"
                      >
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Package className="h-6 w-6 text-slate-400" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">{item.name}</p>
                          <p className="mt-1 text-sm text-slate-500">
                            {item.supplier}
                          </p>
                          <p className="mt-1 text-sm text-slate-500">
                            Quantity: {item.quantity} {item.unit}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="font-semibold">
                            {formatTZS(item.price * item.quantity)}
                          </p>
                          <p className="text-xs text-slate-500">Estimate</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-5 text-xs text-slate-500">
                    These are cart estimates. The backend validates stock and
                    calculates the official order amounts.
                  </p>
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
                  <div className="mb-5 flex items-center gap-3">
                    <MapPin className="h-5 w-5 text-blue-600" />
                    <h2 className="text-lg font-bold">Delivery details</h2>
                  </div>

                  <label
                    htmlFor="deliverySite"
                    className="mb-2 block text-sm font-medium"
                  >
                    Delivery site / address
                  </label>
                  <textarea
                    id="deliverySite"
                    required
                    rows={3}
                    value={deliverySite}
                    onChange={(event) => setDeliverySite(event.target.value)}
                    placeholder="Enter the project site, street, district and region..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950"
                  />
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
                  <div className="mb-5 flex items-center gap-3">
                    <Truck className="h-5 w-5 text-blue-600" />
                    <h2 className="text-lg font-bold">Transport service</h2>
                  </div>

                  <label
                    htmlFor="transportService"
                    className="mb-2 block text-sm font-medium"
                  >
                    Choose transport (optional)
                  </label>
                  <select
                    id="transportService"
                    value={selectedTransportId}
                    onChange={(event) =>
                      setSelectedTransportId(event.target.value)
                    }
                    disabled={loadingTransport}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="">
                      No transport (arranged separately)
                    </option>
                    {transportServices.map((service) => (
                      <option key={service.id} value={service.id}>
                        {service.title} — {service.corridor_label} —{" "}
                        {formatTZS(service.rate_tzs)}
                      </option>
                    ))}
                  </select>

                  {loadingTransport ? (
                    <p className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Loading available transport services...
                    </p>
                  ) : null}

                  {selectedTransport && (
                    <div className="mt-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
                      <p className="font-semibold">
                        {selectedTransport.title}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {selectedTransport.corridor_label}
                      </p>
                      <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm">
                        <span className="text-slate-500">
                          {selectedTransport.vehicle_type} ·{" "}
                          {selectedTransport.capacity_tons} tons
                        </span>
                        <span className="font-semibold">
                          {formatTZS(selectedTransport.rate_tzs)}
                        </span>
                      </div>
                    </div>
                  )}
                </section>
              </div>

              <aside className="h-fit space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:top-6">
                <h2 className="text-lg font-bold">Order summary</h2>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Products</span>
                    <span className="font-medium">
                      {items.reduce(
                        (total, item) => total + item.quantity,
                        0
                      )}{" "}
                      units
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Cart estimate</span>
                    <span className="font-medium">
                      {formatTZS(cartSubtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Transport selection</span>
                    <span className="text-right font-medium">
                      {selectedTransport
                        ? formatTZS(selectedTransport.rate_tzs)
                        : "Not selected"}
                    </span>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
                  <p className="text-xs leading-5 text-slate-500">
                    This is an estimate, not an invoice or payment request.
                    Final amounts will be confirmed through the supplier's
                    proforma invoice after order acceptance.
                  </p>
                </div>

                {!user && (
                  <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                    Sign in as a buyer using the marketplace header to place
                    your order.
                  </div>
                )}

                {user && !isBuyer && (
                  <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                    Your current account is not a buyer account. Sign in with
                    a buyer account to continue.
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || !isBuyer || items.length === 0}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3.5 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      Submitting order...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-5 w-5" />
                      Place order
                    </>
                  )}
                </button>

                <p className="text-center text-xs text-slate-500">
                  No invoice or payment is created at this stage.
                </p>
              </aside>
            </div>
          </form>
        )}

        <div className="flex items-center justify-center gap-2 pb-8 text-xs text-slate-500">
          <RefreshCw className="h-3.5 w-3.5" />
          makutano order processing
        </div>
      </main>
    </div>
  );
}
