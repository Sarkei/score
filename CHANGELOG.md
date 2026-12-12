# Änderungen ScoreTab

Alle nennenswerten Änderungen an diesem Projekt. Format nach
[Keep a Changelog](https://keepachangelog.com/de/1.1.0/), Versionen nach
[SemVer](https://semver.org/lang/de/).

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

### Geändert
- Dokumentation auf den gemeinsamen Standard (STAND.md, CHANGELOG.md,
  CONTRIBUTING.md) und CI mit Dependabot ergänzt.

## [0.1.0] — 03.12.2026

### Hinzugefügt
- Stand dokumentiert: Funktionen, Deploy-Weg, Rollback.
