# Mitmachen — ScoreTab

## Einrichten

```bash
git clone https://github.com/Sarkei/score.git
cd score
npm install
npm run build
```

## Arbeiten

- **Ein Commit pro Gedanke.** Nachricht: was und warum, nicht „fix".
- **Vor dem Push:** `npx tsc --noEmit` und `npm run build` müssen grün sein.
- **Farben nie direkt im Code** — über die Tokens aus dem Design-Kit.
- **Keine Zusatztastatur annehmen:** → System-Zahlentastaturen auf dem Handy
  haben oft kein Minus. Deshalb gibt es das eigene Zahlenpad.

## Deploy

`npm run build`, dann `docker cp` für `dist/.` und `server.js`, dann Restart.
