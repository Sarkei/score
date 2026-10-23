export interface StoredPlayer {
  id: string;
  name: string;
  createdAt: string;
}

export interface PlayerGroup {
  id: string;
  name: string;
  playerIds: string[];
  createdAt: string;
}

export interface Team {
  id: string;
  name: string;
  playerIds: string[];
}

/** Rundenlimit für eine feste Spieleranzahl (z. B. Wizard: 3 Spieler → 20 Runden). */
export interface PlayerRoundLimit {
  playerCount: number;
  maxRounds: number;
}

export interface GameSettings {
  winCondition: 'highest_wins' | 'lowest_wins' | 'first_to_target' | 'exceeds_target_ends';
  targetScore: number | null;
  gameMode: 'individual' | 'teams';
  teamConfig?: string; // e.g. "2_teams", "2er_teams", "3_teams", "3er_teams" ... "10er_teams"
  name: string; // Name of the game type, e.g. "Skat", "Phasen 10", "Darts", "Rummikub"
  minPlayers?: number | null;
  maxPlayers?: number | null;
  roundLimits?: PlayerRoundLimit[];
  generalRoundLimit?: number | null;
}

export interface GamePreset {
  id: string;
  name: string;
  winCondition: 'highest_wins' | 'lowest_wins' | 'first_to_target' | 'exceeds_target_ends';
  targetScore: number | null;
  gameMode: 'individual' | 'teams';
  teamConfig?: string; // e.g. "2_teams", "2er_teams" ... "10er_teams"
  minPlayers?: number | null;
  maxPlayers?: number | null;
  roundLimits?: PlayerRoundLimit[];
  generalRoundLimit?: number | null;
  createdAt: string;
}

export interface RoundScore {
  roundNumber: number;
  scores: { [id: string]: number }; // key: playerId or teamId, val: positive or negative score in this round
  timestamp: string;
}

export interface GameSession {
  id: string;
  gameName: string; // e.g., "Skat Abend" or "Rummy 1"
  settings: GameSettings;
  players: StoredPlayer[]; // Active players in order
  teams: Team[];          // Active teams (empty if individual)
  rounds: RoundScore[];   // Rounds played
  status: 'active' | 'completed';
  startedAt: string;
  completedAt?: string;
  winnerIds: string[];    // id of the winner(s) (player or team ids)
}

export interface PersistedState {
  players: StoredPlayer[];
  history: GameSession[];
  activeGame: GameSession | null;
  presets: GamePreset[];
  groups: PlayerGroup[];
  activeGames: GameSession[];
}
