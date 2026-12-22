
"use client";

import { useCallback, useEffect, useState, type FormEvent, type ChangeEvent } from "react";
import { useTheme } from "@teispace/next-themes";
import {
  TransporterHeader,
  type TransporterSection,
} from "@/components/transporter/TransporterHeader";
import { apiRequest } from "@/src/lib/api";
import OrderMessageButton from "@/components/messages/OrderMessageButton";
import {
  Plus,
  Truck,
  RefreshCw,
  Edit,
  Send,
  Globe,
  Power,
  X,
  MapPin,
  Package,
  Phone,
  CalendarDays,
  CheckCircle2,
  XCircle,
  Clock,
  FileText,
  Printer,
  UploadCloud,
  Sun,
  Moon,
} from "lucide-react";

type TransportService = {
  id: string;
  title: string;
  vehicle_type: string;
  capacity_tons: number;
  origin_region: string;
  destination_region: string;
  corridor_label: string;
  estimated_transit: string;
  rate_tzs: number;
  image_url?: string | null;
  description?: string;
  status: string;
  rejection_reason?: string | null;
  is_available: boolean;
};

type CargoItem = {
  product_name: string;
  sku: string;
  unit: string;
  quantity: number;
};

type TransportRequest = {
  order_id: string;
  order_code: string;
  created_at: string;
  delivery_site: string | null;
  transport_status: string;
  customer_name: string;
  customer_phone?: string | null;
  transport_service_title: string | null;
  vehicle_type: string | null;
  origin_region: string | null;
  destination_region: string | null;
  corridor_label: string | null;
  estimated_transit: string | null;
  cargo_items: CargoItem[];
};

type TransportInvoice = {
  id: string;
  invoice_number: string;
  order_id: string;
  transporter_id: string;
  buyer_id: string;
  transport_service_id: string;
  service_title: string;
  corridor_label: string;
  transport_charge_tzs: number;
  platform_fee_basis_points: number;
  platform_fee_tzs: number;
  transporter_net_earnings_tzs: number;
  total_payable_tzs: number;
  status: string;
  issued_at: string;
  cancelled_at: string | null;
};

type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T;
};

type ListingForm = {
  title: string;
  vehicle_type: string;
  capacity_tons: string;
  origin_region: string;
  destination_region: string;
  corridor_label: string;
  estimated_transit: string;
  rate_tzs: string;
  image_url: string;
  description: string;
};


const TRANSPORT_API_ORIGIN = (
  process.env.NEXT_PUBLIC_API_URL || ""
).replace(/\/api\/v1\/?$/, "");

function resolveTransportImage(url?: string | null) {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;

  return `${TRANSPORT_API_ORIGIN}${url.startsWith("/") ? "" : "/"}${url}`;
}
const emptyForm: ListingForm = {
  title: "",
  vehicle_type: "",
  capacity_tons: "",
  origin_region: "",
  destination_region: "",
  corridor_label: "",
  estimated_transit: "",
  rate_tzs: "",
  image_url: "",
  description: "",
};

const statuses: Record<string, string> = {
  draft: "Draft",
  pending_approval: "Pending approval",
  approved: "Approved",
  rejected: "Rejected",
  published: "Published",
};

const statusColors: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700",
  pending_approval: "bg-amber-100 text-amber-800",
  approved: "bg-blue-100 text-blue-800",
  rejected: "bg-red-100 text-red-700",
  published: "bg-emerald-100 text-emerald-800",
};

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString();
}

export default function TransporterServicesPage() {
  const { resolvedTheme, setTheme } = useTheme();

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && resolvedTheme === "dark";

  const [activeSection, setActiveSection] =
    useState<TransporterSection>("requests");

  const [services, setServices] = useState<TransportService[]>([]);
  const [requests, setRequests] = useState<TransportRequest[]>([]);
  const [acceptedRequests, setAcceptedRequests] = useState<TransportRequest[]>([]);
  const [invoices, setInvoices] = useState<TransportInvoice[]>([]);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);

  const [invoiceLoading, setInvoiceLoading] = useState(true);
  const [generatingInvoiceId, setGeneratingInvoiceId] = useState<string | null>(null);
  const [invoiceError, setInvoiceError] = useState("");

  const [loading, setLoading] = useState(true);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [acceptedLoading, setAcceptedLoading] = useState(true);

  const [saving, setSaving] = useState(false);
  const [decidingId, setDecidingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ListingForm>(emptyForm);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [requestError, setRequestError] = useState("");

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await apiRequest<ApiResponse<TransportService[]>>(
        "/transport-services/my-services"
      );

      setServices(response.data ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load transport services."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadRequests = useCallback(async () => {
    setRequestsLoading(true);
    setRequestError("");

    try {
      const response = await apiRequest<ApiResponse<TransportRequest[]>>(
        "/orders/transporter/requests"
      );

      setRequests(response.data ?? []);
    } catch (err) {
      setRequestError(
        err instanceof Error
          ? err.message
          : "Could not load incoming transport requests."
      );
    } finally {
      setRequestsLoading(false);
    }
  }, []);

  const loadAcceptedRequests = useCallback(async () => {
    setAcceptedLoading(true);

    try {
      const response = await apiRequest<ApiResponse<TransportRequest[]>>(
        "/orders/transporter/accepted"
      );

      setAcceptedRequests(response.data ?? []);
    } catch (err) {
      setRequestError(
        err instanceof Error
          ? err.message
          : "Could not load accepted assignments."
      );
    } finally {
      setAcceptedLoading(false);
    }
  }, []);

  const loadInvoices = useCallback(async () => {
    setInvoiceLoading(true);
    setInvoiceError("");

    try {
      const response = await apiRequest<ApiResponse<TransportInvoice[]>>(
        "/transport-invoices"
      );

      setInvoices(response.data ?? []);
    } catch (err) {
      setInvoiceError(
        err instanceof Error ? err.message : "Could not load transport invoices."
      );
    } finally {
      setInvoiceLoading(false);
    }
  }, []);

  const refreshWorkspace = useCallback(async () => {
    await Promise.all([
      loadServices(),
      loadRequests(),
      loadAcceptedRequests(),
      loadInvoices(),
    ]);
  }, [loadServices, loadRequests, loadAcceptedRequests, loadInvoices]);

  useEffect(() => {
    void refreshWorkspace();
  }, [refreshWorkspace]);

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setSelectedImage(null);
    setImagePreview("");
    setFormOpen(true);
    setError("");
  }

  function openEdit(service: TransportService) {
    setEditingId(service.id);
    setForm({
      title: service.title,
      vehicle_type: service.vehicle_type,
      capacity_tons: String(service.capacity_tons),
      origin_region: service.origin_region,
      destination_region: service.destination_region,
      corridor_label: service.corridor_label,
      estimated_transit: service.estimated_transit,
      rate_tzs: String(service.rate_tzs),
      image_url: service.image_url ?? "",
      description: service.description ?? "",
    });
    setSelectedImage(null);
    setImagePreview(resolveTransportImage(service.image_url));
    setFormOpen(true);
    setError("");
  }

  function changeField(field: keyof ListingForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }


  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setError("Choose a JPG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("The image must not exceed 5 MB.");
      event.target.value = "";
      return;
    }

    setError("");
    setSelectedImage(file);

    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(String(reader.result || ""));
    };
    reader.readAsDataURL(file);
  }
  async function saveListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) return;

    const submitter = (event.nativeEvent as SubmitEvent)
      .submitter as HTMLButtonElement | null;
    const shouldSubmitForApproval = submitter?.dataset.action === "submit";

    setSaving(true);
    setError("");
    setNotice("");

    try {
      let imageUrl = form.image_url.trim() || null;

      if (selectedImage) {
        const uploadData = new FormData();
        uploadData.append("image", selectedImage);

        const uploadResponse = await apiRequest<
          ApiResponse<{ image_url: string }>
        >("/transport-services/upload-image", {
          method: "POST",
          body: uploadData,
        });

        imageUrl = uploadResponse.data.image_url;
      }

      const payload = {
        title: form.title.trim(),
        vehicle_type: form.vehicle_type.trim(),
        capacity_tons: Number(form.capacity_tons),
        origin_region: form.origin_region.trim(),
        destination_region: form.destination_region.trim(),
        corridor_label: form.corridor_label.trim(),
        estimated_transit: form.estimated_transit.trim(),
        rate_tzs: Number(form.rate_tzs),
        image_url: imageUrl,
        description: form.description.trim(),
      };

      if (editingId) {
        await apiRequest(`/transport-services/id/${editingId}`, {
          method: "PUT",
          body: payload,
        });

        setNotice("Transport listing updated successfully.");
      } else {
        const createResponse = await apiRequest<ApiResponse<TransportService>>(
          "/transport-services",
          {
            method: "POST",
            body: payload,
          }
        );

        if (shouldSubmitForApproval) {
          await apiRequest(
            `/transport-services/id/${createResponse.data.id}/submit`,
            { method: "PATCH" }
          );

          setNotice("Transport listing submitted for admin approval.");
        } else {
          setNotice("Draft listing created successfully.");
        }
      }

      setFormOpen(false);
      setEditingId(null);
      setForm(emptyForm);
      setSelectedImage(null);
      setImagePreview("");

      await loadServices();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save listing.");
    } finally {
      setSaving(false);
    }
  }
  async function performAction(
    id: string,
    action: string,
    body?: unknown
  ) {
    setError("");
    setNotice("");

    try {
      await apiRequest(`/transport-services/id/${id}/${action}`, {
        method: "PATCH",
        body,
      });

      setNotice("Transport listing updated successfully.");
      await loadServices();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    }
  }

  async function decideRequest(
    orderId: string,
    decision: "accepted" | "rejected"
  ) {
    if (decision === "rejected" && !rejectionReason.trim()) {
      setRequestError("Please provide a reason before rejecting this request.");
      return;
    }

    setDecidingId(orderId);
    setRequestError("");
    setNotice("");

    try {
      await apiRequest(`/orders/id/${orderId}/transport-decision`, {
        method: "PATCH",
        body:
          decision === "accepted"
            ? { decision: "accepted" }
            : {
                decision: "rejected",
                rejection_reason: rejectionReason.trim(),
              },
      });

      setNotice(
        decision === "accepted"
          ? "Transport request accepted."
          : "Transport request rejected."
      );

      setRejectingId(null);
      setRejectionReason("");

      await Promise.all([loadRequests(), loadAcceptedRequests()]);
    } catch (err) {
      setRequestError(
        err instanceof Error ? err.message : "Could not process this request."
      );
    } finally {
      setDecidingId(null);
    }
  }

  const count = (status: string) =>
    services.filter((service) => service.status === status).length;

  const fields: {
    name: keyof ListingForm;
    label: string;
    placeholder: string;
    numeric?: boolean;
    optional?: boolean;
  }[] = [
    { name: "title", label: "Service title", placeholder: "Dar to Dodoma Cargo" },
    { name: "vehicle_type", label: "Vehicle type", placeholder: "Flatbed truck" },
    { name: "capacity_tons", label: "Capacity (tons)", placeholder: "30", numeric: true },
    { name: "origin_region", label: "Origin region", placeholder: "Dar es Salaam" },
    { name: "destination_region", label: "Destination region", placeholder: "Dodoma" },
    { name: "corridor_label", label: "Route / corridor", placeholder: "Dar - Dodoma" },
    { name: "estimated_transit", label: "Estimated transit", placeholder: "8 hours" },
    { name: "rate_tzs", label: "Rate (TZS)", placeholder: "500000", numeric: true },
  ];

  async function generateTransportInvoice(orderId: string) {
    const existingInvoice = invoices.find(
      (invoice) => invoice.order_id === orderId
    );

    if (existingInvoice) {
      setSelectedInvoiceId(existingInvoice.id);
      setActiveSection("invoices");
      return;
    }

    setGeneratingInvoiceId(orderId);
    setInvoiceError("");
    setNotice("");

    try {
      const response = await apiRequest<ApiResponse<TransportInvoice>>(
        `/transport-invoices/orders/${orderId}`,
        { method: "POST" }
      );

      const createdInvoice = response.data;

      if (!createdInvoice?.id) {
        throw new Error("The server did not return the generated invoice.");
      }

      setInvoices((current) => {
        const alreadyExists = current.some(
          (invoice) => invoice.id === createdInvoice.id
        );

        return alreadyExists
          ? current
          : [createdInvoice, ...current];
      });

      setSelectedInvoiceId(createdInvoice.id);
      setNotice(`Invoice ${createdInvoice.invoice_number} generated successfully.`);
      setActiveSection("invoices");

      await loadInvoices();
    } catch (err) {
      setInvoiceError(
        err instanceof Error
          ? err.message
          : "Could not generate the transport invoice."
      );
    } finally {
      setGeneratingInvoiceId(null);
    }
  }

  function formatTZS(amount: number) {
    return `TZS ${Number(amount).toLocaleString("en-TZ")}`;
  }

  return (
    <main
      className={`transporter-workspace relative min-h-screen transition-colors duration-200 ${
        isDark
          ? "dark bg-[#0B1120] text-slate-100"
          : "bg-[#F8FAFC] font-poppins text-[#0F172A] antialiased bg-gradient-to-br from-ambient-yellow/20 via-ambient-blue/15 to-ambient-pink/20"
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-20 w-96 h-96 scale-150 rounded-full bg-gradient-to-br from-ambient-yellow/45 via-ambient-pink/25 to-transparent blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 right-0 w-96 h-96 scale-150 rounded-full bg-gradient-to-bl from-ambient-blue/45 via-ambient-pink/30 to-transparent blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/3 w-96 h-96 scale-150 rounded-full bg-gradient-to-tr from-ambient-pink/30 via-ambient-blue/30 to-ambient-yellow/25 blur-3xl"
      />

      <TransporterHeader
        activeSection={activeSection}
        pendingCount={requests.length}
        onSectionChange={setActiveSection}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
           
            <h1 className="text-3xl font-bold">
              {activeSection === "requests"
                ? "Incoming transport requests"
                : activeSection === "accepted"
                  ? "Accepted assignments"
                  : activeSection === "invoices"
                    ? "Transport invoices"
                    : "My transport services"}
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              {activeSection === "requests"
                ? "Review customer and business requests assigned to your transport service."
                : activeSection === "accepted"
                  ? "Manage transport requests you have accepted."
                  : activeSection === "invoices"
                    ? "Generate, review and print invoices for accepted transport assignments."
                    : "Create listings, manage approvals and control availability."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              disabled={!mounted}
              aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
              className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-semibold transition-colors ${
                isDark
                  ? "border-slate-700 bg-slate-800 text-yellow-300 hover:bg-slate-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              {isDark ? <Sun size={17} /> : <Moon size={17} />}
              {isDark ? "Light mode" : "Dark mode"}
            </button>

            <button
              onClick={() => void refreshWorkspace()}
              className="flex items-center gap-2 rounded-lg border bg-white px-4 py-3 text-sm font-semibold hover:bg-slate-50"
            >
              <RefreshCw size={16} /> Refresh
            </button>

            {activeSection === "listings" && (
              <button
                onClick={openCreate}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Plus size={18} /> Create listing
              </button>
            )}
          </div>
        </div>

        {notice && (
          <div className="mb-5 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
            {notice}
          </div>
        )}

        {requestError && activeSection !== "listings" && (
          <div className="mb-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
            {requestError}
          </div>
        )}

        {error && activeSection === "listings" && (
          <div className="mb-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {activeSection === "requests" && (
          <section>
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-bold">New incoming requests</h2>
              <span className="rounded-full bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-700">
                {requests.length} pending
              </span>
            </div>

            {requestsLoading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
                Loading incoming requests...
              </div>
            ) : requests.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-800 dark:bg-[#111827]">
                <BellIcon />
                <h3 className="mt-4 text-lg font-bold">No incoming requests</h3>
                <p className="mt-2 text-sm text-slate-500">
                  New requests assigned to your transport services will appear here.
                </p>
              </div>
            ) : (
              <div className="grid gap-5 lg:grid-cols-2">
                {requests.map((request) => (
                  <article
                    key={request.order_id}
                    className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#111827]"
                  >
                    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                          Transport request
                        </p>
                        <h3 className="mt-1 text-lg font-bold">
                          {request.order_code}
                        </h3>
                        <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                          <CalendarDays size={14} />
                          {formatDate(request.created_at)}
                        </p>
                      </div>

                      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                        Pending decision
                      </span>
                    </div>

                    <div className="mb-4 rounded-lg bg-[#F8FAFC] p-4 dark:bg-slate-800/70">
                      <p className="text-xs font-semibold uppercase text-slate-500">
                        Customer
                      </p>
                      <p className="mt-1 font-semibold">
                        {request.customer_name}
                      </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-xs text-slate-500">Assigned service</p>
                        <p className="mt-1 font-semibold">
                          {request.transport_service_title || "Transport service"}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">Vehicle type</p>
                        <p className="mt-1 font-semibold">
                          {request.vehicle_type || "Not specified"}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">Origin region</p>
                        <p className="mt-1 font-semibold">
                          {request.origin_region || "Not specified"}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">Destination region</p>
                        <p className="mt-1 font-semibold">
                          {request.destination_region || "Not specified"}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">Route / corridor</p>
                        <p className="mt-1 font-semibold">
                          {request.corridor_label || "Not specified"}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">Estimated transit</p>
                        <p className="mt-1 font-semibold">
                          {request.estimated_transit || "Not specified"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 rounded-lg border p-4">
                      <div className="mb-2 flex items-center gap-2">
                        <MapPin size={16} className="text-blue-600" />
                        <p className="text-sm font-semibold">Delivery site</p>
                      </div>
                      <p className="text-sm text-slate-700">
                        {request.delivery_site || "No delivery site provided"}
                      </p>
                    </div>

                    <div className="mt-5">
                      <div className="mb-3 flex items-center gap-2">
                        <Package size={17} className="text-blue-600" />
                        <h4 className="font-semibold">Cargo items</h4>
                      </div>

                      {request.cargo_items?.length ? (
                        <div className="overflow-x-auto rounded-lg border">
                          <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 text-xs text-slate-500">
                              <tr>
                                <th className="px-3 py-2">Product</th>
                                <th className="px-3 py-2">SKU</th>
                                <th className="px-3 py-2">Quantity</th>
                              </tr>
                            </thead>
                            <tbody>
                              {request.cargo_items.map((item, index) => (
                                <tr key={`${item.sku}-${index}`} className="border-t">
                                  <td className="px-3 py-3 font-medium">
                                    {item.product_name}
                                  </td>
                                  <td className="px-3 py-3 text-slate-500">
                                    {item.sku || "-"}
                                  </td>
                                  <td className="px-3 py-3">
                                    {item.quantity} {item.unit}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p className="rounded-lg bg-[#F8FAFC] p-3 text-sm dark:bg-slate-800/70 text-slate-500">
                          No cargo item details were returned.
                        </p>
                      )}
                    </div>

                    <div className="mt-5">
                      <OrderMessageButton
                        orderId={request.order_id}
                        participantRole="buyer"
                        label="Message buyer"
                      />
                    </div>

                    {rejectingId === request.order_id ? (
                      <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4">
                        <label className="block text-sm font-semibold text-red-800">
                          Reason for rejection
                        </label>
                        <textarea
                          rows={3}
                          value={rejectionReason}
                          onChange={(event) => setRejectionReason(event.target.value)}
                          placeholder="Explain why you cannot handle this request..."
                          className="mt-2 w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-sm outline-none focus:border-red-400"
                        />
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={decidingId === request.order_id}
                            onClick={() =>
                              void decideRequest(request.order_id, "rejected")
                            }
                            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                          >
                            {decidingId === request.order_id
                              ? "Processing..."
                              : "Confirm rejection"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingId(null);
                              setRejectionReason("");
                              setRequestError("");
                            }}
                            className="rounded-lg border bg-white px-4 py-2 text-sm font-semibold"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-5 flex flex-wrap gap-3">
                        <button
                          type="button"
                          disabled={decidingId === request.order_id}
                          onClick={() =>
                            void decideRequest(request.order_id, "accepted")
                          }
                          className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <CheckCircle2 size={16} />
                          {decidingId === request.order_id
                            ? "Processing..."
                            : "Accept request"}
                        </button>

                        <button
                          type="button"
                          disabled={decidingId === request.order_id}
                          onClick={() => {
                            setRejectingId(request.order_id);
                            setRejectionReason("");
                            setRequestError("");
                          }}
                          className="flex items-center gap-2 rounded-lg border border-red-200 px-4 py-3 text-sm font-semibold text-red-700 hover:bg-red-50"
                        >
                          <XCircle size={16} /> Reject
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {activeSection === "accepted" && (
          <section>
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-bold">Accepted assignments</h2>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-700">
                {acceptedRequests.length} accepted
              </span>
            </div>

            {acceptedLoading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
                Loading accepted assignments...
              </div>
            ) : acceptedRequests.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-800 dark:bg-[#111827]">
                <CheckCircle2 className="mx-auto text-slate-400" size={40} />
                <h3 className="mt-4 text-lg font-bold">
                  No accepted assignments yet
                </h3>
                <p className="mt-2 text-sm text-slate-500">
                  Requests you accept will appear here.
                </p>
              </div>
            ) : (
              <div className="grid gap-5 lg:grid-cols-2">
                {acceptedRequests.map((request) => (
                  <article
                    key={request.order_id}
                    className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#111827]"
                  >
                    <div className="mb-5 flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase text-emerald-700">
                          Accepted assignment
                        </p>
                        <h3 className="mt-1 text-lg font-bold">
                          {request.order_code}
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                          {formatDate(request.created_at)}
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                        Accepted
                      </span>
                    </div>

                    <div className="rounded-lg bg-[#F8FAFC] p-4 dark:bg-slate-800/70">
                      <p className="text-xs font-semibold uppercase text-slate-500">
                        Customer
                      </p>
                      <p className="mt-1 font-semibold">
                        {request.customer_name}
                      </p>

                      {request.customer_phone && (
                        <a
                          href={`tel:${request.customer_phone}`}
                          className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:underline"
                        >
                          <Phone size={15} />
                          {request.customer_phone}
                        </a>
                      )}
                    </div>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-xs text-slate-500">Transport service</p>
                        <p className="mt-1 font-semibold">
                          {request.transport_service_title || "Transport service"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Vehicle type</p>
                        <p className="mt-1 font-semibold">
                          {request.vehicle_type || "Not specified"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Origin region</p>
                        <p className="mt-1 font-semibold">
                          {request.origin_region || "Not specified"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Destination region</p>
                        <p className="mt-1 font-semibold">
                          {request.destination_region || "Not specified"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Route / corridor</p>
                        <p className="mt-1 font-semibold">
                          {request.corridor_label || "Not specified"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Estimated transit</p>
                        <p className="mt-1 font-semibold">
                          {request.estimated_transit || "Not specified"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 rounded-lg border p-4">
                      <p className="text-sm font-semibold">Delivery site</p>
                      <p className="mt-1 text-sm text-slate-600">
                        {request.delivery_site || "No delivery site provided"}
                      </p>
                    </div>

                    <div className="mt-5">
                      <p className="mb-3 flex items-center gap-2 font-semibold">
                        <Package size={17} className="text-blue-600" />
                        Cargo items
                      </p>

                      {request.cargo_items?.length ? (
                        <ul className="space-y-2">
                          {request.cargo_items.map((item, index) => (
                            <li
                              key={`${item.sku}-${index}`}
                              className="flex justify-between gap-3 rounded-lg bg-[#F8FAFC] p-3 text-sm dark:bg-slate-800/70"
                            >
                              <span className="font-medium">
                                {item.product_name}
                              </span>
                              <span className="shrink-0 text-slate-600">
                                {item.quantity} {item.unit}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-slate-500">
                          No cargo item details were returned.
                        </p>
                      )}
                    </div>

                    <div className="mt-5">
                      <OrderMessageButton
                        orderId={request.order_id}
                        participantRole="buyer"
                        label="Message buyer"
                      />
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
                        <Clock size={16} />
                        This assignment has been accepted.
                      </div>

                      {(() => {
                        const existingInvoice = invoices.find(
                          (invoice) => invoice.order_id === request.order_id
                        );

                        return existingInvoice ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedInvoiceId(existingInvoice.id);
                              setActiveSection("invoices");
                            }}
                            className="flex items-center gap-2 rounded-lg border border-blue-200 bg-white px-4 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-50"
                          >
                            <FileText size={16} />
                            View invoice
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={generatingInvoiceId === request.order_id}
                            onClick={() =>
                              void generateTransportInvoice(request.order_id)
                            }
                            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                          >
                            <FileText size={16} />
                            {generatingInvoiceId === request.order_id
                              ? "Generating..."
                              : "Generate invoice"}
                          </button>
                        );
                      })()}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {activeSection === "invoices" && (
          <section className="print:mx-0">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
              <div>
                <h2 className="text-xl font-bold">Transport invoices</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Invoices issued for your accepted transport assignments.
                </p>
              </div>

              <button
                type="button"
                onClick={() => void loadInvoices()}
                disabled={invoiceLoading}
                className="flex items-center gap-2 rounded-lg border bg-white px-4 py-3 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw size={16} />
                Refresh invoices
              </button>
            </div>

            {invoiceError && (
              <div className="mb-5 rounded-lg bg-red-50 p-4 text-sm text-red-700 print:hidden">
                {invoiceError}
              </div>
            )}

            {invoiceLoading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500 shadow-sm dark:border-slate-800 dark:bg-[#111827] print:hidden">
                Loading your invoices...
              </div>
            ) : invoices.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-800 dark:bg-[#111827] print:hidden">
                <FileText className="mx-auto text-slate-400" size={40} />
                <h3 className="mt-4 text-lg font-bold">No transport invoices yet</h3>
                <p className="mt-2 text-sm text-slate-500">
                  Generate an invoice from one of your accepted assignments.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveSection("accepted")}
                  className="mt-5 rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
                >
                  View accepted assignments
                </button>
              </div>
            ) : (
              <>
                <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 print:hidden">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
                    <p className="text-sm text-slate-500">Issued invoices</p>
                    <p className="mt-2 text-2xl font-bold">{invoices.length}</p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
                    <p className="text-sm text-slate-500">Total transport charges</p>
                    <p className="mt-2 text-xl font-bold">
                      {formatTZS(
                        invoices.reduce(
                          (total, invoice) => total + Number(invoice.transport_charge_tzs),
                          0
                        )
                      )}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
                    <p className="text-sm text-slate-500">Net transporter earnings</p>
                    <p className="mt-2 text-xl font-bold text-emerald-700">
                      {formatTZS(
                        invoices.reduce(
                          (total, invoice) => total + Number(invoice.transporter_net_earnings_tzs),
                          0
                        )
                      )}
                    </p>
                  </div>
                </div>

                <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr] print:block">
                  <div className="space-y-3 print:hidden">
                    <h3 className="font-bold">Issued invoices</h3>

                    {invoices.map((invoice) => (
                      <button
                        type="button"
                        key={invoice.id}
                        onClick={() => setSelectedInvoiceId(invoice.id)}
                        className={`w-full rounded-xl border p-4 text-left transition ${
                          selectedInvoiceId === invoice.id
                            ? "border-blue-500 bg-blue-50"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-bold">{invoice.invoice_number}</p>
                            <p className="mt-1 text-sm text-slate-500">
                              {invoice.service_title}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {formatDate(invoice.issued_at)}
                            </p>
                          </div>
                          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                            {invoice.status}
                          </span>
                        </div>
                        <p className="mt-3 text-sm font-semibold">
                          Net: {formatTZS(invoice.transporter_net_earnings_tzs)}
                        </p>
                      </button>
                    ))}
                  </div>

                  {(() => {
                    const selectedInvoice =
                      invoices.find((invoice) => invoice.id === selectedInvoiceId) ??
                      invoices[0];

                    if (!selectedInvoice) {
                      return (
                        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500 shadow-sm dark:border-slate-800 dark:bg-[#111827] print:hidden">
                          Select an invoice to view its details.
                        </div>
                      );
                    }

                    const feePercentage =
                      selectedInvoice.platform_fee_basis_points / 100;

                    return (
                      <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#111827] print:border-0 print:p-0 print:shadow-none">
                        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
                          <div>
                            <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">
                              Makutanoni
                            </p>
                            <h3 className="mt-2 text-2xl font-bold">
                              Transport invoice
                            </h3>
                            <p className="mt-2 text-sm text-slate-500">
                              {selectedInvoice.invoice_number}
                            </p>
                          </div>

                          <div className="text-right">
                            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold uppercase text-emerald-800">
                              {selectedInvoice.status}
                            </span>
                            <p className="mt-3 text-sm text-slate-500">
                              Issued {formatDate(selectedInvoice.issued_at)}
                            </p>
                          </div>
                        </div>

                        <div className="mb-6 grid gap-4 rounded-lg bg-[#F8FAFC] p-4 dark:bg-slate-800/70 sm:grid-cols-2">
                          <div>
                            <p className="text-xs font-semibold uppercase text-slate-500">
                              Transport service
                            </p>
                            <p className="mt-1 font-semibold">
                              {selectedInvoice.service_title}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs font-semibold uppercase text-slate-500">
                              Route / corridor
                            </p>
                            <p className="mt-1 font-semibold">
                              {selectedInvoice.corridor_label}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs font-semibold uppercase text-slate-500">
                              Order reference
                            </p>
                            <p className="mt-1 break-all font-semibold">
                              {selectedInvoice.order_id}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs font-semibold uppercase text-slate-500">
                              Invoice reference
                            </p>
                            <p className="mt-1 font-semibold">
                              {selectedInvoice.invoice_number}
                            </p>
                          </div>
                        </div>

                        <h4 className="mb-3 font-bold">Financial breakdown</h4>

                        <div className="overflow-hidden rounded-lg border">
                          <div className="flex justify-between gap-4 border-b p-4 text-sm">
                            <span className="text-slate-600">
                              Original transport charge
                            </span>
                            <strong>
                              {formatTZS(selectedInvoice.transport_charge_tzs)}
                            </strong>
                          </div>
                          <div className="flex justify-between gap-4 border-b p-4 text-sm">
                            <span className="text-slate-600">
                              Platform fee ({feePercentage.toFixed(2)}%)
                            </span>
                            <strong className="text-red-600">
                              - {formatTZS(selectedInvoice.platform_fee_tzs)}
                            </strong>
                          </div>
                          <div className="flex justify-between gap-4 bg-emerald-50 p-4">
                            <strong>Transporter net earnings</strong>
                            <strong className="text-lg text-emerald-700">
                              {formatTZS(selectedInvoice.transporter_net_earnings_tzs)}
                            </strong>
                          </div>
                        </div>

                        <div className="mt-5 rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900">
                          The platform fee is deducted from the original transport
                          charge. It does not increase the customer's order total.
                          The total payable shown in this invoice is the original
                          transport charge of{" "}
                          <strong>
                            {formatTZS(selectedInvoice.total_payable_tzs)}
                          </strong>
                          , not an additional payment.
                        </div>

                        <div className="mt-6 flex flex-wrap justify-end gap-3 print:hidden">
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
                          >
                            <Printer size={16} />
                            Print invoice
                          </button>
                        </div>

                        <p className="mt-8 border-t pt-4 text-center text-xs text-slate-400">
                          Generated by Makutanoni. This document records the
                          transport charge and platform fee allocation.
                        </p>
                      </article>
                    );
                  })()}
                </div>
              </>
            )}
          </section>
        )}

        {activeSection === "listings" && (
          <>
            <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-5">
              {[
                ["All listings", services.length],
                ["Drafts", count("draft")],
                ["Pending review", count("pending_approval")],
                ["Approved", count("approved")],
                ["Published", count("published")],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
                  <p className="text-sm text-slate-500">{label}</p>
                  <p className="mt-2 text-3xl font-bold">{value}</p>
                </div>
              ))}
            </div>

            {formOpen && (
              <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
                <div className="mb-6 flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold">
                      {editingId ? "Edit listing" : "Create transport listing"}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      New listings are saved as drafts.
                    </p>
                  </div>
                  <button
                    onClick={() => setFormOpen(false)}
                    aria-label="Close form"
                  >
                    <X />
                  </button>
                </div>

                <form onSubmit={saveListing} className="grid gap-5 md:grid-cols-2">
                  {fields.map((field) => (
                    <label key={field.name} className="block">
                      <span className="mb-2 block text-sm font-semibold">
                        {field.label}
                      </span>
                      <input
                        required={!field.optional}
                        type={field.numeric ? "number" : "text"}
                        min={field.numeric ? 1 : undefined}
                        value={form[field.name]}
                        onChange={(event) =>
                          changeField(field.name, event.target.value)
                        }
                        placeholder={field.placeholder}
                        className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                      />
                    </label>
                  ))}

                  <div className="md:col-span-2">
                    <span className="mb-2 block text-sm font-semibold">
                      Vehicle image
                    </span>

                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      {imagePreview && (
                        <img
                          src={imagePreview}
                          alt="Vehicle preview"
                          className="h-32 w-48 rounded-xl border object-cover"
                        />
                      )}

                      <div>
                        <label
                          htmlFor="transport-image-upload"
                          className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-blue-600 px-5 py-3 font-semibold text-blue-600 transition hover:bg-blue-50"
                        >
                          <UploadCloud size={20} />
                          {selectedImage ? "Change image" : "Upload vehicle image"}
                        </label>

                        <input
                          id="transport-image-upload"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleImageChange}
                          className="hidden"
                        />

                        <p className="mt-2 text-xs text-slate-500">
                          JPG, PNG or WebP. Maximum size: 5 MB.
                        </p>

                        {selectedImage && (
                          <p className="mt-1 text-sm text-green-600">
                            {selectedImage.name}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                  <label className="block md:col-span-2">
                    <span className="mb-2 block text-sm font-semibold">
                      Description
                    </span>
                    <textarea
                      rows={4}
                      value={form.description}
                      onChange={(event) =>
                        changeField("description", event.target.value)
                      }
                      placeholder="Describe your transport service..."
                      className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                    />
                  </label>

                  <div className="flex flex-wrap gap-3 md:col-span-2">
                    <button
                      disabled={saving}
                      type="submit"
                      data-action="draft"
                      className="rounded-lg bg-slate-700 px-6 py-3 font-semibold text-white disabled:opacity-50"
                    >
                      {saving ? "Saving..." : editingId ? "Save changes" : "Save draft"}
                    </button>

                    {!editingId && (
                      <button
                        disabled={saving}
                        type="submit"
                        data-action="submit"
                        className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white disabled:opacity-50"
                      >
                        {saving ? "Submitting..." : "Save & submit for approval"}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setFormOpen(false)}
                      className="rounded-lg border px-6 py-3 font-semibold"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </section>
            )}

            <section>
              <h2 className="mb-5 text-xl font-bold">Your listings</h2>

              {loading ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
                  Loading transport services...
                </div>
              ) : services.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-800 dark:bg-[#111827]">
                  <Truck className="mx-auto mb-4 text-slate-400" size={40} />
                  <h3 className="text-lg font-bold">
                    No transport listings yet
                  </h3>
                  <p className="mt-2 text-sm text-slate-500">
                    Create your first transport service.
                  </p>
                  <button
                    onClick={openCreate}
                    className="mt-5 rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white"
                  >
                    Create your first listing
                  </button>
                </div>
              ) : (
                <div className="grid gap-5 lg:grid-cols-2">
                  {services.map((service) => (
                    <article
                      key={service.id}
                      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#111827]"
                    >
                      <div className="mb-4 flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
                            <Truck size={23} />
                          </div>
                          <div>
                            <h3 className="font-bold">{service.title}</h3>
                            <p className="text-sm text-slate-500">
                              {service.vehicle_type}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            statusColors[service.status] ?? statusColors.draft
                          }`}
                        >
                          {statuses[service.status] ?? service.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-4 rounded-lg bg-[#F8FAFC] p-4 text-sm dark:bg-slate-800/70">
                        <div>
                          <p className="text-slate-500">Route</p>
                          <p className="mt-1 font-semibold">
                            {service.origin_region} Ã¢â€ â€™ {service.destination_region}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">Capacity</p>
                          <p className="mt-1 font-semibold">
                            {service.capacity_tons} tons
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">Transit</p>
                          <p className="mt-1 font-semibold">
                            {service.estimated_transit}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">Rate</p>
                          <p className="mt-1 font-semibold">
                            TZS {Number(service.rate_tzs).toLocaleString()}
                          </p>
                        </div>
                      </div>

                      {service.status === "rejected" &&
                        service.rejection_reason && (
                          <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                            <strong>Administrator feedback:</strong>{" "}
                            {service.rejection_reason}
                          </div>
                        )}

                      {service.status === "pending_approval" && (
                        <p className="mt-4 text-sm text-amber-700">
                          Waiting for administrator review.
                        </p>
                      )}

                      {service.status === "approved" && (
                        <p className="mt-4 text-sm text-blue-700">
                          Approved. Publish this listing to make it available to customers.
                        </p>
                      )}

                      <div className="mt-5 flex flex-wrap gap-2">
                        {(service.status === "draft" ||
                          service.status === "rejected") && (
                          <>
                            <button
                              onClick={() => openEdit(service)}
                              className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold"
                            >
                              <Edit size={15} /> Edit
                            </button>
                            <button
                              onClick={() =>
                                void performAction(service.id, "submit")
                              }
                              className="flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white"
                            >
                              <Send size={15} /> Submit for approval
                            </button>
                          </>
                        )}

                        {service.status === "approved" && (
                          <button
                            onClick={() =>
                              void performAction(service.id, "publish")
                            }
                            className="flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white"
                          >
                            <Globe size={15} /> Publish listing
                          </button>
                        )}

                        {service.status === "published" && (
                          <button
                            onClick={() =>
                              void performAction(
                                service.id,
                                "availability",
                                { available: !service.is_available }
                              )
                            }
                            className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold"
                          >
                            <Power size={15} />
                            {service.is_available
                              ? "Mark unavailable"
                              : "Mark available"}
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      <style jsx global>{`
.transporter-workspace.dark {
          color: #f1f5f9;
          background-color: #0b1120;
        }

        .transporter-workspace.dark .bg-white {
          background-color: #111827 !important;
        }

        .transporter-workspace.dark .bg-slate-50 {
          background-color: #1e293b !important;
        }

        .transporter-workspace.dark .bg-slate-100 {
          background-color: #334155 !important;
        }

        .transporter-workspace.dark .text-slate-900,
        .transporter-workspace.dark .text-slate-800,
        .transporter-workspace.dark .text-slate-700 {
          color: #f1f5f9 !important;
        }

        .transporter-workspace.dark .text-slate-600,
        .transporter-workspace.dark .text-slate-500 {
          color: #cbd5e1 !important;
        }

        .transporter-workspace.dark .border,
        .transporter-workspace.dark .border-slate-200,
        .transporter-workspace.dark .border-slate-300 {
          border-color: #334155 !important;
        }

        .transporter-workspace.dark input,
        .transporter-workspace.dark textarea {
          background-color: #0f172a;
          color: #f1f5f9;
          border-color: #475569;
        }

        .transporter-workspace.dark input::placeholder,
        .transporter-workspace.dark textarea::placeholder {
          color: #94a3b8;
        }

        .transporter-workspace.dark table thead {
          background-color: #1e293b;
          color: #cbd5e1;
        }

        .transporter-workspace.dark table tbody tr {
          border-color: #334155;
        }

        .transporter-workspace.dark .hover\\:bg-slate-50:hover {
          background-color: #334155 !important;
        }

        .transporter-workspace.dark .hover\\:bg-slate-100:hover {
          background-color: #334155 !important;
        }
      `}</style>
    </main>
  );
}

function BellIcon() {
  return (
    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
      <Clock size={25} />
    </div>
  );
}





