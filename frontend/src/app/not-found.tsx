import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Hier liegt kein Schnee.</h1>
      <p className="mt-3 text-muted">Die Seite gibt es nicht (mehr).</p>
      <Link href="/products" className="btn-dark mt-8 px-6 py-3">
        Zu den Boards
      </Link>
    </div>
  );
}
