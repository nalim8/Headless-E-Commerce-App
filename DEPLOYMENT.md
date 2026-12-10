# Test-Umgebung online stellen

Ziel: Der Shop läuft im Netz und kann per Link ausprobiert werden.

| Teil | Hoster | Adresse |
|---|---|---|
| Backend (FastAPI + Django-Admin) und PostgreSQL | [Render](https://render.com), Gratis-Tarif | https://headless-e-commerce-app.onrender.com (API-Doku: [/docs](https://headless-e-commerce-app.onrender.com/docs)) |
| Frontend (Next.js) | [Vercel](https://vercel.com), Hobby-Tarif | https://headless-e-commerce-app.vercel.app/ |

Beide bauen direkt aus dem GitHub-Repository und deployen bei jedem `git push` auf `main` automatisch neu.

> **Demo, kein echter Shop:** Es gibt keine Zahlung, keine E-Mails und keine Rechtstexte. Der Shop zeigt deshalb ein Hinweisbanner, und der Bestell-Knopf heißt „Testbestellung abschicken“ (`NEXT_PUBLIC_DEMO_MODE`, standardmäßig an).

## Voraussetzungen

- Das Projekt liegt in einem GitHub-Repository (privat ist in Ordnung).
- Accounts bei Render und Vercel, am einfachsten jeweils mit „Sign in with GitHub“. Beim ersten Import fragen beide, auf welche Repositories sie zugreifen dürfen: dieses freigeben.

## 1. Backend und Datenbank auf Render

Die Datei [`render.yaml`](render.yaml) beschreibt Web-Service und Datenbank, Render legt beides in einem Schritt an.

1. Render-Dashboard → **New** → **Blueprint** → das Repository auswählen.
2. Render zeigt die Dienste `snowshop-api` und `snowshop-db` und fragt die Werte ab, die nicht in der Datei stehen:

   | Variable | Wert |
   |---|---|
   | `CORS_ALLOWED_ORIGINS` | Erstmal `https://example.com` – die echte Vercel-Adresse kennst du erst nach Schritt 2. |
   | `CORS_ALLOWED_ORIGIN_REGEX` | Leer lassen (optional, siehe Schritt 3). |
   | `DJANGO_SUPERUSER_USERNAME` | Login fürs Admin, z. B. `admin` |
   | `DJANGO_SUPERUSER_PASSWORD` | Ein starkes, neues Passwort (nicht wiederverwenden) |

   `DJANGO_SECRET_KEY` erzeugt Render selbst, `DATABASE_URL` verbindet es mit der Datenbank.
3. **Apply** und warten, bis der Deploy grün ist (der erste dauert einige Minuten).
4. Prüfen, mit deiner Service-Adresse:
   - `https://headless-e-commerce-app.onrender.com/api/v1/health` → `{"status":"ok"}`
   - `https://headless-e-commerce-app.onrender.com/admin/` → Login mit den Daten von oben
   - `https://headless-e-commerce-app.onrender.com/docs` → API-Dokumentation

Beim Start laufen automatisch: Datenbank-Migrationen, Anlegen des Admin-Kontos (falls noch nicht vorhanden) und die Demo-Daten (nur bei leerer Datenbank). Siehe [`bin/render-start.sh`](bin/render-start.sh).

## 2. Frontend auf Vercel

1. Vercel-Dashboard → **Add New… → Project** → das Repository importieren.
2. **Root Directory:** `frontend` (wichtig, das Repository enthält Backend und Frontend). Framework wird als Next.js erkannt.
3. **Environment Variables:**

   | Variable | Wert |
   |---|---|
   | `NEXT_PUBLIC_API_URL` | `https://headless-e-commerce-app.onrender.com/api/v1` |

4. **Deploy**. Danach zeigt Vercel die Adresse des Shops, hier `https://headless-e-commerce-app.vercel.app`.

`NEXT_PUBLIC_*`-Werte werden beim Build eingebaut: Wer sie später ändert, muss neu deployen (Vercel → Deployments → Redeploy).

## 3. Backend für das Frontend freigeben (CORS)

Der Browser darf Warenkorb und Checkout nur aufrufen, wenn das Backend die Adresse des Frontends kennt.

1. Render → Web Service → **Environment** → `CORS_ALLOWED_ORIGINS` auf die Vercel-Adresse setzen, **ohne Schrägstrich am Ende**: `https://headless-e-commerce-app.vercel.app`
2. Optional, damit auch Vercels Vorschau-Deployments (eigene Adresse pro Branch/Pull-Request) funktionieren: `CORS_ALLOWED_ORIGIN_REGEX` auf z. B. `^https://headless-e-commerce-[a-z0-9-]+\.vercel\.app$`.
3. Speichern und den Service neu deployen lassen.

## 4. Ausprobieren

Den Vercel-Link öffnen und einmal durchklicken: Board auswählen → in den Warenkorb → Kasse → Testbestellung. Die Bestellung erscheint danach im Admin unter **Orders**. Dort lässt sie sich als bezahlt/versendet markieren oder stornieren (dann kommt der Bestand zurück).

Den Vercel-Link kannst du an Tester weitergeben.

## Grenzen des Gratis-Tarifs (Stand 12/2026)

- **Schlafmodus:** Nach 15 Minuten ohne Besucher pausiert Render den Backend-Service. Der erste Aufruf danach dauert rund eine Minute; in der Zeit kann der Shop „Da ist etwas schiefgelaufen“ zeigen – nach kurzer Wartezeit „Erneut versuchen“.
- **Datenbank läuft nach 30 Tagen ab.** Danach gibt es 14 Tage Frist zum Upgrade, dann löscht Render die Datenbank samt Daten. Für eine längere Testphase: rechtzeitig auf einen bezahlten Datenbank-Tarif wechseln oder die Datenbank neu anlegen (die Demo-Daten kommen beim nächsten Start automatisch wieder, Testbestellungen nicht).
- Eine Gratis-Datenbank pro Render-Workspace, 1 GB, keine Backups.
- Vercels Hobby-Tarif ist laut Vercel für private, nicht-kommerzielle Projekte gedacht – bei beruflicher Nutzung die aktuellen Bedingungen prüfen.

## Fehlersuche

| Symptom | Ursache / Lösung |
|---|---|
| Shop zeigt „Da ist etwas schiefgelaufen“ | Backend schläft (bis zu 1 Min. warten) oder `NEXT_PUBLIC_API_URL` falsch (Vercel-Env prüfen, dann Redeploy). |
| Seiten laden, aber „In den Warenkorb“ schlägt fehl; Browser-Konsole meldet CORS | `CORS_ALLOWED_ORIGINS` auf Render stimmt nicht exakt mit der Vercel-Adresse überein (https, kein `/` am Ende). |
| Admin-Login meldet „CSRF verification failed“ | Admin über eine andere als die `onrender.com`-Adresse aufgerufen (z. B. eigene Domain): diese zusätzlich in `CSRF_TRUSTED_ORIGINS` eintragen. |
| Admin ohne Styling | Build-Log prüfen: `collectstatic` muss im Build gelaufen sein (steht in `render.yaml`). |
| Deploy schlägt beim Start fehl | Render → Logs. Häufig: Datenbank noch nicht bereit beim allerersten Deploy – „Manual Deploy“ erneut auslösen. |

## Was im Code dafür vorbereitet ist

- `DJANGO_DEBUG` ist ohne Angabe aus; ohne `DJANGO_SECRET_KEY` startet das Backend nicht.
- `DATABASE_URL` wird ausgewertet (sonst die `POSTGRES_*`-Variablen für die lokale Entwicklung).
- Render-Adresse wird automatisch zu `ALLOWED_HOSTS` und `CSRF_TRUSTED_ORIGINS` hinzugefügt; HTTPS hinter dem Proxy wird erkannt, Session- und CSRF-Cookies sind dann `Secure`.
- Statische Dateien (Admin-CSS, Favicon) liefert WhiteNoise aus, gehasht und mit langem Cache.
- Health-Check unter `/api/v1/health` (prüft auch die Datenbank).
- Python-Version über [`.python-version`](.python-version).
