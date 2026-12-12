# ScoreTab

**Der Punktezähler für den Spieleabend.** Spieler anlegen, Regel-Vorlage wählen, Runde für Runde
eintragen — die App rechnet Zwischenstände, prüft das Rundenlimit und kümmert sich um die
Siegerermittlung. Läuft im Browser, auf dem Handy und als installierbare App, offline weiter.

![Neues Spiel](docs/bilder/neues-spiel-desktop-hell.png)

## Was es löst

Wer Kniffel, Wizard oder Doppelkopf mit mehreren Tischen spielt, führt sonst drei Zettel. ScoreTab
kennt die Gewinnregeln (höchste gewinnt, niedrigste gewinnt, Zielpunkt erreicht), mehrere parallele
Partien, Team-Modus und eine Historie mit Bestenliste — auf jedem Gerät derselbe Stand.

## Funktionen

| | |
| --- | --- |
| ![Bestenliste](docs/bilder/bestenliste-desktop-dunkel.png) | **Bestenliste** — Spiele, Siege, Winrate und Ø Punkte je Spieler, sortierbar, mit Verteilung der Spieltypen. |
| ![Historie](docs/bilder/historie-desktop-hell.png) | **Historie** — jede abgeschlossene Partie mit Rundendetails, filterbar nach Spieltyp, Spieler und Zeitraum. |
| ![Spieler](docs/bilder/spieler-desktop-hell.png) | **Spieler und Gruppen** — Personen anlegen, zu Gruppen bündeln, mit einem Klick in eine Runde laden. |
| ![Handy](docs/bilder/neues-spiel-mobil-dunkel.png) | **Am Handy** — dieselbe App, schwebendes Menü, eigenes Zahlenpad mit Minus für Touch-Geräte. |

## Im Detail


- **Spieler und Gruppen**: Spieler anlegen/löschen, zu benannten Gruppen bündeln, Gruppe mit einem Klick in eine Runde laden.
- **Regel-Vorlagen (Presets)**: Gewinnregel (höchste gewinnt, niedrigste gewinnt, erster über Zielpunkt, Zielpunkt beendet), Zielpunktzahl, Einzel- oder Teammodus, min./max. Spielerzahl, Rundenlimit pro Spieleranzahl plus generelles Limit. Zwei Vorlagen sind vorgegeben (Wizard, Witches mit 10 Runden).
- **Teamaufstellung**: feste Teamanzahl („2 Teams") oder feste Gruppengröße („3er Teams"), Spieler per Drag & Drop zuordnen, Teamnamen editierbar.
- **Rundenmatrix**: eine Spalte pro Teilnehmer, eine Zeile pro Runde, negative Werte, Vorzeichen-Umschalter je Feld, Zwischensumme pro Zeile, Rangliste mit Medaillen.
- **Eingabe**: Enter/Tab springt zum nächsten Feld und speichert die Runde automatisch, sobald alle Felder gefüllt sind; auf Touch-Geräten erscheint ein eigenes Zahlenpad mit Minus (System-Zahlentastaturen haben oft kein −).
- **Korrekturen**: bereits gespeicherte Rundenzellen nachträglich bearbeiten, einzelne Runden löschen, Spaltenreihenfolge per Drag & Drop ändern.
- **Mehrere aktive Spiele** parallel; der Stand wird nach jeder Runde gespeichert, pausierte Runden lassen sich im Tab „Aktive Spiele" fortsetzen oder verwerfen.
- **Siegerermittlung** automatisch nach der gewählten Gewinnregel, inklusive Hinweis bei erreichtem Rundenlimit und Endstandstabelle.
- **Historie** mit Filtern nach Spieltyp, Spieler und Zeitraum; Rundendetails als Popup, einzelne Spiele löschbar.
- **Bestenliste**: Spiele, Siege, Winrate und Ø Punkte pro Spieler, sortierbar; Balkendiagramm der häufigsten Spieltypen.
- **Oberfläche**: Dark Mode (Systemvorgabe, umschaltbar, gespeichert), Sidebar am Desktop, schwebendes Menü am Smartphone.

## Technik

- Frontend: React 19, TypeScript, Vite 6, Tailwind CSS 4, lucide-react (Icons), recharts (Diagramme).
- Server: Express 4, liefert `dist/` statisch aus, REST-API:
  - `GET /api/health` → `{ ok, service: "scoretab", dbPath }`
  - `GET /api/state` → kompletter Zustand
  - `PUT /api/state/:key` → schreibt `{ value }` unter einen der Schlüssel
- Zustandsschlüssel: `players`, `history`, `activeGame`, `presets`, `groups`, `activeGames`; jeder Wert liegt als JSON-String in der Tabelle `app_state` (Spalten `key`, `value`, `updated_at`) der Datei `$DATA_DIR/scoretab.db`.
- Client: `localStorage` ist der Arbeitskopie-Speicher, `hydrateFromServer()` lädt beim Start den Serverstand; ist der Server leer und lokal liegen Daten vor, werden diese hochgeladen. Jede Änderung wird zusätzlich asynchron per `PUT` gesendet, Fehler werden ignoriert (App bleibt offline nutzbar).
- Kein Login, keine Sessions, kein Multi-User-Konzept.
- Build: `vite build` erzeugt `dist/`, `esbuild` bündelt `server.ts` zu `server.js`; das Laufzeit-Image enthält nur Produktionsabhängigkeiten und `node server.js`.
- `.npmrc` setzt `legacy-peer-deps=true`, Dockerfile und Dev-Compose nutzen daher `npm ci --legacy-peer-deps`.

## Projektstruktur

```
server.ts                     Express-Server, SQLite-State, statisches Ausliefern
index.html                    Vite-Einstieg, Titel "Score"
src/main.tsx                  React-Bootstrap
src/App.tsx                   Tabs, Navigation, State-Orchestrierung, Dark Mode
src/types.ts                  Spieler, Gruppe, Team, Vorlage, Runde, Session, Zustand
src/components/
  NewGameForm.tsx             Spieltyp, Regeln, Spieler-/Teamauswahl, Start
  ActiveGame.tsx              Rundenmatrix, Rangliste, Abschluss
  ScoreKeypad.tsx             Onscreen-Zahlenpad für Touch
  PlayerManager.tsx           Spieler und Gruppen
  GamePresetsManager.tsx      Vorlagen anlegen/bearbeiten/löschen
  PresetLimitsFields.tsx      Rundenlimits je Spieleranzahl
  StatsDashboard.tsx          Bestenliste und Diagramm
  HistoryList.tsx             Verlauf mit Filtern und Rundendetails
src/lib/storage.ts            localStorage + Server-Sync
src/lib/presetRules.ts        Rundenlimits, Spielerzahl-Prüfungen
src/lib/scoreInput.ts         Eingabe-Normalisierung, Vorzeichen, Parsing
src/lib/scoreInput.test.ts    Assertions für scoreInput (node:assert)
src/hooks/useVisualViewportInsets.ts  Tastatur-Insets als CSS-Variablen
```

## Start

Docker (Produktion, NAS):

```bash
cp .env.example .env          # optional
docker compose up -d --build
```

→ http://<NAS-IP>:22223, Healthcheck: `curl http://localhost:22223/api/health`

Entwicklung mit Hot Reload:

```bash
docker compose -f docker-compose.dev.yaml up    # http://localhost:3000
# oder lokal:
npm ci --legacy-peer-deps && npm run dev
```

Produktion lokal prüfen:

```bash
npm run build && npm run build:server && npm start
```

Typen prüfen: `npm run lint` (entspricht `tsc --noEmit`).

## Deploy auf den eigenen Server

Die Produktion liegt getrennt vom Git-Checkout (`/volume1/docker/compose_files/score`). Das
Skript baut das Image aus dem Repo, sichert den Vorstand als `score-scoretab:rollback-<datum>-<sha>`
und startet den Container im Compose-Verzeichnis:

```bash
./scripts/deploy.sh
curl -fsS https://score.nas-timgreen.com/api/version
```

`GET /api/version` nennt Version und Commit — ohne diese Antwort bleibt „ist der Deploy
angekommen?" eine Vermutung. Vorher lief die Produktion auf einem Image vom 10.11.

### Bilder neu erzeugen

`scripts/shot-config.json` beschreibt Ansichten und Themes; das Skript liegt im Agenten-Stack
(`tools/shots.cjs`, Playwright-Container).

## Konfiguration

`PORT`, `DATA_DIR`, `NODE_ENV`, `DISABLE_HMR`, `GEMINI_API_KEY`, `APP_URL`

## Hinweise

- Gelesen werden nur `PORT` und `DATA_DIR` (`server.ts`) sowie `DISABLE_HMR` (`vite.config.ts`). `GEMINI_API_KEY` und `APP_URL` stammen aus dem AI-Studio-Template und werden im Code nicht verwendet; `@google/genai` ist als Abhängigkeit vorhanden, aber ungenutzt.
- Die API hat keine Authentifizierung. Der Dienst gehört hinter LAN oder einen zugriffsgeschützten Tunnel, nicht offen ins Internet.
- Der Zustand wird pro Schlüssel als kompletter Array geschrieben (last write wins). Zwei Geräte, die gleichzeitig dieselbe Liste bearbeiten, überschreiben sich gegenseitig; gedacht ist die App für ein Gerät bzw. einen Haushalt.
- `docker-compose.yaml` nutzt das externe Netzwerk `cloudflare-tunnel-net`. Existiert es nicht, den `networks`-Block am Service und der globalen Definition entfernen.
- Persistente Daten liegen im Volume `scoretab_data` unter `/app/data`; ein Löschen des Volumes setzt die App auf die Standardvorlagen zurück.
- Der Test in `src/lib/scoreInput.test.ts` hat kein npm-Skript; er läuft direkt über `npx tsx src/lib/scoreInput.test.ts`.
- Die Oberfläche nutzt noch das AI-Studio-Template (eigene Akzentfarbe, Sidebar) statt des
  gemeinsamen Gerüsts aus `src/design/` — der nächste größere Schritt.
