import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { GameSession, RoundScore } from '../types';
import { Award, Check, Flag, GripVertical, HelpCircle, Plus, RotateCcw, Trash2 } from 'lucide-react';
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

  const activeIds = isTeamMode ? session.teams.map((t) => t.id) : session.players.map((p) => p.id);

  const getName = (id: string) => {
    if (isTeamMode) {
      return session.teams.find((t) => t.id === id)?.name || 'Unbekanntes Team';
    }
    return session.players.find((p) => p.id === id)?.name || 'Unbekannter Spieler';
  };

  const getTeamMemberNames = useCallback(
    (teamId: string) => {
      const team = session.teams.find((t) => t.id === teamId);
      if (!team) return '';
      return team.playerIds
        .map((pid) => session.players.find((p) => p.id === pid)?.name)
        .filter((n): n is string => Boolean(n))
        .join(', ');
    },
    [session.teams, session.players],
  );

  const renameTeam = (teamId: string, name: string) => {
    onUpdateSession({
      ...session,
      teams: session.teams.map((t) => (t.id === teamId ? { ...t, name } : t)),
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
      activeIds.map((id) => ({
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
    (id: string) => liveScores.find((p) => p.id === id)?.score ?? 0,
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
      const reachedTarget = activeIds.filter((id) => getLiveParticipantScore(id) >= targetScore);
      if (reachedTarget.length > 0) {
        const sorted = [...reachedTarget].sort(
          (a, b) => getLiveParticipantScore(b) - getLiveParticipantScore(a),
        );
        winners = [sorted[0]];
      }
    } else if (winCondition === 'exceeds_target_ends') {
      const exceeded = activeIds.some((id) => getLiveParticipantScore(id) >= targetScore);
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
      activeIds.forEach((id) => {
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
    setNewScores((prev) => ({ ...prev, [id]: value }));
  };

  const handleToggleNewScoreSign = (id: string) => {
    setNewScores((prev) => {
      const current = prev[id] ?? '';
      return { ...prev, [id]: toggleScoreSign(current) };
    });
  };

  const handleNewRoundKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, colIndex: number) => {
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
      setCellDrafts((prev) => ({ ...prev, [key]: value }));
      return;
    }

    const parsed = parseScoreValue(value);
    const updatedRounds = session.rounds.map((round, idx) =>
      idx === rIndex ? { ...round, scores: { ...round.scores, [id]: parsed } } : round,
    );
    onUpdateSession({ ...session, rounds: updatedRounds });
    setCellDrafts((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleExistingScoreChange = (rIndex: number, id: string, raw: string) => {
    const value = sanitizeScoreInput(raw);
    setCellDrafts((prev) => ({ ...prev, [cellKey(rIndex, id)]: value }));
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
        setNewScores((prev) => ({ ...prev, [scoreFocus.id]: value }));
      } else {
        setCellDrafts((prev) => ({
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
    if (!confirm('Diese Runde wirklich löschen?')) return;
    const updatedRounds = session.rounds
      .filter((_, idx) => idx !== index)
      .map((round, idx) => ({ ...round, roundNumber: idx + 1 }));
    onUpdateSession({ ...session, rounds: updatedRounds });
    setCellDrafts((prev) => {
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
    const finalWinners = overrideWinners || (winnerDetected ? detectedWinnersList : [ranked[0]?.id]);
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
    <span className="score-matrix-subtotal">Σ {formatScoreDisplay(value)}</span>
  );

  const scrollCellIntoView = (el: HTMLElement | null) => {
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
    });
  };

  const RankingTable = ({ title }: { title: string }) => (
    <section className="app-card" style={{ marginTop: 'var(--sektion-abstand)' }}>
      <div className="karte-kopf">
        <h2 className="karte-titel">{title}</h2>
        <span className="app-label">{isTeamMode ? 'Mannschaften' : 'Spieler'}</span>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table className="app-table">
          <thead>
            <tr>
              <th style={{ width: 70 }}>Platz</th>
              <th>{isTeamMode ? 'Team' : 'Spieler'}</th>
              <th style={{ width: 90, textAlign: 'right' }}>Punkte</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map((p, idx) => {
              const isLeader = p.id === leadId && session.status === 'active';
              const isWinner = session.status === 'completed' && session.winnerIds.includes(p.id);
              const members = isTeamMode ? getTeamMemberNames(p.id) : '';
              return (
                <tr
                  key={p.id}
                  style={
                    isWinner || isLeader
                      ? { background: 'var(--accent-soft)' }
                      : undefined
                  }
                >
                  <td>
                    <span className="zahl" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                      {rankMedal(idx) && <span>{rankMedal(idx)}</span>}
                      {idx + 1}
                    </span>
                  </td>
                  <td>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontWeight: 600 }}>{p.name}</span>
                      {(isLeader || isWinner) && (
                        <Award size={14} style={{ color: 'var(--accent)', flex: 'none' }} />
                      )}
                    </span>
                    {members && <span className="hinweis" style={{ display: 'block', fontSize: 11 }}>{members}</span>}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <span className="zahl" style={{ fontSize: 17, fontWeight: 700 }}>
                      {formatScoreDisplay(p.score)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );

  /* ---------- Abgeschlossen ---------- */

  if (session.status === 'completed') {
    const sieger = session.winnerIds.map((id) => getName(id)).join(' & ');
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sektion-abstand)' }}>
        <section className="app-card held">
          <div>
            <span className="app-eyebrow">Runde abgeschlossen</span>
            <h2 className="held__name">{sieger || 'Kein Sieger ermittelt'}</h2>
            <p className="hinweis" style={{ marginTop: 6 }}>
              {roundsPlayed} {roundsPlayed === 1 ? 'Runde' : 'Runden'} gespielt. Archivieren oder mit
              derselben Besetzung neu starten.
            </p>
          </div>
          <div className="held__zahl">
            <span className="held__wert">{formatScoreDisplay(ranked[0]?.score ?? 0)}</span>
            <span className="app-label">Endstand</span>
          </div>
          <div className="zeile held__aktionen">
            <button
              type="button"
              className="btn btn-outline"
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
            >
              <RotateCcw size={15} /> Neu starten
            </button>
            <button type="button" className="btn" onClick={() => onCompleteGame(session)}>
              <Check size={15} /> Abschließen
            </button>
          </div>
        </section>
        <RankingTable title="Endstand" />
      </div>
    );
  }

  const fuehrend = ranked[0];

  /* ---------- Laufendes Spiel ---------- */

  return (
    <div
      className={`active-game-shell${scoreFocus && useOnscreenKeypad ? ' has-score-keypad' : ''}`}
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sektion-abstand)' }}
    >
      {/* Held: wer führt, mit wie vielen Punkten — alles andere ordnet sich unter */}
      <section className="app-card held">
        <div>
          <span className="app-eyebrow">Führt gerade</span>
          <h2 className="held__name">{fuehrend ? fuehrend.name : 'Noch keine Punkte'}</h2>
          <div className="zeile" style={{ marginTop: 8 }}>
            <span className="app-badge app-badge--ok">Aktiv</span>
            {session.settings.targetScore != null && (
              <span className="app-badge">Ziel {session.settings.targetScore}</span>
            )}
            {maxRounds != null && (
              <span className="app-badge">
                Runde {roundsPlayed} / {maxRounds}
              </span>
            )}
            {maxRounds == null && <span className="app-badge">{roundsPlayed} Runden</span>}
          </div>
        </div>

        <div className="held__zahl">
          <span className="held__wert">{formatScoreDisplay(fuehrend?.score ?? 0)}</span>
          <span className="app-label">Punkte</span>
        </div>

        <div className="zeile held__aktionen">
          <button type="button" className="btn btn-ghost" onClick={onCancelGame}>
            Zurück
          </button>
          <button type="button" className="btn" onClick={() => handleFinalizeGame()}>
            <Check size={15} /> Spiel beenden
          </button>
        </div>
      </section>

      {roundLimitReached && (
        <section className="app-card" style={{ borderColor: 'var(--accent)' }}>
          <div className="zeile" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div className="zeile" style={{ alignItems: 'flex-start', gap: 10 }}>
              <Flag size={18} style={{ color: 'var(--accent)', flex: 'none', marginTop: 2 }} />
              <div>
                <p style={{ margin: 0, fontWeight: 600 }}>
                  Rundenlimit erreicht — {maxRounds} Runden bei {sessionPlayerCount} Spielern
                </p>
                <p className="hinweis" style={{ margin: '4px 0 0' }}>
                  Weitere Runden sind nicht vorgesehen. Beende das Spiel, um den Endstand zu speichern.
                </p>
              </div>
            </div>
            <button type="button" className="btn" onClick={() => handleFinalizeGame()}>
              Beenden
            </button>
          </div>
        </section>
      )}

      {winnerDetected && (
        <section
          className="app-card"
          style={{ borderColor: 'var(--warn)', background: 'var(--warn-soft)' }}
        >
          <div className="zeile" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div className="zeile" style={{ alignItems: 'flex-start', gap: 10 }}>
              <Award size={18} style={{ color: 'var(--warn)', flex: 'none', marginTop: 2 }} />
              <div>
                <span className="app-label" style={{ color: 'var(--warn)' }}>
                  Ziel erreicht
                </span>
                <p style={{ margin: '4px 0 0', fontWeight: 600 }}>
                  Sieg für {detectedWinnersList.map((id) => getName(id)).join(' & ')}
                </p>
              </div>
            </div>
            <div className="zeile">
              <button type="button" className="btn btn-ghost" onClick={() => setWinnerDetected(false)}>
                Weiterspielen
              </button>
              <button type="button" className="btn" onClick={() => handleFinalizeGame(detectedWinnersList)}>
                Beenden
              </button>
            </div>
          </div>
        </section>
      )}

      <div className="score-matrix-card">
        <div className="score-matrix-header">
          <div className="zeile" style={{ justifyContent: 'space-between' }}>
            <h2 className="karte-titel">Punkte eintragen</h2>
            <span className="hinweis" style={{ fontSize: 11.5 }}>
              ± setzt Minus · Tab nächstes Feld · Spalten ziehen zum Sortieren
            </span>
          </div>
        </div>

        <div className="score-matrix-scroll">
          <table className="score-matrix-table">
            <thead>
              <tr>
                <th className="score-matrix-round-col" scope="col">
                  R.
                </th>
                {activeIds.map((id, colIdx) => {
                  const members = isTeamMode ? getTeamMemberNames(id) : '';
                  return (
                    <th
                      key={id}
                      scope="col"
                      draggable={!useOnscreenKeypad}
                      onDragStart={() => handleColumnDragStart(colIdx)}
                      onDragOver={(e) => handleColumnDragOver(e, colIdx)}
                      onDrop={() => handleColumnDrop(colIdx)}
                      onDragEnd={handleColumnDragEnd}
                      className={`score-matrix-player-col${!useOnscreenKeypad ? ' score-matrix-th-drag' : ''}${
                        dragColIndex === colIdx ? ' score-matrix-th-dragging' : ''
                      }${
                        dropColIndex === colIdx && dragColIndex !== colIdx
                          ? ' score-matrix-th-drop-target'
                          : ''
                      }`}
                      title={useOnscreenKeypad ? undefined : 'Spalte ziehen zum Verschieben'}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
                          {!useOnscreenKeypad && (
                            <GripVertical size={14} style={{ color: 'var(--muted)', flex: 'none' }} />
                          )}
                          {isTeamMode ? (
                            <input
                              type="text"
                              value={getName(id)}
                              onChange={(e) => renameTeam(id, e.target.value)}
                              onBlur={(e) => {
                                const trimmed = e.target.value.trim();
                                if (!trimmed) renameTeam(id, `Team ${colIdx + 1}`);
                                else if (trimmed !== e.target.value) renameTeam(id, trimmed);
                              }}
                              onClick={(e) => e.stopPropagation()}
                              onMouseDown={(e) => e.stopPropagation()}
                              draggable={false}
                              className="score-matrix-player-name"
                              style={{
                                background: 'transparent',
                                border: '1px solid transparent',
                                borderRadius: 'var(--radius-sm)',
                                width: '100%',
                                minWidth: 0,
                                textAlign: 'center',
                                padding: '2px 4px',
                                textTransform: 'none',
                                letterSpacing: 0,
                              }}
                              aria-label="Teamname bearbeiten"
                            />
                          ) : (
                            <span className="score-matrix-player-name">{getName(id)}</span>
                          )}
                        </div>
                        {members && (
                          <span
                            style={{
                              fontSize: 10.5,
                              color: 'var(--muted)',
                              textTransform: 'none',
                              letterSpacing: 0,
                              fontWeight: 400,
                              maxWidth: 150,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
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
                  <td className="score-matrix-round-col">
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                      <span className="zahl" style={{ fontSize: 12, fontWeight: 700 }}>
                        {round.roundNumber}
                      </span>
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => handleDeleteRound(rIndex)}
                        title="Runde löschen"
                        aria-label={`Runde ${round.roundNumber} löschen`}
                        className="app-iconbtn"
                        style={{ width: 22, height: 22, border: 0, background: 'transparent' }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </td>
                  {activeIds.map((id, colIdx) => {
                    const cellDisplay = getCommittedCellDisplay(rIndex, id, round.scores[id] ?? 0);
                    return (
                      <td key={id} className="score-matrix-player-col">
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                          <div className="score-cell-row">
                            <input
                              type="text"
                              inputMode={useOnscreenKeypad ? 'none' : 'numeric'}
                              pattern="[0-9-]*"
                              enterKeyHint={colIdx < activeIds.length - 1 ? 'next' : 'done'}
                              autoComplete="off"
                              id={`round-score-${rIndex}-${id}`}
                              value={cellDisplay}
                              onChange={(e) => handleExistingScoreChange(rIndex, id, e.target.value)}
                              onFocus={(e) => {
                                setScoreFocus({ kind: 'round', rIndex, id });
                                scrollCellIntoView(e.currentTarget);
                              }}
                              onBlur={(e) => {
                                handleExistingScoreBlur(rIndex, id, e.target.value);
                                if (!useOnscreenKeypad) setScoreFocus(null);
                              }}
                              onKeyDown={(e) => handleRoundKeyDown(e, rIndex, colIdx)}
                              className="score-cell-input"
                              aria-label={`Punkte Runde ${rIndex + 1} für ${getName(id)}`}
                            />
                            {!useOnscreenKeypad && (
                              <button
                                type="button"
                                tabIndex={-1}
                                className={`score-sign-toggle${
                                  cellDisplay.startsWith('-') ? ' is-negativ' : ''
                                }`}
                                title="Vorzeichen wechseln"
                                aria-label={`Vorzeichen wechseln für ${getName(id)}`}
                                onMouseDown={(e) => e.preventDefault()}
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
                  <td className="score-matrix-round-col">
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                      <span className="zahl" style={{ fontSize: 12, fontWeight: 700 }}>
                        {session.rounds.length + 1}
                      </span>
                      <button
                        type="button"
                        onClick={handleSaveNewRound}
                        disabled={!isRoundScoresComplete(activeIds, newScores)}
                        className="btn"
                        style={{ minHeight: 26, padding: '3px 8px', fontSize: 10.5, gap: 3 }}
                        title="Runde speichern (Enter im letzten Feld)"
                      >
                        <Plus size={11} /> OK
                      </button>
                    </div>
                  </td>
                  {activeIds.map((id, colIdx) => {
                    const draftVal = parseScoreValue(newScores[id] ?? '');
                    const liveTotal = getParticipantScore(id) + draftVal;
                    return (
                      <td key={id} className="score-matrix-player-col">
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                          <div className="score-cell-row">
                            <input
                              ref={(el) => {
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
                              onChange={(e) => handleNewScoreChange(id, e.target.value)}
                              onFocus={(e) => {
                                setScoreFocus({ kind: 'new', id });
                                scrollCellIntoView(e.currentTarget);
                              }}
                              onKeyDown={(e) => handleNewRoundKeyDown(e, colIdx)}
                              onBlur={(e) => {
                                handleNewRoundBlur(colIdx, e.target.value);
                                if (!useOnscreenKeypad) setScoreFocus(null);
                              }}
                              className="score-cell-input"
                              style={{ borderColor: 'var(--accent)' }}
                              aria-label={`Punkte neue Runde für ${getName(id)}`}
                            />
                            {!useOnscreenKeypad && (
                              <button
                                type="button"
                                tabIndex={-1}
                                className={`score-sign-toggle${
                                  (newScores[id] ?? '').startsWith('-') ? ' is-negativ' : ''
                                }`}
                                title="Vorzeichen wechseln"
                                aria-label={`Vorzeichen wechseln für ${getName(id)}`}
                                onMouseDown={(e) => e.preventDefault()}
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
                <td className="score-matrix-round-col" style={{ fontSize: 12 }}>
                  Σ
                </td>
                {activeIds.map((id) => (
                  <td key={id} className="score-matrix-player-col" style={{ textAlign: 'center' }}>
                    <span className="zahl" style={{ fontSize: 16, color: 'var(--accent)' }}>
                      {formatScoreDisplay(getLiveParticipantScore(id))}
                    </span>
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>

        {session.rounds.length === 0 && (
          <p className="hinweis" style={{ margin: 0, padding: '12px 14px', borderTop: '1px solid var(--line)' }}>
            Punkte für Runde 1 eintragen — die Summen rechnen live mit. Ist eine Zeile voll, speichert
            Tab oder Enter die Runde und die nächste Zeile erscheint.
          </p>
        )}
      </div>

      <RankingTable title="Aktuelle Rangliste" />

      <p className="hinweis zeile" style={{ gap: 6 }}>
        <HelpCircle size={14} style={{ flex: 'none' }} />
        {useOnscreenKeypad
          ? 'Minus über − im Zahlenpad. Zwischensummen rechnen live mit.'
          : 'Minus über ± oder die Minustaste. Zwischensummen rechnen live mit.'}
        {isTeamMode && ' Teamnamen im Kopf antippen zum Umbenennen.'}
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
