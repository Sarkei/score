import React, { useEffect, useMemo, useState } from 'react';
import { Gamepad2, History, Plus, Play, Trophy, Users, X } from 'lucide-react';
import { StoredPlayer, GameSession, GamePreset, PlayerGroup } from './types';
import {
  loadStoredPlayers,
  saveStoredPlayers,
  loadHistory,
  loadActiveGame,
  saveActiveGame,
  saveCompletedGame,
  deleteGameFromHistory,
  loadStoredPresets,
  saveStoredPresets,
  loadStoredGroups,
  saveStoredGroups,
  loadActiveGames,
  saveActiveGames,
  hydrateFromServer,
} from './lib/storage';
import PlayerManager from './components/PlayerManager';
import NewGameForm from './components/NewGameForm';
import ActiveGame from './components/ActiveGame';
import HistoryList from './components/HistoryList';
import GamePresetsManager from './components/GamePresetsManager';
import { AppShell, Kennzahlen, Seitenkopf, type Punkt } from './design/AppShell';
import { useVisualViewportInsets } from './hooks/useVisualViewportInsets';

/*
 * Statistik erst beim Öffnen laden: `recharts` wiegt rund 250 KB und wird nur
 * auf dieser einen Seite gebraucht.
 */
const StatsDashboard = React.lazy(() => import('./components/StatsDashboard'));

type Tab = 'setup' | 'game' | 'stats' | 'history' | 'players' | 'presets' | 'active-games';

/* Seite ⇄ Adresse. Echte Pfade statt Zustand: ein Lesezeichen auf die
   Bestenliste funktioniert, und der Zurück-Knopf führt dorthin zurück, wo man
   herkam. Der Server liefert für unbekannte Pfade index.html (SPA-Fallback). */
const PFAD_JE_TAB: Record<Tab, string> = {
  setup: '/',
  game: '/spiel',
  'active-games': '/spiele',
  presets: '/vorlagen',
  players: '/spieler',
  stats: '/bestenliste',
  history: '/historie',
};

const TAB_JE_PFAD: Record<string, Tab> = Object.fromEntries(
  Object.entries(PFAD_JE_TAB).map(([tab, pfad]) => [pfad, tab as Tab]),
);

function tabAusPfad(): Tab {
  const pfad = window.location.pathname.replace(/\/+$/, '') || '/';
  return TAB_JE_PFAD[pfad] ?? 'setup';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>(tabAusPfad);
  const [activeSession, setActiveSession] = useState<GameSession | null>(null);
  const [players, setPlayers] = useState<StoredPlayer[]>([]);
  const [presets, setPresets] = useState<GamePreset[]>([]);
  const [groups, setGroups] = useState<PlayerGroup[]>([]);
  const [history, setHistory] = useState<GameSession[]>([]);
  const [activeSessionsList, setActiveSessionsList] = useState<GameSession[]>([]);
  const [version, setVersion] = useState<{ version: string; sha: string } | null>(null);

  useVisualViewportInsets();

  /* Navigation: Adresse schreiben und Zustand setzen. */
  const gehe = (tab: Tab, ersetzen = false) => {
    const pfad = PFAD_JE_TAB[tab];
    if (window.location.pathname !== pfad) {
      if (ersetzen) window.history.replaceState({ tab }, '', pfad);
      else window.history.pushState({ tab }, '', pfad);
    }
    setActiveTab(tab);
    if (!ersetzen) window.scrollTo({ top: 0, behavior: 'auto' });
  };

  useEffect(() => {
    const onPop = () => setActiveTab(tabAusPfad());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Load persistence states on startup
  useEffect(() => {
    const init = async () => {
      await hydrateFromServer();
      const storedPlayers = loadStoredPlayers();
      const storedHistory = loadHistory();
      const storedActive = loadActiveGame();
      const storedPresets = loadStoredPresets();
      const storedGroups = loadStoredGroups();
      const storedActiveList = loadActiveGames();

      setPlayers(storedPlayers);
      setPresets(storedPresets);
      setGroups(storedGroups);
      setHistory(storedHistory);

      let finalActiveList = [...storedActiveList];
      if (storedActive && !finalActiveList.some((s) => s.id === storedActive.id)) {
        finalActiveList.unshift(storedActive);
        saveActiveGames(finalActiveList);
      }
      setActiveSessionsList(finalActiveList);

      if (storedActive) {
        setActiveSession(storedActive);
        /* Nur beim Kaltstart dorthin springen — ein Lesezeichen auf /spieler
           soll nicht auf das laufende Spiel umgelenkt werden. */
        if (tabAusPfad() === 'setup') gehe('game', true);
      }
    };
    void init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fassung für die Fußleiste — zeigt, ob die App aktuell ausgeliefert ist.
  useEffect(() => {
    fetch('/api/version')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setVersion({ version: String(d.version ?? ''), sha: String(d.sha ?? '') }))
      .catch(() => undefined);
  }, []);

  /* ---------- Spielablauf ---------- */

  const handleStartGame = (session: GameSession) => {
    setActiveSession(session);
    saveActiveGame(session);

    const gefiltert = activeSessionsList.filter((s) => s.id !== session.id);
    const aktualisiert = [session, ...gefiltert];
    setActiveSessionsList(aktualisiert);
    saveActiveGames(aktualisiert);

    gehe('game');
  };

  const handleUpdateSession = (updated: GameSession) => {
    setActiveSession(updated);
    saveActiveGame(updated);

    const aktualisiert = activeSessionsList.map((s) => (s.id === updated.id ? updated : s));
    if (!aktualisiert.some((s) => s.id === updated.id)) {
      aktualisiert.unshift(updated);
    }
    setActiveSessionsList(aktualisiert);
    saveActiveGames(aktualisiert);
  };

  const handleCompleteGame = (completed: GameSession) => {
    saveCompletedGame(completed);
    saveActiveGame(null);
    setActiveSession(null);

    const aktualisiert = activeSessionsList.filter((s) => s.id !== completed.id);
    setActiveSessionsList(aktualisiert);
    saveActiveGames(aktualisiert);

    setHistory(loadHistory());
    /* Nach dem Abschluss liegt die Ersetzung im Verlauf: „zurück" führt nicht
       in das eben beendete Spiel. */
    gehe('history', true);
  };

  const handleTerminateActiveGame = (id?: string) => {
    const ziel = id ?? activeSession?.id;
    if (!ziel) return;
    if (!confirm('Runde wirklich abbrechen? Alle nicht gespeicherten Rundenpunkte gehen verloren.')) {
      return;
    }
    const aktualisiert = activeSessionsList.filter((s) => s.id !== ziel);
    setActiveSessionsList(aktualisiert);
    saveActiveGames(aktualisiert);
    if (activeSession?.id === ziel) {
      saveActiveGame(null);
      setActiveSession(null);
      gehe('setup');
    }
  };

  /* ---------- Spieler ---------- */

  const handleAddPlayer = (name: string): StoredPlayer => {
    const neuer: StoredPlayer = {
      id: 'p_' + Date.now(),
      name,
      createdAt: new Date().toISOString(),
    };
    const aktualisiert = [...players, neuer];
    setPlayers(aktualisiert);
    saveStoredPlayers(aktualisiert);
    return neuer;
  };

  const handleDeletePlayer = (id: string) => {
    if (
      confirm(
        'Spieler wirklich löschen? Seine All-Zeit-Ergebnisse bleiben erhalten, für neue Runden ist er nicht mehr wählbar.',
      )
    ) {
      const aktualisiert = players.filter((p) => p.id !== id);
      setPlayers(aktualisiert);
      saveStoredPlayers(aktualisiert);
    }
  };

  const handleAddGroup = (name: string, pIds: string[]) => {
    const neu: PlayerGroup = {
      id: 'group_' + Date.now(),
      name,
      playerIds: pIds,
      createdAt: new Date().toISOString(),
    };
    const aktualisiert = [...groups, neu];
    setGroups(aktualisiert);
    saveStoredGroups(aktualisiert);
  };

  const handleUpdateGroup = (id: string, name: string, pIds: string[]) => {
    const aktualisiert = groups.map((g) => (g.id === id ? { ...g, name, playerIds: pIds } : g));
    setGroups(aktualisiert);
    saveStoredGroups(aktualisiert);
  };

  const handleDeleteGroup = (id: string) => {
    if (confirm('Spielergruppe wirklich löschen? Die einzelnen Spieler bleiben bestehen.')) {
      const aktualisiert = groups.filter((g) => g.id !== id);
      setGroups(aktualisiert);
      saveStoredGroups(aktualisiert);
    }
  };

  const handleDeleteGame = (id: string) => {
    deleteGameFromHistory(id);
    setHistory(loadHistory());
  };

  /* ---------- Vorlagen ---------- */

  const handleAddPreset = (neu: Omit<GamePreset, 'id' | 'createdAt'>) => {
    const angelegt: GamePreset = {
      ...neu,
      id: 'preset_' + Date.now(),
      createdAt: new Date().toISOString(),
    };
    const aktualisiert = [...presets, angelegt];
    setPresets(aktualisiert);
    saveStoredPresets(aktualisiert);
  };

  const handleUpdatePreset = (aktualisiertPreset: GamePreset) => {
    const aktualisiert = presets.map((p) => (p.id === aktualisiertPreset.id ? aktualisiertPreset : p));
    setPresets(aktualisiert);
    saveStoredPresets(aktualisiert);
  };

  const handleDeletePreset = (id: string) => {
    const aktualisiert = presets.filter((p) => p.id !== id);
    setPresets(aktualisiert);
    saveStoredPresets(aktualisiert);
  };

  /* ---------- Kennzahlen ---------- */

  const kennzahlen = useMemo(
    () => [
      { wert: String(players.length), label: 'Spieler' },
      { wert: String(presets.length), label: 'Vorlagen' },
      { wert: String(history.length), label: 'Gespielte Runden' },
      {
        wert: String(activeSessionsList.length),
        label: 'Laufend',
        akzent: activeSessionsList.length > 0,
      },
    ],
    [players.length, presets.length, history.length, activeSessionsList.length],
  );

  const punkte: Punkt[] = [
    { id: 'setup', label: 'Neues Spiel', kurz: 'Spiel', icon: <Plus size={15} /> },
    {
      id: 'active-games',
      label: 'Laufende Runden',
      kurz: 'Runden',
      icon: <Gamepad2 size={15} />,
      badge: activeSessionsList.length || undefined,
    },
    { id: 'presets', label: 'Vorlagen', icon: <Play size={15} /> },
    { id: 'players', label: 'Spieler', icon: <Users size={15} /> },
    { id: 'stats', label: 'Bestenliste', kurz: 'Besten', icon: <Trophy size={15} /> },
    { id: 'history', label: 'Historie', kurz: 'Verlauf', icon: <History size={15} /> },
  ];

  const fuss = version
    ? `v${version.version}${version.sha && version.sha !== 'dev' ? ` · ${version.sha}` : ''}`
    : 'lokal gespeichert';

  return (
    <AppShell
      name="ScoreTab"
      unterzeile="Punkte · Runden"
      icon="/icon-192.png"
      punkte={punkte}
      aktiv={activeTab}
      onNavigate={(id) => gehe(id as Tab)}
      fussRechts={fuss}
    >
      {activeTab === 'setup' && (
        <>
          <Seitenkopf
            badge="Punkte-Matrix"
            titel="Neues Spiel"
            satz="Spieler wählen, Spielart festlegen, Runde starten. Jede eingetragene Runde wird sofort gespeichert."
          />
          <Kennzahlen werte={kennzahlen} />

          {activeSession && (
            <div className="app-card" style={{ marginTop: 'var(--sektion-abstand)' }}>
              <div className="zeile" style={{ justifyContent: 'space-between' }}>
                <div>
                  <span className="app-label">Läuft noch</span>
                  <p style={{ margin: '6px 0 0', fontSize: 15 }}>
                    <strong>{activeSession.gameName}</strong> · Runde {activeSession.rounds.length}
                  </p>
                </div>
                <div className="zeile">
                  <button type="button" className="btn" onClick={() => gehe('game')}>
                    Fortsetzen
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => handleTerminateActiveGame()}
                  >
                    Verwerfen
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="app-section">
            <NewGameForm
              players={players}
              presets={presets}
              groups={groups}
              history={history}
              onStartGame={handleStartGame}
              onAddPlayer={handleAddPlayer}
              onAddPreset={handleAddPreset}
            />
          </div>
        </>
      )}

      {activeTab === 'game' && activeSession && (
        <>
          <Seitenkopf
            badge={activeSession.settings.gameMode === 'teams' ? 'Mannschaftsspiel' : 'Einzelspiel'}
            titel={activeSession.gameName}
            satz="Rundenpunkte eintragen. Minus über den Schalter neben dem Feld oder das Zahlenpad unten."
          />
          <div className="active-game-shell has-score-keypad">
            <ActiveGame
              session={activeSession}
              onUpdateSession={handleUpdateSession}
              onCompleteGame={handleCompleteGame}
              onCancelGame={() => gehe('setup')}
            />
          </div>
          <div className="zeile" style={{ justifyContent: 'flex-end', marginTop: 20 }}>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => handleTerminateActiveGame()}
            >
              <X size={14} /> Runde abbrechen
            </button>
          </div>
        </>
      )}

      {activeTab === 'game' && !activeSession && (
        <div className="app-section">
          <div className="app-leer">
            <p style={{ margin: '0 0 12px' }}>Kein laufendes Spiel — starte eine neue Runde.</p>
            <button type="button" className="btn" onClick={() => gehe('setup')}>
              Neues Spiel
            </button>
          </div>
        </div>
      )}

      {activeTab === 'active-games' && (
        <>
          <Seitenkopf
            badge="Zwischenstand"
            titel="Laufende Runden"
            satz="Angefangene Spiele bleiben erhalten, auch wenn die App geschlossen wird. Nach jeder Runde gespeichert."
          />
          {activeSessionsList.length === 0 ? (
            <div className="app-leer">
              <p style={{ margin: '0 0 12px' }}>Gerade keine offenen Runden.</p>
              <button type="button" className="btn" onClick={() => gehe('setup')}>
                Runde starten
              </button>
            </div>
          ) : (
            <div className="app-grid app-grid--2" style={{ marginTop: 8 }}>
              {activeSessionsList.map((session) => {
                const zeitpunkt = new Date(session.startedAt).toLocaleString('de-DE', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });

                const teilnehmer =
                  session.settings.gameMode === 'teams'
                    ? session.teams
                        .map((t) => {
                          const mitglieder = t.playerIds
                            .map((pid) => session.players.find((p) => p.id === pid)?.name)
                            .filter(Boolean)
                            .join(', ');
                          return mitglieder ? `${t.name} (${mitglieder})` : t.name;
                        })
                        .join(' gegen ')
                    : session.players.map((p) => p.name).join(', ');

                return (
                  <article className="app-card app-card--link" key={session.id}>
                    <div className="zeile" style={{ justifyContent: 'space-between', gap: 8 }}>
                      <span className="app-badge">
                        {session.settings.gameMode === 'teams' ? 'Teams' : 'Einzel'}
                      </span>
                      <button
                        type="button"
                        className="app-iconbtn"
                        style={{ width: 30, height: 30 }}
                        title="Runde verwerfen"
                        aria-label={`Runde ${session.gameName} verwerfen`}
                        onClick={() => handleTerminateActiveGame(session.id)}
                      >
                        <X size={14} />
                      </button>
                    </div>

                    <h3 className="karte-titel" style={{ marginTop: 12 }}>
                      {session.gameName}
                    </h3>
                    <p className="hinweis" style={{ margin: '4px 0 14px' }} title={teilnehmer}>
                      {teilnehmer}
                    </p>

                    <div
                      className="zeile"
                      style={{
                        justifyContent: 'space-between',
                        borderTop: '1px solid var(--line)',
                        paddingTop: 12,
                      }}
                    >
                      <div>
                        <span className="zahl" style={{ fontSize: 22, fontWeight: 700 }}>
                          {session.rounds.length}
                        </span>
                        <span className="app-label">Runden</span>
                        <span className="hinweis" style={{ display: 'block', fontSize: 11 }}>
                          {zeitpunkt}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setActiveSession(session);
                          saveActiveGame(session);
                          gehe('game');
                        }}
                      >
                        Weiterspielen
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {activeTab === 'presets' && (
        <>
          <Seitenkopf
            badge="Spielarten"
            titel="Vorlagen"
            satz="Siegbedingung, Zielpunktzahl und Rundenlimits je Spielart — beim Start nur noch Spieler wählen."
          />
          <GamePresetsManager
            presets={presets}
            onAddPreset={handleAddPreset}
            onUpdatePreset={handleUpdatePreset}
            onDeletePreset={handleDeletePreset}
          />
        </>
      )}

      {activeTab === 'players' && (
        <>
          <Seitenkopf
            badge="Wer spielt mit"
            titel="Spieler"
            satz="Stammspieler und feste Gruppen. All-Zeit-Ergebnisse bleiben auch nach dem Löschen erhalten."
          />
          <PlayerManager
            players={players}
            groups={groups}
            history={history}
            onAddPlayer={handleAddPlayer}
            onDeletePlayer={handleDeletePlayer}
            onAddGroup={handleAddGroup}
            onUpdateGroup={handleUpdateGroup}
            onDeleteGroup={handleDeleteGroup}
          />
        </>
      )}

      {activeTab === 'stats' && (
        <>
          <Seitenkopf
            badge="Auswertung"
            titel="Bestenliste"
            satz="Winrate, Siege und Durchschnitt über alle abgeschlossenen Runden."
          />
          <React.Suspense
            fallback={
              <div className="app-grid" style={{ marginTop: 8 }}>
                <div className="app-card" style={{ height: 220, opacity: 0.5 }} />
              </div>
            }
          >
            <StatsDashboard history={history} players={players} />
          </React.Suspense>
        </>
      )}

      {activeTab === 'history' && (
        <>
          <Seitenkopf
            badge="Archiv"
            titel="Historie"
            satz="Alle abgeschlossenen Runden mit Endstand. Ein Klick öffnet die Rundenübersicht."
          />
          <HistoryList history={history} players={players} onDeleteGame={handleDeleteGame} />
        </>
      )}
    </AppShell>
  );
}
