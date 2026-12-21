# Stand ScoreTab — 21.12.2026

## Läuft

Punktezähler für Karten- und Brettspielrunden. Ein Express-Prozess liefert Oberfläche und API,
Zustand in SQLite, Container `scoretab`, live auf `https://score.nas-timgreen.com`.

- **Oberfläche im gemeinsamen Gerüst** (`src/design/`): Kopfzeile, Navigation, Seitenköpfe,
  Karten, Kennzahlen, Tabellen. Palette „Anzeigetafel" (Petrol), hell als Standard, dunkel über die Einstellung.
- **Echte Adressen:** `/`, `/spiel`, `/spiele`, `/vorlagen`, `/spieler`, `/bestenliste`,
  `/historie` — Lesezeichen und Zurück-Knopf funktionieren.
- **Spieler und Gruppen**, zu benannten Gruppen bündeln und mit einem Griff in eine Runde laden.
- **Regel-Vorlagen:** Gewinnregel (höchste, niedrigste, wer das Ziel zuerst erreicht, Ziel
  überschritten beendet), Zielpunktzahl, Einzel- oder Teammodus, min./max. Spielerzahl,
  Rundenlimit je Spieleranzahl plus generelles Limit.
- **Rundenmatrix:** eine Spalte pro Teilnehmer, Zwischensummen, Rangliste mit Medaillen, negative
  Werte über `±` oder die Minustaste, auf Touch über ein eigenes Zahlenpad.
- **Mehrere laufende Runden** parallel, nach jeder Runde gespeichert.
- **Historie** mit Filtern, Rundendetails als Panel. **Bestenliste** mit Quote und Diagramm.
- **Windows-App** (Electron/NSIS-Setup und Portable) und **Android-APK** (Gradle-Projekt in `twa/`)
  mit Selbst-Update.
- **Symbole aus einer Quelle:** `scripts/icons-bauen.py` baut Favicon, PWA, Badge, Desktop,
  Launcher, Adaptive/Monochrom, Splash und Benachrichtigung aus einer Zeichnung.

## Zuletzt geändert

- 12.12.2026 — **2.1.0**: Oberfläche komplett auf das gemeinsame Gerüst umgestellt (vorher
  AI-Studio-Stil), neue Palette, echte Adressen, neuer Symbolsatz, Inter lokal. Vorher im selben
  Lauf: APK-Bau über Gradle repariert, Signatur vereinheitlicht, Performance-Durchgang
  (recharts erst beim Öffnen der Bestenliste, Cache-Köpfe, Schrift 125 KB).
- 12.12.2026 — 2.0.0: `/api/version`, `scripts/deploy.sh`, README mit Bildern. Produktion lief
  zuvor auf einem Image vom 10.11.
- 03.12.2026 — Dokumentation auf den gemeinsamen Standard, CI und Dependabot.

## Bekannte Fehler

- Keine bekannt. Typen (`tsc --noEmit`), der Eingabe-Selbsttest und beide Builds laufen grün;
  acht Ansichten (hell/dunkel, Handy/Desktop) ohne Konsolenfehler und ohne Querscrollen geprüft.

## Nächste Schritte

- [ ] Vorlagen teilen (Export/Import als JSON)
- [ ] Statistik je Spielart über mehrere Abende
- [ ] Wizard-Vorlage mit Varianten

## Deploy

| Was | Wert |
|---|---|
| Container | `scoretab` (Compose in `/volume1/docker/compose_files/score`) |
| Domain | `https://score.nas-timgreen.com` (Cloudflare-Tunnel) |
| Datenbank | SQLite in `/app/data/scoretab.db` (Volume `scoretab_data`) |
| Build | `npm run build` (Vite) + `npm run build:server` (esbuild) |
| Deploy | `./scripts/deploy.sh` — baut aus dem Repo, sichert Rollback-Tag, startet neu, prüft `/api/version` |
| Rollback | `docker image tag score-scoretab:rollback-<datum>-<sha> score-scoretab:latest` + `docker compose up -d --no-build scoretab` |
