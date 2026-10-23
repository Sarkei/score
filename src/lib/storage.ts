import { StoredPlayer, GameSession, GamePreset, PlayerGroup, PersistedState } from '../types';

const PLAYERS_KEY = 'scoretab_players';
const HISTORY_KEY = 'scoretab_history';
const ACTIVE_GAME_KEY = 'scoretab_active_game';
const PRESETS_KEY = 'scoretab_presets';
const GROUPS_KEY = 'scoretab_player_groups';
const ACTIVE_GAMES_LIST_KEY = 'scoretab_active_games_list';

const DEFAULT_PRESETS: GamePreset[] = [
  {
    id: 'pr_wizard',
    name: 'Wizard',
    winCondition: 'highest_wins',
    targetScore: null,
    gameMode: 'individual',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'pr_witches',
    name: 'Witches',
    winCondition: 'highest_wins',
    targetScore: null,
    gameMode: 'individual',
    generalRoundLimit: 10,
    createdAt: new Date().toISOString(),
  },
];
const DEFAULT_PLAYERS: StoredPlayer[] = [];
const DEFAULT_HISTORY: GameSession[] = [];
const DEFAULT_GROUPS: PlayerGroup[] = [];
const DEFAULT_ACTIVE_GAMES: GameSession[] = [];

const API_STATE_URL = '/api/state';

type PersistKey = 'players' | 'history' | 'activeGame' | 'presets' | 'groups' | 'activeGames';

function persistRemote<T>(key: PersistKey, value: T): void {
  void fetch(`${API_STATE_URL}/${key}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ value }),
  }).catch(() => {
    // Offline fallback: localStorage bleibt trotzdem aktuell.
  });
}

function getParsedOrDefault<T>(key: string, fallback: T): T {
  const data = localStorage.getItem(key);
  if (!data) return fallback;
  try {
    return JSON.parse(data) as T;
  } catch {
    return fallback;
  }
}

function setLocalValue<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export function getLocalPersistedState(): PersistedState {
  return {
    players: loadStoredPlayers(),
    history: loadHistory(),
    activeGame: loadActiveGame(),
    presets: loadStoredPresets(),
    groups: loadStoredGroups(),
    activeGames: loadActiveGames(),
  };
}

function hasUserData(state: PersistedState): boolean {
  return (
    state.players.length > 0 ||
    state.history.length > 0 ||
    state.groups.length > 0 ||
    state.activeGames.length > 0 ||
    state.activeGame !== null ||
    state.presets.length > DEFAULT_PRESETS.length
  );
}

function persistWholeState(state: PersistedState): void {
  persistRemote('players', state.players);
  persistRemote('history', state.history);
  persistRemote('activeGame', state.activeGame);
  persistRemote('presets', state.presets);
  persistRemote('groups', state.groups);
  persistRemote('activeGames', state.activeGames);
}

export async function hydrateFromServer(): Promise<PersistedState> {
  const localState = getLocalPersistedState();
  try {
    const res = await fetch(API_STATE_URL);
    if (!res.ok) return localState;
    const serverState = (await res.json()) as PersistedState;

    if (!hasUserData(serverState) && hasUserData(localState)) {
      persistWholeState(localState);
      return localState;
    }

    setLocalValue(PLAYERS_KEY, serverState.players ?? DEFAULT_PLAYERS);
    setLocalValue(HISTORY_KEY, serverState.history ?? DEFAULT_HISTORY);
    if (serverState.activeGame) {
      setLocalValue(ACTIVE_GAME_KEY, serverState.activeGame);
    } else {
      localStorage.removeItem(ACTIVE_GAME_KEY);
    }
    setLocalValue(PRESETS_KEY, serverState.presets ?? DEFAULT_PRESETS);
    setLocalValue(GROUPS_KEY, serverState.groups ?? DEFAULT_GROUPS);
    setLocalValue(ACTIVE_GAMES_LIST_KEY, serverState.activeGames ?? DEFAULT_ACTIVE_GAMES);

    return getLocalPersistedState();
  } catch {
    return localState;
  }
}

export function loadStoredPlayers(): StoredPlayer[] {
  const players = getParsedOrDefault<StoredPlayer[]>(PLAYERS_KEY, DEFAULT_PLAYERS);
  setLocalValue(PLAYERS_KEY, players);
  return players;
}

export function saveStoredPlayers(players: StoredPlayer[]): void {
  setLocalValue(PLAYERS_KEY, players);
  persistRemote('players', players);
}

export function loadHistory(): GameSession[] {
  const history = getParsedOrDefault<GameSession[]>(HISTORY_KEY, DEFAULT_HISTORY);
  setLocalValue(HISTORY_KEY, history);
  return history;
}

export function saveHistory(history: GameSession[]): void {
  setLocalValue(HISTORY_KEY, history);
  persistRemote('history', history);
}

export function saveCompletedGame(session: GameSession): void {
  const history = loadHistory();
  // Ensure we don't duplicate if it was already stored or we're overwriting an older save
  const index = history.findIndex(h => h.id === session.id);
  if (index >= 0) {
    history[index] = session;
  } else {
    history.unshift(session);
  }
  saveHistory(history);
}

export function deleteGameFromHistory(id: string): void {
  const history = loadHistory();
  const filtered = history.filter(h => h.id !== id);
  saveHistory(filtered);
}

export function loadActiveGame(): GameSession | null {
  return getParsedOrDefault<GameSession | null>(ACTIVE_GAME_KEY, null);
}

export function saveActiveGame(session: GameSession | null): void {
  if (session === null) {
    localStorage.removeItem(ACTIVE_GAME_KEY);
    persistRemote('activeGame', null);
  } else {
    setLocalValue(ACTIVE_GAME_KEY, session);
    persistRemote('activeGame', session);
  }
}

export function loadStoredPresets(): GamePreset[] {
  const presets = getParsedOrDefault<GamePreset[]>(PRESETS_KEY, DEFAULT_PRESETS);
  setLocalValue(PRESETS_KEY, presets);
  return presets;
}

export function saveStoredPresets(presets: GamePreset[]): void {
  setLocalValue(PRESETS_KEY, presets);
  persistRemote('presets', presets);
}

export function loadStoredGroups(): PlayerGroup[] {
  const groups = getParsedOrDefault<PlayerGroup[]>(GROUPS_KEY, DEFAULT_GROUPS);
  setLocalValue(GROUPS_KEY, groups);
  return groups;
}

export function saveStoredGroups(groups: PlayerGroup[]): void {
  setLocalValue(GROUPS_KEY, groups);
  persistRemote('groups', groups);
}

// Multi-active game sessions management
export function loadActiveGames(): GameSession[] {
  const list = getParsedOrDefault<GameSession[]>(ACTIVE_GAMES_LIST_KEY, DEFAULT_ACTIVE_GAMES);
  setLocalValue(ACTIVE_GAMES_LIST_KEY, list);
  return list;
}

export function saveActiveGames(sessions: GameSession[]): void {
  setLocalValue(ACTIVE_GAMES_LIST_KEY, sessions);
  persistRemote('activeGames', sessions);
}
