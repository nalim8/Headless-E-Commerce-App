"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { useCart } from "@/components/cart-provider";
import { OrderSummary } from "@/components/order-summary";
import { api, ApiError, userMessage } from "@/lib/api";
import { availabilityIssue, hasAvailabilityIssues } from "@/lib/cart";
import { COUNTRY_NAMES, formatPrice, sizeText } from "@/lib/format";
import { DEMO_MODE } from "@/lib/demo";
import { rememberOrderToken } from "@/lib/order-token";

function Field({
  name,
  label,
  type = "text",
  autoComplete,
  required = true,
  className = "",
}: {
  name: string;
  label: string;
  type?: string;
  autoComplete?: string;
  required?: boolean;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="text-sm font-semibold">
        {label}
        {!required && <span className="font-normal text-muted"> (optional)</span>}
      </span>
      <input name={name} type={type} autoComplete={autoComplete} required={required} className="field mt-1.5" />
    </label>
  );
}

export default function CheckoutPage() {
  const { cart, ready, refresh, reset } = useCart();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set once the order exists; the cart is gone from then on.
  const [placedOrder, setPlacedOrder] = useState<string | null>(null);

  // Stock may have changed since the cart was loaded.
  useEffect(() => {
    refresh().catch(() => {});
  }, [refresh]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cart) return;
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "").trim();
    const email = value("email");

    setPending(true);
    setError(null);
    try {
      const order = await api.checkout(cart.id, email, {
        first_name: value("first_name"),
        last_name: value("last_name"),
        street: value("street"),
        postal_code: value("postal_code"),
        city: value("city"),
        country: value("country"),
        phone: value("phone"),
      });
      rememberOrderToken(order.number, order.access_token);
      setPlacedOrder(order.number);
      reset();
      router.push(`/order/${order.number}`);
    } catch (err) {
      if (err instanceof ApiError && err.code === "insufficient_stock") {
        // Reload so the cart shows which line is affected.
        await refresh().catch(() => {});
        setError(null);
      } else {
        setError(userMessage(err, "Bestellung fehlgeschlagen. Bitte erneut versuchen."));
      }
      setPending(false);
    }
  }

  if (!ready) {
    return <div className="mx-auto max-w-7xl px-4 py-10 text-muted sm:px-6">Lädt…</div>;
  }

  // Shown while the confirmation page loads, instead of the empty-cart state;
  // also if the customer comes back here (Next keeps this page's state).
  if (placedOrder && !cart) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center" role="status">
        <h1 className="text-3xl font-bold tracking-tight">Bestellung eingegangen</h1>
        <p className="mt-2 text-muted">
          Deine Bestellung <strong className="font-mono text-ink">{placedOrder}</strong> ist eingegangen.
        </p>
        <Link href={`/order/${placedOrder}`} className="btn-primary mt-8 px-6 py-3">
          Zur Bestellung
        </Link>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-3xl font-bold tracking-tight">Nichts zum Bezahlen</h1>
        <p className="mt-2 text-muted">Dein Warenkorb ist leer.</p>
        <Link href="/products" className="btn-primary mt-8 px-6 py-3">
          Boards entdecken
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <Link href="/cart" className="text-sm text-muted hover:text-ink">
        ← Zurück zum Warenkorb
      </Link>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Kasse</h1>

      <form onSubmit={handleSubmit} className="mt-8 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div className="space-y-8">
          <section className="rounded-2xl border border-line bg-white p-6">
            <h2 className="font-bold">Kontakt</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field name="email" label="E-Mail" type="email" autoComplete="email" />
              <Field name="phone" label="Telefon" type="tel" autoComplete="tel" required={false} />
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-white p-6">
            <h2 className="font-bold">Lieferadresse</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-6">
              <Field name="first_name" label="Vorname" autoComplete="given-name" className="sm:col-span-3" />
              <Field name="last_name" label="Nachname" autoComplete="family-name" className="sm:col-span-3" />
              <Field name="street" label="Straße und Hausnummer" autoComplete="street-address" className="sm:col-span-6" />
              <Field name="postal_code" label="PLZ" autoComplete="postal-code" className="sm:col-span-2" />
              <Field name="city" label="Ort" autoComplete="address-level2" className="sm:col-span-4" />
              <label className="block sm:col-span-6">
                <span className="text-sm font-semibold">Land</span>
                <select name="country" defaultValue="DE" autoComplete="country" className="field mt-1.5">
                  {Object.entries(COUNTRY_NAMES).map(([code, name]) => (
                    <option key={code} value={code}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-white p-6">
            <h2 className="font-bold">Zahlung</h2>
            <p className="mt-2 text-sm text-muted">
              Online-Zahlung ist noch nicht angebunden. Deine Bestellung wird mit dem Status „Zahlung
              ausstehend“ angelegt.
            </p>
          </section>
        </div>

        <div className="space-y-4 self-start lg:sticky lg:top-24">
          <ul className="space-y-3 rounded-2xl border border-line bg-white p-6 text-sm">
            {cart.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-3">
                <span>
                  {item.quantity}× {item.brand_name} {item.snowboard_name}
                  <span className="block text-xs text-muted">{sizeText(item.length_cm, item.is_wide)}</span>
                  {availabilityIssue(item) && (
                    <span className="block text-xs font-semibold text-accent-dark">{availabilityIssue(item)}</span>
                  )}
                </span>
                <span className="shrink-0">{formatPrice(item.line_total, cart.currency)}</span>
              </li>
            ))}
          </ul>
          <OrderSummary subtotal={cart.subtotal} shipping={cart.shipping} total={cart.total} currency={cart.currency}>
            {hasAvailabilityIssues(cart) && (
              <p role="alert" className="mt-4 rounded-lg bg-accent/10 px-3 py-2 text-sm text-accent-dark">
                Nicht alle Artikel sind in der gewünschten Menge verfügbar.{" "}
                <Link href="/cart" className="font-semibold underline">
                  Warenkorb anpassen
                </Link>
              </p>
            )}
            {error && (
              <p role="alert" className="mt-4 rounded-lg bg-accent/10 px-3 py-2 text-sm text-accent-dark">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={pending || hasAvailabilityIssues(cart)}
              className="btn-primary mt-6 w-full py-3"
            >
              {pending ? "Bestellung wird gesendet…" : DEMO_MODE ? "Testbestellung abschicken" : "Zahlungspflichtig bestellen"}
            </button>
          </OrderSummary>
        </div>
      </form>
    </div>
  );
}
