import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import sqlite3 from "sqlite3";
import { PersistedState, GamePreset } from "./src/types";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const distPath = path.join(rootDir, "dist");
const dataDir = process.env.DATA_DIR || path.join(rootDir, "data");
const dbPath = path.join(dataDir, "scoretab.db");

fs.mkdirSync(dataDir, { recursive: true });

const db = new sqlite3.Database(dbPath);

const DEFAULT_PRESETS: GamePreset[] = [
  {
    id: "pr_wizard",
    name: "Wizard",
    winCondition: "highest_wins",
    targetScore: null,
    gameMode: "individual",
    createdAt: new Date().toISOString(),
  },
  {
    id: "pr_witches",
    name: "Witches",
    winCondition: "highest_wins",
    targetScore: null,
    gameMode: "individual",
    generalRoundLimit: 10,
    createdAt: new Date().toISOString(),
  },
];

const DEFAULT_STATE: PersistedState = {
  players: [],
  history: [],
  activeGame: null,
  presets: DEFAULT_PRESETS,
  groups: [],
  activeGames: [],
};

const STATE_KEYS = ["players", "history", "activeGame", "presets", "groups", "activeGames"] as const;
type StateKey = (typeof STATE_KEYS)[number];

function run(sql: string, params: unknown[] = []): Promise<void> {
  return new Promise((resolve, reject) => {
    db.run(sql, params, (err) => (err ? reject(err) : resolve()));
  });
}

function getRow<T>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row as T | undefined)));
  });
}

async function ensureDb() {
  await run(`
    CREATE TABLE IF NOT EXISTS app_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);
}

async function getStateValue<T>(key: StateKey, fallback: T): Promise<T> {
  const row = await getRow<{ value: string }>("SELECT value FROM app_state WHERE key = ?", [key]);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}

async function setStateValue<T>(key: StateKey, value: T): Promise<void> {
  await run(
    `
      INSERT INTO app_state (key, value, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET
        value = excluded.value,
        updated_at = excluded.updated_at
    `,
    [key, JSON.stringify(value), new Date().toISOString()]
  );
}

async function readFullState(): Promise<PersistedState> {
  const state: PersistedState = {
    players: await getStateValue("players", DEFAULT_STATE.players),
    history: await getStateValue("history", DEFAULT_STATE.history),
    activeGame: await getStateValue("activeGame", DEFAULT_STATE.activeGame),
    presets: await getStateValue("presets", DEFAULT_STATE.presets),
    groups: await getStateValue("groups", DEFAULT_STATE.groups),
    activeGames: await getStateValue("activeGames", DEFAULT_STATE.activeGames),
  };
  return state;
}

const app = express();
app.use(express.json({ limit: "2mb" }));

app.get("/api/version", (_req, res) => {
  res.json({
    name: "scoretab",
    version: process.env.APP_VERSION ?? "0.0.0",
    sha: process.env.GIT_SHA ?? "dev",
  });
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "scoretab", dbPath });
});

app.get("/api/state", async (_req, res) => {
  try {
    const state = await readFullState();
    res.json(state);
  } catch (error) {
    res.status(500).json({ error: "DB read failed" });
  }
});

app.put("/api/state/:key", async (req, res) => {
  const key = req.params.key as StateKey;
  if (!STATE_KEYS.includes(key)) {
    res.status(400).json({ error: "Unknown state key" });
    return;
  }
  try {
    await setStateValue(key, req.body?.value ?? null);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "DB write failed" });
  }
});

app.use(
  express.static(distPath, {
    index: false,
    /* Gehashte Bundles ein Jahr, Schrift und Symbole 30 Tage, Rest prüfen. */
    setHeaders: (res, datei) => {
      if (/(^|[\\/])assets[\\/]/.test(datei)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (/(^|[\/])(fonts|icons)[\/]/.test(datei) || /\.(png|webp|svg|ico)$/i.test(datei)) {
        /* Schrift und Symbole: kein Hash, aber praktisch unveraendert. */
        res.setHeader('Cache-Control', 'public, max-age=2592000');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
      }
    },
  }),
);

app.get("*", (_req, res) => {
  res.sendFile(path.join(distPath, "index.html"));
});

const port = parseInt(process.env.PORT || "3000", 10);
void ensureDb().then(() => {
  app.listen(port, "0.0.0.0", () => {
    console.log(`ScoreTab → http://0.0.0.0:${port}`);
  });
});
