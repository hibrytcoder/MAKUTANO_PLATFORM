
"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { MarketplaceHeader } from "@/components/layout/MarketplaceHeader";
import { useCart } from "@/components/cart/CartProvider";
import {
  Search,
  SlidersHorizontal,
  RotateCcw,
  Upload,
  MapPin,
  BadgeCheck,
  Truck,
  Package,
  X,
  ChevronDown,
  Camera,
  ArrowRight,
  FileText,
  CheckCircle2,
  Heart,
  ShoppingCart,
} from "lucide-react";

type Product = {
  id: string;
  name: string;
  category: string;
  price: number;
  bulkPrice: number;
  bulkMOQ: number;
  bulkLabel: string;
  unit: string;
  location: string;
  dispatch: string;
  image: string;
  supplierId: string;
  supplierName: string;
  isVerified: boolean;
  stockCount: number;
};

type ApiProduct = {
  id: string;
  supplier_id: string;
  name: string;
  description?: string | null;
  category: string;
  subcategory: string;
  unit: string;
  retail_price_tzs: number;
  b2b_price_tzs: number;
  b2b_moq: number;
  stock_count: number;
  depot_location: string;
  rating: number;
  review_count: number;
  is_active: boolean;
  supplier: {
    id: string;
    company_name: string;
    depot_location: string;
    region: string;
    is_verified: boolean;
  };
  images: {
    id: string;
    image_url: string;
    is_primary: boolean;
    sort_order: number;
  }[];
};

type ProductSearchResponse = {
  success: boolean;
  message: string;
  data: {
    products: ApiProduct[];
    pagination: {
      total: number;
      page: number;
      limit: number;
      total_pages: number;
    };
    filters: Record<string, unknown>;
  };
};
const categories = [
  "Electrical",
  "Plumbing",
  "Paint & Coatings",
  "Tiles & Flooring",
  "Doors & Windows",
  "Hardware",
];

const footerGroups = [
  {
    title: "Marketplace",
    links: [
      "Construction Materials",
      "Building Materials",
      "Transport Services",
      "Wholesale & General Goods",
    ],
  },
  {
    title: "For Buyers",
    links: [
      "Find Suppliers",
      "Upload BOQ / RFQ",
      "Track Orders",
      "Buyer Protection",
    ],
  },
  {
    title: "Suppliers & Fleet",
    links: [
      "Sell on makutano",
      "Become a Supplier",
      "Fleet Registration",
      "Business Dashboard",
    ],
  },
  {
    title: "Support & Company",
    links: [
      "Help Center",
      "Contact Us",
      "About makutano",
      "Terms & Conditions",
    ],
  },
];

function formatPrice(price: number, currency: string) {
  if (currency === "USD") {
    return `$${(price / 2500).toFixed(2)}`;
  }

  return `TZS ${price.toLocaleString("en-US")}`;
}

export default function BuildingMaterialsPage() {
  const { addToCart } = useCart();

  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productError, setProductError] = useState("");
  const [likedProducts, setLikedProducts] = useState<string[]>([]);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [region, setRegion] = useState("Dar es Salaam");
  const [orderMode, setOrderMode] = useState<"retail" | "bulk">("bulk");
  const [sort, setSort] = useState("best");
  const [currency, setCurrency] = useState("TZS");
  const [language, setLanguage] = useState("English");
  const [showLocale, setShowLocale] = useState(false);

  const [showBoqModal, setShowBoqModal] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState("");
  const [boqSubmitted, setBoqSubmitted] = useState(false);
  const [loginSubmitted, setLoginSubmitted] = useState(false);

  const [quantity, setQuantity] = useState("");
  const [deliverySite, setDeliverySite] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadProducts() {
      try {
        setLoadingProducts(true);
        setProductError("");

        const apiURL = process.env.NEXT_PUBLIC_API_URL;

        if (!apiURL) {
          throw new Error("API URL is not configured.");
        }

        const response = await fetch(
          `${apiURL.replace(/\/$/, "")}/products/search?limit=100&sort_by=newest`,
          {
            method: "GET",
            headers: { Accept: "application/json" },
            signal: controller.signal,
            cache: "no-store",
          }
        );

        const result: ProductSearchResponse = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Could not load products.");
        }

        const apiOrigin = apiURL.replace(/\/api\/v1\/?$/, "");

        const mappedProducts: Product[] = (result.data.products || []).map(
          (item) => {
            const primaryImage =
              item.images?.find((image) => image.is_primary) ??
              item.images?.[0];

            return {
              id: item.id,
              name: item.name,
              category: item.category,
              price: item.retail_price_tzs,
              bulkPrice: item.b2b_price_tzs,
              bulkMOQ: item.b2b_moq,
              bulkLabel: `${item.b2b_moq}+ ${item.unit}`,
              unit: item.unit,
              location: item.depot_location,
              dispatch: item.stock_count > 0
                ? `${item.stock_count} ${item.unit} available`
                : "Out of stock",
              image: primaryImage
                ? `${apiOrigin}${primaryImage.image_url}`
                : "",
              supplierId: item.supplier_id,
              supplierName: item.supplier.company_name,
              isVerified: item.supplier.is_verified,
              stockCount: item.stock_count,
            };
          }
        );

        setProducts(mappedProducts);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;

        setProductError(
          error instanceof Error ? error.message : "Could not load products."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoadingProducts(false);
        }
      }
    }

    loadProducts();

    return () => controller.abort();
  }, []);
  const filteredProducts = useMemo(() => {
    let result = [...products];

    if (search.trim()) {
      result = result.filter((product) =>
        product.name.toLowerCase().includes(search.toLowerCase())
      );
    }

    if (selectedCategory !== "All") {
      result = result.filter(
        (product) => product.category === selectedCategory
      );
    }

    if (sort === "price-asc") {
      result.sort((a, b) => a.price - b.price);
    }

    if (sort === "bulk") {
      result.sort((a, b) => a.bulkPrice - b.bulkPrice);
    }

    return result;
  }, [products, search, selectedCategory, sort]);

  const openBoq = (product = "") => {
    setSelectedProduct(product);
    setBoqSubmitted(false);
    setQuantity("");
    setDeliverySite("");
    setShowBoqModal(true);
  };

  const resetFilters = () => {
    setSearch("");
    setSelectedCategory("All");
    setRegion("Dar es Salaam");
    setSort("best");
  };

  const applyFilters = () => {
    document.getElementById("catalog-grid")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const selectCategory = (category: string) => {
    setSelectedCategory(category);
    applyFilters();
  };

  const submitBoq = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBoqSubmitted(true);
  };

  const submitLogin = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoginSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900
     bg-gradient-to-br from-ambient-yellow/20 via-ambient-blue/15 to-ambient-pink/20  dark:text-slate-100 transition-colors">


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

      <MarketplaceHeader/>

      <div className="h-12"/>

    

      {/* Hero and search */}
      <section className=" border-y border-slate-200 dark:border-slate-800 py-10 px-4 
      sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center flex flex-col items-center gap-5">
          <h1 className="text-3xl lg:text-[42px] leading-tight font-bold tracking-tight text-slate-950 dark:text-white">
            Finishing, electrical & plumbing supplies.{" "}
            <span className="text-blue-600 dark:text-blue-400">
              Verified suppliers.
            </span>{" "}
            Site & retail ready.
          </h1>


          {/* craeting the searching from her  */}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyFilters();
            }}
            className="mt-3 flex w-full max-w-3xl bg-white dark:bg-slate-900 
            items-center justify-between gap-3 
            rounded-xl p-3 "
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <Search className="w-5 h-5 text-slate-400 shrink-0" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search PVC pipes, electrical cables, tiles, paint..."
                  className="w-full border-0 bg-transparent px-2 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:ring-0 focus:outline-none"
      />
              </div>

              <button
                type="button"
                onClick={() => openBoq("Image-based product request")}
                className="inline-flex items-center gap-2 px-3 py-2 mt-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold"
              >
                <Camera className="w-4 h-4" />
                Search with image
              </button>
            </div>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-lg font-bold text-slate-950 bg-gradient-to-r from-yellow-300 to-amber-500 hover:opacity-90"
            >
              <Search className="w-4 h-4" />
              Search
            </button>
          </form>
        </div>
      </section>

      {/* Main marketplace */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row items-start gap-6">

          {/* Filter sidebar */}
          <aside className="w-full lg:w-[280px] shrink-0 lg:sticky lg:top-24 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col gap-5">

            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-blue-600" />
                <h2 className="font-semibold text-slate-950 dark:text-white">
                  Filter Supplies
                </h2>
              </div>

              <button
                type="button"
                onClick={resetFilters}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
              >
                <RotateCcw className="w-3 h-3 inline mr-1" />
                Reset all
              </button>
            </div>

            <div className="flex flex-col gap-3">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-200">
                Sub-Categories
              </span>

              {categories.map((category) => (
                <label
                  key={category}
                  className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 dark:text-slate-300"
                >
                  <input
                    type="checkbox"
                    checked={
                      selectedCategory === "All" ||
                      selectedCategory === category
                    }
                    onChange={() =>
                      setSelectedCategory(
                        selectedCategory === category ? "All" : category
                      )
                    }
                    className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
                  />
                  {category}
                </label>
              ))}
            </div>

            <div className="flex flex-col gap-3">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-200">
                Order Mode
              </span>

              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setOrderMode("retail")}
                  className={`py-2 px-1 rounded text-xs font-semibold ${
                    orderMode === "retail"
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  Retail / Small
                </button>

                <button
                  type="button"
                  onClick={() => setOrderMode("bulk")}
                  className={`py-2 px-1 rounded text-xs font-semibold ${
                    orderMode === "bulk"
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  Bulk / BOQ
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label
                htmlFor="bm-region"
                className="text-xs font-semibold text-slate-900 dark:text-slate-200"
              >
                Delivery Region
              </label>

              <select
                id="bm-region"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-800 dark:text-slate-200"
              >
                {[
                  "Dar es Salaam",
                  "Arusha",
                  "Mwanza",
                  "Dodoma",
                  "Mbeya",
                  "Tanga",
                ].map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-3">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-200">
                Verification & Logistics
              </span>

              {[
                "Verified Supplier Only",
                "Same-Day Van / Pickup Dispatch",
                "Escrow & POD Protected",
              ].map((item) => (
                <label
                  key={item}
                  className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300"
                >
                  <input
                    type="checkbox"
                    defaultChecked
                    className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
                  />
                  {item}
                </label>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-3">
              <button
                type="button"
                onClick={applyFilters}
                className="w-full py-3 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
              >
                Apply Filters
              </button>

              <button
                type="button"
                onClick={() => openBoq()}
                className="w-full py-3 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-200 text-xs font-semibold"
              >
                <Upload className="w-4 h-4 inline mr-2" />
                Upload BOQ / RFQ List
              </button>
            </div>
          </aside>

          {/* Catalogue area */}
          <div className="flex-1 min-w-0 flex flex-col gap-5">

            {/* Breadcrumb and sorting */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                <a href="#" className="hover:text-blue-600">Home</a>
                <span className="mx-2">/</span>
                <span className="text-slate-900 dark:text-white font-semibold">
                  Building Materials
                </span>
                <span className="ml-2">â€¢ 2,140 Verified Listings</span>
              </p>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="bm-sort"
                  className="text-xs text-slate-500 dark:text-slate-400"
                >
                  Sort by:
                </label>

                <select
                  id="bm-sort"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
                >
                  <option value="best">Best Match</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="bulk">Bulk Discount</option>
                </select>
              </div>
            </div>

            {/* Category pills */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => selectCategory("All")}
                className={`px-4 py-2 rounded-full text-xs font-semibold ${
                  selectedCategory === "All"
                    ? "bg-blue-600 text-white"
                    : "bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                }`}
              >
                All
              </button>

              {categories.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => selectCategory(category)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold ${
                    selectedCategory === category
                      ? "bg-blue-600 text-white"
                      : "bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-blue-500"
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>

            {/* Sponsored advertisement */}
            <section className="relative rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 shadow-md bg-slate-900 text-white">
              <img
                src="https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=1200"
                alt="Building materials advertising banner"
                className="absolute inset-0 w-full h-full object-cover opacity-50"
              />

              <div
                className="relative z-10 p-6 lg:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5"
                style={{
                  background:
                    "linear-gradient(90deg, rgba(15,23,42,0.94) 0%, rgba(15,23,42,0.82) 60%, rgba(161,98,7,0.55) 100%)",
                }}
              >
                <div className="flex flex-col gap-3 max-w-xl">
                  <span className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-full bg-yellow-400 text-slate-950 text-xs font-semibold">
                    Sponsored Ad Â· Building Materials
                  </span>

                  <h2 className="text-xl lg:text-2xl font-bold">
                    Kariakoo Electrical & Plumbing Hub â€” 15% Off Bundle Orders
                  </h2>

                  <p className="text-sm text-slate-200 leading-relaxed">
                    Same-day van dispatch on 100m cable coils, uPVC pressure
                    pipes & 20L exterior paints across Dar es Salaam.
                  </p>
                </div>

                <div className="shrink-0 flex flex-col items-start md:items-end gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      openBoq("Kariakoo Electrical & Plumbing Hub â€” 15% Off Bundle")
                    }
                    className="px-6 py-3 rounded-lg bg-yellow-400 hover:bg-amber-400 text-slate-950 text-sm font-bold"
                  >
                    Claim Bundle Offer
                    <ArrowRight className="w-4 h-4 inline ml-2" />
                  </button>

                  <span className="text-xs text-white">
                    Featured Contractor Promo
                  </span>
                </div>
              </div>
            </section>

            {/* Product grid */}
            <section
              id="catalog-grid"
              className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-stretch"
            >
              {loadingProducts && (
                <div className="col-span-full py-12 text-center">
                  <Package className="w-9 h-9 mx-auto text-blue-500 animate-pulse mb-3" />
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    Loading products from suppliers...
                  </p>
                </div>
              )}

              {!loadingProducts && productError && (
                <div className="col-span-full rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-6 text-center">
                  <p className="font-semibold text-red-700 dark:text-red-300">
                    Unable to load products
                  </p>
                  <p className="text-sm text-red-600 dark:text-red-400 mt-2">
                    {productError}
                  </p>
                </div>
              )}

              {!loadingProducts && !productError && filteredProducts.map((product) => (
                <article
                  key={product.id}
                  className="h-full bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-4 hover:shadow-lg hover:shadow-slate-200/50 dark:hover:shadow-black/20 transition-shadow"
                >
                  <div className="flex flex-col gap-3">
                    <div className="relative h-40 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      {product.image ? (
                        <img
                          src={product.image}
                          alt={product.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          <Package className="w-10 h-10" />
                        </div>
                      )}

                      <button
                        type="button"
                        aria-label={
                          likedProducts.includes(product.id)
                            ? "Unlike product"
                            : "Like product"
                        }
                        onClick={() =>
                          setLikedProducts((current) =>
                            current.includes(product.id)
                              ? current.filter((id) => id !== product.id)
                              : [...current, product.id]
                          )
                        }
                        className={`absolute top-2 right-2 w-9 h-9 rounded-full flex items-center justify-center shadow-md transition-colors ${
                          likedProducts.includes(product.id)
                            ? "bg-red-500 text-white"
                            : "bg-white/95 text-red-500 border border-red-500"
                        }`}
                      >
                        <Heart
                          className="w-5 h-5"
                          fill={
                            likedProducts.includes(product.id)
                              ? "currentColor"
                              : "none"
                          }
                        />
                      </button>

                      {product.isVerified && (
                        <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-yellow-400 text-slate-950 text-[11px] shadow-sm font-semibold">
                          <BadgeCheck className="w-3.5 h-3.5" />
                          Verified Supplier
                        </span>
                      )}
                    </div>

                    <span className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold">
                      {product.category}
                    </span>

                    <h3 className="text-sm font-semibold text-slate-950 dark:text-white leading-relaxed">
                      {product.name}
                    </h3>

                    <div className="flex flex-col gap-2">
                      <p className="text-base font-bold text-slate-950 dark:text-white">
                        {formatPrice(
                          orderMode === "bulk"
                            ? product.bulkPrice
                            : product.price,
                          currency
                        )}{" "}
                        <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                          / {product.unit}
                        </span>
                      </p>

                      <span className="inline-flex self-start px-3 py-1.5 rounded-full bg-yellow-50 dark:bg-yellow-500/10 text-amber-800 dark:text-amber-300 text-xs border border-yellow-300 dark:border-yellow-500/30">
                        {formatPrice(product.bulkPrice, currency)} for{" "}
                        {product.bulkLabel}
                      </span>
                    </div>

                    <div className="space-y-2 pt-2">
                      <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        {product.location}
                      </p>

                      <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <Truck className="w-3.5 h-3.5 shrink-0" />
                        {product.dispatch}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => openBoq(product.name)}
                      className="py-2.5 px-2 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-200 text-xs font-semibold border border-yellow-400 hover:bg-yellow-50 dark:hover:bg-yellow-500/10"
                    >
                      Add to RFQ
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const added = addToCart({
                          id: product.id,
                          name: product.name,
                          supplier: product.supplierName,
                          price:
                            orderMode === "bulk" && product.bulkMOQ <= 1
                              ? product.bulkPrice
                              : product.price,
                          quantity: 1,
                          image: product.image,
                          unit: product.unit,
                          supplierId: product.supplierId,
                        });

                        if (!added) {
                          window.alert(
                            "Your cart already contains products from another supplier. Complete or clear that cart before adding this product."
                          );
                        }
                      }}
                      disabled={product.stockCount <= 0}
                      className="py-2.5 px-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white text-xs font-semibold flex items-center justify-center gap-1"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      Add to Cart
                    </button>
                  </div>
                </article>
              ))}

              {filteredProducts.length === 0 && (
                <div className="col-span-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
                  <Package className="w-10 h-10 mx-auto text-slate-400 mb-3" />

                  <p className="font-semibold text-slate-900 dark:text-white">
                    No products found
                  </p>

                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                    Try another search term or category.
                  </p>

                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-4 text-sm text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                  >
                    Reset filters
                  </button>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-slate-950 text-slate-300 mt-10 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8">

            <div>
              <div className="flex items-center gap-2 mb-4">
                <span className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold">
                  SG
                </span>

                <span className="text-xl font-bold text-white">
                  SupplyGrid
                </span>
              </div>

              <p className="text-sm text-slate-400 leading-relaxed">
                Connecting buyers, verified suppliers and logistics providers
                through one trusted marketplace.
              </p>
            </div>

            {footerGroups.map((group) => (
              <div key={group.title}>
                <h3 className="text-white font-semibold text-sm mb-4">
                  {group.title}
                </h3>

                <ul className="space-y-3">
                  {group.links.map((link) => (
                    <li key={link}>
                      <a
                        href="#"
                        className="text-sm text-slate-400 hover:text-white transition-colors"
                      >
                        {link}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-10 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Â© 2026 SupplyGrid. All rights reserved.
            </p>

            <p className="text-xs text-slate-500">
              Building Materials Marketplace
            </p>
          </div>
        </div>
      </footer>

      {/* BOQ / RFQ Modal */}
      {showBoqModal && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowBoqModal(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 mb-5">
              <div>
                <p className="text-xs text-blue-600 dark:text-blue-400 font-semibold mb-1">
                  makutano MARKETPLACE
                </p>

                <h2 className="text-xl font-bold text-slate-950 dark:text-white">
                  Request for Quotation
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowBoqModal(false)}
                className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {boqSubmitted ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="w-14 h-14 mx-auto text-green-600 mb-4" />

                <h3 className="text-lg font-bold text-slate-950 dark:text-white">
                  Request submitted
                </h3>

                <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                  Your quotation request has been recorded in this demo
                  interface.
                </p>

                <button
                  type="button"
                  onClick={() => setShowBoqModal(false)}
                  className="mt-6 px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={submitBoq} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Product / Supply
                  </label>

                  <input
                    required
                    value={selectedProduct}
                    onChange={(e) => setSelectedProduct(e.target.value)}
                    placeholder="Enter product or supply required"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Quantity
                  </label>

                  <input
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="e.g. 50 boxes, 20 coils"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Delivery Site
                  </label>

                  <input
                    required
                    value={deliverySite}
                    onChange={(e) => setDeliverySite(e.target.value)}
                    placeholder="Enter delivery location"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                >
                  Submit RFQ
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Login Modal */}
      {showLoginModal && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowLoginModal(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-slate-950 dark:text-white">
                Sign in to makutano
              </h2>

              <button
                type="button"
                onClick={() => setShowLoginModal(false)}
                className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loginSubmitted ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="w-12 h-12 mx-auto text-green-600 mb-4" />

                <h3 className="text-lg font-bold text-slate-950 dark:text-white">
                  Form submitted
                </h3>

                <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                  Connect this form to your authentication backend to enable
                  actual login.
                </p>

                <button
                  type="button"
                  onClick={() => setShowLoginModal(false)}
                  className="mt-6 px-6 py-3 rounded-lg bg-blue-600 text-white text-sm font-semibold"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={submitLogin} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Email or phone number
                  </label>

                  <input
                    required
                    type="text"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter email or phone"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Password
                  </label>

                  <input
                    required
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                >
                  Sign in
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}














