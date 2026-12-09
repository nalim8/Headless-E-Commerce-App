import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";

import { OrderSummary } from "@/components/order-summary";
import { PanelSkeleton } from "@/components/skeletons";
import { api, ApiError } from "@/lib/api";
import { COUNTRY_NAMES, formatDate, formatPrice, ORDER_STATUS_LABELS, sizeText } from "@/lib/format";
import { orderTokenCookieName } from "@/lib/order-token";

export const metadata: Metadata = { title: "Bestellung" };

function OrderUnavailable() {
  return (
    <div className="mx-auto max-w-xl py-12 text-center">
      <h1 className="text-3xl font-bold tracking-tight">Bestellung nicht verfügbar</h1>
      <p className="mt-3 text-muted">
        Aus Datenschutzgründen lässt sich eine Bestellung nur auf dem Gerät und im Browser anzeigen, mit dem sie
        aufgegeben wurde.
      </p>
      <Link href="/products" className="btn-dark mt-8 px-6 py-3">
        Zu den Boards
      </Link>
    </div>
  );
}

async function OrderDetails({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  // Set by the checkout page (see lib/order-token.ts).
  const token = (await cookies()).get(orderTokenCookieName(number))?.value;
  if (!token) return <OrderUnavailable />;

  let order;
  try {
    order = await api.order(number, token);
  } catch (err) {
    // Unknown number and wrong token look the same on purpose.
    if (err instanceof ApiError && err.status === 404) return <OrderUnavailable />;
    throw err;
  }

  const address = order.shipping_address;

  return (
    <>
      <div className="text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/10 text-success">
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden>
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </div>
        <h1 className="mt-4 text-3xl font-bold tracking-tight">Danke für deine Bestellung!</h1>
        <p className="mt-2 text-muted">
          Bestellnummer <strong className="font-mono text-ink">{order.number}</strong> vom{" "}
          {formatDate(order.created_at)} ({order.email}).
        </p>
        <span className="mt-4 inline-block rounded-full bg-glacier px-3 py-1 text-sm font-semibold">
          {ORDER_STATUS_LABELS[order.status]}
        </span>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-[1fr_320px]">
        <ul className="divide-y divide-line self-start rounded-2xl border border-line bg-white px-6">
          {order.items.map((item) => (
            <li key={item.sku} className="flex justify-between gap-4 py-4">
              <div>
                <p className="font-semibold">{item.product_name}</p>
                <p className="text-sm text-muted">
                  {item.quantity}× · Länge {sizeText(item.length_cm, item.is_wide)} · {item.sku}
                </p>
              </div>
              <p className="shrink-0 font-semibold">{formatPrice(item.line_total, order.currency)}</p>
            </li>
          ))}
        </ul>
        <div className="space-y-4">
          <OrderSummary
            subtotal={order.subtotal}
            shipping={order.shipping}
            total={order.total}
            currency={order.currency}
          />
          <div className="rounded-2xl border border-line bg-white p-6 text-sm">
            <h2 className="font-bold">Lieferadresse</h2>
            <address className="mt-2 not-italic leading-relaxed text-muted">
              {address.first_name} {address.last_name}
              <br />
              {address.street}
              <br />
              {address.postal_code} {address.city}
              <br />
              {COUNTRY_NAMES[address.country.toUpperCase()] ?? address.country}
            </address>
          </div>
        </div>
      </div>

      <div className="mt-10 text-center">
        <Link href="/products" className="btn-dark px-6 py-3">
          Weiter shoppen
        </Link>
      </div>
    </>
  );
}

export default function OrderPage({ params }: PageProps<"/order/[number]">) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <Suspense fallback={<PanelSkeleton className="h-96" />}>
        <OrderDetails params={params} />
      </Suspense>
    </div>
  );
}
