'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { MarketplaceHeader } from '@/components/layout/MarketplaceHeader';
import { apiRequest } from '@/src/lib/api';

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

type Order = {
  id: string;
  order_code: string;
  status: string;
  escrow_status: string;
  gross_amount_tzs: number;
  owner_fee_tzs: number;
  seller_payout_tzs: number;
  fleet_payout_tzs: number;
  delivery_site: string | null;
  created_at: string;
  dispute_reason: string | null;
};

type Delivery = {
  id: string;
  order_id: string;
  delivery_method: string;
  driver_name: string | null;
  driver_phone: string | null;
  vehicle_plate: string | null;
  tracking_reference: string | null;
  estimated_arrival: string | null;
  delivery_notes: string | null;
  status: string;
  dispatched_at: string | null;
};

type Proof = {
  id: string;
  order_id: string;
  confirmed_by: string;
  signature_url: string | null;
  photo_url: string | null;
  notes: string | null;
  confirmed_at: string;
};

const formatTZS = (amount: number) =>
  new Intl.NumberFormat('en-TZ', {
    style: 'currency',
    currency: 'TZS',
    maximumFractionDigits: 0,
  }).format(amount);

const formatDate = (value: string | null) => {
  if (!value) return 'Not provided';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Not provided'
    : date.toLocaleString('en-TZ', { dateStyle: 'medium', timeStyle: 'short' });
};

function OrderTrackingPageContent() {
  const params = useParams<{ id: string }>();
  const orderId = params.id;

  const [order, setOrder] = useState<Order | null>(null);
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [proof, setProof] = useState<Proof | null>(null);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    if (!orderId) return;

    setLoading(true);
    setError(null);

    try {
      const orderResponse = await apiRequest<ApiResponse<Order>>(
        `/orders/id/${orderId}`
      );
      setOrder(orderResponse.data);

      const [deliveryResult, proofResult] = await Promise.allSettled([
        apiRequest<ApiResponse<Delivery>>(`/deliveries/order/${orderId}`),
        apiRequest<ApiResponse<Proof>>(`/proof-of-delivery/order/${orderId}`),
      ]);

      setDelivery(
        deliveryResult.status === 'fulfilled'
          ? deliveryResult.value.data ?? null
          : null
      );
      setProof(
        proofResult.status === 'fulfilled'
          ? proofResult.value.data ?? null
          : null
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load this order.');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  const confirmArrival = async () => {
    if (!orderId || !notes.trim()) {
      setError('Please enter a delivery confirmation note.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await apiRequest<ApiResponse<Proof>>(
        `/proof-of-delivery/order/${orderId}`,
        {
          method: 'POST',
          body: { notes: notes.trim() },
        }
      );

      setNotes('');
      await loadOrder();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Delivery confirmation failed.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const canConfirm =
    !!delivery &&
    delivery.status === 'dispatched' &&
    order?.escrow_status === 'pod_pending' &&
    !proof &&
    !order?.dispute_reason;

  const statusLabel = proof
    ? 'Delivery confirmed'
    : delivery?.status === 'dispatched'
      ? 'Dispatched'
      : delivery?.status === 'prepared'
        ? 'Prepared for dispatch'
        : 'Delivery details not yet available';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 
    bg-gradient-to-br from-ambient-yellow/20 via-ambient-blue/15 to-ambient-pink/20
    dark:bg-[#0B1120] dark:text-slate-100">



        
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-20 w-96 h-96 scale-150
        rounded-full bg-gradient-to-br from-ambient-yellow/45 via-ambient-pink/25 to-transparent blur-3xl"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 right-0 w-96 h-96 scale-150
        rounded-full bg-gradient-to-bl from-ambient-blue/45 via-ambient-pink/30 to-transparent blur-3xl"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/3 w-96 h-96 scale-150
        rounded-full bg-gradient-to-tr from-ambient-pink/30 via-ambient-blue/30 to-ambient-yellow/25 blur-3xl"
      />


      <MarketplaceHeader />


      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <a
              href="/payment-tracking"
              className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              ← Back to payment tracking
            </a>
            <h1 className="mt-3 text-2xl font-bold">Order delivery tracking</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Delivery information and confirmation for your order.
            </p>
          </div>

          {order && (
            <span className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900">
              {order.order_code}
            </span>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500 dark:border-slate-800 dark:bg-slate-900">
            Loading order information...
          </div>
        ) : !order ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
            Order information is unavailable.
          </div>
        ) : (
          <>
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Current delivery status
                  </p>
                  <h2 className="mt-1 text-xl font-bold">{statusLabel}</h2>
                </div>
                <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                  proof
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                }`}>
                  {proof ? 'Confirmed by buyer' : order.escrow_status.replaceAll('_', ' ')}
                </span>
              </div>

              <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 dark:border-slate-800">
                <div>
                  <p className="text-xs text-slate-500">Order status</p>
                  <p className="mt-1 font-semibold capitalize">
                    {order.status.replaceAll('_', ' ')}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Delivery destination</p>
                  <p className="mt-1 font-semibold">
                    {order.delivery_site || 'Not provided'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Order created</p>
                  <p className="mt-1 font-semibold">{formatDate(order.created_at)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Order total</p>
                  <p className="mt-1 font-semibold">{formatTZS(order.gross_amount_tzs)}</p>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-lg font-bold">Transport information</h2>

              {!delivery ? (
                <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                  The supplier or transporter has not submitted delivery information yet.
                </p>
              ) : (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-500">Delivery method</p>
                    <p className="mt-1 font-medium capitalize">
                      {delivery.delivery_method.replaceAll('_', ' ')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Tracking reference</p>
                    <p className="mt-1 font-medium">
                      {delivery.tracking_reference || 'Not provided'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Driver</p>
                    <p className="mt-1 font-medium">{delivery.driver_name || 'Not provided'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Driver phone</p>
                    <p className="mt-1 font-medium">{delivery.driver_phone || 'Not provided'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Vehicle registration</p>
                    <p className="mt-1 font-medium">{delivery.vehicle_plate || 'Not provided'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Estimated arrival</p>
                    <p className="mt-1 font-medium">{formatDate(delivery.estimated_arrival)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Dispatched at</p>
                    <p className="mt-1 font-medium">{formatDate(delivery.dispatched_at)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Delivery status</p>
                    <p className="mt-1 font-medium capitalize">{delivery.status}</p>
                  </div>
                  {delivery.delivery_notes && (
                    <div className="sm:col-span-2">
                      <p className="text-xs text-slate-500">Delivery notes</p>
                      <p className="mt-1 text-sm">{delivery.delivery_notes}</p>
                    </div>
                  )}
                </div>
              )}
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                Tracking reference and driver details are provided by the supplier or transporter.
                Live GPS location is not currently available.
              </p>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-lg font-bold">Buyer delivery confirmation</h2>

              {proof ? (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
                  <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                    You confirmed that the delivery arrived.
                  </p>
                  <p className="mt-2 text-sm text-emerald-800 dark:text-emerald-200">
                    Confirmed: {formatDate(proof.confirmed_at)}
                  </p>
                  {proof.notes && (
                    <p className="mt-2 text-sm text-emerald-800 dark:text-emerald-200">
                      Your note: {proof.notes}
                    </p>
                  )}
                  <p className="mt-3 text-xs text-emerald-700 dark:text-emerald-300">
                    Your confirmation is recorded. Settlement still requires admin authorization.
                  </p>
                </div>
              ) : canConfirm ? (
                <div className="mt-4 space-y-3">
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Confirm only after you have safely received and checked your order.
                  </p>
                  <label className="block text-sm font-medium" htmlFor="delivery-confirmation">
                    Confirmation note
                  </label>
                  <textarea
                    id="delivery-confirmation"
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    rows={3}
                    placeholder="I confirm that I have safely received this delivery..."
                    className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    onClick={() => void confirmArrival()}
                    disabled={submitting || !notes.trim()}
                    className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting ? 'Submitting confirmation...' : 'Confirm Safe Arrival'}
                  </button>
                </div>
              ) : (
                <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                  {order.dispute_reason
                    ? 'This order has a dispute. Resolve it before confirming delivery.'
                    : 'Buyer confirmation becomes available after the delivery has been dispatched and the order is awaiting proof of delivery.'}
                </p>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-lg font-bold">Escrow summary</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">Escrow status</p>
                  <p className="mt-1 font-semibold capitalize">
                    {order.escrow_status.replaceAll('_', ' ')}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Platform fee</p>
                  <p className="mt-1 font-semibold">{formatTZS(order.owner_fee_tzs)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Supplier payout allocation</p>
                  <p className="mt-1 font-semibold">{formatTZS(order.seller_payout_tzs)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Transporter payout allocation</p>
                  <p className="mt-1 font-semibold">{formatTZS(order.fleet_payout_tzs)}</p>
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}



export default function OrderTrackingPage() {
  return (
    <Suspense fallback={<main className="min-h-screen p-8">Loading order tracking...</main>}>
      <OrderTrackingPageContent />
    </Suspense>
  );
}
