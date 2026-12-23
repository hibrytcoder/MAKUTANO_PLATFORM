
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTheme } from "@teispace/next-themes";
import { MarketplaceHeader } from "@/components/layout/MarketplaceHeader";
import { apiRequest } from "@/src/lib/api";
import OrderMessageButton from "@/components/messages/OrderMessageButton";
import {
  LayoutDashboard,
  ReceiptText,
  Wallet,
  Package,
  MessageSquare,
  FileText,
  Settings,
    BellRing,
  BadgeCheck,
  MapPin,
  Truck,
  CircleCheck,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  X,
  ImagePlus,
  Save,
  Loader2,
} from "lucide-react";


type OrderStatus =
  | "new"
  | "accepted"
  | "awaiting_payment"
  | "rejected"
  | "processing"
  | "pending"
  | "completed"
  | "disputed"
  | "refunded"
  | "cancelled";

type Order = {
  id: string;
  orderCode: string;
  buyer: string;
  productNames: string;
  description: string;
  amount: number;
  time: string;
  status: OrderStatus;
  supplierOrderStatus: string;
  proformaId: string;
  buyerId: string;
  paymentRail: string;
  escrowStatus: string;
  transporterId: string | null;
};

type OrderApi = {
  id: string;
  order_code: string;
  proforma_id: string | null;
  buyer_id: string;
  transporter_id: string | null;
  buyer_name: string;
  product_names: string;
  payment_rail: string | null;
  status: string;
  escrow_status: string;
  gross_amount_tzs: number;
  created_at: string;
};

type ProformaInvoiceApi = {
  id: string;
  invoice_number: string;
  buyer_id: string;
  transporter_id: string | null;
  seller_id: string;
  delivery_site: string;
  material_subtotal_tzs: number;
  transport_fee_tzs: number;
  platform_fee_tzs: number;
  total_payable_tzs: number;
  status: string;
  issued_at: string;
};

type ProformaLineItemApi = {
  id: string;
  description: string;
  quantity: number;
  unit_price_tzs: number;
  line_total_tzs: number;
};
type OrderDeliveryApi = {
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

type DeliveryFormState = {
  delivery_method: string;
  driver_name: string;
  driver_phone: string;
  vehicle_plate: string;
  tracking_reference: string;
  estimated_arrival: string;
  delivery_notes: string;
};

type SupplierApi = {
  id: string;
  company_name: string;
  depot_location: string;
  region: string;
  is_verified: boolean;
};

type ProductImageApi = {
  id: string;
  product_id: string;
  image_url: string;
  is_primary: boolean;
  sort_order: number;
};

type ProductApi = {
  id: string;
  supplier_id: string;
  sku: string;
  name: string;
  description: string | null;
  category: string;
  subcategory: string;
  unit: string;
  retail_price_tzs: number;
  b2b_price_tzs: number;
  b2b_moq: number;
  stock_count: number;
  depot_location: string;
  is_active: boolean;
  images?: ProductImageApi[];
};

type ProductFormApi = {
  sku: string;
  name: string;
  description: string;
  category: string;
  subcategory: string;
  unit: string;
  retail_price_tzs: string;
  b2b_price_tzs: string;
  b2b_moq: string;
  stock_count: string;
  depot_location: string;
};

type ApiEnvelope<T> = {
  success: boolean;
  message: string;
  data: T;
};

type NotificationApi = {
  id: string;
  order_id: string | null;
  type: string;
  title: string;
  body: string;
  read_at: string | null;
  created_at: string;
};

const statusLabels: Record<OrderStatus, string> = {
  new: "Awaiting Supplier Review",
  accepted: "Accepted",
  awaiting_payment: "Awaiting Payment",
  rejected: "Rejected",
  processing: "Payment Secured",
  pending: "Awaiting Proof of Delivery",
  completed: "Completed",
  disputed: "Disputed",
  refunded: "Refunded",
  cancelled: "Cancelled",
};

function isDeliveryEligibleStatus(status: string): boolean {
  return ["accepted", "awaiting_payment", "processing"].includes(status);
}
function mapOrderStatus(orderStatus: string, escrowStatus: string): OrderStatus {
  switch (escrowStatus) {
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
  }

  switch (orderStatus) {
    case "pending_supplier_review":
      return "new";
    case "accepted":
      return "accepted";
    case "awaiting_payment":
      return "awaiting_payment";
    case "rejected":
      return "rejected";
    case "processing":
      return "processing";
    case "completed":
      return "completed";
    case "cancelled":
      return "cancelled";
    default:
      return "accepted";
  }
}

function formatTZS(amount: number): string {
  return new Intl.NumberFormat("en-TZ", {
    style: "currency",
    currency: "TZS",
    maximumFractionDigits: 0,
  }).format(amount);
}

function MaterialIcon({
  children,
  className = "",
}: {
  children: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`material-symbols-outlined inline-block align-middle ${className}`}
    >
      {children}
    </span>
  );
}

export default function SellerDashboardPage() {
  const { theme, setTheme } = useTheme();

  const [mounted, setMounted] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [supplier, setSupplier] = useState<SupplierApi | null>(null);
  const [products, setProducts] = useState<ProductApi[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productError, setProductError] = useState("");
  const [productNotice, setProductNotice] = useState("");
  const [productActionLoading, setProductActionLoading] = useState("");
  const [editingProduct, setEditingProduct] = useState<ProductApi | null>(null);
  const [productForm, setProductForm] = useState<ProductFormApi | null>(null);
  const [newProductImages, setNewProductImages] = useState<File[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [activeSidebar, setActiveSidebar] = useState("overview");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [decisionLoading, setDecisionLoading] = useState("");
  const [invoiceLoading, setInvoiceLoading] = useState("");
  const [decisionError, setDecisionError] = useState("");
  const [invoiceDetailsLoading, setInvoiceDetailsLoading] = useState(false);
  const [sendInvoiceLoading, setSendInvoiceLoading] = useState(false);
  const [invoiceData, setInvoiceData] = useState<ProformaInvoiceApi | null>(null);
  const [invoiceItems, setInvoiceItems] = useState<ProformaLineItemApi[]>([]);
  const [orderDelivery, setOrderDelivery] = useState<OrderDeliveryApi | null>(null);
  const [deliveryForm, setDeliveryForm] = useState<DeliveryFormState>({
    delivery_method: "supplier_vehicle",
    driver_name: "",
    driver_phone: "",
    vehicle_plate: "",
    tracking_reference: "",
    estimated_arrival: "",
    delivery_notes: "",
  });
  const [deliveryLoading, setDeliveryLoading] = useState(false);
  const [deliverySaving, setDeliverySaving] = useState(false);
  const [deliveryDispatching, setDeliveryDispatching] = useState(false);
  const [deliveryError, setDeliveryError] = useState("");
  const [deliveryNotice, setDeliveryNotice] = useState("");
  const [notifications, setNotifications] = useState<NotificationApi[]>([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationLoading, setNotificationLoading] = useState(false);
  const [notificationError, setNotificationError] = useState("");


  useEffect(() => {
    setMounted(true);

    const params = new URLSearchParams(window.location.search);
    if (
      params.get("filter") === "new" ||
      params.get("filter") === "pending_supplier_review" ||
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
              buyer: item.buyer_name || "Name unavailable",
              productNames: item.product_names || "Product details unavailable",
              description: "Order reference: " + item.order_code,
              amount: Number(item.gross_amount_tzs || 0),
              time: item.created_at
                ? new Date(item.created_at).toLocaleString("en-TZ")
                : "Date unavailable",
              status: mapOrderStatus(item.status, item.escrow_status),
              supplierOrderStatus: item.status,
              proformaId: item.proforma_id || "",
              buyerId: item.buyer_id,
              transporterId: item.transporter_id || null,
              paymentRail: item.payment_rail || "",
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

  async function refreshNotifications() {
    setNotificationLoading(true);
    setNotificationError("");

    try {
      const [listResult, countResult] = await Promise.all([
        apiRequest<ApiEnvelope<NotificationApi[]>>("/notifications?limit=30"),
        apiRequest<ApiEnvelope<{ unread_count: number }>>("/notifications/unread-count"),
      ]);

      setNotifications(Array.isArray(listResult.data) ? listResult.data : []);
      setUnreadNotificationCount(
        Number(countResult.data?.unread_count || 0)
      );
    } catch (error) {
      setNotificationError(
        error instanceof Error ? error.message : "Could not load notifications."
      );
    } finally {
      setNotificationLoading(false);
    }
  }

  async function markAllNotificationsRead() {
    try {
      await apiRequest<ApiEnvelope<null>>("/notifications/read-all", {
        method: "PATCH",
      });

      const readAt = new Date().toISOString();
      setNotifications((current) =>
        current.map((item) => ({ ...item, read_at: item.read_at || readAt }))
      );
      setUnreadNotificationCount(0);
    } catch (error) {
      setNotificationError(
        error instanceof Error ? error.message : "Could not mark notifications as read."
      );
    }
  }

  async function openNotification(notification: NotificationApi) {
    if (!notification.read_at) {
      try {
        await apiRequest<ApiEnvelope<null>>(
          `/notifications/${notification.id}/read`,
          { method: "PATCH" }
        );

        setNotifications((current) =>
          current.map((item) =>
            item.id === notification.id
              ? { ...item, read_at: new Date().toISOString() }
              : item
          )
        );
        setUnreadNotificationCount((count) => Math.max(0, count - 1));
      } catch (error) {
        setNotificationError(
          error instanceof Error ? error.message : "Could not mark notification as read."
        );
      }
    }

    setNotificationsOpen(false);

    if (notification.order_id) {
      const relatedOrder = orders.find(
        (order) => order.id === notification.order_id
      );

      if (relatedOrder) {
        void openInvoice(relatedOrder);
        return;
      }

      setActiveFilter("all");
      window.location.hash = "external-orders";
    }
  }

  useEffect(() => {
    let active = true;

    const load = async () => {
      if (!active) return;
      await refreshNotifications();
    };

    void load();

    const interval = window.setInterval(() => {
      void load();
    }, 30000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  async function loadSupplierProducts(supplierId: string) {
    setProductsLoading(true);
    setProductError("");

    try {
      const response = await apiRequest<ApiEnvelope<ProductApi[]>>(
        `/products/supplier/${supplierId}`
      );

      setProducts(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      setProductError(
        error instanceof Error ? error.message : "Could not load your products."
      );
    } finally {
      setProductsLoading(false);
    }
  }

  useEffect(() => {
    if (supplier?.id) {
      loadSupplierProducts(supplier.id);
    }
  }, [supplier?.id]);

  const apiOrigin = (process.env.NEXT_PUBLIC_API_URL || "")
    .replace(/\/api\/v1\/?$/, "");

  function productImageUrl(url?: string | null) {
    if (!url) return "";
    if (/^https?:\/\//i.test(url)) return url;
    return `${apiOrigin}${url.startsWith("/") ? "" : "/"}${url}`;
  }

  function startProductEdit(product: ProductApi) {
    setEditingProduct(product);
    setProductForm({
      sku: product.sku || "",
      name: product.name || "",
      description: product.description || "",
      category: product.category || "",
      subcategory: product.subcategory || "",
      unit: product.unit || "",
      retail_price_tzs: String(product.retail_price_tzs ?? ""),
      b2b_price_tzs: String(product.b2b_price_tzs ?? ""),
      b2b_moq: String(product.b2b_moq ?? 1),
      stock_count: String(product.stock_count ?? 0),
      depot_location: product.depot_location || "",
    });
    setNewProductImages([]);
    setProductError("");
    setProductNotice("");
  }

  function closeProductEdit() {
    setEditingProduct(null);
    setProductForm(null);
    setNewProductImages([]);
  }

  async function saveProductChanges(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editingProduct || !productForm || productActionLoading) return;

    const payload = {
      sku: productForm.sku.trim(),
      name: productForm.name.trim(),
      description: productForm.description.trim() || null,
      category: productForm.category.trim(),
      subcategory: productForm.subcategory.trim(),
      unit: productForm.unit.trim(),
      retail_price_tzs: Number(productForm.retail_price_tzs),
      b2b_price_tzs: Number(productForm.b2b_price_tzs),
      b2b_moq: Number(productForm.b2b_moq),
      stock_count: Number(productForm.stock_count),
      depot_location: productForm.depot_location.trim(),
    };

    if (
      !payload.sku ||
      !payload.name ||
      !payload.category ||
      !payload.subcategory ||
      !payload.unit ||
      !payload.depot_location ||
      !Number.isFinite(payload.retail_price_tzs) ||
      !Number.isFinite(payload.b2b_price_tzs) ||
      !Number.isInteger(payload.b2b_moq) ||
      !Number.isInteger(payload.stock_count) ||
      payload.retail_price_tzs < 0 ||
      payload.b2b_price_tzs < 0 ||
      payload.b2b_moq < 1 ||
      payload.stock_count < 0
    ) {
      setProductError("Check all product fields. Prices and stock must be valid numbers.");
      return;
    }

    setProductActionLoading(editingProduct.id);
    setProductError("");
    setProductNotice("");

    try {
      await apiRequest<ApiEnvelope<ProductApi>>(
        `/products/id/${editingProduct.id}`,
        {
          method: "PUT",
          body: payload,
        }
      );

      const failedUploads: string[] = [];

      for (let index = 0; index < newProductImages.length; index++) {
        const formData = new FormData();
        formData.append("product_id", editingProduct.id);
        formData.append("image", newProductImages[index]);
        formData.append("is_primary", String(
          !editingProduct.images?.length && index === 0
        ));
        formData.append("sort_order", String(
          (editingProduct.images?.length || 0) + index
        ));

        try {
          await apiRequest("/product-images/upload", {
            method: "POST",
            body: formData,
          });
        } catch {
          failedUploads.push(newProductImages[index].name);
        }
      }

      await loadSupplierProducts(editingProduct.supplier_id);
      closeProductEdit();

      setProductNotice(
        failedUploads.length
          ? `Product updated, but these images failed to upload: ${failedUploads.join(", ")}`
          : "Product updated successfully."
      );
    } catch (error) {
      setProductError(
        error instanceof Error ? error.message : "Could not update product."
      );
    } finally {
      setProductActionLoading("");
    }
  }

  async function toggleProductAvailability(product: ProductApi) {
    const available = !product.is_active;

    setProductActionLoading(product.id);
    setProductError("");
    setProductNotice("");

    try {
      await apiRequest(
        `/products/id/${product.id}/availability`,
        {
          method: "PATCH",
          body: { available },
        }
      );

      await loadSupplierProducts(product.supplier_id);
      setProductNotice(
        available
          ? `${product.name} is now available in the marketplace.`
          : `${product.name} is now unavailable to buyers.`
      );
    } catch (error) {
      setProductError(
        error instanceof Error ? error.message : "Could not change availability."
      );
    } finally {
      setProductActionLoading("");
    }
  }

  async function deleteSupplierProduct(product: ProductApi) {
    if (!window.confirm(
      `Delete "${product.name}" permanently? This action cannot be undone.`
    )) return;

    setProductActionLoading(product.id);
    setProductError("");
    setProductNotice("");

    try {
      await apiRequest(`/products/id/${product.id}`, {
        method: "DELETE",
      });

      setProducts((current) =>
        current.filter((item) => item.id !== product.id)
      );

      setProductNotice(`${product.name} was deleted.`);
    } catch (error) {
      setProductError(
        error instanceof Error ? error.message : "Could not delete product."
      );
    } finally {
      setProductActionLoading("");
    }
  }

  async function deleteProductImage(image: ProductImageApi) {
    if (!window.confirm("Remove this product image?")) return;

    setProductActionLoading(image.id);
    setProductError("");

    try {
      await apiRequest(`/product-images/id/${image.id}`, {
        method: "DELETE",
      });

      if (editingProduct) {
        const updatedImages = (editingProduct.images || []).filter(
          (item) => item.id !== image.id
        );

        setEditingProduct({
          ...editingProduct,
          images: updatedImages,
        });
      }

      if (supplier?.id) {
        await loadSupplierProducts(supplier.id);
      }

      setProductNotice("Product image removed.");
    } catch (error) {
      setProductError(
        error instanceof Error ? error.message : "Could not remove image."
      );
    } finally {
      setProductActionLoading("");
    }
  }

  const isDark = mounted && theme === "dark";

  const visibleOrders = orders.filter(
    (order) => activeFilter === "all" || order.status === activeFilter
  );

  const filters = [
    { label: "All Orders", value: "all" },
    { label: `Awaiting Supplier Review (${orders.filter(o => o.status === "new").length})`, value: "new" },
    { label: `Accepted (${orders.filter(o => o.status === "accepted").length})`, value: "accepted" },
    { label: `Awaiting Payment (${orders.filter(o => o.status === "awaiting_payment").length})`, value: "awaiting_payment" },
    { label: `Rejected (${orders.filter(o => o.status === "rejected").length})`, value: "rejected" },
    { label: `Payment Secured (${orders.filter(o => o.status === "processing").length})`, value: "processing" },
    { label: `Awaiting POD (${orders.filter(o => o.status === "pending").length})`, value: "pending" },
    { label: `Completed (${orders.filter(o => o.status === "completed").length})`, value: "completed" },
  ];

  async function decideOrder(order: Order, decision: "accepted" | "rejected") {
    if (order.status !== "new" || decisionLoading) return;

    const confirmed = window.confirm(
      decision === "accepted"
        ? `Accept order ${order.orderCode}?`
        : `Reject order ${order.orderCode}?`
    );

    if (!confirmed) return;

    setDecisionLoading(order.id);
    setDecisionError("");

    try {
      const result = await apiRequest<
        ApiEnvelope<{
          order_id: string;
          status: string;
          proforma_id: string | null;
        }>
      >(`/orders/id/${order.id}/decision`, {
        method: "POST",
        body: { decision },
      });

      const updatedStatus = mapOrderStatus(
        result.data.status,
        order.escrowStatus
      );
      const updatedProformaId = order.proformaId;

      setOrders((current) =>
        current.map((item) =>
          item.id === order.id
            ? {
                ...item,
                status: updatedStatus,
                proformaId: updatedProformaId,
              }
            : item
        )
      );

      setSelectedOrder((current) =>
        current?.id === order.id
          ? {
              ...current,
              status: updatedStatus,
              proformaId: updatedProformaId,
            }
          : current
      );
    } catch (error) {
      setDecisionError(
        error instanceof Error ? error.message : "Could not update this order."
      );
    } finally {
      setDecisionLoading("");
    }
  }



  async function generateProforma(order: Order) {
    if (
      order.status !== "accepted" ||
      order.proformaId ||
      invoiceLoading
    ) {
      return;
    }

    const confirmed = window.confirm(
      `Generate a proforma invoice for order ${order.orderCode}?`
    );

    if (!confirmed) return;

    setInvoiceLoading(order.id);
    setDecisionError("");

    try {
      const result = await apiRequest<
        ApiEnvelope<{
          id: string;
          invoice_number: string;
        }>
      >(`/orders/id/${order.id}/proforma`, {
        method: "POST",
      });

      const invoiceId = result.data.id;

      if (!invoiceId) {
        throw new Error("The server did not return an invoice ID.");
      }

      setOrders((current) =>
        current.map((item) =>
          item.id === order.id
            ? { ...item, proformaId: invoiceId }
            : item
        )
      );

      setSelectedOrder((current) =>
        current?.id === order.id
          ? { ...current, proformaId: invoiceId }
          : current
      );

      window.alert(
        `Proforma invoice ${result.data.invoice_number || ""} generated successfully.`
      );
    } catch (error) {
      setDecisionError(
        error instanceof Error
          ? error.message
          : "Could not generate the proforma invoice."
      );
    } finally {
      setInvoiceLoading("");
    }
  }

  async function openInvoice(order: Order) {
    setSelectedOrder(order);
    void loadOrderDelivery(order);
    setInvoiceOpen(true);
    setInvoiceData(null);
    setInvoiceItems([]);
    setDecisionError("");

    if (!order.proformaId) return;

    setInvoiceDetailsLoading(true);

    try {
      const [invoiceResult, itemsResult] = await Promise.all([
        apiRequest<ApiEnvelope<ProformaInvoiceApi>>(
          `/proformas/supplier/id/${order.proformaId}`
        ),
        apiRequest<ApiEnvelope<ProformaLineItemApi[]>>(
          `/proformas/supplier/id/${order.proformaId}/items`
        ),
      ]);

      setInvoiceData(invoiceResult.data);
      setInvoiceItems(itemsResult.data || []);
    } catch (error) {
      setDecisionError(
        error instanceof Error
          ? error.message
          : "Could not load the supplier invoice."
      );
    } finally {
      setInvoiceDetailsLoading(false);
    }
  }

  async function sendInvoiceToBuyer() {
    if (
      !selectedOrder?.proformaId ||
      invoiceData?.status !== "draft" ||
      sendInvoiceLoading
    ) {
      return;
    }

    const confirmed = window.confirm(
      `Send invoice ${invoiceData.invoice_number} to the buyer?`
    );

    if (!confirmed) return;

    setSendInvoiceLoading(true);
    setDecisionError("");

    try {
      await apiRequest<ApiEnvelope<null>>(
        `/proformas/supplier/id/${selectedOrder.proformaId}/send`,
        { method: "POST" }
      );

      setInvoiceData((current) =>
        current ? { ...current, status: "awaiting_payment" } : current
      );

      setOrders((current) =>
        current.map((item) =>
          item.id === selectedOrder.id
            ? { ...item, status: "awaiting_payment" }
            : item
        )
      );

      setSelectedOrder((current) =>
        current
          ? { ...current, status: "awaiting_payment" }
          : current
      );

      window.alert("Invoice sent to the buyer successfully.");
    } catch (error) {
      setDecisionError(
        error instanceof Error
          ? error.message
          : "Could not send the invoice."
      );
    } finally {
      setSendInvoiceLoading(false);
    }
  }

  function closeInvoice() {
    setInvoiceOpen(false);
    setSelectedOrder(null);
    setInvoiceData(null);
    setInvoiceItems([]);
    setDecisionError("");
  }
  async function loadOrderDelivery(order: Order) {
    setDeliveryLoading(true);
    setDeliveryError("");
    setDeliveryNotice("");
    setOrderDelivery(null);

    try {
      const result = await apiRequest<ApiEnvelope<OrderDeliveryApi>>(
        `/deliveries/order/${order.id}`
      );
      const delivery = result.data;
      setOrderDelivery(delivery);
      setDeliveryForm({
        delivery_method: delivery.delivery_method || "supplier_vehicle",
        driver_name: delivery.driver_name || "",
        driver_phone: delivery.driver_phone || "",
        vehicle_plate: delivery.vehicle_plate || "",
        tracking_reference: delivery.tracking_reference || "",
        estimated_arrival: (() => {
          if (!delivery.estimated_arrival) return "";
          const arrival = new Date(delivery.estimated_arrival);
          return Number.isNaN(arrival.getTime())
            ? ""
            : arrival.toISOString().slice(0, 16);
        })(),
        delivery_notes: delivery.delivery_notes || "",
      });
    } catch {
      // No delivery record yet: leave the preparation form ready.
      setOrderDelivery(null);
    } finally {
      setDeliveryLoading(false);
    }
  }

  async function saveDeliveryDetails() {
    if (
      !selectedOrder ||
      !isDeliveryEligibleStatus(selectedOrder.supplierOrderStatus) ||
      selectedOrder.escrowStatus !== "held_in_escrow"
    ) {
      setDeliveryError("Delivery can only be prepared after payment is secured in escrow.");
      return;
    }

    if (!deliveryForm.delivery_method.trim()) {
      setDeliveryError("Enter the delivery method.");
      return;
    }

    setDeliverySaving(true);
    setDeliveryError("");
    setDeliveryNotice("");

    const arrivalDate = deliveryForm.estimated_arrival
      ? new Date(deliveryForm.estimated_arrival)
      : null;

    if (arrivalDate && Number.isNaN(arrivalDate.getTime())) {
      setDeliveryError("Enter a valid estimated arrival date and time.");
      return;
    }

    try {
      const payload = {
        delivery_method: deliveryForm.delivery_method.trim(),
        driver_name: deliveryForm.driver_name.trim() || null,
        driver_phone: deliveryForm.driver_phone.trim() || null,
        vehicle_plate: deliveryForm.vehicle_plate.trim() || null,
        tracking_reference: deliveryForm.tracking_reference.trim() || null,
        estimated_arrival: arrivalDate ? arrivalDate.toISOString() : null,
        delivery_notes: deliveryForm.delivery_notes.trim() || null,
      };

      const result = await apiRequest<ApiEnvelope<OrderDeliveryApi>>(
        `/deliveries/order/${selectedOrder.id}/prepare`,
        { method: "POST", body: payload }
      );

      setOrderDelivery(result.data);
      setDeliveryNotice("Delivery details saved. Dispatch when the goods have actually left.");
    } catch (error) {
      setDeliveryError(
        error instanceof Error ? error.message : "Could not save delivery details."
      );
    } finally {
      setDeliverySaving(false);
    }
  }

  async function dispatchOrderDelivery() {
    if (!selectedOrder || !orderDelivery || orderDelivery.status !== "prepared") return;

    if (selectedOrder.transporterId) {
      setDeliveryError("The assigned transporter must dispatch this delivery.");
      return;
    }

    if (!window.confirm(`Confirm that goods for ${selectedOrder.orderCode} have left for delivery?`)) {
      return;
    }

    setDeliveryDispatching(true);
    setDeliveryError("");
    setDeliveryNotice("");

    try {
      const result = await apiRequest<ApiEnvelope<OrderDeliveryApi>>(
        `/deliveries/order/${selectedOrder.id}/dispatch`,
        { method: "POST" }
      );

      setOrderDelivery(result.data);
      setDeliveryNotice("Delivery dispatched. The buyer has been notified.");

      setOrders((current) =>
        current.map((item) =>
          item.id === selectedOrder.id
            ? { ...item, status: "pending", escrowStatus: "pod_pending" }
            : item
        )
      );
      setSelectedOrder((current) =>
        current
          ? { ...current, status: "pending", escrowStatus: "pod_pending" }
          : current
      );
    } catch (error) {
      setDeliveryError(
        error instanceof Error ? error.message : "Could not dispatch this delivery."
      );
    } finally {
      setDeliveryDispatching(false);
    }
  }

const sidebarItems = [
  {
    id: "overview",
    label: "Dashboard Overview",
    icon: LayoutDashboard,
    href: "#overview",
  },
  {
    id: "orders",
    label: "Incoming & Active Orders",
    icon: ReceiptText,
    href: "#external-orders",
    badge: String(orders.length),
  },
  {
    id: "invoices",
    label: "Invoices & Escrow Payouts",
    icon: Wallet,
    href: "#external-orders",
  },
  {
    id: "products",
    label: "My Products & Stock",
    icon: Package,
    href: "#my-products",
  },
  {
    id: "messages",
    label: "Buyer Messages",
    icon: MessageSquare,
    href: "/messages",
  },
  {
    id: "rfqs",
    label: "B2B Bulk RFQs",
    icon: FileText,
    href: "#external-orders",
  },
  {
    id: "settings",
    label: "Business & Payout Settings",
    icon: Settings,
    href: "/seller/catalog_upload",
  },
];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] antialiased  bg-gradient-to-br from-ambient-yellow/20
     via-ambient-blue/15 to-ambient-pink/20
    transition-colors dark:bg-[#0B1120] dark:text-slate-50">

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



      {/* Seller Workspace */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">

          {/* Sidebar */}
          <aside className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-slate-700/70 dark:bg-[#182235] lg:col-span-3">
            

            <div className="space-y-2 border-b border-gray-200 pb-4 dark:border-slate-700/70">
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${supplier?.is_verified ? "bg-[#2563EB] text-white" : "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300"}`}>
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

            <nav className="space-y-1" aria-label="Business menu">
              {sidebarItems.map((item) => {
  const active = activeSidebar === item.id;
  const Icon = item.icon;

  return (
    <Link
      key={item.id}
      href={item.href}
      onClick={() => setActiveSidebar(item.id)}
      className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-colors ${
        active
          ? "bg-blue-50 text-[#2563EB] dark:bg-[#2563EB]/20 dark:text-blue-300"
          : "text-[#0F172A] hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/80"
      }`}
    >
      <span className="inline-flex items-center gap-2.5">
        <Icon
          size={18}
          strokeWidth={1.8}
          className={
            active
              ? "shrink-0"
              : "shrink-0 text-slate-500 dark:text-slate-400"
          }
        />

        {item.label}
      </span>

      {item.badge && (
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
            item.id === "messages"
              ? "bg-red-600 text-white"
              : "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300"
          }`}
        >
          {item.badge}
        </span>
      )}
    </Link>
  );
})}
            </nav>
          </aside>

          {/* Main Dashboard */}
          <div id="overview" className="space-y-6 lg:col-span-9">

            {/* Dashboard Heading */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <h1 className="text-2xl font-bold text-black dark:text-white sm:text-3xl">
                  Seller Dashboard
                </h1>

                <p className="text-[14px] text-slate-600 dark:text-slate-300">
                  Track incoming buyer orders, issue payment invoices, and
                  manage fulfillment.
                </p>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setNotificationsOpen((open) => !open);
                      if (!notificationsOpen) void refreshNotifications();
                    }}
                    aria-label={`Notifications, ${unreadNotificationCount} unread`}
                    aria-expanded={notificationsOpen}
                    className="relative inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#CBD5E1] bg-white text-slate-700 transition-colors hover:border-[#2563EB] hover:text-[#2563EB] dark:border-slate-600 dark:bg-[#182235] dark:text-slate-100"
                  >
                    <BellRing size={19} />
                    {unreadNotificationCount > 0 && (
                      <span className="absolute -right-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
                      </span>
                    )}
                  </button>

                  {notificationsOpen && (
                    <div className="absolute right-0 z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-[#182235]">
                      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-700">
                        <div>
                          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                            Notifications
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {unreadNotificationCount} unread
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {unreadNotificationCount > 0 && (
                            <button
                              type="button"
                              onClick={() => void markAllNotificationsRead()}
                              className="text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
                            >
                              Mark all read
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setNotificationsOpen(false)}
                            aria-label="Close notifications"
                            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      </div>

                      {notificationError && (
                        <p className="px-4 py-2 text-xs text-red-600 dark:text-red-400">
                          {notificationError}
                        </p>
                      )}

                      <div className="max-h-96 overflow-y-auto">
                        {notificationLoading && notifications.length === 0 ? (
                          <p className="px-4 py-6 text-center text-sm text-slate-500">
                            Loading notifications...
                          </p>
                        ) : notifications.length === 0 ? (
                          <p className="px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                            Youâ€™re all caught up. No notifications yet.
                          </p>
                        ) : (
                          notifications.map((notification) => (
                            <button
                              key={notification.id}
                              type="button"
                              onClick={() => void openNotification(notification)}
                              className={`block w-full border-b border-slate-100 px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-slate-50 dark:border-slate-700/70 dark:hover:bg-slate-800 ${
                                notification.read_at
                                  ? "bg-white dark:bg-[#182235]"
                                  : "bg-blue-50/70 dark:bg-blue-500/10"
                              }`}
                            >
                              <span className="flex items-start gap-3">
                                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                                  notification.read_at ? "bg-slate-300" : "bg-blue-600"
                                }`} />
                                <span className="min-w-0 flex-1">
                                  <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                                    {notification.title}
                                  </span>
                                  <span className="mt-1 block text-xs leading-5 text-slate-600 dark:text-slate-300">
                                    {notification.body}
                                  </span>
                                  <span className="mt-2 block text-[11px] text-slate-400">
                                    {notification.created_at
                                      ? new Date(notification.created_at).toLocaleString("en-TZ")
                                      : "Date unavailable"}
                                    {notification.order_id ? " Â· Open order" : ""}
                                  </span>
                                </span>
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <Link
                  href="/seller/catalog_upload"
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-[13px] font-semibold text-[#0F172A] transition-colors hover:border-[#2563EB] hover:text-[#2563EB] dark:border-slate-600 dark:bg-[#182235] dark:text-slate-100 dark:hover:border-[#3B82F6] dark:hover:text-blue-300"
                >
                  + Add Product Listing
                </Link>
              </div>
            </div>

            {/* Order Summary Cards */}
            

            <section
              aria-label="Order status summary"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
              {/* New Incoming Orders */}
              <div className="flex flex-col gap-2 rounded-2xl border border-gray-200 bg-white p-5 dark:border-slate-700/70 dark:bg-[#182235]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-slate-600 dark:text-slate-300">
                    Awaiting Supplier Review
                  </span>
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-[#B45309] dark:bg-amber-500/15 dark:text-amber-300">
                    <BellRing size={18} strokeWidth={1.8} />
                  </span>
                </div>
                <span className="text-3xl font-bold tabular-nums text-black dark:text-white">
                  {orders.filter((o) => o.status === "new").length}
                </span>
                <span className="inline-flex self-start rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                  Action Needed: Review and decide orders
                </span>
              </div>

              {/* Processing Orders */}
              <div className="flex flex-col gap-2 rounded-2xl border border-gray-200 bg-white p-5 dark:border-slate-700/70 dark:bg-[#182235]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-slate-600 dark:text-slate-300">
                    Processing Orders
                  </span>
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB] dark:bg-blue-500/15 dark:text-blue-400">
                    <Package size={18} strokeWidth={1.8} />
                  </span>
                </div>
                <span className="text-3xl font-bold tabular-nums text-black dark:text-white">
                  {orders.filter((o) => o.status === "processing").length}
                </span>
                <span className="text-[12px] font-semibold text-[#2563EB] dark:text-blue-400">
                  Packing & loading at yard
                </span>
              </div>

              {/* Pending Orders */}
              <div className="flex flex-col gap-2 rounded-2xl border border-gray-200 bg-white p-5 dark:border-slate-700/70 dark:bg-[#182235]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-slate-600 dark:text-slate-300">
                    Pending Orders
                  </span>
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[#0F172A] dark:bg-slate-800 dark:text-slate-200">
                    <Truck size={18} strokeWidth={1.8} />
                  </span>
                </div>
                <span className="text-3xl font-bold tabular-nums text-black dark:text-white">
                  {orders.filter((o) => o.status === "pending").length}
                </span>
                <span className="text-[12px] font-semibold text-slate-600 dark:text-slate-300">
                  In transit / Awaiting POD
                </span>
              </div>

              {/* Completed Orders */}
              <div className="flex flex-col gap-2 rounded-2xl border border-gray-200 bg-white p-5 dark:border-slate-700/70 dark:bg-[#182235]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-slate-600 dark:text-slate-300">
                    Completed Orders
                  </span>
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
                    <CircleCheck size={18} strokeWidth={1.8} />
                  </span>
                </div>
                <span className="text-3xl font-bold tabular-nums text-black dark:text-white">
                  {orders.filter((o) => o.status === "completed").length}
                </span>
                <span className="text-[12px] font-semibold text-emerald-700 dark:text-emerald-400">
                  POD confirmed & paid out
                </span>
              </div>
            </section>
            {/* My Products and Stock */}
            <section
              id="my-products"
              className="scroll-mt-6 space-y-5 rounded-2xl border border-gray-200 bg-white p-5 dark:border-slate-700/70 dark:bg-[#182235] sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-4 dark:border-slate-700">
                <div>
                  <h2 className="text-lg font-bold text-black dark:text-white">
                    My Products & Stock
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Manage published listings, prices, stock and availability.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                    {products.length} products
                  </span>
                  <Link
                    href="/seller/catalog_upload"
                    className="rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-700"
                  >
                    + Add Product
                  </Link>
                </div>
              </div>

              {productError && (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                  {productError}
                </div>
              )}

              {productNotice && (
                <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                  {productNotice}
                </div>
              )}

              {productsLoading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
                  <Loader2 size={18} className="animate-spin" />
                  Loading your products...
                </div>
              ) : products.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 py-12 text-center dark:border-slate-700">
                  <Package size={32} className="mx-auto mb-3 text-slate-400" />
                  <p className="font-semibold text-slate-800 dark:text-white">
                    No products listed yet
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    Publish your first product to start receiving buyer orders.
                  </p>
                  <Link
                    href="/seller/catalog_upload"
                    className="mt-4 inline-flex rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    Create Product Listing
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  {products.map((product) => {
                    const primaryImage =
                      product.images?.find((image) => image.is_primary) ||
                      product.images?.[0];

                    const busy = productActionLoading === product.id;

                    return (
                      <article
                        key={product.id}
                        className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700"
                      >
                        <div className="flex gap-4 p-4">
                          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                            {primaryImage ? (
                              <img
                                src={productImageUrl(primaryImage.image_url)}
                                alt={product.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center text-slate-400">
                                <Package size={30} />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="truncate font-bold text-slate-900 dark:text-white">
                                {product.name}
                              </h3>
                              <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                                product.is_active
                                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                                  : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                              }`}>
                                {product.is_active ? "AVAILABLE" : "UNAVAILABLE"}
                              </span>
                            </div>

                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                              SKU: {product.sku}
                            </p>
                            <p className="mt-2 text-sm font-semibold text-[#2563EB] dark:text-blue-300">
                              {formatTZS(Number(product.retail_price_tzs))}
                            </p>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                              Stock: {product.stock_count} {product.unit}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 border-t border-slate-200 px-4 py-3 text-xs dark:border-slate-700">
                          <div>
                            <p className="text-slate-500">B2B price</p>
                            <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                              {formatTZS(Number(product.b2b_price_tzs))}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500">Minimum order</p>
                            <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                              {product.b2b_moq} {product.unit}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 border-t border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/40">
                          <button
                            type="button"
                            onClick={() => startProductEdit(product)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <Pencil size={14} /> Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleProductAvailability(product)}
                            disabled={busy || Boolean(productActionLoading)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                          >
                            {product.is_active ? <EyeOff size={14} /> : <Eye size={14} />}
                            {product.is_active ? "Make unavailable" : "Make available"}
                          </button>

                          <button
                            type="button"
                            onClick={() => deleteSupplierProduct(product)}
                            disabled={busy || Boolean(productActionLoading)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-500/30 dark:bg-slate-800 dark:text-red-300"
                          >
                            <Trash2 size={14} /> Delete
                          </button>

                          {busy && (
                            <Loader2 size={16} className="ml-auto animate-spin text-blue-600" />
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Edit Product Dialog */}
            {editingProduct && productForm && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-3 sm:p-6">
                <div className="my-auto max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-[#182235] sm:p-7">
                  <div className="mb-5 flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                        Edit Product
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        Update this listing without creating another product.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={closeProductEdit}
                      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
                      aria-label="Close edit product"
                    >
                      <X size={20} />
                    </button>
                  </div>

                  <form onSubmit={saveProductChanges} className="space-y-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {([
                        ["name", "Product name"],
                        ["sku", "SKU"],
                        ["category", "Category"],
                        ["subcategory", "Subcategory"],
                        ["unit", "Unit"],
                        ["depot_location", "Depot location"],
                        ["retail_price_tzs", "Retail price (TZS)"],
                        ["b2b_price_tzs", "B2B price (TZS)"],
                        ["b2b_moq", "B2B minimum order quantity"],
                        ["stock_count", "Available stock"],
                      ] as const).map(([key, label]) => (
                        <label key={key} className="space-y-1.5">
                          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {label}
                          </span>
                          <input
                            required
                            type={key === "retail_price_tzs" || key === "b2b_price_tzs" || key === "b2b_moq" || key === "stock_count" ? "number" : "text"}
                            min={key === "b2b_moq" ? 1 : key === "stock_count" || key === "retail_price_tzs" || key === "b2b_price_tzs" ? 0 : undefined}
                            step="1"
                            value={productForm[key]}
                            onChange={(event) =>
                              setProductForm((current) => current ? {
                                ...current,
                                [key]: event.target.value,
                              } : current)
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                          />
                        </label>
                      ))}
                    </div>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Product description
                      </span>
                      <textarea
                        rows={4}
                        value={productForm.description}
                        onChange={(event) =>
                          setProductForm((current) => current ? {
                            ...current,
                            description: event.target.value,
                          } : current)
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                      />
                    </label>

                    <div className="space-y-3">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Product images
                      </h3>

                      <div className="flex flex-wrap gap-3">
                        {(editingProduct.images || []).map((image) => (
                          <div key={image.id} className="relative h-20 w-20 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                            <img
                              src={productImageUrl(image.image_url)}
                              alt="Product"
                              className="h-full w-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => deleteProductImage(image)}
                              disabled={Boolean(productActionLoading)}
                              aria-label="Remove product image"
                              className="absolute right-1 top-1 rounded-full bg-red-600 p-1 text-white disabled:opacity-50"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ))}
                      </div>

                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 px-4 py-3 text-xs font-semibold text-slate-700 hover:border-blue-500 dark:border-slate-600 dark:text-slate-200">
                        <ImagePlus size={17} />
                        Add images
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          multiple
                          className="hidden"
                          onChange={(event) =>
                            setNewProductImages(Array.from(event.target.files || []))
                          }
                        />
                      </label>

                      {newProductImages.length > 0 && (
                        <p className="text-xs text-slate-500">
                          {newProductImages.length} new image(s) selected.
                        </p>
                      )}
                    </div>

                    {productError && (
                      <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
                        {productError}
                      </p>
                    )}

                    <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={closeProductEdit}
                        className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:border-slate-600 dark:text-slate-200"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={Boolean(productActionLoading)}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        {productActionLoading ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                        Save Changes
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}


          </div>
        </div>

            {/* External Buyer Orders */}
            <section
              id="external-orders"
              aria-label="External buyer orders"
              className="space-y-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-slate-700/70 dark:bg-[#182235]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-3 dark:border-slate-700/70">
                <h2 className="text-[18px] font-bold text-black dark:text-white">
                  External Buyer Orders
                </h2>

                {/* Order Filters */}
                <div
                  className="flex flex-wrap gap-2"
                  role="group"
                  aria-label="Filter buyer orders"
                >
                  {filters.map((filter) => {
                    const active = activeFilter === filter.value;

                    return (
                      <button
                        key={filter.value}
                        type="button"
                        onClick={() => setActiveFilter(filter.value)}
                        className={`rounded-full px-3 py-1.5 text-[12px] font-semibold tabular-nums transition-colors ${
                          active
                            ? "bg-[#2563EB] text-white"
                            : "border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:border-[#2563EB] dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-200 dark:hover:border-[#3B82F6]"
                        }`}
                      >
                        {filter.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Orders Table */}
              {loading && (
                <p className="py-5 text-center text-sm text-slate-500">Loading your orders...</p>
              )}
              {loadError && (
                <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
                  {loadError}
                </p>
              )}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1000px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-gray-200 text-[12px] font-semibold uppercase tracking-wide text-slate-600 dark:border-slate-700/70 dark:text-slate-400">
                      <th className="min-w-[190px] py-3 pr-4">Order ID / Received</th>
                      <th className="py-3 pr-4">Buyer</th>
                      <th className="w-[30%] min-w-[260px] py-3 pr-4">Product Name</th>
                      <th className="py-3 pr-4">Order Amount</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Action</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-200 text-[13px] tabular-nums dark:divide-slate-800">
                    {visibleOrders.map((order) => (
                      <tr key={order.orderCode}>
                        <td className="min-w-[190px] whitespace-nowrap py-3.5 pr-4">
                          <div className="font-semibold text-black dark:text-white">
                            {order.id}
                          </div>
                          <div className="mt-1 text-[12px] text-slate-500 dark:text-slate-400">
                            {order.time}
                          </div>
                        </td>

                        <td className="py-3.5 pr-4 font-semibold text-black dark:text-white">
                          {order.buyer}
                        </td>

                        <td className="max-w-[420px] whitespace-normal break-words py-3.5 pr-4 text-slate-600 dark:text-slate-300">
                          {order.productNames}
                        </td>

                        <td className="whitespace-nowrap py-3.5 pr-4 font-semibold text-black dark:text-white">
                          {formatTZS(order.amount)}
                        </td>

                        <td className="py-3.5 pr-4">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold ${
                              order.status === "new"
                                ? "border border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                                : order.status === "accepted"
                                  ? "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                                  : order.status === "processing"
                                  ? "bg-blue-50 text-[#2563EB] dark:border dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300"
                                  : order.status === "pending"
                                    ? "bg-slate-100 text-[#0F172A] dark:border dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                    : order.status === "completed"
                                      ? "bg-emerald-50 text-emerald-700 dark:border dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                                      : "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300"
                            }`}
                          >
                            {statusLabels[order.status]}
                          </span>
                        </td>

                        <td className="py-3.5 text-right">
                          <div className="flex flex-wrap justify-end gap-2">
                            {order.status === "new" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => decideOrder(order, "accepted")}
                                  disabled={Boolean(decisionLoading)}
                                  className="whitespace-nowrap rounded-lg bg-emerald-600 px-3 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {decisionLoading === order.id ? "Processing..." : "Accept"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => decideOrder(order, "rejected")}
                                  disabled={Boolean(decisionLoading)}
                                  className="whitespace-nowrap rounded-lg bg-red-600 px-3 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {order.status === "accepted" && (
                              <button
                                type="button"
                                onClick={() =>
                                  order.proformaId
                                    ? openInvoice(order)
                                    : generateProforma(order)
                                }
                                disabled={Boolean(invoiceLoading)}
                                className="whitespace-nowrap rounded-lg bg-indigo-600 px-3 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {invoiceLoading === order.id
                                  ? "Generating..."
                                  : order.proformaId
                                    ? "Review Draft Invoice"
                                    : "Generate Invoice"}
                              </button>
                            )}

                            {order.status === "awaiting_payment" && (
                              <span className="whitespace-nowrap text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                Sent to Buyer
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() => openInvoice(order)}
                              className="whitespace-nowrap rounded-lg border border-[#2563EB] px-3.5 py-2 text-[12px] font-semibold text-[#2563EB] transition-colors hover:bg-blue-50 dark:border-blue-500/60 dark:text-blue-300 dark:hover:bg-blue-500/15"
                            >
                              View Order
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}

                    {visibleOrders.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-10 text-center text-[13px] text-slate-500 dark:text-slate-400"
                        >
                          No orders found in this category.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
      </main>

      {/* Order Details Modal */}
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
          <div className="relative my-auto w-full max-w-6xl max-h-[92vh] overflow-y-auto space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-2xl dark:border-white/10 dark:bg-[#182235] lg:p-7">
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
                Makutano Order Details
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
                <span className="text-xs text-slate-500 dark:text-slate-400">Order status</span>
                <p className="mt-1 font-bold text-black dark:text-white">{statusLabels[selectedOrder.status]}</p>
              </div>
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <span className="text-slate-500 dark:text-slate-400">Buyer name</span>
                <p className="font-medium text-black dark:text-white">{selectedOrder.buyer || "Name unavailable"}</p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Proforma reference</span>
                <p className="break-all font-medium text-black dark:text-white">{selectedOrder.proformaId || "Not generated yet"}</p>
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

            <section className="space-y-4 rounded-xl border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-500/30 dark:bg-blue-500/5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-white">Delivery management</h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Prepare the delivery after payment is secured, then dispatch when goods leave.
                  </p>
                </div>
                {orderDelivery && (
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold capitalize text-blue-700 dark:bg-slate-900 dark:text-blue-300">
                    {orderDelivery.status}
                  </span>
                )}
              </div>

              {deliveryLoading ? (
                <p className="text-sm text-slate-500">Loading delivery details...</p>
              ) : (
                (
                  !isDeliveryEligibleStatus(selectedOrder.supplierOrderStatus) ||
                  selectedOrder.escrowStatus !== "held_in_escrow"
                ) && !orderDelivery
              ) ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                  Delivery preparation becomes available after the buyer's payment is secured in escrow.
                </p>
              ) : (
                <>
                  {(!isDeliveryEligibleStatus(selectedOrder.supplierOrderStatus) ||
                    selectedOrder.escrowStatus !== "held_in_escrow") && (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                      Delivery preparation requires supplier acceptance and payment secured in escrow.
                    </p>
                  )}

                  {isDeliveryEligibleStatus(selectedOrder.supplierOrderStatus) &&
                    selectedOrder.escrowStatus === "held_in_escrow" &&
                    orderDelivery?.status !== "dispatched" && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Delivery method
                        <input
                          value={deliveryForm.delivery_method}
                          onChange={(e) => setDeliveryForm((v) => ({ ...v, delivery_method: e.target.value }))}
                          placeholder="e.g. supplier_vehicle"
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                        />
                      </label>
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Driver name
                        <input
                          value={deliveryForm.driver_name}
                          onChange={(e) => setDeliveryForm((v) => ({ ...v, driver_name: e.target.value }))}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                        />
                      </label>
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Driver phone
                        <input
                          value={deliveryForm.driver_phone}
                          onChange={(e) => setDeliveryForm((v) => ({ ...v, driver_phone: e.target.value }))}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                        />
                      </label>
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Vehicle registration
                        <input
                          value={deliveryForm.vehicle_plate}
                          onChange={(e) => setDeliveryForm((v) => ({ ...v, vehicle_plate: e.target.value }))}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                        />
                      </label>
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Tracking reference
                        <input
                          value={deliveryForm.tracking_reference}
                          onChange={(e) => setDeliveryForm((v) => ({ ...v, tracking_reference: e.target.value }))}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                        />
                      </label>
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Estimated arrival
                        <input
                          type="datetime-local"
                          value={deliveryForm.estimated_arrival}
                          onChange={(e) => setDeliveryForm((v) => ({ ...v, estimated_arrival: e.target.value }))}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                        />
                      </label>
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300 sm:col-span-2">
                        Delivery notes
                        <textarea
                          rows={2}
                          value={deliveryForm.delivery_notes}
                          onChange={(e) => setDeliveryForm((v) => ({ ...v, delivery_notes: e.target.value }))}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                        />
                      </label>
                    </div>
                  )}

                  {orderDelivery && (
                    <div className="grid grid-cols-1 gap-2 rounded-lg bg-white p-3 text-sm dark:bg-slate-900 sm:grid-cols-2">
                      <p><span className="text-slate-500">Driver:</span> {orderDelivery.driver_name || "Not provided"}</p>
                      <p><span className="text-slate-500">Phone:</span> {orderDelivery.driver_phone || "Not provided"}</p>
                      <p><span className="text-slate-500">Vehicle:</span> {orderDelivery.vehicle_plate || "Not provided"}</p>
                      <p><span className="text-slate-500">Tracking ref:</span> {orderDelivery.tracking_reference || "Not provided"}</p>
                      <p><span className="text-slate-500">ETA:</span> {orderDelivery.estimated_arrival ? new Date(orderDelivery.estimated_arrival).toLocaleString("en-TZ") : "Not provided"}</p>
                      <p><span className="text-slate-500">Dispatched:</span> {orderDelivery.dispatched_at ? new Date(orderDelivery.dispatched_at).toLocaleString("en-TZ") : "Not dispatched"}</p>
                      {orderDelivery.delivery_notes && (
                        <p className="sm:col-span-2"><span className="text-slate-500">Notes:</span> {orderDelivery.delivery_notes}</p>
                      )}
                    </div>
                  )}

                  {isDeliveryEligibleStatus(selectedOrder.supplierOrderStatus) && selectedOrder.escrowStatus === "held_in_escrow" && orderDelivery?.status !== "dispatched" && (
                    <button
                      type="button"
                      onClick={saveDeliveryDetails}
                      disabled={deliverySaving || deliveryDispatching}
                      className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      {deliverySaving ? "Saving..." : "Save Delivery Details"}
                    </button>
                  )}

                  {isDeliveryEligibleStatus(selectedOrder.supplierOrderStatus) && selectedOrder.escrowStatus === "held_in_escrow" && orderDelivery?.status === "prepared" && !selectedOrder.transporterId && (
                    <button
                      type="button"
                      onClick={dispatchOrderDelivery}
                      disabled={deliveryDispatching || deliverySaving}
                      className="ml-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {deliveryDispatching ? "Dispatching..." : "Dispatch Delivery"}
                    </button>
                  )}

                  {isDeliveryEligibleStatus(selectedOrder.supplierOrderStatus) &&
                    selectedOrder.escrowStatus === "held_in_escrow" &&
                    orderDelivery?.status === "prepared" &&
                    selectedOrder.transporterId && (
                    <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800 dark:bg-blue-500/10 dark:text-blue-200">
                      This order has an assigned transporter. The transporter must dispatch the prepared delivery.
                    </p>
                  )}

                  {selectedOrder.escrowStatus === "pod_pending" && (
                    <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">
                      Delivery has been dispatched. The buyer can now confirm safe arrival.
                    </p>
                  )}
                </>
              )}

              {deliveryError && <p className="text-sm text-red-600">{deliveryError}</p>}
              {deliveryNotice && <p className="text-sm text-emerald-700 dark:text-emerald-300">{deliveryNotice}</p>}
            </section>

            {invoiceDetailsLoading && (
              <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-[#0F172A] dark:text-slate-300">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading invoice details...
              </div>
            )}

            {decisionError && (
              <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                {decisionError}
              </p>
            )}

            {!selectedOrder.proformaId && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                No proforma invoice has been generated for this order yet.
              </p>
            )}

            {invoiceData && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 items-center gap-3 rounded-xl border border-gray-200 p-3 dark:border-slate-700 sm:grid-cols-[1fr_auto_1fr]">
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Proforma invoice</p>
                    <p className="text-sm font-bold text-black dark:text-white">{invoiceData.invoice_number}</p>
                  </div>
                  <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                    {invoiceData.status.replaceAll("_", " ")}
                  </span>
                  <div className="sm:text-right">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Order reference</p>
                    <p className="text-sm font-semibold text-black dark:text-white">{selectedOrder.orderCode}</p>
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-slate-700">
                  <div className="border-b border-gray-200 px-3 py-2 dark:border-slate-700">
                    <h3 className="text-sm font-semibold text-black dark:text-white">Invoice items</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px] text-sm">
                      <thead className="bg-slate-50 text-left text-xs text-slate-500 dark:bg-[#0F172A] dark:text-slate-400">
                        <tr>
                          <th className="px-3 py-2 font-semibold">Description</th>
                          <th className="px-3 py-2 text-right font-semibold">Quantity</th>
                          <th className="px-3 py-2 text-right font-semibold">Unit price</th>
                          <th className="px-3 py-2 text-right font-semibold">Line total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-slate-700">
                        {invoiceItems.map((item) => (
                          <tr key={item.id}>
                            <td className="px-3 py-2 font-medium text-black dark:text-white">{item.description}</td>
                            <td className="px-3 py-2 text-right text-slate-600 dark:text-slate-300">{item.quantity}</td>
                            <td className="px-3 py-2 text-right text-slate-600 dark:text-slate-300">{formatTZS(item.unit_price_tzs)}</td>
                            <td className="px-3 py-2 text-right font-semibold text-black dark:text-white">{formatTZS(item.line_total_tzs)}</td>
                          </tr>
                        ))}
                        {invoiceItems.length === 0 && (
                          <tr>
                            <td colSpan={4} className="px-3 py-4 text-center text-slate-500 dark:text-slate-400">
                              No invoice line items were returned.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-[1fr_minmax(300px,0.8fr)]">
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-[#0F172A]">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Delivery site</p>
                    <p className="mt-1 text-sm font-medium text-black dark:text-white">{invoiceData.delivery_site || "Not specified"}</p>
                  </div>

                  <div className="space-y-2 rounded-xl border border-gray-200 p-3 text-sm dark:border-slate-700">
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500 dark:text-slate-400">Material subtotal</span>
                      <span className="font-medium text-black dark:text-white">{formatTZS(invoiceData.material_subtotal_tzs)}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500 dark:text-slate-400">Transport fee</span>
                      <span className="font-medium text-black dark:text-white">{formatTZS(invoiceData.transport_fee_tzs)}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500 dark:text-slate-400">Platform fee</span>
                      <span className="font-medium text-black dark:text-white">{formatTZS(invoiceData.platform_fee_tzs)}</span>
                    </div>
                    <div className="flex justify-between gap-3 border-t border-gray-200 pt-2 dark:border-slate-700">
                      <span className="font-bold text-black dark:text-white">Total payable</span>
                      <span className="font-bold text-[#2563EB]">{formatTZS(invoiceData.total_payable_tzs)}</span>
                    </div>
                  </div>
                </div>

                {invoiceData.status === "draft" && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                    Draft invoice Ã¯Â¿Â½ review all details before sending it to the buyer.
                  </p>
                )}

                {invoiceData.status === "awaiting_payment" && (
                  <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
                    Invoice sent to the buyer Ã¯Â¿Â½ awaiting payment.
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4 dark:border-slate-700">
              <OrderMessageButton
                orderId={selectedOrder.id}
                participantRole="buyer"
                label="Message buyer"
              />
              {invoiceData?.status === "draft" && (
                <button
                  type="button"
                  onClick={sendInvoiceToBuyer}
                  disabled={sendInvoiceLoading || invoiceDetailsLoading}
                  className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {sendInvoiceLoading ? "Sending..." : "Send to Buyer"}
                </button>
              )}              <button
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
    </div>
  );
}






















