// Generated top-sheet graphic for boards without a product photo.

const PALETTES = [
  ["#ff5b2e", "#0b1726"],
  ["#22d3ee", "#1e3a8a"],
  ["#a3e635", "#14532d"],
  ["#f472b6", "#4c1d95"],
  ["#facc15", "#b45309"],
  ["#94a3b8", "#1e293b"],
] as const;

function hash(text: string): number {
  let h = 0;
  for (const char of text) h = (h * 31 + char.charCodeAt(0)) >>> 0;
  return h;
}

export function BoardArt({ name, seed, className = "" }: { name: string; seed: string; className?: string }) {
  const h = hash(seed);
  const [from, to] = PALETTES[h % PALETTES.length];
  const id = `board-${h}`;
  const stripeAngle = 20 + (h % 40);

  return (
    <svg viewBox="0 0 200 600" className={`h-full w-auto drop-shadow-xl ${className}`} role="img" aria-label={name}>
      <defs>
        <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
        <clipPath id={`${id}-clip`}>
          <rect x="40" y="20" width="120" height="560" rx="60" />
        </clipPath>
      </defs>
      <rect x="40" y="20" width="120" height="560" rx="60" fill={`url(#${id}-fill)`} />
      <g clipPath={`url(#${id}-clip)`} fill="white" opacity="0.14">
        <rect x="-100" y="330" width="400" height="26" transform={`rotate(-${stripeAngle} 100 343)`} />
        <rect x="-100" y="372" width="400" height="10" transform={`rotate(-${stripeAngle} 100 377)`} />
        <circle cx="160" cy="110" r="70" />
      </g>
      <g fill="white" opacity="0.35">
        {/* Binding inserts near the tips, clear of the (vertically centered) name */}
        {[95, 115, 485, 505].map((y) => (
          <g key={y}>
            <circle cx="88" cy={y} r="3.5" />
            <circle cx="112" cy={y} r="3.5" />
          </g>
        ))}
      </g>
      <text
        x="100"
        y="300"
        transform="rotate(-90 100 300)"
        textAnchor="middle"
        dominantBaseline="central"
        fill="white"
        fontSize="30"
        fontWeight="800"
        letterSpacing="3"
      >
        {name.toUpperCase()}
      </text>
      <rect x="41.5" y="21.5" width="117" height="557" rx="58.5" fill="none" stroke="white" strokeOpacity="0.25" strokeWidth="3" />
    </svg>
  );
}
