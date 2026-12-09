"use client";

import { useSyncExternalStore } from "react";
import { storeProducts } from "@/lib/store-products";
import type { CartItem } from "@/components/store/CartDrawer";

const STORAGE_KEY = "krkn-cart-v1";

type StoredCartItem = {
  productId: string;
  size: string;
  quantity: number;
};

const EMPTY_CART: CartItem[] = [];

let currentCart: CartItem[] | undefined;

const listeners = new Set<() => void>();

function readCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (!raw) return [];

    const stored: unknown = JSON.parse(raw);

    if (!Array.isArray(stored)) return [];

    return stored.flatMap((entry) => {
      if (!entry || typeof entry !== "object") {
        return [];
      }

      const item = entry as Partial<StoredCartItem>;

      const product = storeProducts.find(
        (product) => product.id === item.productId
      );

      if (
        !product ||
        product.price === null ||
        typeof item.size !== "string" ||
        !product.sizes.includes(item.size) ||
        typeof item.quantity !== "number" ||
        !Number.isSafeInteger(item.quantity) ||
        item.quantity < 1
      ) {
        return [];
      }

      return [
        {
          product,
          size: item.size,
          quantity: item.quantity,
        },
      ];
    });
  } catch {
    return [];
  }
}

function getSnapshot(): CartItem[] {
  if (typeof window === "undefined") {
    return EMPTY_CART;
  }

  if (currentCart === undefined) {
    currentCart = readCart();
  }

  return currentCart;
}

function getServerSnapshot(): CartItem[] {
  return EMPTY_CART;
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function updateCart(
  updater: (current: CartItem[]) => CartItem[]
) {
  if (typeof window === "undefined") return;

  currentCart = updater(getSnapshot());

  const stored: StoredCartItem[] = currentCart.map(
    (item) => ({
      productId: item.product.id,
      size: item.size,
      quantity: item.quantity,
    })
  );

  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(stored)
    );
  } catch {
    // El carrito continúa funcionando en memoria.
  }

  listeners.forEach((listener) => listener());
}

export function usePersistentCart() {
  const cart = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  return [cart, updateCart] as const;
}