"use client";

import Form from "next/form";
import { Fragment, useState } from "react";

export const FILTER_FORM_ID = "product-filters";

function submitOnChange(event: React.ChangeEvent<HTMLElement>) {
  const target = event.target as HTMLInputElement | HTMLSelectElement;
  // Checkboxes and selects apply immediately; text/number fields on Enter or "Anwenden".
  if (target.type === "checkbox" || target.tagName === "SELECT") target.form?.requestSubmit();
}

/**
 * Keep empty fields out of the URL (`?q=&min_price=…`). next/form calls this
 * before it reads the FormData, and disabled fields are not submitted.
 */
function omitEmptyFields(event: React.FormEvent<HTMLFormElement>) {
  const empty = [...event.currentTarget.elements].filter(
    (el): el is HTMLInputElement | HTMLSelectElement =>
      (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) && el.name !== "" && el.value === "",
  );
  empty.forEach((el) => (el.disabled = true));
  setTimeout(() => empty.forEach((el) => (el.disabled = false)));
}

export function FilterForm({
  activeCount,
  resetKey,
  children,
}: {
  activeCount: number;
  /** Changes with the URL; remounts the fields so their defaults match it (e.g. after "Zurücksetzen"). */
  resetKey: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button type="button" onClick={() => setOpen((o) => !o)} className="btn-ghost w-full lg:hidden">
        {open ? "Filter ausblenden" : "Filter anzeigen"}
        {activeCount > 0 && (
          <span className="rounded-full bg-accent px-2 text-xs text-white">{activeCount}</span>
        )}
      </button>
      <Form
        id={FILTER_FORM_ID}
        action="/products"
        onChange={submitOnChange}
        onSubmit={omitEmptyFields}
        className={`${open ? "block" : "hidden"} mt-4 space-y-6 lg:mt-0 lg:block`}
      >
        <Fragment key={resetKey}>{children}</Fragment>
      </Form>
    </div>
  );
}

/** Lives outside the sidebar but belongs to the filter form via the `form` attribute. */
export function SortSelect({ value }: { value: string }) {
  return (
    <select
      key={value}
      name="sort"
      form={FILTER_FORM_ID}
      defaultValue={value}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
      className="field w-auto py-1.5"
      aria-label="Sortierung"
    >
      <option value="newest">Neueste zuerst</option>
      <option value="price_asc">Preis aufsteigend</option>
      <option value="price_desc">Preis absteigend</option>
      <option value="name">Name A–Z</option>
    </select>
  );
}
