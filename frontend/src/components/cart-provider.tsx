"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { api, ApiError } from "@/lib/api";
import type { Cart } from "@/lib/types";

const STORAGE_KEY = "cart_id";

function readCartId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeCartId(id: string | null) {
  try {
    if (id) localStorage.setItem(STORAGE_KEY, id);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage unavailable (private mode): the cart lives for this tab only.
  }
}

/** The cart no longer exists on the server (checked out, e.g. in another tab). */
function isCartGone(err: unknown): boolean {
  return err instanceof ApiError && err.code === "cart_not_found";
}

interface CartContextValue {
  cart: Cart | null;
  /** False until the stored cart has been loaded on the client. */
  ready: boolean;
  addItem: (variantId: number, quantity: number) => Promise<void>;
  updateItem: (itemId: number, quantity: number) => Promise<void>;
  removeItem: (itemId: number) => Promise<void>;
  /** Reload the cart, e.g. to get current availability before checkout. */
  refresh: () => Promise<void>;
  /** Forget the cart locally, e.g. after checkout (the backend deletes it). */
  reset: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<Cart | null>(null);
  const [ready, setReady] = useState(false);
  // The id lives here as well as in localStorage, so the cart survives when
  // storage is unavailable and is known before the cart itself has loaded.
  const cartIdRef = useRef<string | null>(null);
  const initialLoadRef = useRef<Promise<void>>(Promise.resolve());
  const creatingRef = useRef<Promise<string> | null>(null);
  // Responses can arrive out of order (e.g. a refresh GET overtaken by a
  // PATCH). Number requests when they start; never apply an older one.
  const startedSeqRef = useRef(0);
  const appliedSeqRef = useRef(0);

  /** Run a cart request; apply its result unless a newer one was applied already. */
  const run = useCallback(async (request: () => Promise<Cart>): Promise<Cart> => {
    const seq = ++startedSeqRef.current;
    const next = await request();
    if (seq > appliedSeqRef.current) {
      appliedSeqRef.current = seq;
      cartIdRef.current = next.id;
      writeCartId(next.id);
      setCart(next);
    }
    return next;
  }, []);

  const forget = useCallback(() => {
    // Also discard responses still in flight for the forgotten cart.
    appliedSeqRef.current = startedSeqRef.current;
    cartIdRef.current = null;
    writeCartId(null);
    setCart(null);
  }, []);

  useEffect(() => {
    const id = readCartId();
    cartIdRef.current = id;
    // On other errors (network, 5xx) keep the id: the cart may still exist.
    const load = id
      ? run(() => api.cart(id)).then(
          () => {},
          (err) => {
            if (isCartGone(err)) forget();
          },
        )
      : Promise.resolve();
    initialLoadRef.current = load.finally(() => setReady(true));
  }, [run, forget]);

  /** Id of the current cart; creates one (once, even for parallel calls) if there is none. */
  const ensureCartId = useCallback(async (): Promise<string> => {
    // Never create a new cart while the stored one is still loading.
    await initialLoadRef.current;
    if (cartIdRef.current) return cartIdRef.current;
    creatingRef.current ??= run(() => api.createCart())
      .then((created) => created.id)
      .finally(() => {
        creatingRef.current = null;
      });
    return creatingRef.current;
  }, [run]);

  const addItem = useCallback(
    async (variantId: number, quantity: number) => {
      const id = await ensureCartId();
      try {
        await run(() => api.addCartItem(id, variantId, quantity));
      } catch (err) {
        if (!isCartGone(err)) throw err;
        // Stale cart: start a fresh one and retry once.
        forget();
        const freshId = await ensureCartId();
        await run(() => api.addCartItem(freshId, variantId, quantity));
      }
    },
    [run, ensureCartId, forget],
  );

  /** Run a request against the existing cart; forget the cart if it is gone. */
  const withCart = useCallback(
    async (request: (id: string) => Promise<Cart>) => {
      const id = cartIdRef.current;
      if (!id) return;
      try {
        await run(() => request(id));
      } catch (err) {
        if (isCartGone(err)) forget();
        throw err;
      }
    },
    [run, forget],
  );

  const updateItem = useCallback(
    (itemId: number, quantity: number) => withCart((id) => api.updateCartItem(id, itemId, quantity)),
    [withCart],
  );

  const removeItem = useCallback(
    (itemId: number) => withCart((id) => api.removeCartItem(id, itemId)),
    [withCart],
  );

  const refresh = useCallback(async () => {
    await initialLoadRef.current;
    await withCart((id) => api.cart(id)).catch((err) => {
      if (!isCartGone(err)) throw err;
    });
  }, [withCart]);

  const value = useMemo(
    () => ({ cart, ready, addItem, updateItem, removeItem, refresh, reset: forget }),
    [cart, ready, addItem, updateItem, removeItem, refresh, forget],
  );

  return <CartContext value={value}>{children}</CartContext>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
