import { DEMO_MODE } from "@/lib/demo";

export function DemoBanner() {
  if (!DEMO_MODE) return null;
  return (
    <div className="bg-accent px-4 py-2 text-center text-sm font-medium text-white">
      Demo-Shop zum Ausprobieren: Bestellungen sind nicht echt, es wird nichts berechnet oder versendet.
    </div>
  );
}
