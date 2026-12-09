import Link from "next/link";

import { CartLink } from "./cart-link";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 font-bold tracking-tight text-ink">
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden>
        <path d="M2 26 L12 10 L17 18 L21 13 L30 26 Z" className="fill-ink" />
        <path d="M12 10 L14.5 14 L12.5 13.2 L10.4 14.6 Z" className="fill-white" />
        <path d="M21 13 L23.2 16.3 L21.2 15.6 L19.4 16.4 Z" className="fill-white" />
        <rect x="4" y="27.5" width="24" height="2.5" rx="1.25" className="fill-accent" />
      </svg>
      <span className="text-lg uppercase">Powderhaus</span>
    </Link>
  );
}

const NAV = [
  { href: "/products", label: "Boards" },
  { href: "/products?category=freestyle", label: "Freestyle" },
  { href: "/products?category=powder", label: "Powder" },
  { href: "/size-finder", label: "Größenrechner" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-7 text-sm font-medium text-muted md:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="transition hover:text-ink">
              {item.label}
            </Link>
          ))}
        </nav>
        <CartLink />
      </div>
      <nav className="flex gap-5 overflow-x-auto border-t border-line px-4 py-2 text-sm font-medium text-muted md:hidden">
        {NAV.map((item) => (
          <Link key={item.href} href={item.href} className="shrink-0 hover:text-ink">
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
