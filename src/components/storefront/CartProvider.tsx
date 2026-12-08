"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { computeOrderTotals } from "@/server/services/order-totals.service";

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  nameAm?: string | null;
  imageUrl?: string | null;
  productUnitId: string;
  unitName: string;
  unitPrice: string;
  vatApplicable: boolean;
  chargeDelivery: boolean;
  deliveryFeePerUnit?: string | null;
  quantity: number;
}

interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  addItem: (item: Omit<CartItem, "quantity">, quantity?: number, openDrawer?: boolean) => void;
  updateQuantity: (productUnitId: string, quantity: number) => void;
  removeItem: (productUnitId: string) => void;
  clearCart: () => void;
  itemCount: number;
  totals: {
    subtotal: string;
    vatAmount: string;
    deliveryFee: string;
    total: string;
  };
  vatRate: number;
  pricesIncludeVat: boolean;
}

const STORAGE_KEY = "supply_cart_v1";

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({
  children,
  vatRate = 15,
  pricesIncludeVat = false,
}: {
  children: React.ReactNode;
  vatRate?: number;
  pricesIncludeVat?: boolean;
}) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setItems(parsed);
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items, hydrated]);

  const addItem = (
    item: Omit<CartItem, "quantity">,
    quantity = 1,
    openDrawer = true
  ) => {
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.productUnitId === item.productUnitId);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], ...item, quantity: next[idx].quantity + quantity };
        return next;
      }
      return [...prev, { ...item, quantity }];
    });
    if (openDrawer) setIsOpen(true);
  };

  const updateQuantity = (productUnitId: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(productUnitId);
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i.productUnitId === productUnitId ? { ...i, quantity } : i))
    );
  };

  const removeItem = (productUnitId: string) => {
    setItems((prev) => prev.filter((i) => i.productUnitId !== productUnitId));
  };

  const clearCart = () => setItems([]);

  const itemCount = useMemo(
    () => items.reduce((sum, i) => sum + i.quantity, 0),
    [items]
  );

  const totals = useMemo(() => {
    const computed = computeOrderTotals({
      vatRate,
      pricesIncludeVat,
      items: items.map((i) => ({
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        vatApplicable: i.vatApplicable,
        chargeDelivery: i.chargeDelivery,
        deliveryFeePerUnit: i.deliveryFeePerUnit,
      })),
    });
    return {
      subtotal: computed.subtotal.toFixed(2),
      vatAmount: computed.vatAmount.toFixed(2),
      deliveryFee: computed.deliveryFee.toFixed(2),
      total: computed.total.toFixed(2),
    };
  }, [items, vatRate, pricesIncludeVat]);

  return (
    <CartContext.Provider
      value={{
        items,
        isOpen,
        setIsOpen,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        itemCount,
        totals,
        vatRate,
        pricesIncludeVat,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
