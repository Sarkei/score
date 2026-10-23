import { GameSession, PlayerRoundLimit } from '../types';

/** Max. Runden für eine konkrete Spieleranzahl (exakte Zuordnung, z. B. Wizard). */
export function getMaxRoundsForPlayerCount(
  roundLimits: PlayerRoundLimit[] | undefined | null,
  playerCount: number,
  generalRoundLimit?: number | null
): number | null {
  if (playerCount < 1) return generalRoundLimit ?? null;
  const rule = roundLimits?.find((r) => r.playerCount === playerCount);
  if (rule?.maxRounds != null && rule.maxRounds > 0) return rule.maxRounds;
  if (generalRoundLimit != null && generalRoundLimit > 0) return generalRoundLimit;
  return null;
}

export function formatRoundLimitsSummary(roundLimits: PlayerRoundLimit[] | undefined | null): string {
  if (!roundLimits?.length) return 'Keine Rundenbegrenzung';
  return [...roundLimits]
    .sort((a, b) => a.playerCount - b.playerCount)
    .map((r) => `${r.playerCount} Spieler → ${r.maxRounds} Runden`)
    .join(', ');
}

export function formatPlayerCountRange(
  minPlayers: number | null | undefined,
  maxPlayers: number | null | undefined
): string | null {
  if (minPlayers == null && maxPlayers == null) return null;
  if (minPlayers != null && maxPlayers != null) {
    if (minPlayers === maxPlayers) return `${minPlayers} Spieler`;
    return `${minPlayers}–${maxPlayers} Spieler`;
  }
  if (minPlayers != null) return `mind. ${minPlayers} Spieler`;
  return `max. ${maxPlayers} Spieler`;
}

export function getSessionPlayerCount(session: GameSession): number {
  return session.players.length;
}

export function canAddPlayerToSelection(
  currentCount: number,
  maxPlayers: number | null | undefined
): boolean {
  if (maxPlayers == null || maxPlayers < 1) return true;
  return currentCount < maxPlayers;
}

export function meetsMinPlayerCount(
  currentCount: number,
  minPlayers: number | null | undefined
): boolean {
  const min = minPlayers ?? 2;
  return currentCount >= min;
}

export function getEffectiveMinPlayers(minPlayers: number | null | undefined): number {
  return minPlayers ?? 2;
}
