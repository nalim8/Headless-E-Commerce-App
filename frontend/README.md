# Powderhaus Storefront (Next.js)

Kunden-Frontend für die Snowboard-API im Projektordner darüber. Es holt alle Daten über die FastAPI (`/api/v1`) und hat keine eigene Datenbank.

## Starten

Das Backend muss laufen (`uvicorn api.main:app --reload` im Projektordner), dann:

```bash
npm install
npm run dev
```

→ http://localhost:3000

Läuft die API nicht unter `http://localhost:8000/api/v1`, kopierst du `.env.example` nach `.env.local` und passt `NEXT_PUBLIC_API_URL` an.

## Seiten

| Route | Inhalt | Rendering |
|---|---|---|
| `/` | Startseite: Hero, Terrain-Kacheln, neue Boards | Server |
| `/products` | Liste mit Filtern (über die URL teilbar), Sortierung und Seiten | Server, Filterformular per `next/form` |
| `/products/[slug]` | Detailseite mit Größenwahl und „In den Warenkorb“ | Server + Client-Komponente |
| `/size-finder` | Längenempfehlung und passende Boards auf Lager | Server |
| `/cart` | Warenkorb (Menge ändern, entfernen) | Client |
| `/checkout` | Adresse eingeben und Bestellung abschicken | Client |
| `/order/[number]` | Bestellbestätigung (Zugriff per Cookie-Token, siehe unten) | Server |

## Aufbau

```
src/lib/api.ts          Typisierter API-Client (Server und Browser)
src/lib/types.ts        Response-Typen, entsprechen api/schemas.py
src/lib/format.ts       Preise, Datumsangaben, deutsche Labels
src/components/         UI-Komponenten; cart-provider.tsx hält den Warenkorb
src/app/                Routen (App Router)
```

- **Warenkorb:** Die Warenkorb-ID (UUID vom Backend) liegt im `localStorage`. Den Inhalt hält `CartProvider` per React Context, der Zähler im Header liest daraus.
- **Daten laden:** Diese Next-Version nutzt Cache Components. Seiten sind statische Hüllen, die Daten laden async-Komponenten innerhalb von `<Suspense>`, mit Skeletons aus `components/skeletons.tsx`. Neue Seiten mit API-Zugriff sollten demselben Muster folgen, sonst meldet Next „uncached data … outside of Suspense“.
- **Bestellseite:** Der Checkout erhält von der API einen geheimen `access_token` und legt ihn in einem Cookie ab, das nur für `/order/<nummer>` gilt (`lib/order-token.ts`). Die Seite liest es serverseitig und schickt es als Header `X-Order-Token` an die API. Eine Bestellung lässt sich daher nur im Browser anzeigen, in dem sie aufgegeben wurde.
- **Warenkorb-Anfragen** werden im `CartProvider` nummeriert; eine Antwort, die älter ist als die zuletzt angewendete, wird verworfen (sonst könnte ein langsamer GET eine gerade geänderte Menge überschreiben).
- **Produktbilder** werden im Django-Admin als URL gepflegt und per `<img>` eingebunden. Hat ein Board kein Bild, zeigt der Shop eine generierte Grafik (`components/board-art.tsx`).
