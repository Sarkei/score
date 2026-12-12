import React, { useState, useEffect } from 'react';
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

/*
 * Statistik erst beim Öffnen laden: `recharts` wiegt rund 250 KB und wird nur
 * auf diesem einen Reiter gebraucht. Vorher lag es im Startpaket, jeder Start
 * zahlte dafür.
 */
const StatsDashboard = React.lazy(() => import('./components/StatsDashboard'));
import { useVisualViewportInsets } from './hooks/useVisualViewportInsets';
import {
  Gamepad2,
  Users,
  Trophy,
  History,
  Play,
  Flame,
  HelpCircle,
  Plus,
  X,
  Sun,
  Moon,
  Settings,
  FolderHeart,
  ChevronRight,
  TrendingUp,
  Menu
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<'setup' | 'game' | 'stats' | 'history' | 'players' | 'presets' | 'active-games'>('setup');
  const [activeSession, setActiveSession] = useState<GameSession | null>(null);
  const [players, setPlayers] = useState<StoredPlayer[]>([]);
  const [presets, setPresets] = useState<GamePreset[]>([]);
  const [groups, setGroups] = useState<PlayerGroup[]>([]);
  const [history, setHistory] = useState<GameSession[]>([]);
  const [activeSessionsList, setActiveSessionsList] = useState<GameSession[]>([]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useVisualViewportInsets();

  interface AppTab {
    id: 'setup' | 'game' | 'stats' | 'history' | 'players' | 'presets' | 'active-games';
    label: string;
    icon: React.ComponentType<any>;
    show: boolean;
    badge?: number;
  }

  const tabs: AppTab[] = [
    { id: 'setup', label: 'Neues Spiel', icon: Play, show: true },
    { id: 'active-games', label: 'Aktive Spiele', icon: FolderHeart, show: activeSessionsList.length > 0, badge: activeSessionsList.length },
    { id: 'presets', label: 'Spiel-Vorlagen', icon: Gamepad2, show: true },
    { id: 'players', label: 'Spieler', icon: Users, show: true },
    { id: 'stats', label: 'Bestenliste', icon: Trophy, show: true },
    { id: 'history', label: 'Historie', icon: History, show: true },
  ];

  // Dark mode state with standard auto-detector default support
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem('scoretab_dark_mode');
    if (saved) return saved === 'true';
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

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
        setActiveTab(finalActiveList.length > 0 ? 'active-games' : 'game');
      } else {
        setActiveTab('setup');
      }
    };
    void init();
  }, []);

  // Sync dark mode class
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('scoretab_dark_mode', String(isDarkMode));
  }, [isDarkMode]);

  // Sync state helpers
  const handleStartGame = (session: GameSession) => {
    setActiveSession(session);
    saveActiveGame(session);

    // Insert or update in active list
    const filtered = activeSessionsList.filter((s) => s.id !== session.id);
    const updatedList = [session, ...filtered];
    setActiveSessionsList(updatedList);
    saveActiveGames(updatedList);

    setActiveTab('game');
  };

  const handleUpdateSession = (updated: GameSession) => {
    setActiveSession(updated);
    saveActiveGame(updated);

    // Sync with active list
    const updatedList = activeSessionsList.map((s) => (s.id === updated.id ? updated : s));
    if (!updatedList.some((s) => s.id === updated.id)) {
      updatedList.unshift(updated);
    }
    setActiveSessionsList(updatedList);
    saveActiveGames(updatedList);
  };

  const handleCompleteGame = (completed: GameSession) => {
    saveCompletedGame(completed);
    saveActiveGame(null);
    setActiveSession(null);

    // Remove from the active sessions list
    const updatedList = activeSessionsList.filter((s) => s.id !== completed.id);
    setActiveSessionsList(updatedList);
    saveActiveGames(updatedList);

    // Refresh local lists
    setHistory(loadHistory());
    setActiveTab('history');
  };

  const handleCancelGame = () => {
    // Just leave active session intact, redirect tab to Setup
    setActiveTab('setup');
  };

  // Completely wipe active game
  const handleTerminateActiveGame = () => {
    if (confirm('Möchtest du das aktuelle Spiel wirklich abbrechen? Alle nicht gespeicherten Rundenpunkte gehen verloren!')) {
      if (activeSession) {
        const updatedList = activeSessionsList.filter((s) => s.id !== activeSession.id);
        setActiveSessionsList(updatedList);
        saveActiveGames(updatedList);
      }
      saveActiveGame(null);
      setActiveSession(null);
      setActiveTab('setup');
    }
  };

  const handleAddPlayer = (name: string): StoredPlayer => {
    const newPlayer: StoredPlayer = {
      id: 'p_' + Date.now(),
      name,
      createdAt: new Date().toISOString(),
    };
    const updated = [...players, newPlayer];
    setPlayers(updated);
    saveStoredPlayers(updated);
    return newPlayer;
  };

  const handleDeletePlayer = (id: string) => {
    if (confirm('Möchtest du diesen Spieler wirklich löschen? Seine gespeicherten All-Zeit-Ergebnisse bleiben erhalten, aber er kann nicht mehr für neue Runden gewählt werden.')) {
      const updated = players.filter((p) => p.id !== id);
      setPlayers(updated);
      saveStoredPlayers(updated);
    }
  };

  const handleAddGroup = (name: string, pIds: string[]) => {
    const newGroup: PlayerGroup = {
      id: 'group_' + Date.now(),
      name,
      playerIds: pIds,
      createdAt: new Date().toISOString(),
    };
    const updated = [...groups, newGroup];
    setGroups(updated);
    saveStoredGroups(updated);
  };

  const handleUpdateGroup = (id: string, name: string, pIds: string[]) => {
    const updated = groups.map((g) => {
      if (g.id === id) {
        return {
          ...g,
          name,
          playerIds: pIds,
        };
      }
      return g;
    });
    setGroups(updated);
    saveStoredGroups(updated);
  };

  const handleDeleteGroup = (id: string) => {
    if (confirm('Möchtest du diese Spielergruppe wirklich löschen? Die einzelnen Spieler bleiben bestehen.')) {
      const updated = groups.filter((g) => g.id !== id);
      setGroups(updated);
      saveStoredGroups(updated);
    }
  };

  const handleDeleteGame = (id: string) => {
    deleteGameFromHistory(id);
    setHistory(loadHistory());
  };

  // Preset Handlers
  const handleAddPreset = (newPreset: Omit<GamePreset, 'id' | 'createdAt'>) => {
    const created: GamePreset = {
      ...newPreset,
      id: 'preset_' + Date.now(),
      createdAt: new Date().toISOString(),
    };
    const updated = [...presets, created];
    setPresets(updated);
    saveStoredPresets(updated);
  };

  const handleUpdatePreset = (updatedPreset: GamePreset) => {
    const updated = presets.map((p) => (p.id === updatedPreset.id ? updatedPreset : p));
    setPresets(updated);
    saveStoredPresets(updated);
  };

  const handleDeletePreset = (id: string) => {
    const updated = presets.filter((p) => p.id !== id);
    setPresets(updated);
    saveStoredPresets(updated);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col md:flex-row antialiased transition-colors duration-200">
      {/* Primary Brand Navigation Sidebar / Responsive Mobile Topbar Container */}
      <aside className="w-full md:w-64 bg-white dark:bg-slate-900 border-b md:border-b-0 md:border-r border-slate-200/60 dark:border-slate-800 flex flex-col shrink-0 md:h-screen sticky top-0 md:top-0 z-30 transition-colors duration-200">
        <div className="p-4 md:p-5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-600 rounded-xl text-white shadow-md shadow-indigo-600/10">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-5 h-5"
              >
                <path d="M3 3h18v18H3z" />
                <path d="M21 9H3" />
                <path d="M21 15H3" />
                <path d="M12 3v18" />
              </svg>
            </div>
            <div>
              <h1 className="text-base font-sans font-bold text-slate-950 dark:text-slate-50 tracking-tight leading-none">
                ScoreTab
              </h1>
              <span className="text-[10px] text-slate-400 font-mono">Punkte-Matrix v2.0</span>
            </div>
          </div>

          {/* Theme Toggle Button */}
          <button
            id="theme-toggle-btn"
            onClick={() => setIsDarkMode(!isDarkMode)}
            className="p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors border border-slate-200/50 dark:border-slate-755/50 cursor-pointer"
            title={isDarkMode ? 'Heller Modus' : 'Dunkler Modus'}
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-indigo-500" />}
          </button>
        </div>

        {/* Tab Navigation Menu (Vertical on Desktop, Hidden on Mobile as we use Floating POPUP) */}
        <nav className="hidden md:flex flex-col gap-1 p-4 shrink-0" id="sidebar-nav">
          {tabs.map((tab) => {
            if (!tab.show) return null;
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`tab-${tab.id}-btn`}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold tracking-tight transition-all md:w-full relative cursor-pointer ${
                  isActive
                    ? 'bg-indigo-50 dark:bg-indigo-950/30 text-indigo-705 dark:text-indigo-400 font-bold border-indigo-150 dark:border-indigo-900 border'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50/50 dark:hover:bg-slate-800/50 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span className="ml-auto text-[9px] font-mono font-bold bg-indigo-650 text-white px-1.5 py-0.5 rounded-full">
                    {tab.badge}
                  </span>
                )}
                {isActive && <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 hidden md:block ml-auto"></span>}
              </button>
            );
          })}
        </nav>

        {/* Desktop Footer (Static metadata info panel) */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 hidden md:block">
          <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-normal font-sans">
            ScoreTab &copy; 2026. Offline-fähig und werbefrei. All-Zeit-Scores werden sicher lokal gespeichert.
          </p>
        </div>
      </aside>

      {/* Main Content Pane */}
      <main className="flex-1 flex flex-col min-w-0 max-w-full overflow-x-hidden p-4 md:p-8 pb-28 md:pb-8">
        {activeTab === 'setup' && (
          <div className="space-y-6 max-w-5xl mx-auto w-full">
            {activeSession && (
              <div className="p-4 bg-orange-55/50 dark:bg-orange-950/10 border border-orange-200/60 dark:border-orange-900 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-2.5 text-orange-800 dark:text-orange-200">
                  <Flame className="w-5 h-5 text-orange-555" />
                  <span>
                    Du hast eine aktive Runde am Laufen (<strong>{activeSession.gameName}</strong>).
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    id="setup-resume-btn"
                    onClick={() => setActiveTab('game')}
                    className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg text-xs cursor-pointer"
                  >
                    Fortsetzen
                  </button>
                  <button
                    id="setup-terminate-btn"
                    onClick={handleTerminateActiveGame}
                    className="px-3.5 py-1.5 bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 border border-slate-200 dark:border-slate-800 hover:bg-rose-50/20 rounded-lg text-xs cursor-pointer"
                  >
                    Aktuelles verwerfen
                  </button>
                </div>
              </div>
            )}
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
        )}

        {activeTab === 'game' && activeSession && (
          <div className="space-y-6 max-w-7xl mx-auto w-full">
            <ActiveGame
              session={activeSession}
              onUpdateSession={handleUpdateSession}
              onCompleteGame={handleCompleteGame}
              onCancelGame={handleCancelGame}
            />
            {/* option to abort session completely */}
            <div className="pt-6 border-t border-slate-200/60 dark:border-slate-850 flex justify-end">
              <button
                id="terminate-active-game-btn"
                onClick={handleTerminateActiveGame}
                className="text-xs text-rose-500 hover:text-rose-650 font-semibold flex items-center gap-1 hover:underline bg-rose-50/40 hover:bg-rose-50 dark:bg-rose-950/10 dark:hover:bg-rose-950/20 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
              >
                Aktuelle Runde komplett abbrechen
              </button>
            </div>
          </div>
        )}

        {/* Active & Paused Games tab implementation */}
        {activeTab === 'active-games' && (
          <div className="space-y-6 max-w-5xl mx-auto w-full">
            <div className="flex flex-col gap-1">
              <h2 className="text-xl font-sans font-semibold text-slate-900 dark:text-slate-50 tracking-tight">
                Aktive &amp; Pausierte Spiele ({activeSessionsList.length})
              </h2>
              <p className="text-sm font-sans text-slate-500">
                Hier siehst du all deine laufenden oder pausierten Spielrunden. Der Spielstand wird nach jeder eingetragenen Runde vollautomatisch persistent gespeichert, sodass nichts verloren geht.
              </p>
            </div>

            {activeSessionsList.length === 0 ? (
              <div className="text-center py-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                <Gamepad2 className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">Keine aktiven Runden</h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  Du hast gerade keine offenen Runden. Starte ein neues Spiel im Tab "Neues Spiel"!
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('setup')}
                  className="mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-550 text-white font-semibold text-xs rounded-xl shadow cursor-pointer transition-colors font-sans"
                >
                  Runde starten
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeSessionsList.map((sessionItem) => {
                  const lastActiveDate = new Date(sessionItem.startedAt).toLocaleString('de-DE', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  // Participants summary (bei Teams inkl. Spielernamen)
                  const namesSummary =
                    sessionItem.settings.gameMode === 'teams'
                      ? sessionItem.teams
                          .map((t) => {
                            const members = t.playerIds
                              .map(
                                (pid) =>
                                  sessionItem.players.find((p) => p.id === pid)?.name,
                              )
                              .filter(Boolean)
                              .join(', ');
                            return members ? `${t.name} (${members})` : t.name;
                          })
                          .join(' vs. ')
                      : sessionItem.players.map((p) => p.name).join(', ');

                  return (
                    <div
                      key={sessionItem.id}
                      className="p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl relative space-y-4 shadow-sm hover:border-slate-305 transition-colors"
                    >
                      {/* Badge / Header info */}
                      <div className="flex items-center justify-between gap-1">
                        <div>
                          <span className="px-2 py-0.5 text-[9px] font-mono uppercase font-extrabold text-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 rounded-full border border-indigo-500/20 mr-2">
                            {sessionItem.settings.gameMode === 'teams' ? 'Teams' : 'Einzel'}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">{lastActiveDate}</span>
                        </div>
                        
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Möchtest du das Spiel "${sessionItem.gameName}" wirklich komplett verwerfen und löschen? Die ungespeicherten Daten gehen verloren.`)) {
                              const newList = activeSessionsList.filter(s => s.id !== sessionItem.id);
                              setActiveSessionsList(newList);
                              saveActiveGames(newList);
                              if (activeSession?.id === sessionItem.id) {
                                setActiveSession(null);
                                saveActiveGame(null);
                              }
                              if (newList.length === 0) {
                                setActiveTab('setup');
                              }
                            }
                          }}
                          className="p-1 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-slate-400 hover:text-rose-500 rounded transition-colors"
                          title="Spiel löschen / verwerfen"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="space-y-1">
                        <h4 className="text-base font-bold text-slate-900 dark:text-slate-50 tracking-tight font-sans">
                          {sessionItem.gameName}
                        </h4>
                        <p className="text-xs text-slate-400 dark:text-slate-500 font-medium font-sans truncate" title={namesSummary}>
                          {namesSummary}
                        </p>
                      </div>

                      {/* Score metrics */}
                      <div className="flex items-center justify-between text-xs font-mono border-t border-slate-100 dark:border-slate-800 pt-3">
                        <span className="text-slate-400 dark:text-slate-500">
                          Runden gespielt: <strong className="text-indigo-600 dark:text-indigo-400">{sessionItem.rounds.length}</strong>
                        </span>
                        
                        <button
                          type="button"
                          onClick={() => {
                            setActiveSession(sessionItem);
                            saveActiveGame(sessionItem);
                            setActiveTab('game');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-xl shadow-sm cursor-pointer transition-colors flex items-center gap-1 font-sans"
                        >
                          Weiterspielen <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'presets' && (
          <div className="max-w-5xl mx-auto w-full">
            <GamePresetsManager
              presets={presets}
              onAddPreset={handleAddPreset}
              onUpdatePreset={handleUpdatePreset}
              onDeletePreset={handleDeletePreset}
            />
          </div>
        )}

        {activeTab === 'players' && (
          <div className="space-y-6 max-w-5xl mx-auto w-full">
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
          </div>
        )}

        {activeTab === 'stats' && (
          <div className="max-w-6xl mx-auto w-full">
            <React.Suspense
              fallback={
                <div className="py-16 text-center text-sm" style={{ color: 'var(--text-muted, #94a3b8)' }}>
                  Statistik wird geladen …
                </div>
              }
            >
              <StatsDashboard history={history} players={players} />
            </React.Suspense>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="max-w-4xl mx-auto w-full">
            <HistoryList history={history} players={players} onDeleteGame={handleDeleteGame} />
          </div>
        )}
      </main>

      {/* Mobile Floating Multi-Action Menu – hebt sich über System-Tastatur & Score-Keypad */}
      <div
        className="mobile-fab-anchor fixed left-6 z-[60] md:hidden"
        style={{
          bottom:
            'calc(1.5rem + env(safe-area-inset-bottom, 0px) + max(var(--vv-keyboard-inset, 0px), var(--score-keypad-height, 0px)))',
        }}
      >
        {/* Absolute Selection Popup Panel */}
        {isMobileMenuOpen && (
          <>
            {/* Overlay Backdrop */}
            <div
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[55]"
            />

            {/* Selection Menu Container */}
            <div
              className="absolute bottom-16 left-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-64 p-3 z-[60] space-y-1 max-h-[min(60vh,calc(100dvh-8rem))] overflow-hidden"
            >
              <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 pb-2 mb-2">
                <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-widest">
                  Bereich wechseln
                </span>
              </div>
              <div className="space-y-1 max-h-[60vh] overflow-y-auto pr-1">
                {tabs.map((tab) => {
                  if (!tab.show) return null;
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      id={`mobile-tab-${tab.id}-btn`}
                      onClick={() => {
                        setActiveTab(tab.id);
                        setIsMobileMenuOpen(false);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold tracking-tight transition-all relative ${
                        isActive
                          ? 'bg-indigo-600 text-white font-bold shadow-sm shadow-indigo-600/10'
                          : 'text-slate-700 dark:text-slate-350 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-indigo-500'}`} />
                      <span className="truncate">{tab.label}</span>
                      {tab.badge !== undefined && (
                        <span className={`ml-auto text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-full ${
                          isActive ? 'bg-indigo-700 text-white' : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-350'
                        }`}>
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* Floating Menu Action Trigger */}
        <button
          id="mobile-floating-menu-btn"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="w-12 h-12 bg-indigo-600 hover:bg-indigo-550 dark:bg-indigo-650 dark:hover:bg-indigo-600 text-white rounded-full flex items-center justify-center shadow-lg shadow-indigo-600/20 active:scale-95 transition-all transform z-50 cursor-pointer relative"
          title="Menü öffnen"
        >
          {isMobileMenuOpen ? (
            <X className="w-5 h-5" />
          ) : (
            <Menu className="w-5 h-5" />
          )}

          {/* Badge indicator on FAB if there's any active game */}
          {activeSessionsList.length > 0 && !isMobileMenuOpen && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-emerald-500 text-white text-[9px] font-mono font-bold rounded-full flex items-center justify-center border-2 border-slate-50 dark:border-slate-950">
              {activeSessionsList.length}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
