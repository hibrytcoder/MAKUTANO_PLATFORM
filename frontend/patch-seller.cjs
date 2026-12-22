const fs = require("fs");

const path = "./app/seller/page.tsx";
let s = fs.readFileSync(path, "utf8");

function replaceOnce(oldText, newText, label) {
  const index = s.indexOf(oldText);
  if (index === -1) throw new Error("Could not find: " + label);
  s = s.slice(0, index) + newText + s.slice(index + oldText.length);
}

function replaceBetween(startText, endText, newText, label) {
  const start = s.indexOf(startText);
  const end = s.indexOf(endText, start + startText.length);
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Could not locate section: " + label);
  }
  s = s.slice(0, start) + newText + s.slice(end);
}

// API import
replaceOnce(
  'import { MarketplaceHeader } from "@/components/layout/MarketplaceHeader";',
  'import { MarketplaceHeader } from "@/components/layout/MarketplaceHeader";\nimport { apiRequest } from "@/src/lib/api";',
  "MarketplaceHeader import"
);

// Replace fictional order types and data
replaceBetween(
  'type OrderStatus =',
  'function MaterialIcon(',
  `type OrderStatus =
  | "new"
  | "processing"
  | "pending"
  | "completed"
  | "disputed"
  | "refunded";

type Order = {
  id: string;
  orderCode: string;
  buyer: string;
  description: string;
  amount: number;
  time: string;
  status: OrderStatus;
  proformaId: string;
  buyerId: string;
  paymentRail: string;
  escrowStatus: string;
};

type OrderApi = {
  id: string;
  order_code: string;
  proforma_id: string;
  buyer_id: string;
  payment_rail: string;
  escrow_status: string;
  gross_amount_tzs: number;
  created_at: string;
};

type SupplierApi = {
  id: string;
  company_name: string;
  depot_location: string;
  region: string;
  is_verified: boolean;
};

type ApiEnvelope<T> = {
  success: boolean;
  message: string;
  data: T;
};

const statusLabels: Record<OrderStatus, string> = {
  new: "Awaiting Payment",
  processing: "Payment Secured",
  pending: "Awaiting Proof of Delivery",
  completed: "Completed",
  disputed: "Disputed",
  refunded: "Refunded",
};

function mapOrderStatus(status: string): OrderStatus {
  switch (status) {
    case "awaiting_proforma":
      return "new";
    case "held_in_escrow":
      return "processing";
    case "pod_pending":
      return "pending";
    case "released":
      return "completed";
    case "disputed":
      return "disputed";
    case "refunded":
      return "refunded";
    default:
      return "new";
  }
}

function formatTZS(amount: number): string {
  return new Intl.NumberFormat("en-TZ", {
    style: "currency",
    currency: "TZS",
    maximumFractionDigits: 0,
  }).format(amount);
}

`,
  "order types and fictional data"
);

// Replace component state and handlers
replaceBetween(
  '  const [mounted, setMounted] = useState(false);',
  '  const sidebarItems = [',
  `  const [mounted, setMounted] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [supplier, setSupplier] = useState<SupplierApi | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [activeSidebar, setActiveSidebar] = useState("overview");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [invoiceOpen, setInvoiceOpen] = useState(false);

  useEffect(() => {
    setMounted(true);

    const params = new URLSearchParams(window.location.search);
    if (
      params.get("filter") === "new" ||
      window.location.hash === "#new-orders"
    ) {
      setActiveFilter("new");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      setLoading(true);
      setLoadError("");

      try {
        const [ordersResult, supplierResult] = await Promise.allSettled([
          apiRequest<ApiEnvelope<OrderApi[]>>("/orders/seller/me"),
          apiRequest<ApiEnvelope<SupplierApi>>("/suppliers/me"),
        ]);

        if (cancelled) return;

        if (ordersResult.status === "fulfilled") {
          const rows = Array.isArray(ordersResult.value.data)
            ? ordersResult.value.data
            : [];

          setOrders(
            rows.map((item) => ({
              id: item.id,
              orderCode: item.order_code,
              buyer: "Buyer account",
              description: "Order reference: " + item.order_code,
              amount: Number(item.gross_amount_tzs || 0),
              time: item.created_at
                ? new Date(item.created_at).toLocaleString("en-TZ")
                : "Date unavailable",
              status: mapOrderStatus(item.escrow_status),
              proformaId: item.proforma_id,
              buyerId: item.buyer_id,
              paymentRail: item.payment_rail,
              escrowStatus: item.escrow_status,
            }))
          );
        } else {
          setLoadError(ordersResult.reason instanceof Error
            ? ordersResult.reason.message
            : "Could not load seller orders.");
        }

        if (supplierResult.status === "fulfilled") {
          setSupplier(supplierResult.value.data || null);
        } else if (ordersResult.status === "fulfilled") {
          setLoadError("Orders loaded, but the supplier profile could not be loaded.");
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : "Dashboard loading failed.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDashboard();

    return () => {
      cancelled = true;
    };
  }, []);

  const isDark = mounted && theme === "dark";

  const visibleOrders = orders.filter(
    (order) => activeFilter === "all" || order.status === activeFilter
  );

  const filters = [
    { label: "All Orders", value: "all" },
    { label: \`Awaiting Payment (\${orders.filter(o => o.status === "new").length})\`, value: "new" },
    { label: \`Payment Secured (\${orders.filter(o => o.status === "processing").length})\`, value: "processing" },
    { label: \`Awaiting POD (\${orders.filter(o => o.status === "pending").length})\`, value: "pending" },
    { label: \`Completed (\${orders.filter(o => o.status === "completed").length})\`, value: "completed" },
  ];

  function openInvoice(order: Order) {
    setSelectedOrder(order);
    setInvoiceOpen(true);
  }

  function closeInvoice() {
    setInvoiceOpen(false);
    setSelectedOrder(null);
  }

`,
  "dashboard state and API loading"
);

// Dynamic sidebar badges and correct links
replaceOnce('badge: "3",', 'badge: String(orders.length),', "orders badge");
replaceOnce('href: "/seller-upload",', 'href: "/seller/catalog_upload",', "products link");
replaceOnce('href: "/seller-upload",', 'href: "/seller/catalog_upload",', "settings link");
replaceOnce('    badge: "4",\n', '', "fake messages badge");

// Dynamic supplier profile
replaceBetween(
  '            <div className="space-y-2 border-b border-gray-200 pb-4 dark:border-slate-700/70">',
  '            <nav className="space-y-1"',
  `            <div className="space-y-2 border-b border-gray-200 pb-4 dark:border-slate-700/70">
              <span className={\`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold \${supplier?.is_verified ? "bg-[#2563EB] text-white" : "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300"}\`}>
                <BadgeCheck size={13} strokeWidth={2} />
                {supplier ? (supplier.is_verified ? "Verified Business" : "Verification Pending") : "Supplier Profile"}
              </span>

              <h2 className="text-[16px] font-bold leading-snug text-black dark:text-white">
                {supplier?.company_name || "Supplier profile unavailable"}
              </h2>

              <p className="inline-flex items-center gap-1 text-[13px] text-slate-600 dark:text-slate-300">
                <MapPin size={15} strokeWidth={1.8} className="text-[#2563EB] dark:text-[#3B82F6]" />
                {[supplier?.depot_location, supplier?.region].filter(Boolean).join(", ") || "Location unavailable"}
              </p>
            </div>

`,
  "supplier profile"
);

// Product listing URL
replaceOnce('href="/seller-upload"', 'href="/seller/catalog_upload"', "add product link");

// Replace the four fixed dashboard numbers
replaceOnce(
  '                  3\n                </span>',
  '                  {orders.filter((o) => o.status === "new").length}\n                </span>',
  "new orders count"
);
replaceOnce(
  '                  5\n                </span>',
  '                  {orders.filter((o) => o.status === "processing").length}\n                </span>',
  "processing orders count"
);
replaceOnce(
  '                  4\n                </span>',
  '                  {orders.filter((o) => o.status === "pending").length}\n                </span>',
  "pending orders count"
);
replaceOnce(
  '                  142\n                </span>',
  '                  {orders.filter((o) => o.status === "completed").length}\n                </span>',
  "completed orders count"
);

// Replace order row display fields
replaceOnce("{order.id}", "{order.orderCode}", "order code display");
replaceOnce("{order.buyer}", "{order.buyer}", "buyer display");
replaceOnce("{order.description}", "{order.description}", "description display");
replaceOnce("{order.amount}", "{formatTZS(order.amount)}", "order amount display");

// Replace status color logic to include all states
replaceBetween(
  '                            className={`inline-flex whitespace-nowrap rounded-full',
  '                          >\n                            {statusLabels[order.status]}',
  `                            className={\`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold \${
                              order.status === "new"
                                ? "border border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                                : order.status === "processing"
                                  ? "bg-blue-50 text-[#2563EB] dark:border dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300"
                                  : order.status === "pending"
                                    ? "bg-slate-100 text-[#0F172A] dark:border dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                    : order.status === "completed"
                                      ? "bg-emerald-50 text-emerald-700 dark:border dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                                      : "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300"
                            }\`}\`
`,
  "order status styles"
);

// Replace action cell with honest view-order action
replaceBetween(
  '                        <td className="py-3.5 text-right">',
  '                      </tr>',
  `                        <td className="py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => openInvoice(order)}
                            className="whitespace-nowrap rounded-lg border border-[#2563EB] px-3.5 py-2 text-[12px] font-semibold text-[#2563EB] transition-colors hover:bg-blue-50 dark:border-blue-500/60 dark:text-blue-300 dark:hover:bg-blue-500/15"
                          >
                            View Order
                          </button>
                        </td>
`,
  "order action cell"
);

// Add loading and API error states above the table
replaceOnce(
  '              <div className="overflow-x-auto">',
  `              {loading && (
                <p className="py-5 text-center text-sm text-slate-500">Loading your orders...</p>
              )}
              {loadError && (
                <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
                  {loadError}
                </p>
              )}
              <div className="overflow-x-auto">`,
  "orders loading message"
);

// Replace old invoice modal through end of modal, preserving page wrapper
const modalStart = s.indexOf('      {/* Invoice Modal */}');
const pageEnd = s.lastIndexOf('    </div>\n  );\n}');
if (modalStart === -1 || pageEnd === -1 || pageEnd <= modalStart) {
  throw new Error("Could not locate the invoice modal boundaries.");
}

const newModal = `      {/* Order Details Modal */}
      {invoiceOpen && selectedOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modalInvoiceTitle"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeInvoice();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/45 p-4 backdrop-blur-[2px] dark:bg-slate-950/65"
        >
          <div className="relative my-auto w-full max-w-xl space-y-5 rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#182235]">
            <button
              type="button"
              onClick={closeInvoice}
              aria-label="Close order details"
              className="absolute right-4 top-4 rounded-full p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <MaterialIcon className="text-[20px]">close</MaterialIcon>
            </button>

            <div className="border-b border-gray-200 pb-4 pr-8 dark:border-slate-700">
              <div className="text-[12px] font-semibold text-[#2563EB] dark:text-blue-400">
                Makutanoni Order Details
              </div>
              <h2 id="modalInvoiceTitle" className="mt-1 text-xl font-bold text-black dark:text-white">
                {selectedOrder.orderCode}
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Received: {selectedOrder.time}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-4 dark:bg-[#0F172A]">
                <span className="text-xs text-slate-500 dark:text-slate-400">Order amount</span>
                <p className="mt-1 font-bold text-black dark:text-white">{formatTZS(selectedOrder.amount)}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4 dark:bg-[#0F172A]">
                <span className="text-xs text-slate-500 dark:text-slate-400">Escrow status</span>
                <p className="mt-1 font-bold text-black dark:text-white">{statusLabels[selectedOrder.status]}</p>
              </div>
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <span className="text-slate-500 dark:text-slate-400">Buyer account ID</span>
                <p className="break-all font-medium text-black dark:text-white">{selectedOrder.buyerId}</p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Proforma reference</span>
                <p className="break-all font-medium text-black dark:text-white">{selectedOrder.proformaId}</p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Payment method</span>
                <p className="font-medium text-black dark:text-white">{selectedOrder.paymentRail || "Not specified"}</p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Backend escrow status</span>
                <p className="font-medium text-black dark:text-white">{selectedOrder.escrowStatus}</p>
              </div>
            </div>

            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              Product line items and invoice details are not currently included in the seller orders API response. This view displays only information returned by the backend. No invoice or dispatch action has been submitted.
            </p>

            <div className="flex justify-end border-t border-gray-200 pt-4 dark:border-slate-700">
              <button
                type="button"
                onClick={closeInvoice}
                className="rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
`;

s = s.slice(0, modalStart) + newModal + s.slice(pageEnd);

fs.writeFileSync(path, s, "utf8");
console.log("Seller dashboard API integration patch applied.");
