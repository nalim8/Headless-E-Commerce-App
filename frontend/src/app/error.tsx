"use client";

import { DEMO_MODE } from "@/lib/demo";

export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-3xl font-bold tracking-tight">Da ist etwas schiefgelaufen</h1>
      <p className="mt-3 text-muted">Die Seite konnte gerade nicht geladen werden. Bitte versuche es noch einmal.</p>
      {DEMO_MODE && process.env.NODE_ENV === "production" && (
        <p className="mt-3 text-muted">
          In der Test-Umgebung schläft der Server nach längerer Pause und braucht dann bis zu einer Minute zum
          Aufwachen.
        </p>
      )}
      <button type="button" onClick={() => retry()} className="btn-dark mt-8 px-6 py-3">
        Erneut versuchen
      </button>
      {process.env.NODE_ENV === "development" && (
        <p className="mt-10 text-xs text-muted">
          Entwicklung: Läuft das Backend? Im Projektordner starten mit{" "}
          <code className="rounded bg-line px-1.5 py-0.5 text-ink">uvicorn api.main:app --reload</code>
        </p>
      )}
    </div>
  );
}
