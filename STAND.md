# Stand ScoreTab — 12.12.2026

## Läuft

Punktezähler für Karten- und Brettspielrunden, Container `scoretab`,
Frontend und API in einem Express-Prozess, SQLite.

- **Spieler und Gruppen**, zu benannten Gruppen bündeln und mit einem Klick in
  eine Runde laden.
- **Regel-Vorlagen:** Gewinnregel (höchste, niedrigste, erster über Zielpunkt,
  Zielpunkt beendet), Zielpunktzahl, Einzel- oder Teammodus, min./max.
  Spielerzahl, Rundenlimit. Zwei Vorlagen sind vorgegeben (Wizard, Witches).
- **Rundenmatrix:** eine Spalte pro Teilnehmer, Zwischensummen, Rangliste mit
  Medaillen, negative Werte mit Vorzeichen-Umschalter.
- **Eingabe:** Enter/Tab springt weiter und speichert automatisch; auf Touch
  ein eigenes Zahlenpad mit Minus (System-Tastaturen haben oft keins).
- **Korrekturen:** gespeicherte Zellen nachträglich bearbeiten, Runden löschen,
  Spalten per Drag & Drop umsortieren.
- **Historie** mit Filtern, Rundendetails als Popup.
- **Bestenliste:** Spiele, Siege, Winrate, Ø Punkte.
- **Windows-App** als Electron/NSIS-Setup und portable EXE.

## Zuletzt geändert

- 12.12.2026 — 2.0.0 ausgeliefert: `/api/version`, `scripts/deploy.sh`, README mit Bildern aus
  der laufenden App. Produktion lief zuvor auf einem Image vom 10.11.; `text-slate-404`
  (kein gültiger Tailwind-Wert) in vier Dateien korrigiert, Paketversion 0.0.0 → 2.0.0
  passend zum Badge „Punkte-Matrix v2.0". Offen: Oberfläche noch im AI-Studio-Stil, nicht im
  gemeinsamen Gerüst.

- 03.12.2026 — Dokumentation auf den gemeinsamen Standard
- 03.12.2026 — CI und Dependabot eingerichtet

## Bekannte Fehler

- Keine bekannt (Stand 03.12.2026). Typen (`tsc --noEmit`) und Build laufen lokal
  und in der CI grün.

## Nächste Schritte

- [ ] Vorlagen teilen (Export/Import als JSON)
- [ ] Statistik je Spieltyp über mehrere Spiele
- [ ] Wizard-Vorlage mit Varianten

## Deploy

| Was | Wert |
|---|---|
| Container | `scoretab` |
| Domain | — (läuft im internen Netz) |
| Datenbank | SQLite im App-Verzeichnis |
| Build | `npm run build` (Vite) + esbuild für `server.ts` |
| Deploy | `docker cp dist/. scoretab:/app/dist/`, `docker cp server.js`, Restart |
| Rollback | vorheriger Container-Build |
