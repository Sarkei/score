# ScoreTab

**Der Punktezähler für den Spieleabend.** Spieler anlegen, Regel-Vorlage wählen, Runde für Runde
eintragen — ScoreTab rechnet Zwischenstände, prüft das Rundenlimit, bestimmt den Sieger und führt
Bestenliste und Historie. Läuft im Browser, als App am Handy und als Windows-Programm, offline
weiter.

![Neues Spiel am Desktop, helles Design](docs/bilder/neues-spiel-desktop-hell.png)

## Was es löst

Wer Kniffel, Wizard oder Doppelkopf mit mehreren Tischen spielt, führt sonst drei Zettel. ScoreTab
kennt die Gewinnregeln (höchste gewinnt, niedrigste gewinnt, Zielpunkt erreicht), mehrere parallele
Partien, den Team-Modus und eine Historie mit Bestenliste — auf jedem Gerät derselbe Stand.

## Die Punkte-Matrix

Herzstück ist eine Tabelle: eine Spalte pro Spieler oder Team, eine Zeile pro Runde. Jede Zelle
zeigt die Runde, darunter die Zwischensumme; die Fußzeile rechnet den Stand. Minus über `±` oder
die Minustaste, auf Touch-Geräten über ein eigenes Zahlenpad — System-Zahlentastaturen haben oft
kein Minus.

![Punkte-Matrix im dunklen Design](docs/bilder/punkte-matrix-desktop-dunkel.png)

## Funktionen

| | |
| --- | --- |
| ![Bestenliste](docs/bilder/bestenliste-desktop-dunkel.png) | **Bestenliste** — Spiele, Siege, Quote und Ø Punkte je Spieler, sortierbar, dazu die meistgespielten Spielarten. |
| ![Historie](docs/bilder/historie-desktop-hell.png) | **Historie** — jede abgeschlossene Partie mit Rundendetails, filterbar nach Spielart, Spieler und Zeitraum. |
| ![Spieler](docs/bilder/spieler-desktop-hell.png) | **Spieler und Gruppen** — Personen anlegen, zu Gruppen bündeln, mit einem Griff in die Runde laden. |
| ![Vorlagen](docs/bilder/vorlagen-desktop-dunkel.png) | **Vorlagen** — Regeln einmal festhalten: Gewinnregel, Zielpunkt, Spielerzahl, Rundenlimits, Einzel- oder Teammodus. |
| ![Handy](docs/bilder/neues-spiel-mobil-dunkel.png) | **Am Handy** — dieselbe App als installierbare PWA, Navigation als Leiste, Zahlenpad über der Tastatur. |

Im Einzelnen:

- **Spieler und Gruppen**: anlegen, löschen, zu benannten Gruppen bündeln und mit einem Klick laden.
- **Regel-Vorlagen**: Gewinnregel (höchste gewinnt, niedrigste gewinnt, wer das Ziel zuerst
  erreicht, Ziel überschritten beendet die Runde), Zielpunktzahl, Einzel- oder Teammodus,
  Mindest- und Maximalspieler, Rundenlimit je Spieleranzahl plus generelles Limit. Zwei Vorlagen
  sind vorgegeben (Wizard, Witches), eigene kommen in Sekunden dazu.
- **Teamaufstellung**: feste Teamanzahl („2 Teams") oder feste Gruppengröße („3er-Teams"), Spieler
  per Ziehen zuordnen, Teamnamen direkt in der Kopfzeile ändern. Verteilen der Reihe nach, fair nach
  Siegquote oder zufällig.
- **Rundenmatrix** mit Zwischensummen, Rangliste mit Medaillen, Vorzeichen-Umschalter je Feld.
- **Eingabe**: Tab und Enter springen weiter und speichern die Runde, sobald alle Felder gefüllt
  sind. Runden lassen sich nachträglich ändern oder löschen, Spalten per Ziehen umsortieren.
- **Mehrere Runden parallel**: der Stand wird nach jeder Runde gespeichert, pausierte Partien
  stehen unter „Laufende Runden" und lassen sich fortsetzen oder verwerfen.
- **Siegerermittlung** nach der gewählten Regel, mit Hinweis bei erreichtem Rundenlimit.
- **Historie und Bestenliste**: Filter nach Spielart, Spieler und Zeitraum; Rundendetails als
  Panel; Winrate, Siege und Durchschnitt je Spieler.
- **Läuft offline weiter**: der Stand liegt zuerst lokal, jede Änderung geht zusätzlich an den
  Server. Ohne Netz funktioniert die App unverändert; beim nächsten Start gleicht sie ab.
- **Selbst-Update** in der Android-App: sie fragt die Version ab und übergibt eine neue APK dem
  Installer.

## Gestaltung

Ordentlich statt beliebig — und in derselben Sprache wie die anderen Apps:

- **Palette „Anzeigetafel"**: Petrol auf kühlem Graphit, abgeleitet aus dem Zweck (Zählen, Anzeige).
  Eine Akzentfarbe, zwei Ebenen (Fläche, Schrift) — als Tokens in `src/design/farben.css`.
- **Ein Gerüst für alle**: Kopfzeile, Navigation, Seitenköpfe, Karten, Kennzahlen und Tabellen
  kommen aus `src/design/geruest.css`, derselben Datei wie in MitFahr, Darts, Meal, Education, Kita
  und Fitness. Eine Änderung am Aufbau wirkt überall.
- **Ein Held pro Seite**: die Punktzahl des Führenden auf der Spielseite, die beste Quote auf der
  Bestenliste. Alles andere ordnet sich unter.
- **Echte Adressen** statt Reiterzustand: `/bestenliste` ist ein Lesezeichen, der Zurück-Knopf
  führt dorthin zurück, wo man herkam.
- **Hell und dunkel** von Anfang an; die Wahl steht vor dem ersten Bild fest, es blitzt nichts auf.
- **Zahlen in Monospace mit `tabular-nums`** — Spalten springen nicht, wenn eine Summe mehrstellig
  wird.
- **Ein Symbolsatz aus einer Zeichnung**: eine Strichliste in Petrol, erzeugt von
  `scripts/icons-bauen.py` — Favicon, PWA-Symbole, Badge, Desktop-Symbol, Launcher, Adaptive und
  Monochrom-Icon, Splash, Benachrichtigung.

## Technik

- Frontend: React 19, TypeScript, Vite 6, Tailwind 4 (nur auf den Tokens), lucide-react, recharts
  für das Diagramm. `recharts` wird erst beim Öffnen der Bestenliste geladen.
- Server: Express 4, liefert `dist/` statisch aus, REST-API:
  - `GET /api/health` → `{ ok, service: "scoretab", dbPath }`
  - `GET /api/version` → `{ name, version, sha }`
  - `GET /api/state` → kompletter Zustand
  - `PUT /api/state/:key` → schreibt `{ value }` unter einen der Schlüssel
- Zustandsschlüssel: `players`, `history`, `activeGame`, `presets`, `groups`, `activeGames`; jeder
  Wert liegt als JSON in der Tabelle `app_state` (Spalten `key`, `value`, `updated_at`) der Datei
  `$DATA_DIR/scoretab.db`.
- Client: `localStorage` ist die Arbeitskopie, `hydrateFromServer()` lädt beim Start den Serverstand;
  ist der Server leer und lokal liegen Daten vor, gehen sie hoch. Jede Änderung wird zusätzlich
  asynchron per `PUT` gesendet — Fehler werden geschluckt, damit die App offline nutzbar bleibt.
- Auslieferung: gehashte Bundles ein Jahr unveränderlich, Schriften und Symbole 30 Tage, HTML ohne
  Cache. Bekannte Pfade landen auf `index.html` (SPA), `express.static` bedient den Rest.
- Kein Login, keine Sitzungen, kein Mehrbenutzer-Konzept.

## Projektstruktur

```
server.ts                     Express-Server, SQLite-Zustand, statisches Ausliefern
index.html                    Einstieg; setzt das Theme vor dem ersten Bild
src/main.tsx                  React-Bootstrap
src/App.tsx                   Adressen, Bereiche, Zustands-Orchestrierung
src/design/farben.css         Palette „Anzeigetafel" (hell und dunkel)
src/design/geruest.css        gemeinsames Gerüst aller Apps (zentral, nicht hier ändern)
src/design/AppShell.tsx       Kopfzeile, Navigation, Seitenkopf, Kennzahlen
src/types.ts                  Spieler, Gruppe, Team, Vorlage, Runde, Sitzung, Zustand
src/components/
  NewGameForm.tsx             Spielart, Regeln, Spieler- und Teamauswahl, Start
  ActiveGame.tsx              Held, Rundenmatrix, Rangliste, Abschluss
  ScoreKeypad.tsx             Zahlenpad für Touch-Geräte
  PlayerManager.tsx           Spieler, Gruppen, Spielerprofil
  GamePresetsManager.tsx      Vorlagen anlegen, ändern, löschen
  PresetLimitsFields.tsx      Rundenlimits je Spieleranzahl
  StatsDashboard.tsx          Bestenliste und Diagramm (eigener Chunk)
  HistoryList.tsx             Verlauf mit Filtern und Rundendetails
src/lib/storage.ts            localStorage und Server-Abgleich
src/lib/presetRules.ts        Rundenlimits, Spielerzahl-Prüfungen
src/lib/scoreInput.ts         Eingabe-Normalisierung, Vorzeichen, Parsing
src/lib/scoreInput.test.ts    Prüfungen für scoreInput (node:assert)
src/hooks/useVisualViewportInsets.ts  Tastatur-Insets als CSS-Variablen
scripts/icons-bauen.py        alle Symbole aus einer Zeichnung
scripts/shot-config.json      Ansichten für README- und Portfolio-Bilder
scripts/deploy.sh             Image aus dem Repo bauen, Produktion neu starten, prüfen
twa/                          Android-Projekt (Gradle) für die installierbare APK
desktop/                      Windows-App (Electron-NShell, Setup und Portable)
```

## Start

Docker (Produktion auf dem NAS):

```bash
cp .env.example .env          # optional
docker compose up -d --build
```

→ `http://<NAS-IP>:22223`, Healthcheck: `curl http://localhost:22223/api/health`

Entwicklung mit Hot Reload:

```bash
docker compose -f docker-compose.dev.yaml up    # http://localhost:3000
# oder lokal:
npm ci --legacy-peer-deps && npm run dev
```

Lokal prüfen, so wie es ausgeliefert wird:

```bash
npm run build && npm run build:server && npm start
```

Typen prüfen: `npm run lint` (= `tsc --noEmit`). Selbsttest:
`npx tsx src/lib/scoreInput.test.ts`.

## Deploy

Die Produktion liegt getrennt vom Git-Checkout (`/volume1/docker/compose_files/score`). Das Skript
baut das Image aus dem Repo, sichert den vorherigen Stand als
`score-scoretab:rollback-<datum>-<sha>` und startet den Container im Compose-Verzeichnis:

```bash
./scripts/deploy.sh
curl -fsS https://score.nas-timgreen.com/api/version
```

`GET /api/version` nennt Version und Commit — ohne diese Antwort bleibt „ist der Deploy angekommen?"
eine Vermutung. Genau daran hing die Produktion einmal wochenlang auf einem alten Image.

### Bilder neu erzeugen

`scripts/shot-config.json` beschreibt Ansichten und Themes (hell/dunkel, Handy/Desktop). Das
Skript liegt im Agenten-Stack (`tools/shots.cjs`) und läuft im Playwright-Container:

```bash
docker run --rm --network host \
  -v "$PWD:/app" -v shots_node_modules:/nm -v /volume1/opencode/tools:/tools \
  -e CONFIG=/app/scripts/shot-config.json -e NODE_PATH=/nm/node_modules \
  -w /app mcr.microsoft.com/playwright:v1.60.0-jammy node /tools/shots.cjs
```

Die Portfolio-Kacheln (`portfolio/public/shots/score-*.webp`) entstehen aus denselben Ansichten mit
1440×900 beziehungsweise 390×844 und werden danach als WebP gespeichert.

## Grenzen

- **Keine Anmeldung.** Der Dienst gehört hinter LAN oder einen zugriffsgeschützten Tunnel, nicht
  offen ins Internet.
- **Last write wins**: der Zustand wird pro Schlüssel als ganzer Array geschrieben. Zwei Geräte, die
  gleichzeitig dieselbe Liste bearbeiten, überschreiben sich. Gedacht ist die App für einen Haushalt.
- `docker-compose.yaml` nutzt das externe Netzwerk `cloudflare-tunnel-net`. Existiert es nicht, den
  `networks`-Block am Service und die globale Definition entfernen.
- Persistente Daten liegen im Volume `scoretab_data` unter `/app/data`; ein gelöschtes Volume setzt
  die App auf die Standardvorlagen zurück.
- Gelesen werden `PORT` und `DATA_DIR` (`server.ts`) sowie `DISABLE_HMR` (`vite.config.ts`).
  `GEMINI_API_KEY` und `APP_URL` stammen aus dem AI-Studio-Template und werden nicht verwendet;
  `@google/genai` ist als Abhängigkeit vorhanden, aber ungenutzt.

## Lizenz

Privat, keine Lizenz vergeben.
