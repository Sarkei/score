import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { GameSession, RoundScore } from '../types';
import {
  Trash2,
  Award,
  ArrowLeft,
  Check,
  RotateCcw,
  Sparkles,
  HelpCircle,
  Flag,
  GripVertical,
  Plus,
} from 'lucide-react';
import { getMaxRoundsForPlayerCount, getSessionPlayerCount } from '../lib/presetRules';
import { formatScoreDisplay } from '../lib/scoreFormat';
import {
  cellKey,
  isRoundScoresComplete,
  parseScoreValue,
  sanitizeScoreInput,
  toggleScoreSign,
} from '../lib/scoreInput';
import ScoreKeypad from './ScoreKeypad';

interface ActiveGameProps {
  session: GameSession;
  onUpdateSession: (session: GameSession) => void;
  onCompleteGame: (session: GameSession) => void;
  onCancelGame: () => void;
}

type ScoreFocus =
  | { kind: 'new'; id: string }
  | { kind: 'round'; rIndex: number; id: string };

export default function ActiveGame({
  session,
  onUpdateSession,
  onCompleteGame,
  onCancelGame,
}: ActiveGameProps) {
  const [newScores, setNewScores] = useState<Record<string, string>>({});
  /** Lokale Eingabe während „-“ oder vor Sync (bestehende Zeilen) */
  const [cellDrafts, setCellDrafts] = useState<Record<string, string>>({});
  const [dragColIndex, setDragColIndex] = useState<number | null>(null);
  const [dropColIndex, setDropColIndex] = useState<number | null>(null);
  const [scoreFocus, setScoreFocus] = useState<ScoreFocus | null>(null);
  const [useOnscreenKeypad, setUseOnscreenKeypad] = useState(false);

  const newRoundInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const sessionRef = useRef(session);
  sessionRef.current = session;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(pointer: coarse)');
    const sync = () => setUseOnscreenKeypad(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const isTeamMode = session.settings.gameMode === 'teams';

  const activeIds = isTeamMode
    ? session.teams.map(t => t.id)
    : session.players.map(p => p.id);

  const getName = (id: string) => {
    if (isTeamMode) {
      return session.teams.find(t => t.id === id)?.name || 'Unbekanntes Team';
    }
    return session.players.find(p => p.id === id)?.name || 'Unbekannter Spieler';
  };

  const getTeamMemberNames = useCallback(
    (teamId: string) => {
      const team = session.teams.find(t => t.id === teamId);
      if (!team) return '';
      return team.playerIds
        .map(pid => session.players.find(p => p.id === pid)?.name)
        .filter((n): n is string => Boolean(n))
        .join(', ');
    },
    [session.teams, session.players],
  );

  const renameTeam = (teamId: string, name: string) => {
    onUpdateSession({
      ...session,
      teams: session.teams.map(t => (t.id === teamId ? { ...t, name } : t)),
    });
  };

  const getEffectiveRoundScore = useCallback(
    (rIndex: number, id: string, round: RoundScore): number => {
      const key = cellKey(rIndex, id);
      if (key in cellDrafts) {
        return parseScoreValue(cellDrafts[key]);
      }
      return round.scores[id] ?? 0;
    },
    [cellDrafts],
  );

  const getCumulativeScore = useCallback(
    (id: string, roundIndex: number) => {
      let total = 0;
      for (let i = 0; i <= roundIndex; i++) {
        const round = session.rounds[i];
        if (round) {
          total += getEffectiveRoundScore(i, id, round);
        }
      }
      return total;
    },
    [session.rounds, getEffectiveRoundScore],
  );

  const getParticipantScore = useCallback(
    (id: string) =>
      session.rounds.reduce(
        (sum, round, rIndex) => sum + getEffectiveRoundScore(rIndex, id, round),
        0,
      ),
    [session.rounds, getEffectiveRoundScore],
  );

  const sessionPlayerCount = getSessionPlayerCount(session);
  const maxRounds = getMaxRoundsForPlayerCount(
    session.settings.roundLimits,
    sessionPlayerCount,
    session.settings.generalRoundLimit,
  );
  const roundsPlayed = session.rounds.length;
  const roundLimitReached = maxRounds != null && roundsPlayed >= maxRounds;

  const liveScores = useMemo(
    () =>
      activeIds.map(id => ({
        id,
        name: getName(id),
        score:
          session.rounds.reduce(
            (sum, round, rIndex) => sum + getEffectiveRoundScore(rIndex, id, round),
            0,
          ) + (roundLimitReached ? 0 : parseScoreValue(newScores[id] ?? '')),
      })),
    [activeIds, session.rounds, cellDrafts, newScores, roundLimitReached, getEffectiveRoundScore],
  );

  const getLiveParticipantScore = useCallback(
    (id: string) => liveScores.find(p => p.id === id)?.score ?? 0,
    [liveScores],
  );

  const getRankedParticipants = () => {
    if (session.settings.winCondition === 'lowest_wins') {
      return [...liveScores].sort((a, b) => a.score - b.score);
    }
    return [...liveScores].sort((a, b) => b.score - a.score);
  };

  const ranked = getRankedParticipants();
  const leadId = ranked[0]?.id;

  const [winnerDetected, setWinnerDetected] = useState(false);
  const [detectedWinnersList, setDetectedWinnersList] = useState<string[]>([]);

  useEffect(() => {
    const { winCondition, targetScore } = session.settings;
    if (!targetScore || session.rounds.length === 0) {
      setWinnerDetected(false);
      return;
    }

    let winners: string[] = [];

    if (winCondition === 'first_to_target') {
      const reachedTarget = activeIds.filter(id => getLiveParticipantScore(id) >= targetScore);
      if (reachedTarget.length > 0) {
        const sorted = [...reachedTarget].sort(
          (a, b) => getLiveParticipantScore(b) - getLiveParticipantScore(a),
        );
        winners = [sorted[0]];
      }
    } else if (winCondition === 'exceeds_target_ends') {
      const exceeded = activeIds.some(id => getLiveParticipantScore(id) >= targetScore);
      if (exceeded) {
        winners = [ranked[0].id];
      }
    }

    setWinnerDetected(winners.length > 0);
    setDetectedWinnersList(winners);
  }, [session.rounds, newScores, cellDrafts]);

  const clearNewRoundInputs = useCallback((focusFirst = false) => {
    setNewScores({});
    if (focusFirst) {
      requestAnimationFrame(() => {
        newRoundInputRefs.current[0]?.focus();
      });
    }
  }, []);

  const reorderColumns = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    if (session.settings.gameMode === 'teams') {
      const teams = [...session.teams];
      const [moved] = teams.splice(fromIndex, 1);
      teams.splice(toIndex, 0, moved);
      onUpdateSession({ ...session, teams });
    } else {
      const players = [...session.players];
      const [moved] = players.splice(fromIndex, 1);
      players.splice(toIndex, 0, moved);
      onUpdateSession({ ...session, players });
    }
  };

  const handleColumnDragStart = (colIndex: number) => {
    setDragColIndex(colIndex);
    setDropColIndex(colIndex);
  };

  const handleColumnDragOver = (e: React.DragEvent, colIndex: number) => {
    e.preventDefault();
    setDropColIndex(colIndex);
  };

  const handleColumnDrop = (colIndex: number) => {
    if (dragColIndex !== null) {
      reorderColumns(dragColIndex, colIndex);
    }
    setDragColIndex(null);
    setDropColIndex(null);
  };

  const handleColumnDragEnd = () => {
    setDragColIndex(null);
    setDropColIndex(null);
  };

  const commitRound = useCallback(
    (scores: Record<string, number>) => {
      const current = sessionRef.current;
      if (maxRounds != null && current.rounds.length >= maxRounds) {
        return false;
      }
      const newRound: RoundScore = {
        roundNumber: current.rounds.length + 1,
        scores,
        timestamp: new Date().toISOString(),
      };
      onUpdateSession({
        ...current,
        rounds: [...current.rounds, newRound],
      });
      return true;
    },
    [onUpdateSession, maxRounds],
  );

  const scoresToRoundPoints = useCallback(
    (scores: Record<string, string>): Record<string, number> => {
      const roundPoints: Record<string, number> = {};
      activeIds.forEach(id => {
        roundPoints[id] = parseScoreValue(scores[id] ?? '');
      });
      return roundPoints;
    },
    [activeIds],
  );

  const tryAutoSubmitRound = useCallback(
    (scores: Record<string, string>, focusFirstAfter = false) => {
      if (!isRoundScoresComplete(activeIds, scores)) return false;
      if (!commitRound(scoresToRoundPoints(scores))) return false;
      clearNewRoundInputs(focusFirstAfter);
      return true;
    },
    [activeIds, commitRound, scoresToRoundPoints, clearNewRoundInputs],
  );

  const handleSaveNewRound = useCallback(() => {
    tryAutoSubmitRound(newScores, true);
  }, [newScores, tryAutoSubmitRound]);

  const focusNewRoundInput = useCallback(
    (colIndex: number) => {
      if (colIndex >= 0 && colIndex < activeIds.length) {
        newRoundInputRefs.current[colIndex]?.focus();
      }
    },
    [activeIds.length],
  );

  const handleNewScoreChange = (id: string, raw: string) => {
    const value = sanitizeScoreInput(raw);
    setNewScores(prev => ({ ...prev, [id]: value }));
  };

  const handleToggleNewScoreSign = (id: string) => {
    setNewScores(prev => {
      const current = prev[id] ?? '';
      return { ...prev, [id]: toggleScoreSign(current) };
    });
  };

  const handleNewRoundKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    colIndex: number,
  ) => {
    const id = activeIds[colIndex];
    if (e.key === '-' || e.code === 'Minus' || e.code === 'NumpadSubtract') {
      e.preventDefault();
      handleToggleNewScoreSign(id);
      return;
    }

    const isLast = colIndex >= activeIds.length - 1;

    if (e.key === 'Tab') {
      if (!e.shiftKey && isLast) {
        e.preventDefault();
        const next = { ...newScores, [activeIds[colIndex]]: sanitizeScoreInput(e.currentTarget.value) };
        tryAutoSubmitRound(next, true);
      } else if (!e.shiftKey && colIndex < activeIds.length - 1) {
        e.preventDefault();
        focusNewRoundInput(colIndex + 1);
      } else if (e.shiftKey && colIndex > 0) {
        e.preventDefault();
        focusNewRoundInput(colIndex - 1);
      }
      return;
    }

    if (e.key === 'Enter' || e.key === 'ArrowRight') {
      e.preventDefault();
      if (!isLast) {
        focusNewRoundInput(colIndex + 1);
        return;
      }
      const next = { ...newScores, [activeIds[colIndex]]: sanitizeScoreInput(e.currentTarget.value) };
      tryAutoSubmitRound(next, true);
    } else if (e.key === 'ArrowLeft' && colIndex > 0) {
      e.preventDefault();
      focusNewRoundInput(colIndex - 1);
    }
  };

  const handleNewRoundBlur = (colIndex: number, raw: string) => {
    const value = sanitizeScoreInput(raw);
    const next = { ...newScores, [activeIds[colIndex]]: value };
    setNewScores(next);
    tryAutoSubmitRound(next, false);
  };

  const getCommittedCellDisplay = (rIndex: number, id: string, stored: number): string => {
    const key = cellKey(rIndex, id);
    if (key in cellDrafts) return cellDrafts[key];
    if (stored === 0) return '';
    return String(stored);
  };

  const persistRoundCell = (rIndex: number, id: string, value: string) => {
    const key = cellKey(rIndex, id);
    if (value === '-') {
      setCellDrafts(prev => ({ ...prev, [key]: value }));
      return;
    }

    const parsed = parseScoreValue(value);
    const updatedRounds = session.rounds.map((round, idx) =>
      idx === rIndex
        ? { ...round, scores: { ...round.scores, [id]: parsed } }
        : round,
    );
    onUpdateSession({ ...session, rounds: updatedRounds });
    setCellDrafts(prev => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleExistingScoreChange = (rIndex: number, id: string, raw: string) => {
    const value = sanitizeScoreInput(raw);
    setCellDrafts(prev => ({ ...prev, [cellKey(rIndex, id)]: value }));
  };

  const handleExistingScoreBlur = (rIndex: number, id: string, raw: string) => {
    persistRoundCell(rIndex, id, sanitizeScoreInput(raw));
  };

  const handleToggleExistingScoreSign = (rIndex: number, id: string, currentDisplay: string) => {
    persistRoundCell(rIndex, id, toggleScoreSign(currentDisplay));
  };

  const getFocusedScoreRaw = useCallback((): string => {
    if (!scoreFocus) return '';
    if (scoreFocus.kind === 'new') return newScores[scoreFocus.id] ?? '';
    const stored = session.rounds[scoreFocus.rIndex]?.scores[scoreFocus.id] ?? 0;
    return getCommittedCellDisplay(scoreFocus.rIndex, scoreFocus.id, stored);
  }, [scoreFocus, newScores, session.rounds, cellDrafts]);

  const applyFocusedScoreRaw = useCallback(
    (raw: string) => {
      if (!scoreFocus) return;
      const value = sanitizeScoreInput(raw);
      if (scoreFocus.kind === 'new') {
        setNewScores(prev => ({ ...prev, [scoreFocus.id]: value }));
      } else {
        setCellDrafts(prev => ({
          ...prev,
          [cellKey(scoreFocus.rIndex, scoreFocus.id)]: value,
        }));
      }
    },
    [scoreFocus],
  );

  const handleKeypadDigit = (digit: string) => {
    applyFocusedScoreRaw(getFocusedScoreRaw() + digit);
  };

  const handleKeypadBackspace = () => {
    applyFocusedScoreRaw(getFocusedScoreRaw().slice(0, -1));
  };

  const handleKeypadToggleSign = () => {
    applyFocusedScoreRaw(toggleScoreSign(getFocusedScoreRaw()));
  };

  const handleKeypadDone = () => {
    if (scoreFocus?.kind === 'new') {
      const colIndex = activeIds.indexOf(scoreFocus.id);
      if (colIndex >= 0) {
        handleNewRoundBlur(colIndex, newScores[scoreFocus.id] ?? '');
      }
    } else if (scoreFocus?.kind === 'round') {
      const stored = session.rounds[scoreFocus.rIndex]?.scores[scoreFocus.id] ?? 0;
      const raw = getCommittedCellDisplay(scoreFocus.rIndex, scoreFocus.id, stored);
      persistRoundCell(scoreFocus.rIndex, scoreFocus.id, sanitizeScoreInput(raw));
    }
    setScoreFocus(null);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const handleRoundKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rIndex: number,
    colIndex: number,
  ) => {
    const id = activeIds[colIndex];
    if (e.key === '-' || e.code === 'Minus' || e.code === 'NumpadSubtract') {
      e.preventDefault();
      handleToggleExistingScoreSign(rIndex, id, sanitizeScoreInput(e.currentTarget.value));
      return;
    }

    const focusCell = (cIdx: number) => {
      document.getElementById(`round-score-${rIndex}-${activeIds[cIdx]}`)?.focus();
    };

    if (e.key === 'Tab' && !e.shiftKey && colIndex < activeIds.length - 1) {
      e.preventDefault();
      persistRoundCell(rIndex, activeIds[colIndex], sanitizeScoreInput(e.currentTarget.value));
      focusCell(colIndex + 1);
    } else if (e.key === 'Tab' && e.shiftKey && colIndex > 0) {
      e.preventDefault();
      persistRoundCell(rIndex, activeIds[colIndex], sanitizeScoreInput(e.currentTarget.value));
      focusCell(colIndex - 1);
    } else if (e.key === 'Enter' || e.key === 'ArrowRight') {
      e.preventDefault();
      persistRoundCell(rIndex, activeIds[colIndex], sanitizeScoreInput(e.currentTarget.value));
      if (colIndex < activeIds.length - 1) {
        focusCell(colIndex + 1);
      }
    } else if (e.key === 'ArrowLeft' && colIndex > 0) {
      e.preventDefault();
      focusCell(colIndex - 1);
    }
  };

  const handleDeleteRound = (index: number) => {
    if (!confirm('Möchtest du diese Runde wirklich endgültig löschen?')) return;
    const updatedRounds = session.rounds
      .filter((_, idx) => idx !== index)
      .map((round, idx) => ({ ...round, roundNumber: idx + 1 }));
    onUpdateSession({ ...session, rounds: updatedRounds });
    setCellDrafts(prev => {
      const next: Record<string, string> = {};
      Object.entries(prev).forEach(([k, v]: [string, string]) => {
        const [rStr] = k.split(':');
        const r = parseInt(rStr, 10);
        if (r === index) return;
        if (r > index) {
          const id = k.slice(k.indexOf(':') + 1);
          next[cellKey(r - 1, id)] = v;
        } else {
          next[k] = v;
        }
      });
      return next;
    });
  };

  const handleFinalizeGame = (overrideWinners?: string[]) => {
    const finalWinners =
      overrideWinners || (winnerDetected ? detectedWinnersList : [ranked[0]?.id]);
    onUpdateSession({
      ...session,
      status: 'completed',
      completedAt: new Date().toISOString(),
      winnerIds: finalWinners,
    });
  };

  const rankMedal = (idx: number) => {
    if (idx === 0) return '🥇';
    if (idx === 1) return '🥈';
    if (idx === 2) return '🥉';
    return null;
  };

  const Subtotal = ({ value }: { value: number }) => (
    <span className="score-matrix-subtotal text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
      Σ {formatScoreDisplay(value)}
    </span>
  );

  const scrollCellIntoView = (el: HTMLElement | null) => {
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
    });
  };

  const RankingTable = ({ title }: { title: string }) => (
    <div className="bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl overflow-hidden shadow-sm">
      <div className="px-3 sm:px-4 py-2.5 sm:py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50">
        <h3 className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
          {title}
        </h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[10px] font-mono uppercase text-slate-400 border-b border-slate-100 dark:border-slate-800">
              <th className="px-3 sm:px-4 py-2 text-left w-14 sm:w-16">Platz</th>
              <th className="px-3 sm:px-4 py-2 text-left">{isTeamMode ? 'Team' : 'Spieler'}</th>
              <th className="px-3 sm:px-4 py-2 text-right w-20 sm:w-24">Punkte</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {ranked.map((p, idx) => {
              const isLeader = p.id === leadId && session.status === 'active';
              const isWinner =
                session.status === 'completed' && session.winnerIds.includes(p.id);
              const members = isTeamMode ? getTeamMemberNames(p.id) : '';
              return (
                <tr
                  key={p.id}
                  className={
                    isWinner || isLeader
                      ? 'bg-amber-50/50 dark:bg-amber-950/15'
                      : 'hover:bg-slate-50/50 dark:hover:bg-slate-900/30'
                  }
                >
                  <td className="px-3 sm:px-4 py-2.5 sm:py-3 font-mono font-bold text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1.5">
                      {rankMedal(idx) && (
                        <span className="text-base leading-none">{rankMedal(idx)}</span>
                      )}
                      {idx + 1}
                    </span>
                  </td>
                  <td className="px-3 sm:px-4 py-2.5 sm:py-3 font-semibold text-slate-900 dark:text-slate-100 max-w-[160px] sm:max-w-none">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="flex items-center gap-2 truncate">
                        <span className="truncate">{p.name}</span>
                        {isLeader && session.status === 'active' && (
                          <Award className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        )}
                        {isWinner && (
                          <Award className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        )}
                      </span>
                      {members && (
                        <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400 truncate">
                          {members}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 sm:px-4 py-2.5 sm:py-3 text-right font-mono font-bold text-base sm:text-lg text-slate-900 dark:text-slate-50 tabular-nums">
                    {formatScoreDisplay(p.score)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  if (session.status === 'completed') {
    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-indigo-500/10 border border-emerald-300 dark:border-emerald-800/80 rounded-2xl p-6 relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="absolute top-0 right-0 p-3 opacity-10">
            <Sparkles className="w-32 h-32 text-indigo-500" />
          </div>
          <div className="space-y-2 text-center md:text-left z-10">
            <div className="flex items-center justify-center md:justify-start gap-1.5 text-emerald-600 dark:text-emerald-400">
              <Award className="w-6 h-6 text-amber-500" />
              <span className="text-xs font-mono font-bold uppercase tracking-wider">
                Spielerunde abgeschlossen
              </span>
            </div>
            <h2 className="text-2xl font-sans font-extrabold text-slate-900 dark:text-slate-50 tracking-tight">
              Sieger: {session.winnerIds.map(id => getName(id)).join(' & ')}!
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xl">
              Runde beendet. Archivieren oder mit derselben Besetzung neu starten.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 z-10 shrink-0 w-full sm:w-auto">
            <button
              id="restart-game-btn"
              onClick={() => {
                onUpdateSession({
                  id: 'session_' + Date.now(),
                  gameName: session.gameName,
                  settings: session.settings,
                  players: session.players,
                  teams: session.teams,
                  rounds: [],
                  status: 'active',
                  startedAt: new Date().toISOString(),
                  winnerIds: [],
                });
              }}
              className="flex items-center justify-center gap-1.5 px-5 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs tracking-tight shadow-md transition-all cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              Neu starten
            </button>
            <button
              id="finalize-and-archive-btn"
              onClick={() => onCompleteGame(session)}
              className="flex items-center justify-center gap-1.5 px-5 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs tracking-tight shadow-md transition-all cursor-pointer"
            >
              <Check className="w-4 h-4 shrink-0" />
              Abschließen &amp; beenden
            </button>
          </div>
        </div>
        <RankingTable title="Endstand" />
      </div>
    );
  }

  return (
    <div
      className={`active-game-shell space-y-4 sm:space-y-5 md:space-y-6 ${
        scoreFocus && useOnscreenKeypad ? 'has-score-keypad' : ''
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            id="back-to-setup-btn"
            onClick={onCancelGame}
            className="p-2.5 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-900 rounded-xl transition-colors border border-slate-200/60 dark:border-slate-800 shrink-0"
            title="Zurück (Spielstand bleibt unter Aktive Spiele gespeichert)"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 text-[10px] font-mono uppercase font-semibold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 rounded-full border border-emerald-500/20">
                Aktiv
              </span>
              {session.settings.targetScore && (
                <span className="text-[11px] font-mono text-slate-400">
                  Ziel: {session.settings.targetScore}
                </span>
              )}
              {maxRounds != null && (
                <span className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/30 px-2 py-0.5 rounded-full">
                  Runde {roundsPlayed}/{maxRounds}
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-sans font-semibold text-slate-950 dark:text-slate-50 tracking-tight truncate">
              {session.gameName}
            </h2>
          </div>
        </div>
        <button
          id="finish-game-btn"
          onClick={() => handleFinalizeGame()}
          className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors cursor-pointer shrink-0 w-full sm:w-auto"
        >
          <Check className="w-4 h-4" />
          Spiel beenden
        </button>
      </div>

      {roundLimitReached && (
        <div className="p-4 bg-indigo-500/10 border border-indigo-300/60 dark:border-indigo-700/40 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-indigo-800 dark:text-indigo-200">
            <Flag className="w-5 h-5 shrink-0" />
            <div className="text-xs sm:text-sm">
              <p className="font-bold">Rundenlimit erreicht ({maxRounds} Runden bei {sessionPlayerCount} Spielern)</p>
              <p className="text-indigo-700/80 dark:text-indigo-300/80 mt-0.5">
                Es können keine weiteren Runden eingetragen werden. Beende das Spiel, um den Endstand zu speichern.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleFinalizeGame()}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl shrink-0 cursor-pointer"
          >
            Spiel beenden
          </button>
        </div>
      )}

      {winnerDetected && (
        <div className="bg-gradient-to-r from-amber-500/10 via-yellow-500/5 to-amber-500/10 border border-amber-300/60 dark:border-amber-700/40 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-1.5 text-amber-600 dark:text-amber-400">
              <Award className="w-5 h-5" />
              <span className="text-xs font-mono font-bold uppercase">Ziel erreicht!</span>
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Sieg für {detectedWinnersList.map(id => getName(id)).join(' & ')}!
            </h3>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={() => setWinnerDetected(false)}
              className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs font-medium cursor-pointer"
            >
              Weiterspielen
            </button>
            <button
              onClick={() => handleFinalizeGame(detectedWinnersList)}
              className="px-4 py-1.5 bg-amber-600 hover:bg-amber-500 text-white font-semibold rounded-lg text-xs cursor-pointer"
            >
              Beenden
            </button>
          </div>
        </div>
      )}

      <div className="score-matrix-card">
        <div className="score-matrix-header flex items-center justify-between gap-2">
          <h3 className="text-sm font-mono font-bold text-slate-700 dark:text-slate-300 uppercase tracking-widest">
            Punkte eintragen
          </h3>
          <span className="text-xs font-mono text-slate-600 dark:text-slate-400 hidden sm:inline">
            Live-Summen · ± / − für Minus · Tab = nächstes Feld · Spalten per Drag &amp; Drop
          </span>
        </div>

        <div className="score-matrix-scroll">
          <table className="score-matrix-table w-full border-collapse">
            <thead>
              <tr>
                <th className="score-matrix-round-col sticky left-0 z-20 px-1.5 sm:px-2 py-2 sm:py-3 text-[10px] sm:text-xs font-mono uppercase text-slate-600 dark:text-slate-400 w-11 sm:w-20 text-center">
                  R.
                </th>
                {activeIds.map((id, colIdx) => {
                  const members = isTeamMode ? getTeamMemberNames(id) : '';
                  return (
                  <th
                    key={id}
                    draggable={!useOnscreenKeypad}
                    onDragStart={() => handleColumnDragStart(colIdx)}
                    onDragOver={e => handleColumnDragOver(e, colIdx)}
                    onDrop={() => handleColumnDrop(colIdx)}
                    onDragEnd={handleColumnDragEnd}
                    className={`score-matrix-player-col px-1 sm:px-3 py-2 sm:py-3 text-center sm:min-w-[140px] ${
                      !useOnscreenKeypad ? 'score-matrix-th-drag' : ''
                    } ${
                      dragColIndex === colIdx ? 'score-matrix-th-dragging' : ''
                    } ${dropColIndex === colIdx && dragColIndex !== colIdx ? 'score-matrix-th-drop-target' : ''}`}
                    title={useOnscreenKeypad ? undefined : 'Spalte per Drag & Drop verschieben'}
                  >
                    <div className="flex flex-col items-center gap-0.5 sm:gap-1 min-w-0">
                      <div className="flex items-center justify-center gap-0.5 sm:gap-1 w-full min-w-0">
                        <GripVertical className="hidden sm:block w-4 h-4 text-slate-400 shrink-0" />
                        {isTeamMode ? (
                          <input
                            type="text"
                            value={getName(id)}
                            onChange={e => renameTeam(id, e.target.value)}
                            onBlur={e => {
                              const trimmed = e.target.value.trim();
                              if (!trimmed) renameTeam(id, `Team ${colIdx + 1}`);
                              else if (trimmed !== e.target.value) renameTeam(id, trimmed);
                            }}
                            onClick={e => e.stopPropagation()}
                            onMouseDown={e => e.stopPropagation()}
                            draggable={false}
                            className="score-matrix-player-name w-full min-w-0 text-center text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 bg-transparent border border-transparent hover:border-slate-300 dark:hover:border-slate-600 focus:border-indigo-500 rounded-lg px-0.5 sm:px-1 py-0.5 focus:outline-none focus:ring-1 focus:ring-indigo-500/40"
                            aria-label="Teamname bearbeiten"
                          />
                        ) : (
                          <span className="score-matrix-player-name text-sm sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate max-w-full">
                            {getName(id)}
                          </span>
                        )}
                      </div>
                      {members && (
                        <span className="hidden sm:block text-[10px] sm:text-[11px] font-normal leading-snug text-slate-500 dark:text-slate-400 px-0.5 truncate max-w-full">
                          {members}
                        </span>
                      )}
                    </div>
                  </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {session.rounds.map((round, rIndex) => (
                <tr key={round.roundNumber}>
                  <td className="score-matrix-round-col sticky left-0 z-10 px-1 sm:px-2 py-1.5 sm:py-2 text-center">
                    <div className="flex flex-col items-center gap-0.5 sm:gap-1">
                      <span className="text-xs sm:text-sm font-mono font-bold text-slate-700 dark:text-slate-300">
                        {round.roundNumber}
                      </span>
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => handleDeleteRound(rIndex)}
                        className="p-1 hover:bg-rose-100 dark:hover:bg-rose-950/40 text-slate-500 hover:text-rose-600 rounded"
                        title="Runde löschen"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                  {activeIds.map((id, colIdx) => {
                    const cellDisplay = getCommittedCellDisplay(
                      rIndex,
                      id,
                      round.scores[id] ?? 0,
                    );
                    return (
                      <td key={id} className="score-matrix-player-col px-0.5 sm:px-2 py-1.5 sm:py-2 text-center">
                        <div className="flex flex-col items-center gap-0.5 sm:gap-1">
                          <div className="score-cell-row">
                            <input
                              type="text"
                              inputMode={useOnscreenKeypad ? 'none' : 'numeric'}
                              pattern="[0-9-]*"
                              enterKeyHint={colIdx < activeIds.length - 1 ? 'next' : 'done'}
                              autoComplete="off"
                              id={`round-score-${rIndex}-${id}`}
                              value={cellDisplay}
                              onChange={e => handleExistingScoreChange(rIndex, id, e.target.value)}
                              onFocus={e => {
                                setScoreFocus({ kind: 'round', rIndex, id });
                                scrollCellIntoView(e.currentTarget);
                              }}
                              onBlur={e => {
                                handleExistingScoreBlur(rIndex, id, e.target.value);
                                if (!useOnscreenKeypad) setScoreFocus(null);
                              }}
                              onKeyDown={e => handleRoundKeyDown(e, rIndex, colIdx)}
                              className="score-cell-input"
                              aria-label={`Punkte Runde ${rIndex + 1} ${getName(id)}`}
                            />
                            {!useOnscreenKeypad && (
                              <button
                                type="button"
                                tabIndex={-1}
                                className="score-sign-toggle"
                                title="Vorzeichen wechseln (±)"
                                aria-label={`Vorzeichen wechseln für ${getName(id)}`}
                                onMouseDown={e => e.preventDefault()}
                                onClick={() => handleToggleExistingScoreSign(rIndex, id, cellDisplay)}
                              >
                                ±
                              </button>
                            )}
                          </div>
                          <Subtotal value={getCumulativeScore(id, rIndex)} />
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}

              {!roundLimitReached && (
                <tr className="score-matrix-new-row">
                  <td className="score-matrix-round-col sticky left-0 z-10 px-1 sm:px-2 py-2 sm:py-3 text-center">
                    <div className="flex flex-col items-center gap-1 sm:gap-2">
                      <span className="text-xs sm:text-sm font-mono font-bold text-indigo-700 dark:text-indigo-300">
                        {session.rounds.length + 1}
                      </span>
                      <button
                        type="button"
                        onClick={handleSaveNewRound}
                        disabled={!isRoundScoresComplete(activeIds, newScores)}
                        className="px-1.5 sm:px-2 py-1 rounded-lg text-[8px] sm:text-[9px] font-mono font-bold uppercase bg-indigo-600 text-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-indigo-500 transition-colors flex items-center gap-0.5 sm:gap-1"
                        title="Runde speichern (Enter/Tab im letzten Feld)"
                      >
                        <Plus className="w-3 h-3" />
                        <span className="sm:hidden">OK</span>
                        <span className="hidden sm:inline">Speichern</span>
                      </button>
                    </div>
                  </td>
                  {activeIds.map((id, colIdx) => {
                    const draftVal = parseScoreValue(newScores[id] ?? '');
                    const liveTotal = getParticipantScore(id) + draftVal;
                    return (
                      <td key={id} className="score-matrix-player-col px-0.5 sm:px-2 py-2 sm:py-3">
                        <div className="flex flex-col items-center gap-0.5 sm:gap-1">
                          <div className="score-cell-row">
                            <input
                              ref={el => {
                                newRoundInputRefs.current[colIdx] = el;
                              }}
                              type="text"
                              inputMode={useOnscreenKeypad ? 'none' : 'numeric'}
                              pattern="[0-9-]*"
                              enterKeyHint={colIdx < activeIds.length - 1 ? 'next' : 'done'}
                              autoComplete="off"
                              id={`score-input-${id}`}
                              placeholder="0"
                              value={newScores[id] ?? ''}
                              onChange={e => handleNewScoreChange(id, e.target.value)}
                              onFocus={e => {
                                setScoreFocus({ kind: 'new', id });
                                scrollCellIntoView(e.currentTarget);
                              }}
                              onKeyDown={e => handleNewRoundKeyDown(e, colIdx)}
                              onBlur={e => {
                                handleNewRoundBlur(colIdx, e.target.value);
                                if (!useOnscreenKeypad) setScoreFocus(null);
                              }}
                              className="score-cell-input ring-2 ring-indigo-400/30 border-indigo-400 dark:border-indigo-600"
                              aria-label={`Punkte neue Runde ${getName(id)}`}
                            />
                            {!useOnscreenKeypad && (
                              <button
                                type="button"
                                tabIndex={-1}
                                className="score-sign-toggle"
                                title="Vorzeichen wechseln (±)"
                                aria-label={`Vorzeichen wechseln für ${getName(id)}`}
                                onMouseDown={e => e.preventDefault()}
                                onClick={() => handleToggleNewScoreSign(id)}
                              >
                                ±
                              </button>
                            )}
                          </div>
                          <Subtotal value={liveTotal} />
                        </div>
                      </td>
                    );
                  })}
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <td className="score-matrix-round-col sticky left-0 z-10 px-1 sm:px-2 py-2 sm:py-3 text-center text-xs sm:text-sm font-mono font-bold uppercase text-slate-700 dark:text-slate-300">
                  Σ
                </td>
                {activeIds.map(id => (
                  <td key={id} className="score-matrix-player-col px-1 sm:px-2 py-2 sm:py-3 text-center">
                    <span className="text-sm sm:text-lg font-mono font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
                      {formatScoreDisplay(getLiveParticipantScore(id))}
                    </span>
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>

        {session.rounds.length === 0 && (
          <p className="text-center text-sm text-slate-600 dark:text-slate-400 py-4 px-4 border-t-2 border-slate-200 dark:border-slate-800">
            Trage die Punkte für Runde 1 ein – Summen aktualisieren sich live. Wenn alle Felder einer Zeile
            voll sind: Tab, Enter oder Feld verlassen speichert die Runde und zeigt die nächste Zeile.
          </p>
        )}
      </div>

      <RankingTable title="Aktuelle Rangliste" />

      <p className="flex items-center gap-1.5 text-sm font-mono text-slate-600 dark:text-slate-400 px-1">
        <HelpCircle className="w-3.5 h-3.5 shrink-0" />
        {useOnscreenKeypad
          ? 'Negative Punkte: − auf dem Zahlenpad · Live-Zwischensummen · Neue Runde nach vollständiger Zeile.'
          : 'Negative Punkte: ± oder −-Taste · Live-Zwischensummen · Neue Runde nach vollständiger Zeile (Tab/Enter).'}
        {isTeamMode && ' Teamnamen antippen zum Umbenennen.'}
      </p>

      <ScoreKeypad
        open={Boolean(scoreFocus && useOnscreenKeypad)}
        label={
          scoreFocus
            ? `${getName(scoreFocus.id)}${
                scoreFocus.kind === 'round' ? ` · Runde ${scoreFocus.rIndex + 1}` : ' · neue Runde'
              }`
            : undefined
        }
        onDigit={handleKeypadDigit}
        onToggleSign={handleKeypadToggleSign}
        onBackspace={handleKeypadBackspace}
        onDone={handleKeypadDone}
      />
    </div>
  );
}
