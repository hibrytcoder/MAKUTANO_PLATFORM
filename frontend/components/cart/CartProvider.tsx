"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { CartItem } from "@/components/cart/CartPopup";
import { getAuthUser } from "@/src/lib/api";

export type MakutanoniCartItem = CartItem & {
  supplierId: string;
};

type CartContextType = {
  items: MakutanoniCartItem[];
  addToCart: (item: MakutanoniCartItem) => boolean;
  updateQuantity: (id: string, quantity: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
  isHydrated: boolean;
};

const CartContext = createContext<CartContextType | undefined>(undefined);

const STORAGE_KEY = "Makutanoni_cart";

function getCartStorageKey(): string | null {
  const user = getAuthUser();
  return user?.role?.toLowerCase() === "buyer" ? `${STORAGE_KEY}_${user.id}` : null;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<MakutanoniCartItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [storageKey, setStorageKey] = useState<string | null>(null);

  useEffect(() => {
    function syncCart() {
      const key = getCartStorageKey();
      setStorageKey(key);
      if (!key) {
        setItems([]);
        setIsHydrated(true);
        return;
      }
      try {
        const stored = localStorage.getItem(key);
        const parsed = stored ? JSON.parse(stored) : [];
        setItems(Array.isArray(parsed) ? parsed : []);
      } catch {
        localStorage.removeItem(key);
        setItems([]);
      }
      setIsHydrated(true);
    }
    window.addEventListener("auth-change", syncCart);
    window.addEventListener("storage", syncCart);
    syncCart();
    return () => {
      window.removeEventListener("auth-change", syncCart);
      window.removeEventListener("storage", syncCart);
    };
  }, []);

  useEffect(() => {
    if (!isHydrated || !storageKey) return;
    localStorage.setItem(storageKey, JSON.stringify(items));
  }, [items, isHydrated, storageKey]);

  function addToCart(item: MakutanoniCartItem): boolean {
    if (!storageKey) return false;
    const existingSupplier = items[0]?.supplierId;

    if (existingSupplier && existingSupplier !== item.supplierId) {
      return false;
    }

    setItems((current) => {
      const existing = current.find((entry) => entry.id === item.id);

      if (existing) {
        return current.map((entry) =>
          entry.id === item.id
            ? { ...entry, quantity: entry.quantity + item.quantity }
            : entry
        );
      }

      return [...current, item];
    });

    return true;
  }

  function updateQuantity(id: string, quantity: number) {
    if (quantity < 1) return;

    setItems((current) =>
      current.map((item) =>
        item.id === id ? { ...item, quantity } : item
      )
    );
  }

  function removeFromCart(id: string) {
    setItems((current) => current.filter((item) => item.id !== id));
  }

  function clearCart() {
    setItems([]);
  }

  return (
    <CartContext.Provider
      value={{
        items,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        isHydrated,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used inside CartProvider");
  }

  return context;
}
