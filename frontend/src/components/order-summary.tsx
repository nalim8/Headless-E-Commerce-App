import { formatPrice } from "@/lib/format";

export function OrderSummary({
  subtotal,
  shipping,
  total,
  currency,
  children,
}: {
  subtotal: string;
  shipping: string;
  total: string;
  currency: string;
  children?: React.ReactNode;
}) {
  const freeShipping = Number(shipping) === 0;
  return (
    <div className="rounded-2xl border border-line bg-white p-6">
      <h2 className="font-bold">Zusammenfassung</h2>
      <dl className="mt-4 space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Zwischensumme</dt>
          <dd>{formatPrice(subtotal, currency)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Versand</dt>
          <dd className={freeShipping ? "font-semibold text-success" : undefined}>
            {freeShipping ? "Kostenlos" : formatPrice(shipping, currency)}
          </dd>
        </div>
        <div className="flex justify-between border-t border-line pt-3 text-base font-bold">
          <dt>Gesamt</dt>
          <dd>{formatPrice(total, currency)}</dd>
        </div>
      </dl>
      <p className="mt-1 text-right text-xs text-muted">inkl. MwSt.</p>
      {children}
    </div>
  );
}
