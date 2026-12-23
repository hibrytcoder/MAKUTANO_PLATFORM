"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "@teispace/next-themes";
import {
  Building2,
  ArrowUpRight,
  BadgeCheck,
  Home,
  ShieldCheck,
  LayoutGrid,
  Truck,
  Headset,
  Camera,
  Search,
  Quote,
  ArrowRight,
  Tag,
  ChevronLeft,
  ChevronRight,
  Megaphone,
  ReceiptText,
  ShoppingCart,
  Plus,
  Package,
  Warehouse,
  ClipboardList,
  CheckCircle2,
  AlertCircle,
  X,
} from "lucide-react";
import { MarketplaceHeader } from "@/components/layout/MarketplaceHeader";
import { apiRequest, getAuthUser } from "@/src/lib/api";
import { useCart } from "@/components/cart/CartProvider";

interface CategoryItem {
  id: string;
  image: string;
  alt: string;
  eyebrow: string;
  title: string;
  description: string;
  cta: string;
}

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message?: string;
}

interface ProductImage {
  image_url: string;
  is_primary: boolean;
}

interface Product {
  id: string;
  name: string;
  description?: string | null;
  category: string;
  subcategory?: string;
  unit: string;
  retail_price_tzs: number;
  b2b_price_tzs: number;
  b2b_moq: number;
  stock_count: number;
  depot_location: string;
  rating?: number;
  review_count?: number;
  images?: ProductImage[] | null;
}

interface TransportService {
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
  is_available: boolean;
  status: string;
}


interface HomeBuyerInvoice {
  id: string;
  invoice_number: string;
  total_payable_tzs: number;
  status: string;
  issued_at: string;
}

interface SupplierHomeProfile {
  id: string;
  company_name: string;
  depot_location: string;
  region: string;
  is_verified: boolean;
}

interface SupplierHomeProduct {
  id: string;
  name: string;
  category: string;
  unit: string;
  retail_price_tzs: number;
  b2b_price_tzs: number;
  stock_count: number;
  is_active: boolean;
  images?: { image_url: string; is_primary: boolean }[];
}

interface SupplierHomeOrder {
  id: string;
  order_code: string;
  buyer_name: string;
  status: string;
  escrow_status: string;
  gross_amount_tzs: number;
  created_at: string;
}
const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/api\/v1\/?$/, "");

const resolveMediaUrl = (url?: string | null) => {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_ORIGIN}${url.startsWith("/") ? "" : "/"}${url}`;
};
const formatTZS = (amount: number) =>
  `TZS ${new Intl.NumberFormat("en-TZ").format(amount)}`;

const INITIAL_CATEGORIES: CategoryItem[] = [
  {
    id: "construction",
    image: "/images/image_2.png",
    alt: "Cement, Aggregates & Blocks",
    eyebrow: "Construction Materials",
    title: "Cement, Aggregates & Blocks",
    description:
      "Portland cement 42.5R, crushed granite, washed sand, and masonry blocks.",
    cta: "Explore Materials",
  },
  {
    id: "supplies",
    image: "/images/image_3.png",
    alt: "Electrical, Plumbing & Hardware",
    eyebrow: "Building Supplies",
    title: "Electrical, Plumbing & Hardware",
    description:
      "Copper cables, PVC conduits, brass valves, coatings, and site tools.",
    cta: "Explore Supplies",
  },
  {
    id: "suppliers",
    image: "/images/image_4.png",
    alt: "Vetted Mills & Direct Stockists",
    eyebrow: "Trusted Suppliers",
    title: "Vetted Mills & Direct Stockists",
    description:
      "Verified steel mills, roofing fabricators, and licensed regional depots.",
    cta: "View Trusted Suppliers",
  },
  {
    id: "wholesale",
    image: "/images/image_5.png",
    alt: "Bulk Trade & Retail Pallets",
    eyebrow: "Wholesale Goods",
    title: "Bulk Trade & Retail Pallets",
    description:
      "Commercial hardware, fasteners, packaging, and general trade stock.",
    cta: "Explore Wholesale",
  },
];

export default function HomePage() {
 


  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const { addToCart } = useCart();

    const [mounted, setMounted] = useState(false);
    const [invoiceUser, setInvoiceUser] = useState<ReturnType<typeof getAuthUser>>(null);
    const [homeBuyerInvoices, setHomeBuyerInvoices] = useState<HomeBuyerInvoice[]>([]);
    const [isHomeInvoiceMenuOpen, setIsHomeInvoiceMenuOpen] = useState(false);

    useEffect(() => {
      setMounted(true);
    }, []);

    useEffect(() => {
    const syncInvoiceUser = () => setInvoiceUser(getAuthUser());

    syncInvoiceUser();
    window.addEventListener("auth-change", syncInvoiceUser);
    window.addEventListener("storage", syncInvoiceUser);

    return () => {
      window.removeEventListener("auth-change", syncInvoiceUser);
      window.removeEventListener("storage", syncInvoiceUser);
    };
  }, []);

  useEffect(() => {
    if (!invoiceUser || invoiceUser.role.toLowerCase() !== "buyer") {
      setHomeBuyerInvoices([]);
      setIsHomeInvoiceMenuOpen(false);
      return;
    }

    let active = true;

    const loadBuyerInvoices = async () => {
      try {
        const response = await apiRequest<ApiEnvelope<HomeBuyerInvoice[]>>(
          `/proformas/buyer/${invoiceUser.id}`
        );

        if (active) {
          setHomeBuyerInvoices(
            (response.data ?? []).filter(
              (invoice) => invoice.status === "awaiting_payment"
            )
          );
        }
      } catch {
        if (active) setHomeBuyerInvoices([]);
      }
    };

    loadBuyerInvoices();
    const interval = window.setInterval(loadBuyerInvoices, 45000);
    window.addEventListener("focus", loadBuyerInvoices);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", loadBuyerInvoices);
    };
  }, [invoiceUser?.id, invoiceUser?.role]);
  const isDark = mounted && resolvedTheme === "dark";
  const isAdmin = invoiceUser?.role?.toLowerCase() === "admin";
  const isSupplier = invoiceUser?.role?.toLowerCase() === "supplier";

  const [supplierProfile, setSupplierProfile] = useState<SupplierHomeProfile | null>(null);
  const [supplierProducts, setSupplierProducts] = useState<SupplierHomeProduct[]>([]);
  const [supplierOrders, setSupplierOrders] = useState<SupplierHomeOrder[]>([]);
  const [supplierHomeLoading, setSupplierHomeLoading] = useState(false);
  const [supplierHomeError, setSupplierHomeError] = useState("");

  useEffect(() => {
    if (!isSupplier) {
      setSupplierProfile(null);
      setSupplierProducts([]);
      setSupplierOrders([]);
      setSupplierHomeError("");
      return;
    }

    let active = true;

    async function loadSupplierHome() {
      setSupplierHomeLoading(true);
      setSupplierHomeError("");

      try {
        const [profileResult, ordersResult] = await Promise.allSettled([
          apiRequest<ApiEnvelope<SupplierHomeProfile>>("/suppliers/me"),
          apiRequest<ApiEnvelope<SupplierHomeOrder[]>>("/orders/seller/me"),
        ]);

        if (!active) return;

        let supplierId = "";

        if (profileResult.status === "fulfilled") {
          const profile = profileResult.value.data;
          setSupplierProfile(profile || null);
          supplierId = profile?.id || "";
        } else {
          setSupplierHomeError("Could not load your supplier profile.");
        }

        if (ordersResult.status === "fulfilled") {
          setSupplierOrders(
            Array.isArray(ordersResult.value.data) ? ordersResult.value.data : []
          );
        } else {
          setSupplierHomeError((current) =>
            current || "Could not load your supplier orders."
          );
        }

        if (supplierId) {
          try {
            const productResult = await apiRequest<ApiEnvelope<SupplierHomeProduct[]>>(
              `/products/supplier/${supplierId}`
            );

            if (active) {
              setSupplierProducts(
                Array.isArray(productResult.data) ? productResult.data : []
              );
            }
          } catch {
            if (active) {
              setSupplierHomeError((current) =>
                current || "Could not load your product catalogue."
              );
            }
          }
        }
      } catch {
        if (active) setSupplierHomeError("Supplier dashboard data could not be loaded.");
      } finally {
        if (active) setSupplierHomeLoading(false);
      }
    }

    void loadSupplierHome();

    return () => {
      active = false;
    };
  }, [isSupplier, invoiceUser?.id]);


  const [query, setQuery] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [cartFeedback, setCartFeedback] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [transportServices, setTransportServices] = useState<TransportService[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [transportLoading, setTransportLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [transportError, setTransportError] = useState<string | null>(null);
  const [categories, setCategories] =
    useState<CategoryItem[]>(INITIAL_CATEGORIES);

  const [isRfqOpen, setIsRfqOpen] = useState(false);
  const [rfqScope, setRfqScope] = useState("");
  const [rfqSubmitted, setRfqSubmitted] = useState(false);

  const surface = isDark
    ? "bg-slate-900/90 border-slate-700"
    : "bg-light-surface-container-lowest border-light-outline-variant";

  const cardSurface = isDark
    ? "bg-slate-900 border-slate-700"
    : "bg-light-surface-container-high border-light-outline-variant";

  const inputSurface = isDark
    ? "bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500"
    : "bg-light-surface-container-low border-light-outline-variant text-light-on-surface placeholder:text-light-outline";

  const primaryText = isDark
    ? "text-slate-100"
    : "text-light-on-surface";

  const secondaryText = isDark
    ? "text-slate-300"
    : "text-light-on-surface-variant";

  const mutedText = isDark
    ? "text-slate-400"
    : "text-light-outline";

  const linkText = isDark
    ? "text-slate-300 hover:text-blue-400"
    : "text-light-on-surface-variant hover:text-light-primary";

  async function handleAddToCart(product: Product) {
    if (!invoiceUser) {
      router.push('/Login?returnTo=/');
      return;
    }

    if (invoiceUser.role.toLowerCase() !== 'buyer') {
      setCartFeedback('Only buyer accounts can use the shopping cart.');
      return;
    }

    setCartFeedback(null);

    try {
      const response = await apiRequest<ApiEnvelope<{
        product: Product;
        supplier: { id: string; company_name: string };
      }>>(`/products/details/${product.id}`);

      if (!response.success || !response.data?.supplier?.id) {
        throw new Error(response.message || "Could not identify this product's supplier.");
      }

      const added = addToCart({
        id: product.id,
        name: product.name,
        supplier: response.data.supplier.company_name,
        price: Number(product.retail_price_tzs),
        quantity: 1,
        image: resolveMediaUrl(
          product.images?.find((image) => image.is_primary)?.image_url ||
          product.images?.[0]?.image_url
        ) || undefined,
        unit: product.unit,
        supplierId: response.data.supplier.id,
      });

      if (!added) {
        window.alert(
          "Your cart already contains products from another supplier. Complete or clear that cart before adding this product."
        );
        return;
      }


    } catch (error) {
      setCartFeedback(
        error instanceof Error ? error.message : "Could not add this product to cart."
      );
    }
  }
  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = query.trim();

    if (!trimmed) {
      setFeedback("Enter a material, supplier, or freight route to search.");
      return;
    }

    setFeedback(
      `Searching makutano catalog & freight lanes for "${trimmed}"...`
    );
  };

  const handleCarouselNext = () => {
    setCategories((prev) => {
      if (prev.length <= 1) return prev;
      const [first, ...rest] = prev;
      return [...rest, first];
    });
  };

  const handleCarouselPrev = () => {
    setCategories((prev) => {
      if (prev.length <= 1) return prev;
      const last = prev[prev.length - 1];
      return [last, ...prev.slice(0, -1)];
    });
  };

  const openRfqModal = () => {
    setRfqSubmitted(false);
    setIsRfqOpen(true);
  };

  const closeRfqModal = () => {
    setIsRfqOpen(false);
    setRfqSubmitted(false);
  };

  const handleRfqSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!rfqScope.trim()) return;
    setRfqSubmitted(true);
    setRfqScope("");
  };

  useEffect(() => {
    let active = true;

    apiRequest<ApiEnvelope<{ products: Product[] }>>(
      "/products/search?page=1&limit=8&sort_by=newest"
    )
      .then((response) => {
        if (!active) return;
        if (!response.success) {
          throw new Error(response.message || "Could not load products.");
        }
        setProducts(response.data?.products ?? []);
      })
      .catch((error: unknown) => {
        if (active) {
          setProductsError(
            error instanceof Error ? error.message : "Could not load products."
          );
        }
      })
      .finally(() => {
        if (active) setProductsLoading(false);
      });

    apiRequest<ApiEnvelope<TransportService[]>>("/transport-services/available")
      .then((response) => {
        if (!active) return;
        if (!response.success) {
          throw new Error(response.message || "Could not load transport services.");
        }
        setTransportServices(response.data ?? []);
      })
      .catch((error: unknown) => {
        if (active) {
          setTransportError(
            error instanceof Error ? error.message : "Could not load transport services."
          );
        }
      })
      .finally(() => {
        if (active) setTransportLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isRfqOpen) {
        closeRfqModal();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isRfqOpen]);

  if (isAdmin) {
    return (
      <main className={`relative min-h-screen overflow-hidden transition-colors duration-300 ${
        isDark
          ? "bg-[#080f1c] text-slate-100"
          : "bg-[#f5f8fc] text-slate-900"
      }`}>
        <div className={`pointer-events-none absolute -top-40 left-1/4 h-[500px] w-[500px] rounded-full blur-3xl ${
          isDark ? "bg-blue-600/10" : "bg-blue-400/15"
        }`} />
        <div className={`pointer-events-none absolute right-0 top-96 h-96 w-96 rounded-full blur-3xl ${
          isDark ? "bg-cyan-500/10" : "bg-cyan-300/20"
        }`} />

        <div className="relative mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">

          <header className={`mb-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-5 py-4 backdrop-blur-xl ${
            isDark
              ? "border-white/10 bg-slate-900/70"
              : "border-white bg-white/80 shadow-sm"
          }`}>
            <Link href="/" className="flex items-center gap-3">
              <img
                src="/images/makutano-logo.jpg"
                alt="Makutano"
                className="h-12 w-12 rounded-xl object-cover shadow-sm"
              />
              <div>
                <span className="block text-xl font-extrabold tracking-tight">Makutano</span>
                <span className={`text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                  Marketplace platform
                </span>
              </div>
            </Link>

            <div className={`flex items-center gap-2 rounded-full border px-4 py-2 ${
              isDark
                ? "border-cyan-400/20 bg-cyan-400/10 text-cyan-300"
                : "border-blue-200 bg-blue-50 text-blue-700"
            }`}>
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span className="text-sm font-semibold">Administrator</span>
            </div>
          </header>

          <section className={`relative overflow-hidden rounded-[2rem] border p-7 shadow-xl sm:p-10 lg:p-14 ${
            isDark
              ? "border-blue-400/15 bg-gradient-to-br from-[#14243e] via-[#101d33] to-[#0b1728]"
              : "border-blue-100 bg-gradient-to-br from-white via-blue-50 to-cyan-50 shadow-blue-900/5"
          }`}>
            <div className={`pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full border-[40px] ${
              isDark ? "border-cyan-400/5" : "border-blue-500/5"
            }`} />

            <div className="relative z-10 max-w-3xl">
              <span className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] ${
                isDark
                  ? "bg-cyan-300/10 text-cyan-300"
                  : "bg-blue-100 text-blue-700"
              }`}>
                <span className="h-2 w-2 rounded-full bg-cyan-400" />
                Management overview
              </span>

              <h1 className={`mt-6 text-4xl font-black leading-[1.12] tracking-tight sm:text-5xl lg:text-6xl ${
                isDark ? "text-white" : "text-slate-950"
              }`}>
                Welcome to
                <span className="block bg-gradient-to-r from-blue-500 to-cyan-400 bg-clip-text text-transparent">
                  Makutano.
                </span>
              </h1>

              <p className={`mt-5 max-w-2xl text-base leading-7 sm:text-lg ${
                isDark ? "text-slate-300" : "text-slate-600"
              }`}>
                Your marketplace at a glance. Explore available products,
                discover transport services and access your platform operations.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/internal-ops"
                  className="group inline-flex items-center gap-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-6 py-4 font-bold text-white shadow-lg shadow-blue-600/20 transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                >
                  Open Operations Dashboard
                  <ArrowUpRight size={20} className="transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
                </Link>

                <Link
                  href="/products"
                  className={`rounded-xl border px-6 py-4 font-semibold transition ${
                    isDark
                      ? "border-white/15 text-slate-200 hover:bg-white/5"
                      : "border-slate-200 bg-white/70 text-slate-700 hover:bg-white"
                  }`}
                >
                  Explore marketplace
                </Link>
              </div>
            </div>
          </section>

          <section className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className={`group relative overflow-hidden rounded-2xl border p-6 transition duration-300 hover:-translate-y-1 ${
              isDark
                ? "border-white/10 bg-slate-900/75 hover:border-blue-400/30"
                : "border-slate-200/80 bg-white shadow-sm hover:shadow-lg hover:shadow-blue-900/5"
            }`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className={`text-sm font-medium ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                    Products available
                  </p>
                  <p className="mt-3 text-4xl font-black tracking-tight">{products.length}</p>
                  <p className={`mt-2 text-xs ${isDark ? "text-slate-500" : "text-slate-400"}`}>
                    Marketplace catalogue
                  </p>
                </div>
                <div className={`rounded-2xl p-4 ${
                  isDark ? "bg-blue-500/15 text-blue-300" : "bg-blue-50 text-blue-600"
                }`}>
                  <Building2 size={28} />
                </div>
              </div>
              <div className="absolute -bottom-8 -right-8 h-24 w-24 rounded-full bg-blue-500/5 transition-transform group-hover:scale-150" />
            </div>

            <div className={`group relative overflow-hidden rounded-2xl border p-6 transition duration-300 hover:-translate-y-1 ${
              isDark
                ? "border-white/10 bg-slate-900/75 hover:border-cyan-400/30"
                : "border-slate-200/80 bg-white shadow-sm hover:shadow-lg hover:shadow-cyan-900/5"
            }`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className={`text-sm font-medium ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                    Transport services
                  </p>
                  <p className="mt-3 text-4xl font-black tracking-tight">{transportServices.length}</p>
                  <p className={`mt-2 text-xs ${isDark ? "text-slate-500" : "text-slate-400"}`}>
                    Available marketplace services
                  </p>
                </div>
                <div className={`rounded-2xl p-4 ${
                  isDark ? "bg-cyan-500/15 text-cyan-300" : "bg-cyan-50 text-cyan-600"
                }`}>
                  <Building2 size={28} />
                </div>
              </div>
              <div className="absolute -bottom-8 -right-8 h-24 w-24 rounded-full bg-cyan-500/5 transition-transform group-hover:scale-150" />
            </div>
          </section>

          <section className="mt-14">
            <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-500">
                  Discover the marketplace
                </p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Recently listed products
                </h2>
                <p className={`mt-2 text-sm ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                  Explore the latest products available on Makutano.
                </p>
              </div>

              <Link
                href="/products"
                className="inline-flex items-center gap-2 text-sm font-bold text-blue-500 transition hover:text-cyan-500"
              >
                Browse all products
                <ArrowUpRight size={17} />
              </Link>
            </div>

            {productsLoading ? (
              <div className={`rounded-2xl border p-10 text-center ${
                isDark ? "border-white/10 bg-slate-900" : "border-slate-200 bg-white"
              }`}>
                <p className={isDark ? "text-slate-400" : "text-slate-500"}>
                  Loading marketplace products...
                </p>
              </div>
            ) : productsError ? (
              <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-6 text-amber-600">
                {productsError}
              </div>
            ) : products.length === 0 ? (
              <div className={`rounded-2xl border p-10 text-center ${
                isDark ? "border-white/10 bg-slate-900" : "border-slate-200 bg-white"
              }`}>
                <Building2 size={34} className="mx-auto text-slate-400" />
                <p className={`mt-3 font-semibold ${isDark ? "text-slate-300" : "text-slate-600"}`}>
                  No products are currently available.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {products.slice(0, 4).map((product) => {
                  const primaryImage = product.images?.find((image) => image.is_primary) ?? product.images?.[0];

                  return (
                    <article
                      key={product.id}
                      className={`group overflow-hidden rounded-2xl border transition duration-300 hover:-translate-y-1 ${
                        isDark
                          ? "border-white/10 bg-slate-900/80 hover:border-blue-400/30 hover:shadow-xl hover:shadow-blue-950/30"
                          : "border-slate-200/80 bg-white shadow-sm hover:shadow-xl hover:shadow-blue-900/10"
                      }`}
                    >
                      <div className={`relative h-48 overflow-hidden ${
                        isDark ? "bg-slate-800" : "bg-slate-100"
                      }`}>
                        {primaryImage?.image_url ? (
                          <img
                            src={resolveMediaUrl(primaryImage.image_url)}
                            alt={product.name}
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center">
                            <Building2 size={42} className="text-slate-400" />
                          </div>
                        )}
                        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/30 to-transparent" />
                      </div>

                      <div className="p-5">
                        <p className="text-xs font-bold uppercase tracking-wider text-blue-500">
                          {product.category.replaceAll("_", " ")}
                        </p>
                        <h3 className="mt-2 line-clamp-2 min-h-12 font-bold leading-6">
                          {product.name}
                        </h3>
                        <div className={`mt-4 border-t pt-4 ${
                          isDark ? "border-white/10" : "border-slate-100"
                        }`}>
                          <p className={`text-xs ${isDark ? "text-slate-500" : "text-slate-400"}`}>
                            Listed price
                          </p>
                          <p className="mt-1 text-lg font-extrabold text-blue-500">
                            {formatTZS(product.retail_price_tzs)}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <footer className={`mt-16 border-t py-6 text-center text-xs ${
            isDark ? "border-white/10 text-slate-500" : "border-slate-200 text-slate-400"
          }`}>
            Makutano Marketplace · Connecting the construction industry
          </footer>
        </div>
      </main>
    );
  }

  if (isSupplier) {
    const activeProducts = supplierProducts.filter((product) => product.is_active);
    const lowStockProducts = supplierProducts.filter(
      (product) => product.stock_count <= 10
    );
    const pendingOrders = supplierOrders.filter((order) =>
      ["pending_supplier_review", "pending", "processing"].includes(
        order.status.toLowerCase()
      )
    );
    const completedOrders = supplierOrders.filter(
      (order) => order.status.toLowerCase() === "completed"
    );
    const totalStock = supplierProducts.reduce(
      (total, product) => total + Number(product.stock_count || 0),
      0
    );

    const recentProducts = [...supplierProducts]
      .sort((a, b) => Number(b.stock_count) - Number(a.stock_count))
      .slice(0, 4);

    return (
      <main className={`relative min-h-screen overflow-hidden transition-colors duration-300 ${
        isDark ? "bg-[#07111f] text-white" : "bg-[#f4f7fb] text-slate-900"
      }`}>
        <div className="pointer-events-none absolute -top-32 -right-20 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="pointer-events-none absolute top-96 -left-24 h-80 w-80 rounded-full bg-blue-500/10 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <header className="mb-10 flex flex-wrap items-center justify-between gap-4">
            <Link href="/" className="flex items-center gap-3">
              <img
                src="/images/makutano-logo.jpg"
                alt="Makutano"
                className="h-11 w-11 rounded-xl object-cover"
              />
              <div>
                <p className="text-lg font-black tracking-tight">MAKUTANO</p>
                <p className={`text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                  Supplier workspace
                </p>
              </div>
            </Link>

            <div className="flex items-center gap-3">
              <span className={`rounded-full px-3 py-2 text-xs font-semibold ${
                isDark ? "bg-emerald-400/10 text-emerald-300" : "bg-emerald-50 text-emerald-700"
              }`}>
                <ShieldCheck className="mr-1 inline h-4 w-4" />
                Supplier account
              </span>
              <Link
                href="/seller"
                className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700"
              >
                Open dashboard <ArrowUpRight className="ml-1 inline h-4 w-4" />
              </Link>
            </div>
          </header>

          <section className="relative mb-8 overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#102b50] via-[#124b78] to-[#087e91] p-7 text-white shadow-2xl shadow-blue-950/15 sm:p-10">
            <div className="pointer-events-none absolute -right-12 -top-20 h-72 w-72 rounded-full border-[35px] border-white/5" />
            <div className="relative max-w-3xl">
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.22em] text-cyan-200">
                Supplier overview
              </p>
              <h1 className="text-3xl font-black tracking-tight sm:text-5xl">
                Welcome, {invoiceUser?.full_name || "Supplier"}.
              </h1>
              <p className="mt-3 text-lg font-semibold text-cyan-100">
                {supplierProfile?.company_name || "Your supplier business"}
              </p>
              <p className="mt-3 max-w-xl text-sm leading-6 text-blue-100/90">
                Manage your products, monitor incoming orders and keep your business moving on Makutano.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/seller/catalog_upload"
                  className="rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-900 transition hover:bg-cyan-50"
                >
                  <Plus className="mr-2 inline h-4 w-4" /> Add a product
                </Link>
                <Link
                  href="/seller"
                  className="rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-bold text-white backdrop-blur transition hover:bg-white/20"
                >
                  Manage orders <ArrowRight className="ml-2 inline h-4 w-4" />
                </Link>
              </div>
            </div>
          </section>

          <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: "Total products",
                value: supplierProducts.length,
                detail: `${activeProducts.length} active listings`,
                icon: Package,
                tone: "text-blue-500",
              },
              {
                label: "Available stock",
                value: totalStock.toLocaleString("en-TZ"),
                detail: "Units across your catalogue",
                icon: Warehouse,
                tone: "text-cyan-500",
              },
              {
                label: "Orders to review",
                value: pendingOrders.length,
                detail: "Awaiting supplier action",
                icon: ClipboardList,
                tone: "text-amber-500",
              },
              {
                label: "Completed orders",
                value: completedOrders.length,
                detail: "Successfully completed",
                icon: CheckCircle2,
                tone: "text-emerald-500",
              },
            ].map((stat) => (
              <article
                key={stat.label}
                className={`rounded-2xl border p-5 shadow-sm backdrop-blur ${
                  isDark ? "border-white/10 bg-white/[0.045]" : "border-slate-200/80 bg-white/85"
                }`}
              >
                <div className="flex items-center justify-between">
                  <p className={`text-sm font-semibold ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                    {stat.label}
                  </p>
                  <stat.icon className={`h-5 w-5 ${stat.tone}`} />
                </div>
                <p className="mt-4 text-3xl font-black tracking-tight">
                  {supplierHomeLoading ? "—" : stat.value}
                </p>
                <p className={`mt-1 text-xs ${isDark ? "text-slate-500" : "text-slate-400"}`}>
                  {stat.detail}
                </p>
              </article>
            ))}
          </section>

          <section className="mb-8 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            <article className={`rounded-3xl border p-6 ${
              isDark ? "border-white/10 bg-white/[0.045]" : "border-slate-200 bg-white"
            }`}>
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black">Business profile</h2>
                  <p className={`mt-1 text-sm ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                    Your registered supplier details
                  </p>
                </div>
                <Building2 className="h-6 w-6 text-cyan-500" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">Company</p>
                  <p className="mt-1 font-bold">{supplierProfile?.company_name || "Not available"}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Verification</p>
                  <p className={`mt-1 font-bold ${
                    supplierProfile?.is_verified ? "text-emerald-500" : "text-amber-500"
                  }`}>
                    {supplierHomeLoading ? "Loading..." : supplierProfile?.is_verified ? "Verified" : "Verification pending"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Depot location</p>
                  <p className="mt-1 font-semibold">{supplierProfile?.depot_location || "Not provided"}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Region</p>
                  <p className="mt-1 font-semibold">{supplierProfile?.region || "Not provided"}</p>
                </div>
              </div>
            </article>

            <article className={`rounded-3xl border p-6 ${
              isDark ? "border-white/10 bg-white/[0.045]" : "border-slate-200 bg-white"
            }`}>
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-black">Stock attention</h2>
                  <p className={`mt-1 text-sm ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                    Products with 10 units or fewer
                  </p>
                </div>
                <AlertCircle className="h-6 w-6 text-amber-500" />
              </div>
              <p className="text-4xl font-black">{supplierHomeLoading ? "—" : lowStockProducts.length}</p>
              <p className={`mt-2 text-sm ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                {lowStockProducts.length ? "Review these products and update stock." : "No low-stock products detected."}
              </p>
              <Link href="/seller" className="mt-5 inline-flex items-center text-sm font-bold text-blue-500 hover:text-blue-600">
                Review inventory <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </article>
          </section>

          <section className="mb-8 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            <article className={`rounded-3xl border p-6 ${
              isDark ? "border-white/10 bg-white/[0.045]" : "border-slate-200 bg-white"
            }`}>
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black">Your product catalogue</h2>
                  <p className={`mt-1 text-sm ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                    Products currently listed by your business
                  </p>
                </div>
                <Link href="/seller/catalog_upload" className="rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white">
                  <Plus className="mr-1 inline h-4 w-4" /> Add product
                </Link>
              </div>

              {supplierHomeLoading ? (
                <p className="py-8 text-center text-sm text-slate-500">Loading your catalogue...</p>
              ) : recentProducts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 px-5 py-10 text-center">
                  <Package className="mx-auto h-9 w-9 text-slate-400" />
                  <p className="mt-3 font-bold">No products listed yet</p>
                  <p className="mt-1 text-sm text-slate-500">Add your first product to start reaching buyers.</p>
                  <Link href="/seller/catalog_upload" className="mt-4 inline-flex rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white">
                    Add your first product
                  </Link>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {recentProducts.map((product) => (
                    <div key={product.id} className={`rounded-2xl p-4 ${
                      isDark ? "bg-slate-800/80" : "bg-slate-50"
                    }`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-bold">{product.name}</p>
                          <p className="mt-1 text-xs text-slate-500">{product.category}</p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${
                          product.is_active ? "bg-emerald-500/10 text-emerald-500" : "bg-slate-500/10 text-slate-500"
                        }`}>
                          {product.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <div className="mt-4 flex items-end justify-between gap-3">
                        <div>
                          <p className="text-[11px] text-slate-500">B2B price</p>
                          <p className="font-black text-blue-500">{formatTZS(Number(product.b2b_price_tzs || 0))}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[11px] text-slate-500">Stock</p>
                          <p className="font-bold">{Number(product.stock_count || 0).toLocaleString("en-TZ")} {product.unit}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>

            <article className={`rounded-3xl border p-6 ${
              isDark ? "border-white/10 bg-white/[0.045]" : "border-slate-200 bg-white"
            }`}>
              <div className="mb-4 flex items-center gap-3">
                <div className="rounded-xl bg-violet-500/10 p-3">
                  <Search className="h-5 w-5 text-violet-500" />
                </div>
                <div>
                  <h2 className="text-xl font-black">Buyer demand insights</h2>
                  <p className="text-xs text-slate-500">Market opportunities</p>
                </div>
              </div>
              <div className={`rounded-2xl border border-dashed p-5 ${
                isDark ? "border-white/15 bg-white/[0.025]" : "border-slate-200 bg-slate-50"
              }`}>
                <p className="font-bold">Demand data not available yet</p>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Makutano does not currently provide a buyer-demand ranking endpoint. This section will show the most requested products when genuine buyer request data becomes available.
                </p>
              </div>
              <Link href="/seller" className="mt-4 inline-flex items-center text-sm font-bold text-blue-500">
                Open supplier workspace <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </article>
          </section>

          <section className={`mb-8 rounded-3xl border p-6 ${
            isDark ? "border-white/10 bg-white/[0.045]" : "border-slate-200 bg-white"
          }`}>
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-black">Recent orders</h2>
                <p className={`mt-1 text-sm ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                  Latest activity from buyers
                </p>
              </div>
              <Link href="/seller" className="text-sm font-bold text-blue-500">View all orders</Link>
            </div>
            {supplierHomeLoading ? (
              <p className="py-6 text-center text-sm text-slate-500">Loading orders...</p>
            ) : supplierOrders.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No orders have been received yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[580px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-500/15 text-xs text-slate-500">
                      <th className="py-3 pr-4">Order</th>
                      <th className="py-3 pr-4">Buyer</th>
                      <th className="py-3 pr-4">Date</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {supplierOrders.slice(0, 5).map((order) => (
                      <tr key={order.id} className="border-b border-slate-500/10">
                        <td className="py-4 pr-4 font-bold">{order.order_code}</td>
                        <td className="py-4 pr-4">{order.buyer_name || "Buyer"}</td>
                        <td className="py-4 pr-4 text-slate-500">
                          {order.created_at ? new Date(order.created_at).toLocaleDateString("en-TZ") : "—"}
                        </td>
                        <td className="py-4 pr-4">
                          <span className="rounded-full bg-blue-500/10 px-2.5 py-1 text-xs font-semibold text-blue-500">
                            {order.status.replaceAll("_", " ")}
                          </span>
                        </td>
                        <td className="py-4 text-right font-bold">{formatTZS(Number(order.gross_amount_tzs || 0))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {supplierHomeError && (
            <p className="mb-6 rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-600">
              {supplierHomeError}
            </p>
          )}

          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Add products", href: "/seller/catalog_upload", icon: Plus },
              { label: "Manage orders", href: "/seller", icon: ClipboardList },
              { label: "Buyer messages", href: "/messages", icon: Headset },
              { label: "Business settings", href: "/seller/catalog_upload", icon: Building2 },
            ].map((item) => (
              <Link key={item.label} href={item.href} className={`flex items-center justify-between rounded-2xl border p-4 transition hover:-translate-y-0.5 ${
                isDark ? "border-white/10 bg-white/[0.045] hover:bg-white/[0.08]" : "border-slate-200 bg-white hover:shadow-lg"
              }`}>
                <span className="font-bold">{item.label}</span>
                <item.icon className="h-5 w-5 text-blue-500" />
              </Link>
            ))}
          </section>

          <footer className={`mt-12 border-t py-6 text-center text-xs ${
            isDark ? "border-white/10 text-slate-500" : "border-slate-200 text-slate-400"
          }`}>
            Makutano Marketplace · Supplier home
          </footer>
        </div>
      </main>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col relative overflow-x-hidden
      bg-gradient-to-br from-ambient-yellow/20 via-ambient-blue/15 to-ambient-pink/20
      transition-colors duration-200"
    >
      <MarketplaceHeader />

      {/* Full top-area background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1050px] z-0 bg-[url('/images/bg-image.png')] bg-cover bg-[position:center_20%] bg-no-repeat"
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-[1050px] z-0 ${
          isDark ? "bg-slate-950/65" : "bg-white/55"
        }`}
      />

      <div className="h-12" aria-hidden="true" />

      {/* Original ambient background orbs - unchanged */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-20 w-96 h-96 scale-150
        rounded-full bg-gradient-to-br from-ambient-yellow/45 via-ambient-pink/25 to-transparent blur-3xl"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 right-0 w-96 h-96 scale-150 rounded-full
        bg-gradient-to-bl from-ambient-blue/45 via-ambient-pink/30 to-transparent blur-3xl"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/3 w-96 h-96 scale-150 rounded-full
        bg-gradient-to-tr from-ambient-pink/30 via-ambient-blue/30 to-ambient-yellow/25 blur-3xl"
      />

      {/* Top Navigation */}
<header className="relative z-10 w-screen max-w-none mx-0 px-0">
  <div className="flex w-full flex-col gap-3 px-4 py-3 md:flex-row md:items-center
   md:justify-around md:px-8 md:py-4">
    <nav
      aria-label="Service Navigation"
      className="
        flex flex-col items-start gap-2 md:flex-row md:items-center
        overflow-visible whitespace-normal w-full md:w-auto
        md:rounded-none md:bg-transparent md:backdrop-blur-none
        md:border-0 md:shadow-none scrollbar-hide
        md:justify-start md:flex-wrap
      "
    >
      {[
        { label: "Construction Materials", href: "/construction-materials" },
        { label: "Building Materials", href: "/building-materials" },
        { label: "Transport Services", href: "/transport-services" },
        { label: "Wholesale & General Goods", href: "/" },
      ].map((item) => (
        <Link
          key={item.label}
          href={item.href}
          className="
            w-full text-left md:w-auto md:shrink-0
            px-4 py-2 text-xs sm:text-sm
            bg-transparent text-current transition-all duration-200
            hover:bg-blue-500/10
            focus-visible:outline-none focus-visible:ring-2
            focus-visible:ring-blue-500
          "
        >
          {item.label}
        </Link>
      ))}
    </nav>

    <button
      type="button"
      onClick={openRfqModal}
      className="w-full md:w-auto shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full bg-volt-lime text-on-volt-lime text-sm font-semibold transition-transform hover:scale-[1.02] focus-visible:outline focus-visible:outline-2 focus-visible:outline-volt-lime"
    >
      Post an RFQ
      <ArrowRight className="w-4 h-4" />
    </button>
  </div>
</header>
<main id="top" className="relative z-10 flex-1 flex flex-col gap-section">
        {/* Hero */}
        <section
          className={`relative isolate w-full min-h-[480px] md:min-h-[560px] flex items-start overflow-hidden ${
            isDark ? "text-white" : "text-slate-900"
          }`}
        >


          <div className="relative z-10 w-full max-w-7xl mx-auto px-gutter-lg md:px-page-margin py-6 md:py-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-gutter-xl">
            <div className="lg:col-span-6 flex items-center gap-gutter-lg">
              <aside
                aria-label="Quick sections"
                className={`hidden sm:flex flex-col items-center gap-gutter-sm rounded-full p-gutter-xs shadow-sm border shrink-0 ${surface}`}
              >
                <a
                  href="#top"
                  aria-label="Search Marketplace"
                  className="w-9 h-9 rounded-full bg-obsidian-panel text-on-obsidian-panel inline-flex items-center justify-center transition-transform duration-150 hover:scale-105"
                >
                  <Home className="w-4 h-4" aria-hidden="true" />
                </a>

                <a
                  href="#trust"
                  aria-label="Verified Trust"
                  className={`w-9 h-9 rounded-full inline-flex items-center justify-center transition-colors duration-150 ${
                    isDark
                      ? "text-slate-300 hover:bg-slate-800"
                      : "text-light-on-surface-variant hover:bg-light-surface-container-high"
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                </a>

                <a
                  href="#discovery"
                  aria-label="Categories"
                  className={`w-9 h-9 rounded-full inline-flex items-center justify-center transition-colors duration-150 ${
                    isDark
                      ? "text-slate-300 hover:bg-slate-800"
                      : "text-light-on-surface-variant hover:bg-light-surface-container-high"
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" aria-hidden="true" />
                </a>

                <a
                  href="#transport"
                  aria-label="Freight Services"
                  className={`w-9 h-9 rounded-full inline-flex items-center justify-center transition-colors duration-150 ${
                    isDark
                      ? "text-slate-300 hover:bg-slate-800"
                      : "text-light-on-surface-variant hover:bg-light-surface-container-high"
                  }`}
                >
                  <Truck className="w-4 h-4" aria-hidden="true" />
                </a>

                <a
                  href="#footer"
                  aria-label="Support"
                  className={`w-9 h-9 rounded-full inline-flex items-center justify-center transition-colors duration-150 ${
                    isDark
                      ? "text-slate-300 hover:bg-slate-800"
                      : "text-light-on-surface-variant hover:bg-light-surface-container-high"
                  }`}
                >
                  <Headset className="w-4 h-4" aria-hidden="true" />
                </a>
              </aside>

              <div className="flex flex-col items-start gap-gutter-md w-full">
                <h1 className={`font-display text-display-lg-mobile md:text-display-lg text-balance ${primaryText}`}>
                  Source materials.{" "}
                  <span className={isDark ? "text-blue-400" : "text-light-primary-container"}>
                    Book freight.
                  </span>{" "}
                  Track every delivery.
                </h1>

                <form
                  id="hero-search-form"
                  onSubmit={handleSearch}
                  className={`w-full max-w-xl border rounded-xl p-gutter-sm shadow-sm flex 
                    flex-col sm:flex-row py-5 px-2 items-stretch sm:items-center gap-gutter-sm ${surface}`}
                >
                  <div className="flex-1 flex flex-col gap-gutter-xs px-gutter-sm">
                    <input
                      id="hero-search-input"
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="What are you searching for?"
                      className={`w-full border-0 bg-transparent p-0 font-body text-body-sm focus:outline-none focus:ring-0 ${primaryText} ${
                        isDark ? "placeholder:text-slate-500" : "placeholder:text-light-outline"
                      }`}
                    />

                    <button
                      type="button"
                      className={`w-fit inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs transition-colors duration-150 ${
                        isDark
                          ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                          : "bg-light-surface-container text-light-on-surface-variant hover:bg-light-surface-container-high"
                      }`}
                    >
                      <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="font-label text-label-sm">
                        Search with image
                      </span>
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="w-full sm:w-auto inline-flex items-center justify-between sm:justify-center gap-gutter-sm bg-volt-lime text-on-volt-lime pl-gutter-lg pr-gutter-xs py-gutter-xs rounded-full font-label transition-transform duration-150 hover:scale-[1.02] focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary shrink-0"
                  >
                    <span className="text-label-lg">Search</span>
                    <span className="w-8 h-8 rounded-full bg-obsidian-panel text-on-obsidian-panel inline-flex items-center justify-center">
                      <Search className="w-4 h-4" />
                    </span>
                  </button>
                </form>

                {feedback && (
                  <p
                    id="search-feedback"
                    className={`font-body text-body-sm ${
                      isDark ? "text-blue-300" : "text-light-primary"
                    }`}
                  >
                    {feedback}
                  </p>
                )}
              </div>
            </div>


            </div>
          </div>
        </section>

        {/* Trust section - intentionally retains its dark design */}
        <section
          id="trust"
          className="w-full max-w-7xl mx-auto px-gutter-lg md:px-page-margin"
        >
          <div className="relative overflow-hidden bg-obsidian-panel text-on-obsidian-panel rounded-xl p-gutter-xl md:p-section flex flex-col gap-gutter-xl">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-16 -top-12 w-96 h-96 scale-125 rounded-full bg-gradient-to-tr from-light-primary/65 via-ambient-blue/40 to-transparent blur-3xl"
            />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
              <div className="lg:col-span-3 flex justify-center lg:justify-start">
                <div className="w-56 h-72 rounded-xl overflow-hidden bg-gradient-to-t from-light-primary/50 via-obsidian-footer to-light-primary-container/40 p-gutter-xs shadow-md">
                  <img
                    src="/images/image_1.png"
                    alt="Daniel K., Site Contractor"
                    className="w-full h-full object-cover rounded-lg"
                  />
                </div>
              </div>

              <div className="lg:col-span-5 flex flex-col gap-gutter-md">
                <Quote className="w-9 h-9 text-volt-lime fill-volt-lime" aria-hidden="true" />

                <blockquote className="font-headline text-2xl font-semibold leading-8 text-on-obsidian-panel text-pretty">
                  makutano delivers more than materials â€” it delivers verified
                  trust from quote to proof of delivery.
                </blockquote>

                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-body text-body-md text-on-obsidian-panel">
                    â€” Daniel K.
                  </span>
                  <span className="font-body text-body-sm text-slate-300">
                    Site Contractor
                  </span>
                </div>
              </div>

              <div className="lg:col-span-4">
                <article className="bg-obsidian-footer text-on-obsidian-footer rounded-xl p-gutter-xl border border-light-primary/50 flex flex-col gap-gutter-lg">
                  <header className="flex flex-col gap-gutter-sm">
                    <h2 className="font-headline text-headline-sm text-on-obsidian-footer text-balance">
                      Ready to source with confidence?
                    </h2>
                    <p className="font-body text-body-sm text-slate-300 text-pretty">
                      Compare itemized quotes and freight bids, with milestone
                      payments released on Proof of Delivery.
                    </p>
                  </header>

                  <footer>
                    <button
                      type="button"
                      onClick={openRfqModal}
                      className="inline-flex items-center gap-gutter-md bg-volt-lime text-on-volt-lime pl-gutter-lg pr-gutter-xs py-gutter-xs rounded-full font-label transition-transform duration-150 hover:scale-[1.02] focus-visible:outline focus-visible:outline-2 focus-visible:outline-volt-lime"
                    >
                      <span className="text-label-lg">Post an RFQ</span>
                      <span className="w-8 h-8 rounded-full bg-obsidian-panel text-on-obsidian-panel inline-flex items-center justify-center">
                        <ArrowRight className="w-4 h-4" />
                      </span>
                    </button>
                  </footer>
                </article>
              </div>
            </div>

            <div className="relative z-10 pt-gutter-xl border-t border-slate-700/40 grid grid-cols-1 md:grid-cols-3 gap-gutter-lg md:gap-0 md:divide-x md:divide-slate-700/40">
              <div className="flex flex-col gap-gutter-sm md:pr-gutter-xl">
                <BadgeCheck className="w-6 h-6 text-volt-lime" aria-hidden="true" />
                <h3 className="font-headline text-title-md text-on-obsidian-panel">
                  Verified Suppliers
                </h3>
                <p className="font-body text-body-sm text-slate-300 text-pretty">
                  Licensed manufacturers, hardware depots, and wholesale
                  stockists vetted with active trade credentials.
                </p>
              </div>

              <div className="flex flex-col gap-gutter-sm md:px-gutter-xl">
                <ShieldCheck className="w-6 h-6 text-volt-lime" aria-hidden="true" />
                <h3 className="font-headline text-title-md text-on-obsidian-panel">
                  Order &amp; Split-Payment Protection
                </h3>
                <p className="font-body text-body-sm text-slate-300 text-pretty">
                  Documented goods and freight milestone payments released upon
                  time-stamped Proof of Delivery.
                </p>
              </div>

              <div className="flex flex-col gap-gutter-sm md:pl-gutter-xl">
                <Tag className="w-6 h-6 text-volt-lime" aria-hidden="true" />
                <h3 className="font-headline text-title-md text-on-obsidian-panel">
                  Retail &amp; Wholesale Pricing
                </h3>
                <p className="font-body text-body-sm text-slate-300 text-pretty">
                  Buy single units at transparent retail rates or request
                  itemized bulk quotes with freight bids.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Discovery */}
        <section
          id="discovery"
          className="w-full max-w-7xl mx-auto px-gutter-lg md:px-page-margin flex flex-col gap-gutter-xl"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
            <div className="lg:col-span-3 flex flex-col justify-between gap-gutter-xl h-full">
              <div className="flex flex-col gap-gutter-md">
                <span className={`font-label text-label-lg ${isDark ? "text-blue-400" : "text-light-primary"}`}>
                  Explore makutano
                </span>

                <h2 className={`font-headline text-2xl font-semibold leading-8 text-balance ${primaryText}`}>
                  Browse Categories &amp; Freight Services
                </h2>

                <p className={`font-body text-body-sm text-pretty ${secondaryText}`}>
                  Direct sourcing for contractors, developers, retailers,
                  businesses, and households.
                </p>

                <div className="w-8 h-1 rounded-full bg-periwinkle-accent" aria-hidden="true" />
              </div>

              <div className="flex items-center gap-gutter-md">
                <button
                  id="carousel-prev"
                  type="button"
                  onClick={handleCarouselPrev}
                  aria-label="Previous category"
                  className={`w-11 h-11 rounded-full inline-flex items-center justify-center shadow-sm border transition-colors duration-150 ${
                    isDark
                      ? "bg-slate-900 border-slate-700 text-slate-100 hover:bg-slate-800"
                      : "bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-high"
                  }`}
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                </button>

                <button
                  id="carousel-next"
                  type="button"
                  onClick={handleCarouselNext}
                  aria-label="Next category"
                  className="w-11 h-11 rounded-full bg-obsidian-panel text-on-obsidian-panel inline-flex items-center justify-center shadow-sm transition-transform duration-150 hover:scale-105"
                >
                  <ChevronRight className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Products */}
            <div
              id="category-grid"
              className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-stretch"
            >
              {productsLoading ? (
                <p className={`col-span-full py-gutter-xl text-center ${secondaryText}`}>
                  Loading marketplace products...
                </p>
              ) : productsError ? (
                <p className="col-span-full py-gutter-xl text-center text-red-500">
                  Products could not be loaded: {productsError}
                </p>
              ) : products.length === 0 ? (
                <p className={`col-span-full py-gutter-xl text-center ${secondaryText}`}>
                  No active products are currently available.
                </p>
              ) : (
                products.slice(0, 4).map((product) => {
                  const primaryImage = resolveMediaUrl(
                    product.images?.find((image) => image.is_primary)?.image_url ||
                    product.images?.[0]?.image_url
                  );

                  return (
                    <article
                      key={product.id}
                      className={`h-full rounded-lg p-gutter-md flex flex-col justify-between gap-gutter-md transition-all duration-150 hover:-translate-y-1 border ${
                        isDark
                          ? "bg-slate-900/90 border-slate-700 hover:bg-slate-900"
                          : "bg-light-surface-container-high border-transparent"
                      }`}
                    >
                      <div className="flex flex-col gap-gutter-md">
                        <a
                          href={`/products/${product.id}`}
                          className={`block w-full h-36 rounded-md overflow-hidden ${
                            isDark ? "bg-slate-950" : "bg-light-surface-container-lowest"
                          }`}
                        >
                          {primaryImage ? (
                              <img
                                src={primaryImage}
                                alt={product.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <Building2 size={40} className={isDark ? "text-slate-600" : "text-light-outline"} />
                              </div>
                            )}
                        </a>

                        <div className="flex flex-col gap-gutter-xs">
                          <span className={`font-label text-label-sm capitalize ${isDark ? "text-blue-400" : "text-light-primary"}`}>
                            {product.category.replaceAll("_", " ")}
                          </span>

                          <h3 className={`font-headline text-title-md ${primaryText}`}>
                            {product.name}
                          </h3>

                          <p className={`font-body text-body-sm ${secondaryText}`}>
                            {product.description || "Available from a makutano supplier."}
                          </p>

                          <p className={`font-headline text-title-md ${primaryText}`}>
                            {formatTZS(product.retail_price_tzs)}
                            <span className={`font-body text-body-sm ${secondaryText}`}>
                              {" "}/ {product.unit}
                            </span>
                          </p>

                          <p className={`font-body text-body-sm ${mutedText}`}>
                            Stock: {product.stock_count}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleAddToCart(product)}
                        disabled={product.stock_count <= 0}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2.5 font-label text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-400"
                      >
                        <ShoppingCart className="h-4 w-4" />
                        {product.stock_count <= 0 ? "Out of Stock" : "Add to Cart"}
                      </button>

                      {cartFeedback && (
                        <p role="status" className="text-xs text-emerald-600 dark:text-emerald-400">
                          {cartFeedback}
                        </p>
                      )}

                      <a
                        href={`/products/${product.id}`}
                        className={`inline-flex items-center justify-between gap-gutter-sm pt-gutter-xs font-body text-body-sm transition-colors ${
                          isDark
                            ? "text-slate-200 hover:text-blue-400"
                            : "text-light-on-surface hover:text-light-primary"
                        }`}
                      >
                        View Product
                        <span className="w-8 h-8 rounded-full bg-volt-lime text-on-volt-lime inline-flex items-center justify-center shrink-0">
                          <ArrowRight className="w-4 h-4" />
                        </span>
                      </a>
                    </article>
                  );
                })
              )}
            </div>
          </div>

          {/* Transport Services */}
          <article
            id="transport"
            className={`rounded-xl p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg border ${cardSurface}`}
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className={`font-label text-label-lg ${isDark ? "text-blue-400" : "text-light-primary"}`}>
                  Transport Services
                </span>

                <h3 className={`font-headline text-2xl font-semibold leading-8 ${primaryText}`}>
                  Available Freight Services
                </h3>

                <p className={`font-body text-body-sm ${secondaryText}`}>
                  Explore published transport services and their available routes.
                </p>
              </div>

              <a
                href="/transport-services"
                className={`font-label text-label-md hover:underline ${
                  isDark ? "text-blue-400" : "text-light-primary"
                }`}
              >
                View all services <ArrowUpRight className="inline w-4 h-4" />
              </a>
            </div>

            {transportLoading ? (
              <p className={`py-gutter-xl text-center ${secondaryText}`}>
                Loading available transport services...
              </p>
            ) : transportError ? (
              <p className="py-gutter-xl text-center text-red-500">
                Transport services could not be loaded: {transportError}
              </p>
            ) : transportServices.length === 0 ? (
              <p className={`py-gutter-xl text-center ${secondaryText}`}>
                No published transport services are currently available.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
                {transportServices.map((service) => (
                  <div
                    key={service.id}
                    className={`rounded-lg border overflow-hidden flex flex-col ${
                      isDark
                        ? "bg-slate-950 border-slate-700"
                        : "bg-light-surface-container-lowest border-light-outline-variant"
                    }`}
                  >
                    <div className={`h-40 overflow-hidden ${isDark ? "bg-slate-900" : "bg-light-surface-container-high"}`}>
                      {service.image_url ? (
                          <img
                            src={resolveMediaUrl(service.image_url)}
                            alt={service.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Truck size={44} className={isDark ? "text-slate-600" : "text-light-outline"} />
                          </div>
                        )}
                    </div>

                    <div className="p-gutter-md flex flex-col flex-1 gap-gutter-sm">
                      <span className={`font-label text-label-sm ${isDark ? "text-blue-400" : "text-light-primary"}`}>
                        {service.vehicle_type}
                      </span>

                      <h4 className={`font-headline text-title-md ${primaryText}`}>
                        {service.title}
                      </h4>

                      <p className={`font-body text-body-sm ${secondaryText}`}>
                        {service.corridor_label ||
                          `${service.origin_region} - ${service.destination_region}`}
                      </p>

                      <div className="grid grid-cols-2 gap-gutter-sm py-gutter-sm">
                        <div>
                          <p className={`font-body text-body-sm ${mutedText}`}>
                            Capacity
                          </p>
                          <p className={`font-label text-label-lg ${primaryText}`}>
                            {service.capacity_tons} tons
                          </p>
                        </div>

                        <div>
                          <p className={`font-body text-body-sm ${mutedText}`}>
                            Transit estimate
                          </p>
                          <p className={`font-label text-label-lg ${primaryText}`}>
                            {service.estimated_transit || "Not specified"}
                          </p>
                        </div>
                      </div>

                      <div className={`mt-auto border-t pt-gutter-md ${
                        isDark ? "border-slate-700" : "border-light-outline-variant"
                      }`}>
                        <p className={`font-headline text-title-md ${primaryText}`}>
                          {formatTZS(service.rate_tzs)}
                        </p>

                        <a
                          href="/transport-services"
                          className="mt-gutter-md inline-flex w-full items-center justify-center gap-2 rounded-full bg-volt-lime text-on-volt-lime px-gutter-md py-gutter-sm font-label text-label-md hover:opacity-90"
                        >
                          View Service
                          <ArrowRight className="w-4 h-4" />
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={openRfqModal}
              className="w-fit inline-flex items-center gap-gutter-md bg-volt-lime text-on-volt-lime pl-gutter-lg pr-gutter-xs py-gutter-xs rounded-full font-label transition-transform duration-150 hover:scale-[1.02]"
            >
              <span className="text-label-lg">Request Freight Bids</span>
              <span className="w-9 h-9 rounded-full bg-obsidian-panel text-on-obsidian-panel inline-flex items-center justify-center">
                <Truck className="w-4 h-4" />
              </span>
            </button>
          </article>
        </section>

        {/* Trade Expo Promotional Banner - original colors retained */}
        <section className="w-full max-w-7xl mx-auto px-gutter-lg md:px-page-margin">
          <div className="bg-gradient-to-r from-light-primary-container to-light-primary text-light-on-primary rounded-xl px-gutter-xl py-gutter-xl shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg">
            <div className="flex flex-col gap-gutter-sm max-w-2xl">
              <span className="w-fit inline-flex items-center gap-gutter-xs rounded-full bg-volt-lime text-on-volt-lime px-gutter-md py-gutter-xs">
                <Megaphone className="w-4 h-4" aria-hidden="true" />
                <span className="font-label text-label-sm">
                  Sponsored Ad â€¢ Featured Partner
                </span>
              </span>

              <h2 className="font-headline text-2xl font-semibold leading-8 text-light-on-primary text-balance">
                makutano Trade Expo â€” Up to 15% Off Bulk Materials &amp;
                Freight
              </h2>

              <p className="font-body text-body-sm text-light-on-primary-container text-pretty">
                Lock in verified mill rates on cement, rebar, electrical bundles
                &amp; 30T corridor haulage with Escrow &amp; POD.
              </p>
            </div>

            <div className="flex flex-col items-start lg:items-end gap-gutter-xs shrink-0">
              <button
                type="button"
                onClick={openRfqModal}
                className="inline-flex items-center gap-gutter-md bg-volt-lime text-on-volt-lime pl-gutter-lg pr-gutter-xs py-gutter-xs rounded-full font-label transition-transform duration-150 hover:scale-[1.02] focus-visible:outline focus-visible:outline-2 focus-visible:outline-volt-lime"
              >
                <span className="text-label-lg">Claim Trade Offer</span>
                <span className="w-8 h-8 rounded-full bg-obsidian-panel text-on-obsidian-panel inline-flex items-center justify-center">
                  <ArrowRight className="w-4 h-4" />
                </span>
              </button>

              <span className="font-body text-body-sm text-light-on-primary-container">
                Limited-Time Platform Promo
              </span>
            </div>
          </div>
        </section>
      </main>

      {/* Footer - intentionally retains its dark design */}
      <footer
        id="footer"
        className="relative z-10 mt-section bg-obsidian-footer text-on-obsidian-footer"
      >
        <div className="w-full max-w-7xl mx-auto px-gutter-lg md:px-page-margin py-section">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-xl">
            <div className="flex flex-col gap-gutter-md">
              <a
                href="#top"
                className="inline-flex items-center gap-gutter-sm text-on-obsidian-footer"
              >
                <span className="w-9 h-9 rounded-lg bg-light-primary-container text-light-on-primary inline-flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" aria-hidden="true" />
                </span>

                <span className="font-headline text-title-md text-on-obsidian-footer">
                  makutano
                </span>
              </a>

              <p className="font-body text-body-sm text-slate-300 text-pretty">
                Connecting contractors, developers, retailers, businesses, and
                households with verified suppliers and transporters â€” from quote
                to proof of delivery.
              </p>
            </div>

            {[
              {
                title: "Marketplace",
                links: [
                  ["Construction Materials", "#discovery"],
                  ["Building Supplies", "#discovery"],
                  ["Steel, Cement & Aggregates", "#discovery"],
                  ["Electrical & Plumbing", "#discovery"],
                  ["Wholesale & General Goods", "#discovery"],
                ],
              },
              {
                title: "For Buyers",
                links: [
                  ["Browse Trusted Suppliers", "#discovery"],
                  ["Book Transport Services", "#transport"],
                  ["Split-Payment & Order Protection", "#trust"],
                  ["Track Deliveries & Proof of Delivery", "#transport"],
                ],
              },
              {
                title: "Suppliers & Fleet",
                links: [
                  ["Become a Verified Supplier", "#trust"],
                  ["Register as a Transporter", "#transport"],
                  ["Manage Quotes & Freight Bids", "#transport"],
                  ["Verification & Compliance Standards", "#trust"],
                ],
              },
              {
                title: "Support & Company",
                links: [
                  ["How It Works", "#trust"],
                  ["Help Center & Dispute Resolution", "#footer"],
                  ["Contact Support (Dar es Salaam, Tanzania)", "#footer"],
                  ["Terms of Service & Privacy Policy", "#footer"],
                ],
              },
            ].map((group) => (
              <div key={group.title} className="flex flex-col gap-gutter-md">
                <h2 className="font-headline text-title-md text-on-obsidian-footer">
                  {group.title}
                </h2>

                <ul className="flex flex-col gap-gutter-sm">
                  {group.links.map(([label, href]) => (
                    <li key={label}>
                      <a
                        href={href}
                        className="font-body text-body-sm text-slate-300 hover:text-volt-lime transition-colors duration-150"
                      >
                        {label}
                      </a>
                    </li>
                  ))}

                  {group.title === "For Buyers" && (
                    <li>
                      <button
                        type="button"
                        onClick={openRfqModal}
                        className="text-left font-body text-body-sm text-slate-300 hover:text-volt-lime transition-colors duration-150"
                      >
                        Post an RFQ / BOQ
                      </button>
                    </li>
                  )}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-gutter-xl pt-gutter-lg border-t border-slate-700/40 flex flex-col sm:flex-row items-center justify-between gap-gutter-md">
            <p className="font-body text-body-sm text-slate-300">
              Â© 2026 makutano. All rights reserved.
            </p>

            <p className="font-body text-body-sm text-slate-300">
              English / Kiswahili â€¢ TZS / USD â€¢ Escrow &amp; POD Protected
            </p>
          </div>
        </div>
      </footer>

      {/* Floating Invoice Notification */}
      {mounted && invoiceUser?.role.toLowerCase() === "buyer" && (
        <aside className="fixed bottom-6 right-5 z-40">
          <div className="relative">
            <button
              type="button"
              aria-label="Incoming invoices"
              aria-expanded={isHomeInvoiceMenuOpen}
              onClick={() => setIsHomeInvoiceMenuOpen((open) => !open)}
              className="relative flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-white shadow-xl transition hover:scale-105 hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300"
            >
              <ReceiptText className="h-6 w-6" aria-hidden="true" />
              {homeBuyerInvoices.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-white bg-red-600 px-1 text-[11px] font-bold text-white">
                  {homeBuyerInvoices.length > 99 ? "99+" : homeBuyerInvoices.length}
                </span>
              )}
            </button>

            {isHomeInvoiceMenuOpen && (
              <div className="absolute bottom-full right-0 mb-3 w-[min(340px,calc(100vw-32px))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
                <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-700">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Incoming invoices
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Invoices sent by your suppliers
                  </p>
                </div>

                {homeBuyerInvoices.length === 0 ? (
                  <p className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                    No incoming invoices
                  </p>
                ) : (
                  <div className="max-h-80 overflow-y-auto">
                    {homeBuyerInvoices.map((invoice) => (
                      <Link
                        key={invoice.id}
                        href={`/buyer/invoices/${invoice.id}`}
                        onClick={() => setIsHomeInvoiceMenuOpen(false)}
                        className="block border-b border-slate-100 px-4 py-3 transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                      >
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {invoice.invoice_number}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          TZS {Number(invoice.total_payable_tzs).toLocaleString("en-TZ")}
                        </p>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      )}


      {/* RFQ Modal */}
      {isRfqOpen && (
        <div
          id="rfq-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeRfqModal();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian-panel/70 p-gutter-md backdrop-blur-sm"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="rfq-title"
            className={`w-full max-w-md rounded-xl border p-gutter-lg shadow-xl flex flex-col gap-gutter-lg ${
              isDark
                ? "bg-slate-900 text-slate-100 border-slate-700"
                : "bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant"
            }`}
          >
            <div className={`flex items-center justify-between border-b pb-gutter-md ${
              isDark ? "border-slate-700" : "border-light-outline-variant"
            }`}>
              <div>
                <h2
                  id="rfq-title"
                  className={`font-headline text-headline-sm ${primaryText}`}
                >
                  Submit Material &amp; Freight RFQ
                </h2>

                <p className={`font-body text-body-sm mt-gutter-xs ${secondaryText}`}>
                  Tell suppliers what you need.
                </p>
              </div>

              <button
                id="rfq-close"
                type="button"
                onClick={closeRfqModal}
                aria-label="Close RFQ dialog"
                className={`w-9 h-9 rounded-full inline-flex items-center justify-center transition-colors ${
                  isDark
                    ? "text-slate-300 hover:bg-slate-800"
                    : "text-light-on-surface-variant hover:bg-light-surface-container-high"
                }`}
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {!rfqSubmitted ? (
              <form
                id="rfq-form"
                onSubmit={handleRfqSubmit}
                className="flex flex-col gap-gutter-md"
              >
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="rfq-scope"
                    className={`font-body text-body-sm ${primaryText}`}
                  >
                    Items, Quantities &amp; Delivery Route
                  </label>

                  <textarea
                    id="rfq-scope"
                    rows={4}
                    required
                    value={rfqScope}
                    onChange={(e) => setRfqScope(e.target.value)}
                    placeholder="e.g. 300 bags Cement + 15T flatbed to Arusha"
                    className={`rounded-md border px-gutter-md py-gutter-sm font-body text-body-sm focus:ring-2 focus:ring-light-primary/20 ${
                      isDark
                        ? "border-slate-700 bg-slate-950 text-slate-100 placeholder:text-slate-500 focus:border-blue-500"
                        : "border-light-outline-variant bg-light-surface-container-low text-light-on-surface placeholder:text-light-outline focus:border-light-primary"
                    }`}
                  />
                </div>

                <div className="flex items-center justify-end gap-gutter-sm">
                  <button
                    id="rfq-cancel"
                    type="button"
                    onClick={closeRfqModal}
                    className={`rounded-full border px-gutter-lg py-gutter-xs font-label text-label-lg transition-colors ${
                      isDark
                        ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                        : "border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-high"
                    }`}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="rounded-full bg-volt-lime text-on-volt-lime px-gutter-lg py-gutter-xs font-label text-label-lg hover:opacity-90"
                  >
                    Submit RFQ
                  </button>
                </div>
              </form>
            ) : (
              <div
                id="rfq-success"
                className={`rounded-md p-gutter-md font-body text-body-sm ${
                  isDark
                    ? "bg-emerald-950 text-emerald-200"
                    : "bg-[#FEF08A] text-[#0F172A]"
                }`}
              >
                RFQ submitted. Itemized supplier quotes and freight bids are on
                the way.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
