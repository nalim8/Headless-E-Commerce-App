import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { FilterForm, SortSelect } from "@/components/filter-form";
import { ProductGrid } from "@/components/product-card";
import { PanelSkeleton, ProductGridSkeleton } from "@/components/skeletons";
import { api, toSearchParams, type Query } from "@/lib/api";
import { PROFILE_LABELS, SKILL_LABELS } from "@/lib/format";

export const metadata: Metadata = { title: "Snowboards" };

const FILTER_KEYS = [
  "q",
  "category",
  "brand",
  "skill_level",
  "profile",
  "min_flex",
  "max_flex",
  "min_price",
  "max_price",
  "min_length_cm",
  "max_length_cm",
  "wide",
  "in_stock",
] as const;

function asArray(value: string | string[] | undefined): string[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function first(value: string | string[] | undefined): string {
  return asArray(value)[0] ?? "";
}

const SORTS = ["newest", "price_asc", "price_desc", "name"];

const isInt = (min: number, max: number) => (v: string) => /^\d+$/.test(v) && +v >= min && +v <= max;
const isAmount = (v: string) => /^\d+(\.\d{1,2})?$/.test(v);
const oneOf = (values: string[]) => (v: string) => values.includes(v);

/** Validators for URL params with a fixed format; others (q, category, brand) pass through. */
const PARAM_RULES: Record<string, (value: string) => boolean> = {
  skill_level: oneOf(Object.keys(SKILL_LABELS)),
  profile: oneOf(Object.keys(PROFILE_LABELS)),
  min_flex: isInt(1, 10),
  max_flex: isInt(1, 10),
  min_price: isAmount,
  max_price: isAmount,
  min_length_cm: isInt(0, 300),
  max_length_cm: isInt(0, 300),
  wide: oneOf(["true", "false"]),
  in_stock: oneOf(["true", "false"]),
};

/**
 * Drop malformed values (old or hand-edited links) so they are ignored
 * instead of making the API reject the whole request.
 */
function sanitizeFilters(query: Query): Query {
  return Object.fromEntries(
    FILTER_KEYS.map((key) => {
      const valid = PARAM_RULES[key] ?? (() => true);
      return [key, asArray(query[key]).filter((v) => v !== "" && valid(v))];
    }),
  );
}

function Checkbox({ name, value, label, checked }: { name: string; value: string; label: string; checked: boolean }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 py-1 text-sm">
      <input
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={checked}
        className="h-4 w-4 rounded border-line accent-ink"
      />
      {label}
    </label>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">{title}</legend>
      {children}
    </fieldset>
  );
}

function RangeInputs({ query, name, unit, step }: { query: Query; name: string; unit: string; step: string }) {
  return (
    <div className="flex items-center gap-2">
      <input
        type="number"
        name={`min_${name}`}
        defaultValue={first(query[`min_${name}`])}
        placeholder="von"
        min={0}
        step={step}
        className="field"
        aria-label={`Minimum ${unit}`}
      />
      <span className="text-muted">–</span>
      <input
        type="number"
        name={`max_${name}`}
        defaultValue={first(query[`max_${name}`])}
        placeholder="bis"
        min={0}
        step={step}
        className="field"
        aria-label={`Maximum ${unit}`}
      />
      <span className="text-sm text-muted">{unit}</span>
    </div>
  );
}

async function ProductListing({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const sort = SORTS.includes(first(query.sort)) ? first(query.sort) : "newest";
  const page = isInt(1, 10_000)(first(query.page)) ? first(query.page) : "1";

  const apiQuery = sanitizeFilters(query);
  const [result, categories, brands] = await Promise.all([
    api.products({ ...apiQuery, sort, page, page_size: "12" }),
    api.categories(),
    api.brands(),
  ]);

  const activeCount = FILTER_KEYS.filter((key) => asArray(apiQuery[key]).length > 0).length;
  const has = (key: string, value: string) => asArray(apiQuery[key]).includes(value);
  const pageHref = (p: number) => `/products?${toSearchParams({ ...apiQuery, sort, page: String(p) })}`;

  return (
    <>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted">
            {result.total} {result.total === 1 ? "Board" : "Boards"} gefunden
          </p>
        </div>
        <SortSelect value={sort} />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside>
          <FilterForm activeCount={activeCount} resetKey={toSearchParams({ ...apiQuery, sort }).toString()}>
            <input
              type="search"
              name="q"
              defaultValue={first(apiQuery.q)}
              placeholder="Suche…"
              className="field"
              aria-label="Suche"
            />
            <FilterGroup title="Terrain">
              {categories.map((c) => (
                <Checkbox key={c.id} name="category" value={c.slug} label={c.name} checked={has("category", c.slug)} />
              ))}
            </FilterGroup>
            <FilterGroup title="Marke">
              {brands.map((b) => (
                <Checkbox key={b.id} name="brand" value={b.slug} label={b.name} checked={has("brand", b.slug)} />
              ))}
            </FilterGroup>
            <FilterGroup title="Können">
              {Object.entries(SKILL_LABELS).map(([value, label]) => (
                <Checkbox key={value} name="skill_level" value={value} label={label} checked={has("skill_level", value)} />
              ))}
            </FilterGroup>
            <FilterGroup title="Profil">
              {Object.entries(PROFILE_LABELS).map(([value, label]) => (
                <Checkbox key={value} name="profile" value={value} label={label} checked={has("profile", value)} />
              ))}
            </FilterGroup>
            <FilterGroup title="Flex (1 weich – 10 steif)">
              <div className="flex items-center gap-2">
                {(["min_flex", "max_flex"] as const).map((name) => (
                  <select
                    key={name}
                    name={name}
                    defaultValue={first(apiQuery[name])}
                    className="field"
                    aria-label={name === "min_flex" ? "Flex von" : "Flex bis"}
                  >
                    <option value="">{name === "min_flex" ? "von" : "bis"}</option>
                    {Array.from({ length: 10 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {i + 1}
                      </option>
                    ))}
                  </select>
                ))}
              </div>
            </FilterGroup>
            <FilterGroup title="Preis">
              <RangeInputs query={apiQuery} name="price" unit="€" step="0.01" />
            </FilterGroup>
            <FilterGroup title="Länge">
              <RangeInputs query={apiQuery} name="length_cm" unit="cm" step="1" />
            </FilterGroup>
            <FilterGroup title="Verfügbarkeit">
              <Checkbox name="wide" value="true" label="Wide-Größen" checked={has("wide", "true")} />
              <Checkbox name="in_stock" value="true" label="Nur auf Lager" checked={has("in_stock", "true")} />
            </FilterGroup>
            <div className="flex gap-2">
              <button type="submit" className="btn-dark flex-1">
                Anwenden
              </button>
              {activeCount > 0 && (
                <Link href="/products" className="btn-ghost">
                  Zurücksetzen
                </Link>
              )}
            </div>
          </FilterForm>
        </aside>

        <section>
          {result.items.length > 0 ? (
            <ProductGrid boards={result.items} />
          ) : result.total > 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-white p-12 text-center">
              <p className="font-semibold">Diese Seite gibt es nicht.</p>
              <p className="mt-1 text-sm text-muted">
                Es gibt {result.pages} {result.pages === 1 ? "Seite" : "Seiten"} mit Ergebnissen.
              </p>
              <Link href={pageHref(1)} className="btn-dark mt-6">
                Zur ersten Seite
              </Link>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-line bg-white p-12 text-center">
              <p className="font-semibold">Keine Boards gefunden.</p>
              <p className="mt-1 text-sm text-muted">Versuche es mit weniger Filtern.</p>
              <Link href="/products" className="btn-dark mt-6">
                Filter zurücksetzen
              </Link>
            </div>
          )}

          {result.pages > 1 && (
            <nav className="mt-10 flex justify-center gap-2" aria-label="Seiten">
              {Array.from({ length: result.pages }, (_, i) => i + 1).map((p) => (
                <Link
                  key={p}
                  href={pageHref(p)}
                  aria-current={p === result.page ? "page" : undefined}
                  className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold ${
                    p === result.page ? "bg-ink text-white" : "border border-line bg-white hover:border-ink"
                  }`}
                >
                  {p}
                </Link>
              ))}
            </nav>
          )}
        </section>
      </div>
    </>
  );
}

export default function ProductsPage({ searchParams }: PageProps<"/products">) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">Snowboards</h1>
      <Suspense
        fallback={
          <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
            <PanelSkeleton className="hidden h-[640px] lg:block" />
            <ProductGridSkeleton count={6} />
          </div>
        }
      >
        <ProductListing searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
