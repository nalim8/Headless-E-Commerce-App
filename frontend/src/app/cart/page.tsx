"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { BoardImage } from "@/components/board-image";
import { useCart } from "@/components/cart-provider";
import { OrderSummary } from "@/components/order-summary";
import { userMessage } from "@/lib/api";
import { availabilityIssue, hasAvailabilityIssues } from "@/lib/cart";
import { formatPrice, sizeText } from "@/lib/format";
import type { CartItem } from "@/lib/types";

function CartRow({ item, currency, maxQuantity }: { item: CartItem; currency: string; maxQuantity: number }) {
  const { updateItem, removeItem } = useCart();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const issue = availabilityIssue(item);

  async function run(action: () => Promise<void>) {
    setPending(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(userMessage(err, "Aktualisierung fehlgeschlagen."));
    } finally {
      setPending(false);
    }
  }

  return (
    <li className={`flex gap-4 py-5 transition ${pending ? "opacity-60" : ""}`}>
      <Link
        href={`/products/${item.snowboard_slug}`}
        className="flex h-28 w-20 shrink-0 items-center justify-center rounded-xl bg-glacier p-2"
      >
        <BoardImage
          image={item.image_url ? { url: item.image_url, alt_text: item.snowboard_name } : null}
          name={item.snowboard_name}
          seed={item.snowboard_slug}
        />
      </Link>
      <div className="flex flex-1 flex-col">
        <div className="flex justify-between gap-4">
          <div>
            <Link href={`/products/${item.snowboard_slug}`} className="font-semibold hover:underline">
              {item.brand_name} {item.snowboard_name}
            </Link>
            <p className="text-sm text-muted">
              Länge {sizeText(item.length_cm, item.is_wide)} · {item.sku}
            </p>
          </div>
          <p className="font-semibold">{formatPrice(item.line_total, currency)}</p>
        </div>
        <div className="mt-auto flex items-center gap-4 pt-3">
          <div className="flex items-center rounded-full border border-line bg-white">
            <button
              type="button"
              aria-label="Menge verringern"
              disabled={pending || item.quantity <= 1}
              onClick={() => run(() => updateItem(item.id, item.quantity - 1))}
              className="h-9 w-9 rounded-full text-lg disabled:opacity-30"
            >
              −
            </button>
            <span className="w-6 text-center text-sm font-semibold" aria-label="Menge">
              {item.quantity}
            </span>
            <button
              type="button"
              aria-label="Menge erhöhen"
              disabled={pending || item.quantity >= Math.min(item.available_quantity, maxQuantity)}
              onClick={() => run(() => updateItem(item.id, item.quantity + 1))}
              className="h-9 w-9 rounded-full text-lg disabled:opacity-30"
            >
              +
            </button>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => removeItem(item.id))}
            className="text-sm text-muted underline hover:text-ink"
          >
            Entfernen
          </button>
        </div>
        {issue && (
          <p className="mt-2 flex flex-wrap items-center gap-x-3 text-sm font-semibold text-accent-dark" role="alert">
            {issue}
            {item.available_quantity > 0 && (
              <button
                type="button"
                disabled={pending}
                onClick={() => run(() => updateItem(item.id, item.available_quantity))}
                className="underline"
              >
                Auf {item.available_quantity} reduzieren
              </button>
            )}
          </p>
        )}
        {error && <p className="mt-2 text-sm text-accent-dark">{error}</p>}
      </div>
    </li>
  );
}

export default function CartPage() {
  const { cart, ready, refresh } = useCart();

  // Stock may have changed since the cart was loaded.
  useEffect(() => {
    refresh().catch(() => {});
  }, [refresh]);

  if (!ready) {
    return <div className="mx-auto max-w-7xl px-4 py-10 text-muted sm:px-6">Warenkorb wird geladen…</div>;
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-3xl font-bold tracking-tight">Dein Warenkorb ist leer</h1>
        <p className="mt-2 text-muted">Zeit, ein neues Board zu finden.</p>
        <Link href="/products" className="btn-primary mt-8 px-6 py-3">
          Boards entdecken
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">Warenkorb</h1>
      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_360px]">
        <ul className="divide-y divide-line self-start border-y border-line">
          {cart.items.map((item) => (
            <CartRow key={item.id} item={item} currency={cart.currency} maxQuantity={cart.max_quantity_per_item} />
          ))}
        </ul>
        <div className="space-y-4 self-start">
          {Number(cart.free_shipping_remaining) > 0 && (
            <p className="rounded-xl bg-glacier px-4 py-3 text-sm">
              Noch <strong>{formatPrice(cart.free_shipping_remaining, cart.currency)}</strong> bis zum kostenlosen
              Versand.
            </p>
          )}
          <OrderSummary subtotal={cart.subtotal} shipping={cart.shipping} total={cart.total} currency={cart.currency}>
            {hasAvailabilityIssues(cart) ? (
              <>
                <button type="button" disabled className="btn-primary mt-6 w-full py-3">
                  Zur Kasse
                </button>
                <p className="mt-2 text-center text-xs text-accent-dark">
                  Bitte passe zuerst die markierten Artikel an.
                </p>
              </>
            ) : (
              <Link href="/checkout" className="btn-primary mt-6 w-full py-3">
                Zur Kasse
              </Link>
            )}
          </OrderSummary>
        </div>
      </div>
    </div>
  );
}
