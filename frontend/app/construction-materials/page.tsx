
'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  SlidersHorizontal,
  Package,
  RefreshCw,
  ShoppingCart,
} from 'lucide-react';
import { MarketplaceHeader } from '@/components/layout/MarketplaceHeader';
import { useCart } from '@/components/cart/CartProvider';

interface Product {
  id: string;
  supplier_id: string;
  sku: string;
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
  created_at: string;
}

interface ProductSearchResponse {
  success: boolean;
  message: string;
  data: {
    products: Product[];
    pagination: {
      total: number;
      page: number;
      limit: number;
      total_pages: number;
    };
    filters: Record<string, unknown>;
  };
}

const CATEGORIES = [
  'All',
  'Cement',
  'Steel',
  'Aggregates',
  'Masonry',
];

const formatTZS = (amount: number) =>
  new Intl.NumberFormat('en-TZ').format(amount);

const formatCategory = (category: string) =>
  category
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function ConstructionMaterialsPage() {
  const { addToCart } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCat, setSelectedCat] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchProducts() {
      try {
        setLoading(true);
        setError('');

        const apiURL = process.env.NEXT_PUBLIC_API_URL;

        if (!apiURL) {
          throw new Error('API URL is not configured.');
        }

        const response = await fetch(
          `${apiURL.replace(/\/$/, '')}/products/search?limit=100&sort_by=newest`,
          {
            method: 'GET',
            headers: {
              Accept: 'application/json',
            },
            signal: controller.signal,
            cache: 'no-store',
          }
        );

        const result: ProductSearchResponse = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || 'Failed to load products.');
        }

        setProducts(result.data.products || []);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }

        setError(
          err instanceof Error
            ? err.message
            : 'Something went wrong while loading products.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchProducts();

    return () => controller.abort();
  }, [retryCount]);

  const filtered =
    selectedCat === 'All'
      ? products
      : products.filter(
          (product) =>
            product.category.toLowerCase().replace(/_/g, ' ') ===
            selectedCat.toLowerCase()
        );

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
        className="pointer-events-none absolute -top-12 right-0 w-96 h-96 scale-150 rounded-full bg-gradient-to-bl from-ambient-blue/45 via-ambient-pink/30 to-transparent blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/3 w-96 h-96 scale-150 rounded-full bg-gradient-to-tr from-ambient-pink/30 via-ambient-blue/30 to-ambient-yellow/25 blur-3xl"
      />


      <MarketplaceHeader />


      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">
              Construction Materials
            </h1>

            <p className="text-sm text-slate-500 dark:text-slate-400">
              Browse construction materials, compare supplier prices and
              discover available stock.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <SlidersHorizontal className="w-4 h-4 text-slate-400" />

            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCat(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  selectedCat === cat
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-500'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {loading && (
          <div className="py-20 flex flex-col items-center gap-3 text-slate-500">
            <RefreshCw className="w-7 h-7 animate-spin" />
            <p className="text-sm">Loading construction materials...</p>
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-red-200 dark:border-red-900 bg-white dark:bg-slate-900 p-8 text-center space-y-4">
            <p className="font-semibold text-red-600">
              Unable to load products
            </p>

            <p className="text-sm text-slate-500 dark:text-slate-400">
              {error}
            </p>

            <button
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
            >
              <RefreshCw className="w-4 h-4" />
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="py-20 text-center space-y-3">
            <Package className="w-10 h-10 mx-auto text-slate-400" />

            <h2 className="font-bold text-lg">
              No products found
            </h2>

            <p className="text-sm text-slate-500 dark:text-slate-400">
              {products.length === 0
                ? 'There are currently no products available.'
                : `No products found in the ${selectedCat} category.`}
            </p>
          </div>
        )}

        {!loading && !error && filtered.length > 0 && (
          <>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Showing {filtered.length} product(s)
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 transition-colors"
                >
                  <Link
                    href={`/products/${item.id}`}
                    className="block"
                  >
                  <div className="w-full h-44 bg-slate-100 dark:bg-slate-800 flex flex-col items-center justify-center gap-2">
                    <Package className="w-12 h-12 text-slate-400" />
                    <span className="text-xs text-slate-400">
                      Product image unavailable
                    </span>
                  </div>

                  <div className="p-4 space-y-3">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {formatCategory(item.category)}
                    </span>

                    <h2 className="font-bold text-sm line-clamp-2">
                      {item.name}
                    </h2>

                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {item.depot_location}
                    </p>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs tabular-nums">
                      <div className="flex justify-between text-slate-500 dark:text-slate-400 gap-2">
                        <span>Retail / {item.unit}</span>
                        <span className="font-medium text-right">
                          TZS {formatTZS(item.retail_price_tzs)}
                        </span>
                      </div>

                      <div className="flex justify-between text-sm font-bold text-blue-600 dark:text-blue-400 gap-2">
                        <span>B2B ({item.b2b_moq}+)</span>
                        <span className="text-right">
                          TZS {formatTZS(item.b2b_price_tzs)}
                        </span>
                      </div>
                    </div>

                    <div className="flex justify-between items-center pt-2 text-xs border-t border-slate-100 dark:border-slate-800">
                      <span className="text-slate-500 dark:text-slate-400">
                        Available stock
                      </span>

                      <span className="font-semibold">
                        {item.stock_count} {item.unit}
                      </span>
                    </div>
                  </div>
                  </Link>

                  <div className="px-4 pb-4">
                    <button
                      type="button"
                      disabled={item.stock_count <= 0}
                      onClick={() => {
                        const added = addToCart({
                          id: item.id,
                          name: item.name,
                          supplier: "Supplier",
                          price: item.retail_price_tzs,
                          quantity: 1,
                          unit: item.unit,
                          supplierId: item.supplier_id,
                        });

                        if (!added) {
                          window.alert(
                            "Your cart already contains products from another supplier. Complete or clear that cart before adding this product."
                          );
                        }
                      }}
                      className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                    >
                      <ShoppingCart className="w-4 h-4" />
                      Add to Cart
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

