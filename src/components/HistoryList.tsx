import React, { useState, useMemo } from 'react';
import { GameSession, StoredPlayer } from '../types';
import { Calendar, Gamepad2, Users, Search, ChevronDown, ChevronUp, Trash2, Award, Filter, RefreshCw, X, Play, Hash } from 'lucide-react';
import { formatScoreDisplay } from '../lib/scoreFormat';

interface HistoryListProps {
  history: GameSession[];
  players: StoredPlayer[];
  onDeleteGame: (id: string) => void;
}

export default function HistoryList({ history, players, onDeleteGame }: HistoryListProps) {
  // Filter States
  const [filterGameType, setFilterGameType] = useState<string>('all');
  const [filterPlayerId, setFilterPlayerId] = useState<string>('all');
  const [filterStartDate, setFilterStartDate] = useState<string>('');
  const [filterEndDate, setFilterEndDate] = useState<string>('');

  // Floating Detail Model popup state
  const [selectedDetailGameId, setSelectedDetailGameId] = useState<string | null>(null);

  // Find unique game presets or names in history
  const uniqueGameNames = Array.from(new Set(history.map((h) => h.settings.name || 'Generisch')));

  // Filter Logic
  const filteredHistory = history.filter((game) => {
    // 1. Filter by Game Type Custom Name
    if (filterGameType !== 'all') {
      const gName = game.settings.name || 'Generisch';
      if (gName !== filterGameType) return false;
    }

    // 2. Filter by player participation
    if (filterPlayerId !== 'all') {
      const isPlayerInGame = game.players.some((p) => p.id === filterPlayerId) ||
        game.teams.some((team) => team.playerIds.includes(filterPlayerId));
      if (!isPlayerInGame) return false;
    }

    // 3. Filter by Starting Date
    if (filterStartDate) {
      const gameDate = new Date(game.startedAt);
      const startDate = new Date(filterStartDate);
      // set hours to 0 to compare days
      startDate.setHours(0,0,0,0);
      if (gameDate < startDate) return false;
    }

    // 4. Filter by Ending Date
    if (filterEndDate) {
      const gameDate = new Date(game.startedAt);
      const endDate = new Date(filterEndDate);
      endDate.setHours(23, 59, 59, 999);
      if (gameDate > endDate) return false;
    }

    return true;
  });

  const resetFilters = () => {
    setFilterGameType('all');
    setFilterPlayerId('all');
    setFilterStartDate('');
    setFilterEndDate('');
  };

  // Helper: return participant list in score order
  const getSortedParticipants = (game: GameSession) => {
    const isTeamMode = game.settings.gameMode === 'teams';
    const activeIds = isTeamMode ? game.teams.map((t) => t.id) : game.players.map((p) => p.id);

    const scoresList = activeIds.map((id) => {
      const name = isTeamMode
        ? game.teams.find((t) => t.id === id)?.name || ''
        : game.players.find((p) => p.id === id)?.name || '';

      const members = isTeamMode
        ? (game.teams.find((t) => t.id === id)?.playerIds || [])
            .map((pid) => game.players.find((p) => p.id === pid)?.name)
            .filter((n): n is string => Boolean(n))
            .join(', ')
        : '';

      const score = game.rounds.reduce((sum, round) => sum + (round.scores[id] || 0), 0);

      return { id, name, members, score };
    });

    if (game.settings.winCondition === 'lowest_wins') {
      return scoresList.sort((a, b) => a.score - b.score);
    }
    return scoresList.sort((a, b) => b.score - a.score);
  };

  const detailGameObj = useMemo(() => {
    return history.find((g) => g.id === selectedDetailGameId);
  }, [history, selectedDetailGameId]);

  const sortedDetailParticipants = useMemo(() => {
    if (!detailGameObj) return [];
    return getSortedParticipants(detailGameObj);
  }, [detailGameObj]);

  return (
    <div className="space-y-6 pb-24">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-sans font-medium text-slate-950 dark:text-slate-50 tracking-tight">
          Historie &amp; vergangene Spiele
        </h2>
        <p className="text-sm font-sans text-slate-505">
          Sämtliche Spielergebnisse im Verlauf. Klicke auf ein Spiel, um die genauen Runden-Eintragungen als Popup aufzurufen.
        </p>
      </div>

      {/* FILTER CONTROLS */}
      <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/60 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-200/40 dark:border-slate-800/40">
          <span className="text-xs font-mono font-medium text-slate-500 uppercase tracking-wider flex items-center gap-1.5 flex-wrap">
            <Filter className="w-3.5 h-3.5 text-indigo-550" />
            Suchfilter
          </span>
          <button
            id="reset-filters-btn"
            type="button"
            onClick={resetFilters}
            className="text-xs text-slate-505 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-1 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            Filter zurücksetzen
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          {/* Game preset filter */}
          <div className="space-y-1">
            <label className="text-[10px] font-mono uppercase text-slate-400">Spielart</label>
            <select
              id="filter-game-type"
              value={filterGameType}
              onChange={(e) => setFilterGameType(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-805 rounded-lg text-xs"
            >
              <option value="all">Alle Spiele ({uniqueGameNames.length})</option>
              {uniqueGameNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          {/* Player filter */}
          <div className="space-y-1">
            <label className="text-[10px] font-mono uppercase text-slate-400">Spieler</label>
            <select
              id="filter-player"
              value={filterPlayerId}
              onChange={(e) => setFilterPlayerId(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-805 rounded-lg text-xs"
            >
              <option value="all">Alle Spieler ({players.length})</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Date from */}
          <div className="space-y-1">
            <label className="text-[10px] font-mono uppercase text-slate-400">Datum ab</label>
            <input
              type="date"
              id="filter-start-date"
              value={filterStartDate}
              onChange={(e) => setFilterStartDate(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-805 rounded-lg text-xs"
            />
          </div>

          {/* Date until */}
          <div className="space-y-1">
            <label className="text-[10px] font-mono uppercase text-slate-400">Datum bis</label>
            <input
              type="date"
              id="filter-end-date"
              value={filterEndDate}
              onChange={(e) => setFilterEndDate(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-805 rounded-lg text-xs"
            />
          </div>
        </div>
      </div>

      {/* FILTERED RESULTS */}
      <div className="space-y-3">
        <h3 className="text-xs font-mono font-medium text-slate-400 dark:text-slate-505 uppercase tracking-wider">
          Ergebnisse ({filteredHistory.length})
        </h3>

        {filteredHistory.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-950">
            <p className="text-sm text-slate-400">Keine passenden Einträge in der Historie gefunden.</p>
          </div>
        ) : (
          <div className="space-y-3.5" id="history-sessions-list">
            {filteredHistory.map((game) => {
              const results = getSortedParticipants(game);
              const gameDate = new Date(game.completedAt || game.startedAt).toLocaleDateString('de-DE', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div
                  key={game.id}
                  onClick={() => setSelectedDetailGameId(game.id)}
                  className="p-5 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl hover:border-indigo-400/80 dark:hover:border-indigo-500/80 cursor-pointer shadow-sm hover:shadow-md transition-all duration-200 space-y-4 group"
                >
                  <div className="flex justify-between items-start gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 text-[9px] font-mono uppercase bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-slate-600 dark:text-slate-400">
                          {game.settings.name || 'Generisches Spiel'}
                        </span>
                        <span className="text-[10px] font-mono text-slate-404 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-350" />
                          {gameDate}
                        </span>
                      </div>
                      <h4 className="font-sans font-bold text-slate-900 dark:text-slate-50 text-base mt-2 tracking-tight group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                        {game.gameName}
                      </h4>
                    </div>

                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedDetailGameId(game.id);
                        }}
                        className="px-2.5 py-1 text-[11px] text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/20 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-colors rounded-lg font-semibold cursor-pointer border border-indigo-100 dark:border-indigo-905"
                      >
                        Rundendetails ({game.rounds.length})
                      </button>
                      <button
                        id={`delete-game-btn-${game.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm('Dieses Spiel wirklich unwiderruflich aus der Historie löschen?')) {
                            onDeleteGame(game.id);
                          }
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-550 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/25 transition-colors cursor-pointer"
                        title="Eintrag entfernen"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Players stacked list vertically, sorted by score, winner highlighted at the top */}
                  <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-850">
                    {results.map((p, idx) => {
                      const isWinner = game.winnerIds.includes(p.id);
                      return (
                        <div
                          key={p.id}
                          className={`flex justify-between items-center py-2 px-3.5 rounded-xl text-xs transition-colors ${
                            isWinner
                              ? 'bg-amber-500/10 border border-amber-500/25 text-amber-900 dark:text-amber-200 font-bold'
                              : 'bg-slate-50/50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-850/80 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {isWinner ? (
                              <Award className="w-3.5 h-3.5 text-amber-500 fill-amber-500/20 shrink-0" />
                            ) : (
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 block ml-1 mr-1 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <span className="truncate max-w-[180px] sm:max-w-xs block">{p.name}</span>
                              {p.members && (
                                <span className="block text-[10px] font-normal text-slate-500 dark:text-slate-400 truncate max-w-[180px] sm:max-w-xs">
                                  {p.members}
                                </span>
                              )}
                            </div>
                          </div>
                          <span className="font-mono font-bold text-slate-800 dark:text-white shrink-0">
                            {p.score} Pkt.
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Floating game matrix details popup modal dialog */}
      {selectedDetailGameId && detailGameObj && (
        <div
          id="history-detail-modal"
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setSelectedDetailGameId(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
              {/* Header */}
              <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-950/60">
                <div className="flex items-center gap-2 w-full min-w-0">
                  <div className="p-2 bg-indigo-50 dark:bg-indigo-950/40 rounded-xl text-indigo-500 border border-indigo-100 dark:border-indigo-900 shrink-0">
                    <Gamepad2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-sans font-bold text-slate-900 dark:text-slate-50 tracking-tight block truncate">
                      {detailGameObj.gameName}
                    </h3>
                    <p className="text-[10px] font-mono text-slate-404 mt-0.5">
                      {detailGameObj.settings.name || 'Spielrunde'} &bull; Beendet am {new Date(detailGameObj.completedAt || detailGameObj.startedAt).toLocaleString('de-DE')}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedDetailGameId(null)}
                  className="p-1.5 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Points Table */}
              <div className="p-6 overflow-y-auto space-y-6 flex-1">
                {/* Score results summaries */}
                <div className="space-y-2">
                  <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest block font-bold">Endplatzierungen:</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {sortedDetailParticipants.map((p, idx) => {
                      const isWinner = detailGameObj.winnerIds.includes(p.id);
                      return (
                        <div
                          key={p.id}
                          className={`flex items-center justify-between p-3 rounded-lg border text-xs ${
                            isWinner
                              ? 'bg-amber-500/10 border-amber-400/40 font-bold text-slate-900 dark:text-amber-200'
                              : 'bg-slate-50/40 dark:bg-slate-950/40 border-slate-150 dark:border-slate-850 text-slate-650 dark:text-slate-350'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-[10px] text-slate-450 shrink-0">#{idx + 1}</span>
                            {isWinner && <Award className="w-3.5 h-3.5 text-amber-550 fill-amber-500/10 shrink-0" />}
                            <div className="min-w-0">
                              <span className="truncate max-w-[140px] block">{p.name}</span>
                              {p.members && (
                                <span className="block text-[10px] font-normal text-slate-500 dark:text-slate-400 truncate max-w-[160px]">
                                  {p.members}
                                </span>
                              )}
                            </div>
                          </div>
                          <span className="font-mono text-xs font-bold shrink-0">{p.score} Pkt.</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Grid Round metrics table */}
                <div className="space-y-2">
                  <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest block font-bold">Rundenübersicht:</span>
                  <div className="border border-slate-150 dark:border-slate-850 rounded-xl overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-slate-50 dark:bg-slate-950 font-mono text-[9px] uppercase text-slate-400 dark:text-slate-500 border-b border-slate-150 dark:border-slate-850 sticky top-0">
                          <tr>
                            <th className="py-2.5 px-3.5 font-bold w-16 text-center">Runde</th>
                            {sortedDetailParticipants.map((p) => (
                              <th key={p.id} className="py-2.5 px-3.5 font-bold">
                                <span className="block">{p.name}</span>
                                {p.members && (
                                  <span className="block normal-case font-normal text-[9px] text-slate-400 mt-0.5">
                                    {p.members}
                                  </span>
                                )}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-850 text-slate-705 dark:text-slate-300">
                          {detailGameObj.rounds.length === 0 ? (
                            <tr>
                              <td colSpan={sortedDetailParticipants.length + 1} className="p-4 text-center italic text-slate-400">
                                Keine Rundenpunkte aufgezeichnet.
                              </td>
                            </tr>
                          ) : (
                            detailGameObj.rounds.map((round) => (
                              <tr key={round.roundNumber} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/10">
                                <td className="py-2.5 px-3.5 text-center font-mono font-bold text-slate-400">
                                  R. {round.roundNumber}
                                </td>
                                {sortedDetailParticipants.map((p) => {
                                  const score = round.scores[p.id] || 0;
                                  return (
                                    <td key={p.id} className="py-2.5 px-3.5 font-mono font-semibold">
                                      <span className={score >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500 dark:text-rose-400'}>
                                        {formatScoreDisplay(score)}
                                      </span>
                                    </td>
                                  );
                                })}
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 bg-slate-50 dark:bg-slate-950/80 border-t border-slate-100 dark:border-slate-850 flex justify-end">
                <button
                  onClick={() => setSelectedDetailGameId(null)}
                  className="px-4 py-2 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg hover:bg-slate-300/40 dark:hover:bg-slate-700/85 cursor-pointer transition-colors"
                >
                  Schließen
                </button>
              </div>
            </div>
          </div>
        )}
    </div>
  );
}
