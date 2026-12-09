import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";

import { ProductGrid } from "@/components/product-card";
import { PanelSkeleton } from "@/components/skeletons";
import { api, ApiError, type Query } from "@/lib/api";
import { RIDING_STYLE_LABELS, SKILL_LABELS } from "@/lib/format";

export const metadata: Metadata = { title: "Größenrechner" };

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function NumberField({
  name,
  label,
  unit,
  min,
  max,
  step = 1,
  defaultValue,
  required = false,
}: {
  name: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step?: number;
  defaultValue: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-sm font-semibold">{label}</span>
      <div className="relative mt-1.5">
        <input
          type="number"
          name={name}
          min={min}
          max={max}
          step={step}
          defaultValue={defaultValue}
          required={required}
          className="field pr-12"
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted">
          {unit}
        </span>
      </div>
    </label>
  );
}

async function SizeFinder({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const values = {
    height_cm: first(query.height_cm),
    weight_kg: first(query.weight_kg),
    boot_size_eu: first(query.boot_size_eu),
    riding_style: first(query.riding_style) || "all_mountain",
    skill_level: first(query.skill_level) || "intermediate",
  };

  let result = null;
  let error = null;
  if (values.height_cm && values.weight_kg) {
    try {
      result = await api.sizeFinder(values);
    } catch (err) {
      if (!(err instanceof ApiError) || err.status !== 422) throw err;
      error = "Bitte prüfe deine Angaben.";
    }
  }

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[380px_1fr]">
      <Form action="/size-finder" className="space-y-4 self-start rounded-2xl border border-line bg-white p-6">
        <div className="grid grid-cols-2 gap-4">
          <NumberField name="height_cm" label="Körpergröße" unit="cm" min={100} max={230} defaultValue={values.height_cm} required />
          <NumberField name="weight_kg" label="Gewicht" unit="kg" min={20} max={200} defaultValue={values.weight_kg} required />
        </div>
        <NumberField name="boot_size_eu" label="Schuhgröße (optional)" unit="EU" min={30} max={52} step={0.5} defaultValue={values.boot_size_eu} />
        <label className="block">
          <span className="text-sm font-semibold">Fahrstil</span>
          <select name="riding_style" defaultValue={values.riding_style} className="field mt-1.5">
            {Object.entries(RIDING_STYLE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-semibold">Können</span>
          <select name="skill_level" defaultValue={values.skill_level} className="field mt-1.5">
            {Object.entries(SKILL_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn-primary w-full py-3">
          Größe berechnen
        </button>
        {error && <p className="text-sm text-accent-dark">{error}</p>}
      </Form>

      <section>
        {result ? (
          <>
            <div className="grid gap-4 rounded-2xl bg-ink p-6 text-white sm:grid-cols-3 sm:p-8">
              <div className="sm:col-span-2">
                <p className="text-sm text-white/60">Deine ideale Boardlänge</p>
                <p className="mt-1 text-6xl font-bold tracking-tight">
                  {result.ideal_length_cm}
                  <span className="ml-1 text-2xl font-medium text-white/60">cm</span>
                </p>
                <p className="mt-2 text-white/70">
                  Passend: {result.min_length_cm}–{result.max_length_cm} cm. Kürzer = verspielter, länger =
                  laufruhiger und mehr Auftrieb.
                </p>
              </div>
              <div className="flex flex-col justify-center rounded-xl bg-white/10 p-4">
                <p className="text-sm text-white/60">Breite</p>
                <p className="mt-1 text-xl font-bold">{result.wide_recommended ? "Wide-Board" : "Standard"}</p>
                <p className="mt-1 text-xs text-white/60">
                  {values.boot_size_eu ? `bei Schuhgröße ${values.boot_size_eu}` : "Schuhgröße angeben für Empfehlung"}
                </p>
              </div>
            </div>

            <h2 className="mt-10 text-xl font-bold">
              {result.boards.length > 0 ? "Passende Boards auf Lager" : "Aktuell kein passendes Board auf Lager"}
            </h2>
            {result.boards.length > 0 ? (
              <div className="mt-4">
                <ProductGrid
                  boards={result.boards}
                  linkQuery={`?length=${result.ideal_length_cm}${result.wide_recommended ? "&wide=true" : ""}`}
                />
              </div>
            ) : (
              <Link
                href={`/products?min_length_cm=${result.min_length_cm}&max_length_cm=${result.max_length_cm}`}
                className="btn-dark mt-4"
              >
                Alle Boards in dieser Länge ansehen
              </Link>
            )}
          </>
        ) : (
          <div className="flex h-full min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-white p-10 text-center">
            <svg viewBox="0 0 64 64" className="h-14 w-14 text-glacier" aria-hidden>
              <rect x="26" y="4" width="12" height="56" rx="6" fill="currentColor" />
              <path d="M20 14h6M20 24h6M20 34h6M20 44h6" stroke="var(--color-muted)" strokeWidth="2" />
            </svg>
            <p className="mt-4 font-semibold">Gib deine Daten ein</p>
            <p className="mt-1 text-sm text-muted">Wir berechnen die Länge und zeigen dir passende Boards.</p>
          </div>
        )}
      </section>
    </div>
  );
}

export default function SizeFinderPage({ searchParams }: PageProps<"/size-finder">) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight">Größenrechner</h1>
        <p className="mt-2 text-muted">
          Die richtige Boardlänge hängt von Körpergröße, Gewicht, Fahrstil und Können ab. Ab Schuhgröße 44,5
          empfehlen wir ein Wide-Board, damit die Zehen im Schwung nicht im Schnee schleifen.
        </p>
      </div>
      <Suspense
        fallback={
          <div className="mt-8 grid gap-8 lg:grid-cols-[380px_1fr]">
            <PanelSkeleton className="h-[460px]" />
            <PanelSkeleton />
          </div>
        }
      >
        <SizeFinder searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
