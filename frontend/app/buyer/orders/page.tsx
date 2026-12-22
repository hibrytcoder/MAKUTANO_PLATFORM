"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShoppingBag,
  RefreshCw,
  MessageSquare,
  Package,
  Truck,
  CalendarDays,
  AlertCircle,
} from "lucide-react";

import { MarketplaceHeader } from "@/components/layout/MarketplaceHeader";
import OrderMessageButton from "@/components/messages/OrderMessageButton";
import {
  apiRequest,
  getAuthUser,
  getAccessToken,
  type AuthUser,
} from "@/src/lib/api";

type Order = {
  id: string;
  order_code: string;
  buyer_id: string;
  seller_id: string;
  transporter_id: string | null;
  status: string;
  transport_status: string;
  gross_amount_tzs: number;
  created_at: string;
  delivery_site: string | null;
};

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-TZ", {
    style: "currency",
    currency: "TZS",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(date: string) {
  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-TZ", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

function statusStyle(status: string) {
  switch (status.toLowerCase()) {
    case "completed":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300";
    case "cancelled":
    case "rejected":
      return "bg-red-100 text-red-700 dark:bg-red-500/10 dark:text-red-300";
    case "awaiting_payment":
      return "bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300";
    default:
      return "bg-blue-100 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300";
  }
}

function readableStatus(status: string) {
  return status.replace(/_/g, " ");
}

export default function BuyerOrdersPage() {
  const router = useRouter();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await apiRequest<ApiResponse<Order[]>>(
        "/orders/buyer/me"
      );

      setOrders(response.data ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to retrieve your orders."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getAccessToken();
    const currentUser = getAuthUser();

    if (!token || !currentUser || currentUser.role.toLowerCase() !== "buyer") {
      router.replace("/Login");
      return;
    }

    setUser(currentUser);
    void loadOrders();
  }, [router, loadOrders]);

  const hasEligibleTransporter = (order: Order) =>
    Boolean(order.transporter_id) &&
    ["pending", "accepted"].includes(
      (order.transport_status ?? "").toLowerCase()
    );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B1120] dark:text-slate-100">
      <MarketplaceHeader />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <ShoppingBag size={16} />
              Buyer account
            </div>

            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              My Orders
            </h1>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Welcome{user?.full_name ? `, ${user.full_name}` : ""}. Track your
              purchases and communicate with your order participants.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadOrders()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold shadow-sm transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh orders
          </button>
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400">
              <Package size={19} />
              <span className="text-sm font-medium">Total orders</span>
            </div>
            <p className="mt-3 text-2xl font-bold tabular-nums">
              {orders.length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400">
              <Truck size={19} />
              <span className="text-sm font-medium">Transport assigned</span>
            </div>
            <p className="mt-3 text-2xl font-bold tabular-nums">
              {orders.filter(hasEligibleTransporter).length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400">
              <ShoppingBag size={19} />
              <span className="text-sm font-medium">Active orders</span>
            </div>
            <p className="mt-3 text-2xl font-bold tabular-nums">
              {
                orders.filter(
                  (order) =>
                    !["completed", "cancelled", "rejected"].includes(
                      order.status.toLowerCase()
                    )
                ).length
              }
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
          >
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Could not load orders</p>
              <p className="mt-1">{error}</p>
            </div>
          </div>
        )}

        {loading ? (
          <div className="flex min-h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3 text-sm text-slate-500">
              <RefreshCw size={19} className="animate-spin" />
              Loading your orders...
            </div>
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900">
            <ShoppingBag
              size={36}
              className="mx-auto text-slate-400"
            />
            <h2 className="mt-4 text-lg font-bold">No orders yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
              Your purchases will appear here after you place an order.
            </p>
            <Link
              href="/building-materials"
              className="mt-6 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              Browse materials
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {orders.map((order) => (
              <article
                key={order.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Order reference
                    </p>
                    <h2 className="mt-1 text-lg font-bold">
                      {order.order_code}
                    </h2>
                    <p className="mt-2 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <CalendarDays size={14} />
                      {formatDate(order.created_at)}
                    </p>
                  </div>

                  <span
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${statusStyle(order.status)}`}
                  >
                    {readableStatus(order.status)}
                  </span>
                </div>

                <div className="my-5 grid gap-4 border-y border-slate-100 py-4 dark:border-slate-800 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Order total
                    </p>
                    <p className="mt-1 text-xl font-bold tabular-nums">
                      {formatCurrency(order.gross_amount_tzs)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Delivery location
                    </p>
                    <p className="mt-1 text-sm font-medium">
                      {order.delivery_site || "Not specified"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <OrderMessageButton
                    orderId={order.id}
                    participantRole="supplier"
                    label="Message supplier"
                  />

                  {hasEligibleTransporter(order) && (
                    <OrderMessageButton
                      orderId={order.id}
                      participantRole="transporter"
                      label="Message transporter"
                    />
                  )}

                  {!hasEligibleTransporter(order) &&
                    order.transport_status !== "not_required" && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Transporter messaging becomes available when an
                        eligible transporter is assigned.
                      </span>
                    )}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
