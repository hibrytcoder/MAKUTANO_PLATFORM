
'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ShoppingCart,
  X,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  ShoppingBag,
} from 'lucide-react';

export type CartItem = {
  id: string;
  name: string;
  supplier: string;
  price: number;
  quantity: number;
  image?: string;
  unit: string;
};

type CartPopupProps = {
  items: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (id: string, quantity: number) => void;
  onRemove: (id: string) => void;
};

const formatPrice = (price: number) =>
  new Intl.NumberFormat('en-TZ').format(price);

export default function CartPopup({
  items,
  onClose,
  onUpdateQuantity,
  onRemove,
}: CartPopupProps) {
  const popupRef = useRef<HTMLDivElement>(null);

  const subtotal = items.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        popupRef.current &&
        !popupRef.current.contains(event.target as Node)
      ) {
        onClose();
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [onClose]);

  return (
    <div
      ref={popupRef}
      className="absolute right-0 top-full z-[100] mt-3 w-[min(390px,calc(100vw-24px))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#111827]"
    >
      {/* HEADER */}
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            My Cart
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {items.reduce((sum, item) => sum + item.quantity, 0)} items selected
          </p>
        </div>

        <button
          onClick={onClose}
          aria-label="Close cart"
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X size={18} />
        </button>
      </div>

      {/* EMPTY CART */}
      {items.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
            <ShoppingCart size={28} />
          </div>

          <h4 className="mt-4 text-sm font-bold text-slate-900 dark:text-white">
            Your cart is empty
          </h4>

          <p className="mx-auto mt-2 max-w-[230px] text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            You haven't selected any products yet. Explore the marketplace
            and add construction materials to your cart.
          </p>

          <Link
            href="/construction-materials"
            onClick={onClose}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
          >
            <ShoppingBag size={15} />
            Explore Products
          </Link>
        </div>
      ) : (
        <>
          {/* PRODUCTS */}
          <div className="max-h-[360px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
            {items.map((item) => (
              <div key={item.id} className="flex gap-3 px-5 py-4">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-slate-400">
                      <ShoppingBag size={22} />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <h4 className="truncate text-xs font-bold text-slate-900 dark:text-white">
                    {item.name}
                  </h4>

                  <p className="mt-1 truncate text-[10px] text-slate-500 dark:text-slate-400">
                    {item.supplier}
                  </p>

                  <p className="mt-1 text-xs font-bold text-[#2563EB] dark:text-blue-400">
                    TZS {formatPrice(item.price)}
                    <span className="font-normal text-slate-400">
                      {' '}/ {item.unit}
                    </span>
                  </p>

                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex items-center rounded-md border border-slate-200 dark:border-slate-700">
                      <button
                        onClick={() =>
                          onUpdateQuantity(
                            item.id,
                            Math.max(1, item.quantity - 1)
                          )
                        }
                        aria-label="Decrease quantity"
                        className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Minus size={11} />
                      </button>

                      <span className="min-w-7 text-center text-[11px] font-semibold">
                        {item.quantity}
                      </span>

                      <button
                        onClick={() =>
                          onUpdateQuantity(item.id, item.quantity + 1)
                        }
                        aria-label="Increase quantity"
                        className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Plus size={11} />
                      </button>
                    </div>

                    <button
                      onClick={() => onRemove(item.id)}
                      aria-label="Remove product"
                      className="text-red-500 hover:text-red-700"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    TZS {formatPrice(item.price * item.quantity)}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* TOTAL AND ACTIONS */}
          <div className="border-t border-slate-100 bg-slate-50 p-5 dark:border-slate-800 dark:bg-[#0D1422]">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                Subtotal
              </span>

              <span className="text-base font-extrabold text-slate-900 dark:text-white">
                TZS {formatPrice(subtotal)}
              </span>
            </div>

            <p className="mt-1 text-[10px] text-slate-400">
              Delivery charges calculated at checkout.
            </p>

            <Link
              href="/checkout"
              onClick={onClose}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-3 text-xs font-bold text-white hover:bg-blue-700"
            >
              Proceed to Checkout
              <ArrowRight size={15} />
            </Link>

            <Link
              href="/cart"
              onClick={onClose}
              className="mt-2 flex w-full items-center justify-center rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-white dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              View Full Cart
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
