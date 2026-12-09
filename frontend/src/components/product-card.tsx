import Link from "next/link";

import { flexLabel, formatPrice, SKILL_LABELS } from "@/lib/format";
import type { SnowboardListItem } from "@/lib/types";

import { BoardImage } from "./board-image";

export function ProductCard({ board, linkQuery = "" }: { board: SnowboardListItem; linkQuery?: string }) {
  return (
    <Link
      href={`/products/${board.slug}${linkQuery}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-white transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-ink/5"
    >
      <div className="relative aspect-[4/5] bg-gradient-to-b from-glacier to-snow">
        <BoardImage image={board.primary_image} name={board.name} seed={board.slug} className="p-6 transition group-hover:scale-[1.03]" />
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-ink">
          {board.category.name}
        </span>
        {!board.in_stock && (
          <span className="absolute right-3 top-3 rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-white">
            Ausverkauft
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">{board.brand.name}</p>
        <h3 className="font-semibold leading-snug">{board.name}</h3>
        <p className="text-xs text-muted">
          {SKILL_LABELS[board.skill_level]} · Flex {board.flex}/10 ({flexLabel(board.flex)})
        </p>
        <p className="mt-auto pt-3 text-lg font-bold">{formatPrice(board.price, board.currency)}</p>
      </div>
    </Link>
  );
}

export function ProductGrid({ boards, linkQuery }: { boards: SnowboardListItem[]; linkQuery?: string }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4">
      {boards.map((board) => (
        <ProductCard key={board.id} board={board} linkQuery={linkQuery} />
      ))}
    </div>
  );
}
