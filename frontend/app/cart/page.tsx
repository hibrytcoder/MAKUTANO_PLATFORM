"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAuthUser } from "@/src/lib/api";

import Link from "next/link";
import { MarketplaceHeader } from "@/components/layout/MarketplaceHeader";
import { useCart } from "@/components/cart/CartProvider";
import {
  ShoppingCart,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";

const formatPrice = (price: number) =>
  new Intl.NumberFormat("en-TZ").format(price);

export default function CartPage() {
  const router = useRouter();
  const [isBuyer, setIsBuyer] = useState(false);

  useEffect(() => {
    function checkBuyer() {
      const user = getAuthUser();
      if (user?.role?.toLowerCase() === "buyer") {
        setIsBuyer(true);
      } else {
        setIsBuyer(false);
        router.replace(user ? "/" : "/Login?returnTo=/cart");
      }
    }
    checkBuyer();
    window.addEventListener("auth-change", checkBuyer);
    return () => window.removeEventListener("auth-change", checkBuyer);
  }, [router]);
  const {
    items,
    updateQuantity,
    removeFromCart,
    isHydrated,
  } = useCart();

  const subtotal = items.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );

  const totalQuantity = items.reduce(
    (total, item) => total + item.quantity,
    0
  );

  if (!isHydrated || !isBuyer) {
    return (
      <main className="min-h-screen bg-slate-50 dark:bg-slate-950">
        <MarketplaceHeader />
        <div className="mx-auto max-w-6xl px-4 py-20 text-center text-slate-500">
          Loading your cart...
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-white">
      <MarketplaceHeader />

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <Link
            href="/construction-materials"
            className="inline-flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400"
          >
            <ArrowLeft size={16} />
            Continue shopping
          </Link>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold sm:text-3xl">
                Shopping Cart
              </h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Review your selected construction materials before ordering.
              </p>
            </div>

            <span className="rounded-full bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
              {totalQuantity} item(s)
            </span>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
              <ShoppingCart size={34} />
            </div>

            <h2 className="mt-5 text-xl font-bold">
              Your cart is empty
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
              Browse the marketplace and add construction materials to your cart.
            </p>

            <Link
              href="/construction-materials"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <ShoppingBag size={17} />
              Explore Products
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <h2 className="font-bold">Cart Items</h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Update quantities or remove products before checkout.
                </p>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((item) => (
                  <article
                    key={item.id}
                    className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center"
                  >
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ShoppingBag className="text-slate-400" size={28} />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold">{item.name}</h3>

                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Supplier: {item.supplier}
                      </p>

                      <p className="mt-2 text-sm font-semibold text-blue-600 dark:text-blue-400">
                        TZS {formatPrice(item.price)} / {item.unit}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-4">
                        <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700">
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(
                                item.id,
                                Math.max(1, item.quantity - 1)
                              )
                            }
                            aria-label="Decrease quantity"
                            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Minus size={14} />
                          </button>

                          <span className="min-w-10 text-center text-sm font-semibold tabular-nums">
                            {item.quantity}
                          </span>

                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item.id, item.quantity + 1)
                            }
                            aria-label="Increase quantity"
                            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Plus size={14} />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeFromCart(item.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-500 hover:text-red-700"
                        >
                          <Trash2 size={14} />
                          Remove
                        </button>
                      </div>
                    </div>

                    <div className="text-left sm:min-w-32 sm:text-right">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Item subtotal
                      </p>
                      <p className="mt-1 font-bold tabular-nums">
                        TZS {formatPrice(item.price * item.quantity)}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-lg font-bold">Order Summary</h2>

              <div className="mt-5 space-y-3 text-sm">
                <div className="flex justify-between gap-3 text-slate-500 dark:text-slate-400">
                  <span>Products</span>
                  <span>{items.length}</span>
                </div>

                <div className="flex justify-between gap-3 text-slate-500 dark:text-slate-400">
                  <span>Total quantity</span>
                  <span>{totalQuantity}</span>
                </div>

                <div className="flex justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <span className="font-semibold">Subtotal</span>
                  <span className="text-lg font-extrabold tabular-nums">
                    TZS {formatPrice(subtotal)}
                  </span>
                </div>
              </div>

              <p className="mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">
                Delivery charges and final order details are handled during checkout.
              </p>

              <Link
                href="/checkout"
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-bold text-white hover:bg-blue-700"
              >
                Proceed to Checkout
                <ArrowRight size={17} />
              </Link>

              <Link
                href="/construction-materials"
                className="mt-3 block text-center text-sm font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
              >
                Continue Shopping
              </Link>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
