# Änderungen ScoreTab

Alle nennenswerten Änderungen an diesem Projekt. Format nach
[Keep a Changelog](https://keepachangelog.com/de/1.1.0/), Versionen nach
[SemVer](https://semver.org/lang/de/).

## [2.2.0] — 21.12.2026

### Geändert
- **Hell ist der Startzustand**, dunkel bleibt über die Einstellung wählbar und dauerhaft
  gespeichert (Design-Regel von Tim, einheitlich über alle Apps; vorher dunkel als Standard).
  Ohne Aufblitzen beim Laden, theme-color und iOS-Statusleisten-Stil folgen dem neuen Standard.
- Paketname von `react-example` auf `scoretab` korrigiert (Template-Rest).
- Deployment zieht auf diesen Stand nach: Der Live-Container lief zuletzt drei Commits
  hinter dem Repository (die schwebende Pille war ausgeliefert, aber noch nicht im Netz).

## [2.1.2] — 13.12.2026

### Geändert
- Untere Leiste am Handy als schwebende Pille wie in Fitness, Meal und Eishockey
  (12 px Randabstand, deckende Fläche, 1-px-Kante, weicher Schatten, aktive Zelle als
  Fläche); die Fußzeile endet darüber statt darunter.

## [2.1.1] — 13.12.2026

### Behoben
- Die APK meldete 2.0.1, weil die CI den Versionsnamen im Kommentar der Gradle-Datei
  ersetzte statt in der Zuweisung. Jetzt zeilenverankert, mit Prüfung.
- „Eigene Regeln" sprang nach der Auswahl auf die erste Vorlage zurück: ein Effekt beim
  ersten Laden und einer über den Namensabgleich setzten die Auswahl zurück.

## [2.1.0] — 12.12.2026

### Geändert
- **Oberfläche komplett auf das gemeinsame Gerüst umgestellt.** Kopfzeile mit Marke,
  Navigation als Pillen (auf dem Handy als Leiste), Seitenköpfe, Karten, Kennzahlen und
  Tabellen kommen aus `design/geruest.css` — dieselbe Sprache wie MitFahr, Darts, Meal,
  Education, Kita und Fitness. Die 1.438 festen `slate-`/`indigo-`-Werte im JSX sind weg.
- **Neue Palette „Anzeigetafel" (Petrol)** in `design/farben.css`, hell und dunkel aus einer
  Quelle. Damit fällt der AI-Studio-Look weg, und die vielen ungültigen Klassen
  (`indigo-705`, `slate-805`, `text-slate-505`, `bg-orange-55` …) sind ersatzlos entfallen.
- **Echte Adressen statt Reiterzustand:** `/`, `/spiel`, `/spiele`, `/vorlagen`, `/spieler`,
  `/bestenliste`, `/historie`. Zurück-Knopf und Lesezeichen funktionieren; der Server
  liefert für unbekannte Pfade weiter `index.html`.
- Ein Held pro Seite: auf der Spielseite führt die Punktzahl des Führenden, auf der
  Bestenliste die beste Quote. Zahlen sind Monospace mit `tabular-nums`.
- Kennzahlen aus den Daten gerechnet (Spieler, Vorlagen, gespielte Runden, laufend).
- Dialoge (Spielerprofil, Rundenübersicht, Spielarten) nutzen ein gemeinsames
  Overlay-Panel statt fünf eigener Modal-Markups.

### Hinzugefügt
- **Ein Symbolsatz aus einer Quelle:** `scripts/icons-bauen.py` erzeugt Favicon, PWA-Symbole,
  Badge, Desktop-Symbol, Launcher, Adaptive Icon (inkl. monochrom), Splash und
  Benachrichtigungssymbol aus derselben Zeichnung — eine Strichliste in Petrol.
- **Inter lokal als eine Datei** (125 KB, variabel, vorgeladen) statt Systemschrift.
- `scripts/shot-config.json` für reproduzierbare README- und Portfolio-Bilder.

### Behoben
- Tailwind setzt `svg` auf `display: block`; dadurch standen Symbole über ihren
  Überschriften statt daneben.
- Zwei nebeneinanderliegende Statusfarben im Hellmodus hatten zu wenig Kontrast
  (eigene helle Werte für Warnung/Fehler/Erfolg).

## [2.0.1] — 12.12.2026

### Behoben
- Android-APK baut wieder. `twa/` ist jetzt ein vollständiges Gradle-Projekt;
  der Workflow baut mit Gradle und signiert mit `apksigner`, statt `bubblewrap`
  interaktiv nach Version und Signatur zu fragen.
- Windows-Workflow ergänzt: Installer und Portable liegen wieder am Release.

### Hinzugefügt
- Selbst-Update in der App (`scoretab://update`): sucht auf GitHub nach einer
  neueren Fassung, meldet sie und übergibt die APK dem Installer.
- Signiert mit dem gemeinsamen Release-Schlüssel (84:DE…); Fingerprint steht in
  `assetlinks.json`, damit die App ohne Adressleiste startet.

## [2.0.0] — 12.12.2026

### Geändert
- Paketversion 0.0.0 → 2.0.0, passend zum Badge „Punkte-Matrix v2.0" in der Oberfläche.
- `text-slate-404` (kein gültiger Tailwind-Wert) in vier Dateien auf `text-slate-400` korrigiert.

### Hinzugefügt
- `GET /api/version` (Version + Commit) und `scripts/deploy.sh` mit Rollback-Tag.
- README mit Bildern aus der laufenden App, Deploy-Weg und Grenzen.

### Behoben
- Die Produktion lief seit dem 10.11. auf einem alten Image; Deploy läuft jetzt aus dem Repo.

## [Unreleased]

## [2.1.2] — 13.12.2026

### Geändert
- Untere Leiste am Handy auf die schwebende Pille umgestellt (12 px Randabstand,
  Glasfläche, 1-px-Kante, weicher Schatten, aktiver Bereich als weiche Fläche über die
  ganze Zelle) — dasselbe Bild wie in Fitness, Meal und Eishockey. Der Inhalt bekommt
  entsprechend mehr Fußraum, die Fußzeile endet weiter über der Leiste.

## [2.1.1] — 13.12.2026

### Behoben
- Das APK trug die Versionsbezeichnung 2.0.1 statt 2.1.0: die CI ersetzte den Versionsnamen
  im Kommentar der Gradle-Datei statt in der Zuweisung. Behoben und mit Prüfung abgesichert.

### Geändert
- Dokumentation auf den gemeinsamen Standard (STAND.md, CHANGELOG.md,
  CONTRIBUTING.md) und CI mit Dependabot ergänzt.

## [0.1.0] — 03.12.2026

### Hinzugefügt
- Stand dokumentiert: Funktionen, Deploy-Weg, Rollback.
