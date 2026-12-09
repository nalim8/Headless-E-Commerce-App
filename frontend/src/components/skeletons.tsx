function Bar({ className }: { className: string }) {
  return <div className={`animate-pulse rounded bg-line ${className}`} />;
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true" aria-label="Lädt">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-line bg-white">
          <div className="aspect-[4/5] animate-pulse bg-glacier" />
          <div className="space-y-2 p-4">
            <Bar className="h-3 w-1/3" />
            <Bar className="h-4 w-2/3" />
            <Bar className="h-5 w-1/4" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-16" aria-busy="true" aria-label="Lädt">
      <div className="h-[420px] animate-pulse rounded-3xl bg-glacier sm:h-[520px] lg:h-[600px]" />
      <div className="space-y-4">
        <Bar className="h-4 w-32" />
        <Bar className="h-10 w-2/3" />
        <Bar className="h-8 w-28" />
        <div className="h-64 animate-pulse rounded-2xl border border-line bg-white" />
      </div>
    </div>
  );
}

export function PanelSkeleton({ className = "h-64" }: { className?: string }) {
  return <div className={`animate-pulse rounded-2xl border border-line bg-white ${className}`} aria-busy="true" />;
}
