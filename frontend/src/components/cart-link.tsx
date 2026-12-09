"use client";

import Link from "next/link";

import { useCart } from "./cart-provider";

export function CartLink() {
  const { cart } = useCart();
  const count = cart?.item_count ?? 0;

  return (
    <Link
      href="/cart"
      className="relative flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold transition hover:border-ink"
      aria-label={`Warenkorb, ${count} Artikel`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
        <path d="M3 4h2l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.7a1.5 1.5 0 0 0 1.5-1.1L21 8H6" />
        <circle cx="9.5" cy="20" r="1.3" />
        <circle cx="17.5" cy="20" r="1.3" />
      </svg>
      <span className="hidden sm:inline">Warenkorb</span>
      {count > 0 && (
        <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-bold text-white">
          {count}
        </span>
      )}
    </Link>
  );
}
