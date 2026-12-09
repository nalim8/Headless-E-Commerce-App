import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";

import { AddToCart } from "@/components/add-to-cart";
import { BoardImage } from "@/components/board-image";
import { ProductDetailSkeleton } from "@/components/skeletons";
import { api, ApiError, type Query } from "@/lib/api";
import {
  flexLabel,
  formatPrice,
  GENDER_LABELS,
  PROFILE_LABELS,
  SHAPE_LABELS,
  SKILL_LABELS,
} from "@/lib/format";
import { getShopInfo } from "@/lib/shop-info";

// cache(): metadata and page share one API request per render.
const loadBoard = cache(async (slug: string) => {
  try {
    return await api.product(slug);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
});

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const board = await loadBoard((await params).slug);
  return {
    title: `${board.brand.name} ${board.name}`,
    description: board.description || `${board.name} von ${board.brand.name} – ${board.category.name}-Snowboard.`,
  };
}

async function ProductDetail({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Query>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const [board, shop] = await Promise.all([loadBoard(slug), getShopInfo()]);
  // Coming from the size finder: preselect the recommended length.
  const recommendedLength = Number(query.length) || undefined;

  const specs = [
    ["Terrain", board.category.name],
    ["Profil", PROFILE_LABELS[board.profile]],
    ["Shape", SHAPE_LABELS[board.shape]],
    ["Flex", `${board.flex}/10 – ${flexLabel(board.flex)}`],
    ["Können", SKILL_LABELS[board.skill_level]],
    ["Zielgruppe", GENDER_LABELS[board.gender]],
    ["Saison", board.season],
  ];

  return (
    <>
      <nav className="text-sm text-muted" aria-label="Breadcrumb">
        <Link href="/products" className="hover:text-ink">
          Boards
        </Link>
        <span className="mx-2">/</span>
        <Link href={`/products?category=${board.category.slug}`} className="hover:text-ink">
          {board.category.name}
        </Link>
        <span className="mx-2">/</span>
        <span className="text-ink">{board.name}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="flex flex-col gap-4">
          <div className="h-[420px] rounded-3xl bg-gradient-to-b from-glacier to-snow sm:h-[520px] lg:h-[600px]">
            <BoardImage image={board.images[0] ?? null} name={board.name} seed={board.slug} className="p-10" />
          </div>
          {board.images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {board.images.slice(1).map((image) => (
                <div key={image.url} className="aspect-square rounded-xl bg-glacier">
                  <BoardImage image={image} name={board.name} seed={board.slug} className="p-3" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-muted">{board.brand.name}</p>
          <h1 className="mt-1 text-4xl font-bold tracking-tight">{board.name}</h1>
          <p className="mt-4 text-3xl font-bold">{formatPrice(board.price, board.currency)}</p>
          <p className="text-xs text-muted">
            inkl. MwSt., zzgl. Versand – ab {formatPrice(shop.free_shipping_threshold, shop.currency)} versandkostenfrei
          </p>

          <div className="mt-8 rounded-2xl border border-line bg-white p-5">
            {board.variants.length > 0 ? (
              <AddToCart
                // Remount when the recommendation changes so the preselection follows it.
                key={`${board.slug}-${recommendedLength}-${query.wide}`}
                variants={board.variants}
                initialLength={recommendedLength}
                preferWide={query.wide === "true"}
              />
            ) : (
              <p className="text-sm text-muted">Für dieses Board sind aktuell keine Größen verfügbar.</p>
            )}
            <p className="mt-4 text-center text-xs text-muted">
              Unsicher?{" "}
              <Link href="/size-finder" className="font-semibold text-ink underline">
                Größenrechner öffnen
              </Link>
            </p>
          </div>

          {board.description && <p className="mt-8 leading-relaxed text-ink/80">{board.description}</p>}

          <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line [&>*:last-child:nth-child(odd)]:col-span-2">
            {specs.map(([label, value]) => (
              <div key={label} className="bg-white px-4 py-3">
                <dt className="text-xs text-muted">{label}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </>
  );
}

export default function ProductPage({ params, searchParams }: PageProps<"/products/[slug]">) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <Suspense
        fallback={
          <div className="pt-11">
            <ProductDetailSkeleton />
          </div>
        }
      >
        <ProductDetail params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
