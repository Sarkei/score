<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/f1d07fe1-b277-4587-9810-5a1533cdd4bd

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Docker auf dem NAS (Synology / Container Manager)

Setup analog zum **fitness_tracker**: Express liefert das Vite-Build aus, Daten bleiben im Browser (`localStorage`) – keine Datenbank nötig.

### Voraussetzungen

- Docker / Container Manager auf dem NAS
- Optional: externes Netzwerk `cloudflare-tunnel-net` (wie beim fitness_tracker). Fehlt es, in `docker-compose.yaml` den Block `networks: cloudflare` und `networks: - cloudflare` beim Service entfernen.

### Schnellstart

1. Projektordner auf das NAS kopieren (z. B. `/docker/scoretab`).
2. Optional `.env` aus Vorlage anlegen:
   ```bash
   cp .env.example .env
   ```
3. Image bauen und starten:
   ```bash
   docker compose up -d --build
   ```
4. App im LAN: **http://&lt;NAS-IP&gt;:22223**

### Ports

| Host (NAS) | Container | Beschreibung        |
|------------|-----------|---------------------|
| 22223      | 3000      | ScoreTab Web-UI     |

Port in `docker-compose.yaml` anpassen, falls 22223 belegt ist.

### Healthcheck

```bash
curl http://localhost:22223/api/health
# → {"ok":true,"service":"scoretab"}
```

### Entwicklung im Container (Hot Reload)

```bash
docker compose -f docker-compose.dev.yaml up
```

→ http://localhost:3000

### Produktion lokal testen

```bash
npm run build
npm run build:server
npm start
```
