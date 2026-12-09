import type { Image } from "@/lib/types";

import { BoardArt } from "./board-art";

/**
 * Product images are arbitrary CDN URLs maintained in the Django admin, so a
 * plain <img> is used instead of next/image (which needs every host allow-listed).
 * Boards without a photo get a generated graphic.
 */
export function BoardImage({
  image,
  name,
  seed,
  className = "",
}: {
  image: Image | null;
  name: string;
  /** Stable key (e.g. slug) for the generated graphic's colors. */
  seed: string;
  className?: string;
}) {
  if (!image) {
    return (
      <div className={`flex h-full w-full items-center justify-center ${className}`}>
        <BoardArt name={name} seed={seed} />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={image.url}
      alt={image.alt_text || name}
      loading="lazy"
      className={`h-full w-full object-contain ${className}`}
    />
  );
}
