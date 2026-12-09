"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

import { ApiError, userMessage } from "@/lib/api";
import { sizeLabel, sizeText } from "@/lib/format";
import type { Variant } from "@/lib/types";

import { useCart } from "./cart-provider";

const noopSubscribe = () => () => {};

/**
 * False in the server HTML and until React has hydrated the page. A click on
 * the button before that would be lost silently (no handler attached yet),
 * so it stays disabled until then — noticeable on slow connections.
 */
function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/** In-stock variant closest to the recommended length, matching width first. */
function closestVariant(variants: Variant[], length?: number, wide?: boolean): Variant | undefined {
  const available = variants.filter((v) => v.in_stock);
  if (length === undefined) return available[0];
  const score = (v: Variant) => (v.is_wide !== Boolean(wide) ? 1000 : 0) + Math.abs(v.length_cm - length);
  return available.toSorted((a, b) => score(a) - score(b))[0];
}

export function AddToCart({
  variants,
  initialLength,
  preferWide,
}: {
  variants: Variant[];
  initialLength?: number;
  preferWide?: boolean;
}) {
  const { addItem } = useCart();
  const hydrated = useHydrated();
  const preselected = closestVariant(variants, initialLength, preferWide);
  const [variantId, setVariantId] = useState<number | undefined>(preselected?.id);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const selected = variants.find((v) => v.id === variantId);

  async function handleAdd() {
    if (!selected) return;
    setPending(true);
    setMessage(null);
    try {
      await addItem(selected.id, 1);
      setMessage({ ok: true, text: `${sizeText(selected.length_cm, selected.is_wide)} liegt im Warenkorb.` });
    } catch (err) {
      // We add one unit at a time, so a stock error with units left means
      // the cart already holds all of them.
      const available = err instanceof ApiError && err.code === "insufficient_stock" ? err.body?.available : 0;
      setMessage({
        ok: false,
        text: available
          ? `Alle verfügbaren Stück (${available}) liegen bereits in deinem Warenkorb.`
          : userMessage(err),
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-semibold">Länge wählen (cm)</p>
        {selected?.waist_width_mm && (
          <p className="text-xs text-muted">Taillenbreite {selected.waist_width_mm} mm</p>
        )}
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-5" role="radiogroup" aria-label="Länge">
        {variants.map((v) => (
          <button
            key={v.id}
            type="button"
            role="radio"
            aria-checked={v.id === variantId}
            disabled={!v.in_stock}
            onClick={() => setVariantId(v.id)}
            className={`rounded-lg border py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:border-dashed disabled:text-muted/50 disabled:line-through ${
              v.id === variantId ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink"
            }`}
          >
            {sizeLabel(v.length_cm, v.is_wide)}
          </button>
        ))}
      </div>
      <p className="mt-2 h-5 text-xs text-muted">
        {selected &&
          (selected.stock <= 2 ? (
            <span className="font-semibold text-accent">Nur noch {selected.stock} auf Lager</span>
          ) : (
            <span className="text-success">Auf Lager · Versand in 1–2 Werktagen</span>
          ))}
      </p>

      <button
        type="button"
        onClick={handleAdd}
        disabled={!hydrated || !selected || pending}
        className="btn-primary mt-4 w-full py-3.5 text-base"
      >
        {pending ? "Wird hinzugefügt…" : selected ? "In den Warenkorb" : "Ausverkauft"}
      </button>

      {message && (
        <div
          role="status"
          className={`mt-3 flex items-center justify-between gap-3 rounded-lg px-4 py-3 text-sm ${
            message.ok ? "bg-success/10 text-success" : "bg-accent/10 text-accent-dark"
          }`}
        >
          <span>{message.text}</span>
          {message.ok && (
            <Link href="/cart" className="shrink-0 font-semibold underline">
              Zum Warenkorb
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
