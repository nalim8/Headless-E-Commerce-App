# Snowboard Shop – Headless E-Commerce

Headless-Shop für Snowboards in zwei Teilen:

- **Backend** (Python): **Django** ist für Datenmodell, Migrationen und das Admin-Backoffice zuständig, **FastAPI** stellt die Storefront-API bereit. Beide laufen in **einem** ASGI-Prozess und nutzen dieselben Django-Models. Als Datenbank dient **PostgreSQL** (per Docker Compose).
- **Frontend** ([frontend/](frontend/), Next.js): der Shop für Kunden, also Startseite, Produktliste mit Filtern, Produktseiten, Größenrechner, Warenkorb und Checkout. Er spricht ausschließlich mit der API.

## Live-Demo

| | Adresse |
|---|---|
| Shop (Next.js auf Vercel) | https://headless-e-commerce-app.vercel.app/ |
| API-Dokumentation (FastAPI auf Render) | https://headless-e-commerce-app.onrender.com/docs |

Testumgebung im Gratis-Tarif: Bestellungen sind nur Testbestellungen. Nach 15 Minuten ohne Besucher schläft das Backend ein, der erste Aufruf danach dauert bis zu einer Minute. Wie die Umgebung eingerichtet ist, steht in [DEPLOYMENT.md](DEPLOYMENT.md).

Lokal:

```
http://localhost:3000        → Next.js   (Shop für Kunden)
http://localhost:8000/api/v1 → FastAPI   (JSON-API, Doku unter /docs)
http://localhost:8000/admin  → Django    (Produkte, Lagerbestand und Bestellungen pflegen)
```

## Setup (einmalig)

Voraussetzungen: Python 3.12+, Node.js 20+, Docker Desktop.

```bash
# Datenbank (PostgreSQL 17 im Container, Host-Port 5434)
docker compose up -d

# Backend
python -m venv .venv
.venv\Scripts\activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env              # lokale Einstellungen (Debug an, DB-Zugang)
python manage.py migrate
python manage.py seed_demo        # Demo-Katalog (fiktive Marken)
python manage.py createsuperuser  # Login fürs Admin

# Frontend
cd frontend
npm install
```

## Starten (zwei Terminals)

Docker Desktop muss laufen; der Datenbank-Container startet mit `docker compose up -d` (falls er nicht schon läuft).

```bash
# Terminal 1 – Backend (im Projektordner, venv aktiviert)
uvicorn api.main:app --reload

# Terminal 2 – Frontend
cd frontend
npm run dev
```

Dann den Shop unter http://localhost:3000 öffnen.

Tests: `pytest` (Backend, braucht den laufenden DB-Container; legt eine eigene Test-Datenbank an), `npm run lint` und `npx tsc --noEmit` (Frontend)

## API (v1)

| Methode | Pfad | Zweck |
|---|---|---|
| GET | `/shop` | Shop-Einstellungen: Währung, Versandkosten, Grenze für Gratisversand, max. Menge pro Artikel |
| GET | `/brands`, `/categories` | Stammdaten für Navigation und Filter |
| GET | `/products` | Liste mit Filtern, Sortierung und Pagination (siehe unten) |
| GET | `/products/{slug}` | Produktdetail mit Größen (Varianten) und Bildern |
| GET | `/size-finder` | Längenempfehlung aus Größe, Gewicht, Fahrstil, Können und Schuhgröße, dazu passende Boards auf Lager |
| POST | `/carts` | Gast-Warenkorb anlegen (UUID im Client speichern) |
| GET / DELETE | `/carts/{id}` | Warenkorb lesen oder löschen |
| POST | `/carts/{id}/items` | Variante hinzufügen (`{variant_id, quantity}`) |
| PATCH / DELETE | `/carts/{id}/items/{item_id}` | Menge ändern oder Position entfernen |
| POST | `/checkout` | Bestellung aus Warenkorb erzeugen; Antwort enthält einmalig den `access_token` |
| GET | `/orders/{number}` | Bestellung für Gäste, nur mit Header `X-Order-Token: <access_token>` |

**Produktfilter:** `q`, `brand`, `category`, `profile`, `shape`, `skill_level` (alle mehrfach angebbar), `gender`, `min_flex`/`max_flex`, `min_price`/`max_price`, `min_length_cm`/`max_length_cm`, `wide`, `in_stock`, `sort` (`newest`, `price_asc`, `price_desc`, `name`), `page`, `page_size`.

Fehler haben die Form `{"detail": "...", "code": "..."}`. Clients sollten auf `code` reagieren (der `detail`-Text ist englisch und für Entwickler gedacht):

| Status | `code` | Bedeutung |
|---|---|---|
| 404 | `cart_not_found`, `cart_item_not_found`, `variant_not_found`, `product_not_found`, `order_not_found` | Ressource existiert nicht (mehr); bei Bestellungen auch bei falschem Token |
| 409 | `insufficient_stock` (+ `sku`, `available`) | Nicht genug auf Lager |
| 409 | `quantity_limit` (+ `max`) | Mehr als 20 Stück pro Position |
| 400 | `empty_cart` | Checkout mit leerem Warenkorb |
| 422 | – | Ungültige Eingaben (FastAPI-Validierung) |

## Fachliche Regeln

- **Preis** gilt pro Board, die Varianten (Länge, Wide) haben eigene SKUs und eigenen Bestand.
- **Versand:** 9,90 € pauschal, ab 300 € kostenlos (`SHOP_*` in [shop/settings.py](shop/settings.py)). Das Frontend liest diese Werte über die API (`/shop`, Warenkorb).
- **Menge:** höchstens 20 Stück pro Warenkorb-Position (`MAX_QUANTITY_PER_ITEM` in [orders/services.py](orders/services.py)).
- **Checkout** läuft in einer Transaktion: Warenkorb sperren (verhindert doppelte Bestellungen bei Doppelklick), Bestand unter Lock erneut prüfen, Positionen als Snapshot speichern (Name, SKU, Preis), Bestand abbuchen, Warenkorb löschen.
- **Zahlung** ist noch nicht angebunden. Bestellungen starten mit `pending_payment`; hier gehört später ein PSP-Webhook hin (z. B. Stripe).
- **Bestellstatus** ändert sich nur über die Admin-Aktionen (das Feld selbst ist schreibgeschützt), nach diesen Regeln (`Order.ALLOWED_TRANSITIONS`):
  `pending_payment` → `paid` oder `cancelled` · `paid` → `shipped` oder `cancelled` · `shipped` und `cancelled` sind endgültig.
  **Stornieren bucht den Bestand zurück.** Unzulässige Wechsel überspringt das Admin mit einer Warnung.
- **Bestellseite für Gäste:** statt der E-Mail-Adresse schützt ein zufälliger Token pro Bestellung den Zugriff. Er steht nie in einer URL (das Frontend speichert ihn in einem Cookie, das nur für die jeweilige Bestellseite gilt) und wird im Header übertragen, damit er nicht in Access-Logs landet.
- **Sperr-Reihenfolge:** jede Änderung an einem Warenkorb sperrt zuerst die Warenkorb-Zeile (`lock_cart` in [orders/services.py](orders/services.py)), dann Positionen bzw. Bestand. Gleiche Reihenfolge überall verhindert Deadlocks zwischen Warenkorb-Änderungen und Checkout; wer gegen einen Checkout verliert, bekommt sauber `cart_not_found`.

## Struktur

```
shop/        Django-Settings und URLs (Admin); settings_test.py für pytest
catalog/     Models: Brand, Category, Snowboard, SnowboardVariant, ProductImage; Größenrechner; seed_demo
orders/      Models: Cart, CartItem, Order, OrderItem; services.py mit Warenkorb- und Checkout-Logik
api/         FastAPI: main.py (ASGI-Einstieg, mountet Django), schemas.py, routers/
tests/       pytest (API-Tests über TestClient)
static/      Favicon (favicon.svg/.ico) für Admin und API-Doku; das Frontend hat eigene Kopien in frontend/src/app/
templates/   Template-Overrides fürs Admin (Favicon-Links)
frontend/    Next.js-Storefront (siehe frontend/README.md)
```

## Hinweise zu Django + FastAPI

- Die Endpunkte sind bewusst synchrone `def`-Funktionen. FastAPI führt sie im Threadpool aus, dadurch funktioniert das synchrone Django-ORM ohne `sync_to_async`.
- Weil FastAPI den Request-Zyklus von Django umgeht, räumt `with_django_db` ([api/deps.py](api/deps.py)) veraltete DB-Verbindungen vor und nach jedem Endpoint-Aufruf selbst auf; alle Router nutzen dafür die Route-Klasse `DjangoDBRoute`. **Konvention: DB-Zugriffe gehören in den Endpoint, nicht in `Depends()`-Dependencies** – FastAPI führt jede synchrone Dependency in einem eigenen Threadpool-Aufruf aus, dort griffe die Verbindungspflege nicht (bzw. liefe pro Request mehrfach).
- In Tests wird `django_db(transaction=True)` verwendet, da die API-Threads eigene DB-Verbindungen haben und offene Test-Transaktionen nicht sehen.

## Online stellen (Test-Umgebung)

Schritt-für-Schritt-Anleitung für Render (Backend + PostgreSQL) und Vercel (Frontend): **[DEPLOYMENT.md](DEPLOYMENT.md)**. Die Konfiguration liegt in [`render.yaml`](render.yaml) und [`bin/render-start.sh`](bin/render-start.sh).

Kurz zu den Produktions-Einstellungen: Ohne `DJANGO_DEBUG=1` ist der Debug-Modus aus und das Backend startet nur mit `DJANGO_SECRET_KEY`. Die Datenbank kommt aus `DATABASE_URL` (sonst `POSTGRES_*`), statische Dateien liefert WhiteNoise nach `collectstatic`. Alle Variablen stehen in `.env.example`.
