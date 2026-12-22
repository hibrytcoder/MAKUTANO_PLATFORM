'use client';

import Link from 'next/link';
import { Suspense, use, useEffect, useState } from 'react';
import { ShieldCheck, MessageSquare, FileText, Truck, Package, ShoppingCart } from 'lucide-react';
import { MarketplaceHeader } from '@/components/layout/MarketplaceHeader';
import { useCart } from '@/components/cart/CartProvider';
import { apiRequest } from '@/src/lib/api';

type Product = {
  id: string;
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
  rating?: number;
  review_count?: number;
};

type Supplier = {
  id: string;
  company_name: string;
  depot_location: string;
  region: string;
  is_verified: boolean;
};

type ProductImage = {
  id: string;
  product_id: string;
  image_url: string;
  is_primary: boolean;
  sort_order: number;
};

type ProductDetailsData = {
  product: Product;
  supplier: Supplier;
  images: ProductImage[];
};

type ProductDetailsResponse = {
  success: boolean;
  message?: string;
  data: ProductDetailsData;
};

const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || '')
  .replace(/\/api\/v1\/?$/, '');

function resolveImageUrl(url?: string) {
  if (!url) return '';

  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }

  return `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
}

function formatTZS(value: number) {
  return `TZS ${Number(value || 0).toLocaleString('en-TZ')}`;
}

function ProductDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { addToCart } = useCart();

  const [details, setDetails] = useState<ProductDetailsData | null>(null);
  const [qty, setQty] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadProduct() {
      setIsLoading(true);
      setError('');

      try {
        const response = await apiRequest<ProductDetailsResponse>(
          `/products/details/${id}`
        );

        if (!response.success || !response.data?.product) {
          throw new Error(response.message || 'Unable to load product details.');
        }

        if (!cancelled) {
          setDetails(response.data);
          setQty(1);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load product details.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    loadProduct();

    return () => {
      cancelled = true;
    };
  }, [id]);

  const product = details?.product;
  const supplier = details?.supplier;

  const images = [...(details?.images || [])].sort(
    (a, b) => Number(b.is_primary) - Number(a.is_primary) ||
      a.sort_order - b.sort_order
  );

  const primaryImage = images[0]?.image_url;
  const imageUrl = resolveImageUrl(primaryImage);

  const isBulk =
    !!product &&
    product.b2b_moq > 0 &&
    qty >= product.b2b_moq &&
    product.b2b_price_tzs > 0;

  const unitPrice = product
    ? isBulk
      ? product.b2b_price_tzs
      : product.retail_price_tzs
    : 0;

  const total = qty * unitPrice;

  function handleAddToCart() {
    if (!product || !supplier) return;

    const added = addToCart({
      id: product.id,
      name: product.name,
      supplier: supplier.company_name,
      price: unitPrice,
      quantity: qty,
      image: imageUrl || undefined,
      unit: product.unit,
      supplierId: supplier.id,
    });

    if (!added) {
      window.alert(
        "Your cart already contains products from another supplier. Complete or clear that cart before adding this product."
      );
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950
      bg-gradient-to-br from-ambient-yellow/20 via-ambient-blue/15 to-ambient-pink/20
      text-slate-900 dark:text-slate-100">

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


      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">

        {isLoading && (
          <div className="min-h-96 flex flex-col items-center justify-center gap-4">
            <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Loading product details...
            </p>
          </div>
        )}

        {!isLoading && error && (
          <div className="min-h-96 flex flex-col items-center justify-center gap-4 text-center">
            <Package className="w-12 h-12 text-slate-400" />
            <h1 className="text-xl font-bold">Product unavailable</h1>
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            <Link
              href="/"
              className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              Return to marketplace
            </Link>
          </div>
        )}

        {!isLoading && !error && product && supplier && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

            <div className="lg:col-span-6 space-y-4">
              <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={product.name}
                    className="w-full h-96 object-cover"
                  />
                ) : (
                  <div className="w-full h-96 flex flex-col items-center justify-center gap-3 text-slate-400">
                    <Package className="w-16 h-16" />
                    <p className="text-sm">No product image available</p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <span className="px-3 py-1 rounded-full text-xs bg-slate-100 dark:bg-slate-800">
                  {product.category.replace(/_/g, ' ')}
                </span>
                <span className="px-3 py-1 rounded-full text-xs bg-slate-100 dark:bg-slate-800">
                  {product.subcategory}
                </span>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-6">

              <div className="space-y-2">
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                  supplier.is_verified
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {supplier.is_verified ? 'Verified Supplier' : 'Supplier'}
                  {' - '}
                  {supplier.company_name}
                </span>

                <h1 className="text-2xl font-bold">{product.name}</h1>

                <p className="text-sm text-slate-500 dark:text-slate-400">
                  SKU: {product.sku} | {supplier.region || product.depot_location}
                </p>

                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Depot: {supplier.depot_location || product.depot_location}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 tabular-nums">
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Retail Price
                  </p>
                  <p className="text-lg font-bold">
                    {formatTZS(product.retail_price_tzs)}
                  </p>
                  <p className="text-xs text-slate-500">
                    Per {product.unit}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30">
                  <p className="text-xs text-blue-700 dark:text-blue-300 font-semibold">
                    Bulk B2B Price
                  </p>
                  <p className="text-lg font-bold text-blue-700 dark:text-blue-300">
                    {formatTZS(product.b2b_price_tzs)}
                  </p>
                  <p className="text-xs text-blue-600 dark:text-blue-300">
                    MOQ: {product.b2b_moq} {product.unit}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500 dark:text-slate-400">
                    Available Stock
                  </span>
                  <span className="font-semibold">
                    {product.stock_count.toLocaleString()} {product.unit}
                  </span>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-slate-500 dark:text-slate-400">
                    Current Price Tier
                  </span>
                  <span className="font-semibold text-blue-600 dark:text-blue-400">
                    {isBulk ? 'Bulk B2B' : 'Retail'}
                  </span>
                </div>
              </div>

              {product.description && (
                <div className="space-y-2">
                  <h2 className="font-semibold">Product Description</h2>
                  <p className="text-sm leading-6 text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                    {product.description}
                  </p>
                </div>
              )}

              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="orderQty" className="text-sm font-semibold">
                    Order Quantity ({product.unit})
                  </label>

                  <input
                    id="orderQty"
                    type="number"
                    min={1}
                    max={product.stock_count > 0 ? product.stock_count : undefined}
                    value={qty}
                    onChange={(e) => {
                      const value = Math.max(1, Number(e.target.value) || 1);
                      setQty(
                        product.stock_count > 0
                          ? Math.min(value, product.stock_count)
                          : value
                      );
                    }}
                    className="w-28 h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-right font-semibold tabular-nums"
                  />
                </div>

                {isBulk && (
                  <p className="text-xs text-blue-600 dark:text-blue-400">
                    Bulk pricing applied because your quantity meets the MOQ.
                  </p>
                )}

                <div className="flex items-center justify-between text-sm pt-2 border-t border-slate-100 dark:border-slate-800 tabular-nums">
                  <span className="text-slate-500 dark:text-slate-400">
                    Estimated Material Subtotal
                  </span>
                  <span className="text-xl font-bold text-blue-600 dark:text-blue-400">
                    {formatTZS(total)}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={!product || !supplier || product.stock_count <= 0}
                    className="flex-1 h-11 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <ShoppingCart className="w-4 h-4" />
                    Add to Cart
                  </button>

                  <Link
                    href="/seller"
                    className="h-11 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Message Seller
                  </Link>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-emerald-600" />
                  Transport availability can be checked during ordering.
                </p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Loading product details...
          </p>
        </main>
      }
    >
      <ProductDetailContent params={params} />
    </Suspense>
  );
}
