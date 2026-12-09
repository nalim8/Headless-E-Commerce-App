import Link from "next/link";
import { Suspense } from "react";

import { formatPrice } from "@/lib/format";
import { getShopInfo } from "@/lib/shop-info";

async function FreeShippingNote() {
  const shop = await getShopInfo().catch(() => null);
  if (!shop) return null;
  return <> Kostenloser Versand ab {formatPrice(shop.free_shipping_threshold, shop.currency)}.</>;
}

export function SiteFooter() {
  return (
    <footer className="mt-24 bg-ink text-white/70">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-3 sm:px-6">
        <div>
          <p className="text-lg font-bold uppercase tracking-tight text-white">Powderhaus</p>
          <p className="mt-3 max-w-xs text-sm">
            Snowboards für jedes Terrain.
            <Suspense>
              <FreeShippingNote />
            </Suspense>
          </p>
        </div>
        <div className="text-sm">
          <p className="mb-3 font-semibold text-white">Shop</p>
          <ul className="space-y-2">
            <li><Link href="/products" className="hover:text-white">Alle Boards</Link></li>
            <li><Link href="/products?category=all-mountain" className="hover:text-white">All-Mountain</Link></li>
            <li><Link href="/products?category=splitboard" className="hover:text-white">Splitboards</Link></li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="mb-3 font-semibold text-white">Service</p>
          <ul className="space-y-2">
            <li><Link href="/size-finder" className="hover:text-white">Größenrechner</Link></li>
            <li><Link href="/cart" className="hover:text-white">Warenkorb</Link></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
