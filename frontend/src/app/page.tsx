import Link from "next/link";
import { Suspense } from "react";

import { ProductGrid } from "@/components/product-card";
import { ProductGridSkeleton } from "@/components/skeletons";
import { api } from "@/lib/api";

const CATEGORY_STYLES: Record<string, string> = {
  "all-mountain": "from-sky-700 to-ink",
  freestyle: "from-accent to-rose-700",
  freeride: "from-slate-600 to-ink",
  powder: "from-cyan-500 to-sky-800",
  splitboard: "from-emerald-600 to-ink",
};

async function CategoryTiles() {
  const categories = await api.categories();
  return (
    <>
      {categories.map((category) => (
        <Link
          key={category.id}
          href={`/products?category=${category.slug}`}
          className={`group flex aspect-[4/3] flex-col justify-end rounded-2xl bg-gradient-to-br p-4 text-white transition hover:shadow-xl md:aspect-[3/4] ${
            CATEGORY_STYLES[category.slug] ?? "from-ink-soft to-ink"
          }`}
        >
          <span className="text-lg font-bold">{category.name}</span>
          <span className="mt-1 hidden text-sm text-white/75 sm:block">{category.description}</span>
          <span className="mt-3 text-sm font-semibold opacity-0 transition group-hover:opacity-100">
            Ansehen →
          </span>
        </Link>
      ))}
    </>
  );
}

async function NewestBoards() {
  const newest = await api.products({ sort: "newest", page_size: "4", in_stock: "true" });
  return <ProductGrid boards={newest.items} />;
}

export default function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden bg-ink text-white">
        <svg
          viewBox="0 0 1440 320"
          className="absolute inset-x-0 -bottom-px w-full text-ink-soft"
          preserveAspectRatio="none"
          aria-hidden
        >
          <path
            fill="currentColor"
            d="M0 320 L0 210 L180 120 L320 190 L520 60 L700 170 L860 90 L1040 200 L1220 110 L1440 190 L1440 320 Z"
          />
          <path
            fill="var(--color-snow)"
            d="M0 320 L0 280 L240 230 L480 270 L760 220 L1040 265 L1300 235 L1440 255 L1440 320 Z"
          />
        </svg>
        <div className="relative mx-auto max-w-7xl px-4 pb-40 pt-20 sm:px-6 sm:pt-28">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">Saison 2026/27</p>
          <h1 className="mt-4 max-w-2xl text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
            Finde das Board, das zu deiner Line passt.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-white/70">
            Von verspielten Park-Boards bis zu Powder-Tapered-Shapes – ausgewählt, getestet und in deiner Länge
            auf Lager.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/products" className="btn-primary px-6 py-3 text-base">
              Boards entdecken
            </Link>
            <Link
              href="/size-finder"
              className="btn border border-white/30 px-6 py-3 text-base text-white hover:bg-white/10"
            >
              Welche Länge passt mir?
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <h2 className="text-2xl font-bold tracking-tight">Nach Terrain shoppen</h2>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-5">
          <Suspense
            fallback={Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="aspect-[4/3] animate-pulse rounded-2xl bg-glacier md:aspect-[3/4]" />
            ))}
          >
            <CategoryTiles />
          </Suspense>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-bold tracking-tight">Neu eingetroffen</h2>
          <Link href="/products" className="text-sm font-semibold text-muted hover:text-ink">
            Alle Boards →
          </Link>
        </div>
        <div className="mt-6">
          <Suspense fallback={<ProductGridSkeleton count={4} />}>
            <NewestBoards />
          </Suspense>
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-glacier p-8 sm:flex-row sm:items-center sm:p-12">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Unsicher bei der Länge?</h2>
            <p className="mt-2 max-w-lg text-muted">
              Größe, Gewicht, Fahrstil und Schuhgröße eingeben – wir empfehlen dir die passende Boardlänge und
              ob du ein Wide-Board brauchst.
            </p>
          </div>
          <Link href="/size-finder" className="btn-dark shrink-0 px-6 py-3">
            Zum Größenrechner
          </Link>
        </div>
      </section>
    </>
  );
}
