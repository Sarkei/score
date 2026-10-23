import React, { useState, useMemo } from 'react';
import { StoredPlayer, GameSession, PlayerGroup } from '../types';
import { UserPlus, Trash2, Calendar, Gamepad2, Award, ChevronUp, ChevronDown, Users, Check, X, ShieldAlert, Pencil, Trophy } from 'lucide-react';

interface PlayerManagerProps {
  players: StoredPlayer[];
  history: GameSession[];
  groups: PlayerGroup[];
  onAddPlayer: (name: string) => void;
  onDeletePlayer: (id: string) => void;
  onAddGroup: (name: string, playerIds: string[]) => void;
  onUpdateGroup: (id: string, name: string, playerIds: string[]) => void;
  onDeleteGroup: (id: string) => void;
}

type SortField = 'name' | 'gamesPlayed' | 'wins' | 'winRate';
type SortOrder = 'asc' | 'desc';

export default function PlayerManager({
  players,
  history,
  groups,
  onAddPlayer,
  onDeletePlayer,
  onAddGroup,
  onUpdateGroup,
  onDeleteGroup,
}: PlayerManagerProps) {
  // New player states
  const [newPlayerName, setNewPlayerName] = useState('');
  const [playerError, setPlayerError] = useState('');

  // New group states
  const [newGroupName, setNewGroupName] = useState('');
  const [selectedGroupPlayerIds, setSelectedGroupPlayerIds] = useState<string[]>([]);
  const [groupError, setGroupError] = useState('');
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);

  // Player Detail Modal state
  const [selectedPlayerDetailId, setSelectedPlayerDetailId] = useState<string | null>(null);

  // Sorting state
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  // Search filter
  const [searchQuery, setSearchQuery] = useState('');

  // Calculate statistics per player
  const getPlayerStats = (playerId: string) => {
    let gamesPlayed = 0;
    let wins = 0;

    history.forEach((game) => {
      // Only completed games count toward lifetime statistics
      if (game.status !== 'completed') return;

      // Check if player participated (either individually or as part of a team)
      const participated =
        game.players.some((p) => p.id === playerId) ||
        game.teams.some((t) => t.playerIds.includes(playerId));

      if (participated) {
        gamesPlayed++;
        // Check if won
        const isWinner =
          game.winnerIds.includes(playerId) ||
          game.teams.some((t) => t.playerIds.includes(playerId) && game.winnerIds.includes(t.id));
        if (isWinner) {
          wins++;
        }
      }
    });

    const winRate = gamesPlayed > 0 ? Math.round((wins / gamesPlayed) * 100) : 0;
    return { gamesPlayed, wins, winRate };
  };

  // Compile full list of players with active stats
  const playersWithStats = useMemo(() => {
    return players.map((p) => {
      const stats = getPlayerStats(p.id);
      return {
        ...p,
        ...stats,
      };
    });
  }, [players, history]);

  const detailPlayer = useMemo(() => {
    return players.find((p) => p.id === selectedPlayerDetailId);
  }, [players, selectedPlayerDetailId]);

  const playerModalContent = useMemo(() => {
    if (!selectedPlayerDetailId || !detailPlayer) return null;

    const completedParticipated = history.filter((game) => {
      if (game.status !== 'completed') return false;
      return (
        game.players.some((p) => p.id === selectedPlayerDetailId) ||
        game.teams.some((t) => t.playerIds.includes(selectedPlayerDetailId))
      );
    });

    const totalGamesCount = completedParticipated.length;
    let winsCount = 0;

    const gamesStats: { [name: string]: { played: number; won: number } } = {};

    const playerHistoryList = completedParticipated.map((game) => {
      const isIndividual = game.players.some((p) => p.id === selectedPlayerDetailId);
      let won = false;
      let score = 0;

      if (isIndividual) {
        won = game.winnerIds.includes(selectedPlayerDetailId);
        score = game.rounds.reduce((sum, r) => sum + (r.scores[selectedPlayerDetailId] || 0), 0);
      } else {
        const team = game.teams.find((t) => t.playerIds.includes(selectedPlayerDetailId));
        if (team) {
          won = game.winnerIds.includes(team.id);
          score = game.rounds.reduce((sum, r) => sum + (r.scores[team.id] || 0), 0);
        }
      }

      if (won) winsCount++;

      const key = game.settings.name || game.gameName || 'Unbekannt';
      if (!gamesStats[key]) {
        gamesStats[key] = { played: 0, won: 0 };
      }
      gamesStats[key].played++;
      if (won) {
        gamesStats[key].won++;
      }

      return {
        id: game.id,
        date: game.startedAt,
        gameName: key,
        gameMode: game.settings.gameMode,
        won,
        score,
      };
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const overallWinrate = totalGamesCount > 0 ? Math.round((winsCount / totalGamesCount) * 100) : 0;

    const gameTypesPerformance = Object.entries(gamesStats).map(([name, stat]) => {
      const rate = stat.played > 0 ? Math.round((stat.won / stat.played) * 100) : 0;
      return {
        name,
        played: stat.played,
        won: stat.won,
        winRate: rate,
      };
    }).sort((a, b) => b.winRate - a.winRate || b.played - a.played);

    return {
      totalGamesCount,
      winsCount,
      overallWinrate,
      gameTypesPerformance,
      playerHistoryList,
    };
  }, [selectedPlayerDetailId, detailPlayer, history]);

  // Handle Sort Change
  const requestSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc'); // default to descending for numbers, or ascending for names handled below
    }
  };

  // Apply sorting and filtering
  const processedPlayers = useMemo(() => {
    let list = [...playersWithStats];

    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(q));
    }

    // Sort
    list.sort((a, b) => {
      let valA: any = a[sortField];
      let valB: any = b[sortField];

      if (sortField === 'name') {
        valA = valA.toLowerCase();
        valB = valB.toLowerCase();
      }

      if (valA < valB) {
        return sortOrder === 'asc' ? -1 : 1;
      }
      if (valA > valB) {
        return sortOrder === 'asc' ? 1 : -1;
      }
      return 0;
    });

    return list;
  }, [playersWithStats, sortField, sortOrder, searchQuery]);

  const handlePlayerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPlayerError('');

    const trimmed = newPlayerName.trim();
    if (!trimmed) return;

    if (players.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())) {
      setPlayerError('Ein Spieler mit diesem Namen existiert bereits.');
      return;
    }

    onAddPlayer(trimmed);
    setNewPlayerName('');
  };

  const handleGroupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setGroupError('');

    const trimmed = newGroupName.trim();
    if (!trimmed) {
      setGroupError('Bitte einen Gruppennamen eingeben.');
      return;
    }

    const isDuplicate = groups.some(
      (g) => g.id !== editingGroupId && g.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (isDuplicate) {
      setGroupError('Eine Gruppe mit diesem Namen existiert bereits.');
      return;
    }

    if (selectedGroupPlayerIds.length === 0) {
      setGroupError('Bitte wähle mindestens einen Spieler für diese Gruppe aus.');
      return;
    }

    if (editingGroupId) {
      onUpdateGroup(editingGroupId, trimmed, selectedGroupPlayerIds);
    } else {
      onAddGroup(trimmed, selectedGroupPlayerIds);
    }
    setNewGroupName('');
    setSelectedGroupPlayerIds([]);
    setIsCreatingGroup(false);
    setEditingGroupId(null);
  };

  const togglePlayerInGroupSelection = (playerId: string) => {
    if (selectedGroupPlayerIds.includes(playerId)) {
      setSelectedGroupPlayerIds(selectedGroupPlayerIds.filter((id) => id !== playerId));
    } else {
      setSelectedGroupPlayerIds([...selectedGroupPlayerIds, playerId]);
    }
  };

  const getSortIcon = (field: SortField) => {
    if (sortField !== field) return null;
    return sortOrder === 'asc' ? <ChevronUp className="w-4 h-4 inline-block ml-1" /> : <ChevronDown className="w-4 h-4 inline-block ml-1" />;
  };

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-sans font-semibold text-slate-900 dark:text-slate-50 tracking-tight">
          Spieler- & Gruppenverwaltung
        </h2>
        <p className="text-sm font-sans text-slate-500">
          Erstelle Spieler, verwalte All-Zeit-Statistiken in einer Tabelle und bündele Spieler in Gruppen für schnelles Zusammenstellen einer Spielrunde.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Side: Create Player and Create Player Group */}
        <div className="space-y-6 lg:col-span-1">
          {/* Create Player Panel */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-sans font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <span className="p-1.5 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-500 rounded-lg">
                <UserPlus className="w-4 h-4" />
              </span>
              Spieler erstellen
            </h3>
            <form onSubmit={handlePlayerSubmit} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] font-mono font-medium text-slate-405 dark:text-slate-500 uppercase tracking-wider block">
                  Name des Spielers
                </label>
                <input
                  type="text"
                  value={newPlayerName}
                  onChange={(e) => {
                    setNewPlayerName(e.target.value);
                    if (playerError) setPlayerError('');
                  }}
                  placeholder="z. B. Sophia, Lukas, Oma"
                  className="w-full px-3 py-2 bg-slate-50/50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              {playerError && <p className="text-xs text-rose-500 font-sans">{playerError}</p>}
              <button
                type="submit"
                className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 hover:scale-[1.01] text-white font-semibold text-xs rounded-lg transition-all shadow-sm cursor-pointer"
              >
                Hinzufügen
              </button>
            </form>
          </div>

          {/* Quick Group Builder Panel */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-sans font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <span className="p-1.5 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-500 rounded-lg">
                  <Users className="w-4 h-4" />
                </span>
                Gruppen erstellen
              </h3>
              {!isCreatingGroup && (
                <button
                  onClick={() => setIsCreatingGroup(true)}
                  className="text-xs text-indigo-500 hover:underline font-semibold cursor-pointer"
                >
                  Neue erstellen
                </button>
              )}
            </div>

            {isCreatingGroup ? (
              <form onSubmit={handleGroupSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono font-medium text-slate-405 dark:text-slate-500 uppercase tracking-wider block">
                    Name der Spielergruppe
                  </label>
                  <input
                    type="text"
                    value={newGroupName}
                    onChange={(e) => {
                      setNewGroupName(e.target.value);
                      if (groupError) setGroupError('');
                    }}
                    placeholder="z. B. Stammtisch, Familie, WG"
                    className="w-full px-3 py-2 bg-slate-50/50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono font-medium text-slate-405 dark:text-slate-500 uppercase tracking-wider block">
                    Mitglieder auswählen ({selectedGroupPlayerIds.length})
                  </label>
                  {players.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">Erstelle erst Spieler oben, um sie hier zu bündeln.</p>
                  ) : (
                    <div className="max-h-48 overflow-y-auto border border-slate-105/60 dark:border-slate-800 rounded-lg p-2.5 space-y-1.5 bg-slate-20/40 dark:bg-slate-950/50">
                      {players.map((p) => {
                        const isSelected = selectedGroupPlayerIds.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => togglePlayerInGroupSelection(p.id)}
                            className={`w-full flex items-center justify-between text-left p-1.5 rounded transition-all text-xs ${
                              isSelected
                                ? 'bg-indigo-50/60 dark:bg-indigo-950/20 text-indigo-700 dark:text-indigo-400 font-medium'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-900 text-slate-700 dark:text-slate-350'
                            }`}
                          >
                            <span>{p.name}</span>
                            <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-all ${
                              isSelected ? 'bg-indigo-500 border-indigo-500 text-white' : 'border-slate-300 dark:border-slate-700'
                            }`}>
                              {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {groupError && <p className="text-xs text-rose-500">{groupError}</p>}

                <div className="flex gap-2 pt-1">
                  <button
                    type="submit"
                    className="flex-1 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    {editingGroupId ? 'Gruppe aktualisieren' : 'Gruppe speichern'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreatingGroup(false);
                      setNewGroupName('');
                      setSelectedGroupPlayerIds([]);
                      setGroupError('');
                      setEditingGroupId(null);
                    }}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    Abbrechen
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-2">
                {groups.length === 0 ? (
                  <div className="text-center p-4 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/10">
                    <p className="text-xs text-slate-400 leading-normal">
                      Bündele oft zusammen spielende Freunde in Gruppen um sie mit 1 Klick einzuladen.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-900 max-h-72 overflow-y-auto pr-1">
                    {groups.map((group) => (
                      <div key={group.id} className="py-2.5 flex items-start justify-between gap-2 group">
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate leading-tight">
                            {group.name}
                          </h4>
                          <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate mt-1">
                            {group.playerIds.map(id => players.find(p => p.id === id)?.name || 'Gelöscht').join(', ')}
                          </p>
                        </div>
                        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingGroupId(group.id);
                              setNewGroupName(group.name);
                              setSelectedGroupPlayerIds(group.playerIds);
                              setIsCreatingGroup(true);
                              setGroupError('');
                            }}
                            className="p-1 text-slate-400 hover:text-indigo-500 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/25 rounded cursor-pointer"
                            title="Gruppe bearbeiten"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteGroup(group.id)}
                            className="p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-50/50 dark:hover:bg-rose-950/25 rounded cursor-pointer"
                            title="Gruppe löschen"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Players List Table */}
        <div className="space-y-4 lg:col-span-2">
          {/* Header & Filter Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm">
            <h3 className="text-xs font-mono font-medium text-slate-400 dark:text-slate-500 uppercase tracking-widest block">
              Registrierte Spieler ({players.length})
            </h3>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Spieler suchen..."
              className="px-3 py-1.5 bg-slate-50/60 dark:bg-slate-950 border border-slate-250 dark:border-slate-850 rounded-lg text-xs font-sans text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 w-full sm:w-48"
            />
          </div>

          {processedPlayers.length === 0 ? (
            <div className="text-center py-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm">
              <Users className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-755 mb-2.5" />
              <p className="text-sm font-sans text-slate-400">Keine passenden Spieler gefunden.</p>
              {players.length === 0 && (
                <p className="text-xs text-slate-400 mt-1">Erstelle einen neuen Spieler auf dem linken Formular.</p>
              )}
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse" id="players-stats-table">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800/80 text-[10px] font-mono text-slate-400 dark:text-slate-500 uppercase tracking-wider select-none">
                      <th
                        onClick={() => requestSort('name')}
                        className="py-3.5 px-4 font-semibold hover:bg-slate-100 dark:hover:bg-slate-900/50 cursor-pointer transition-colors"
                      >
                        Spielername {getSortIcon('name')}
                      </th>
                      <th className="py-3.5 px-4 font-semibold hidden md:table-cell">
                        Erstellt am
                      </th>
                      <th
                        onClick={() => requestSort('gamesPlayed')}
                        className="py-3.5 px-4 font-semibold text-center hover:bg-slate-100 dark:hover:bg-slate-900/50 cursor-pointer transition-colors"
                      >
                        Spiele {getSortIcon('gamesPlayed')}
                      </th>
                      <th
                        onClick={() => requestSort('wins')}
                        className="py-3.5 px-4 font-semibold text-center hover:bg-slate-100 dark:hover:bg-slate-900/50 cursor-pointer transition-colors"
                      >
                        Siege {getSortIcon('wins')}
                      </th>
                      <th
                        onClick={() => requestSort('winRate')}
                        className="py-3.5 px-4 font-semibold text-center hover:bg-slate-100 dark:hover:bg-slate-900/50 cursor-pointer transition-colors text-indigo-650 dark:text-indigo-400"
                      >
                        Winrate {getSortIcon('winRate')}
                      </th>
                      <th className="py-3.5 px-4 font-semibold text-right">
                        Aktionen
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-150 dark:divide-slate-850 text-xs font-sans text-slate-700 dark:text-slate-300">
                    {processedPlayers.map((player) => (
                      <tr
                        key={player.id}
                        className="hover:bg-slate-50/40 dark:hover:bg-slate-900/35 transition-colors group"
                      >
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedPlayerDetailId(player.id)}
                            className="text-left font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 hover:underline cursor-pointer focus:outline-none"
                          >
                            {player.name}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-slate-400 dark:text-slate-550 whitespace-nowrap hidden md:table-cell">
                          {new Date(player.createdAt).toLocaleDateString('de-DE')}
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-medium text-slate-850 dark:text-slate-200">
                          {player.gamesPlayed}
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-medium text-emerald-600 dark:text-emerald-400">
                          {player.wins}
                        </td>
                        <td className="py-3 px-4 text-center font-semibold text-indigo-600 dark:text-indigo-400 font-mono">
                          {player.winRate}%
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            id={`delete-player-btn-${player.id}`}
                            onClick={() => onDeletePlayer(player.id)}
                            className="p-1 px-2.5 hover:bg-rose-55 dark:hover:bg-rose-950/20 text-slate-400 hover:text-rose-500 rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer"
                            title="Spieler löschen"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span className="text-[10px] uppercase font-semibold tracking-wider font-mono hidden sm:inline-block">Löschen</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="p-3 bg-slate-50/50 dark:bg-slate-950/30 border-t border-slate-155 dark:border-slate-850 text-[10px] font-mono text-slate-400 flex justify-between">
                <span>* Klicke Spaltenüberschriften um Statistiken zu sortieren</span>
                <span>Insgesamt {players.length} Spieler</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Player Detail Modal Popup */}
      {selectedPlayerDetailId && detailPlayer && playerModalContent && (
        <div
          id="player-detail-modal"
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setSelectedPlayerDetailId(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
              {/* Header */}
              <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-950/60">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center text-indigo-500 font-sans font-bold text-lg border border-indigo-100 dark:border-indigo-900">
                    {detailPlayer.name[0]?.toUpperCase()}
                  </div>
                  <div>
                    <h3 className="text-base font-sans font-semibold text-slate-900 dark:text-slate-50 tracking-tight">
                      Spieler-Profil: {detailPlayer.name}
                    </h3>
                    <p className="text-[10px] font-mono text-slate-404 mt-0.5">
                      Mitglied seit {new Date(detailPlayer.createdAt).toLocaleDateString('de-DE')}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedPlayerDetailId(null)}
                  className="p-1.5 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 text-slate-404 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Content (Scrollable) */}
              <div className="p-6 overflow-y-auto space-y-6 flex-1">
                {/* Overall winrate & numbers */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Winrate panel */}
                  <div className="bg-slate-50/50 dark:bg-slate-950/40 border border-slate-150 dark:border-slate-850 rounded-xl p-4 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-2">Gesamte Winrate</span>
                    <div className="relative flex items-center justify-center">
                      <svg className="w-20 h-20 transform -rotate-90">
                        <circle cx="40" cy="40" r="34" strokeWidth="6" stroke="transparent" className="text-slate-100 dark:text-slate-800" fill="transparent" />
                        <circle cx="40" cy="40" r="34" strokeWidth="6" stroke="currentColor" strokeDasharray={`${2 * Math.PI * 34}`} strokeDashoffset={`${2 * Math.PI * 34 * (1 - playerModalContent.overallWinrate / 100)}`} className="text-indigo-600 dark:text-indigo-500" fill="transparent" strokeLinecap="round" />
                      </svg>
                      <span className="absolute text-base font-bold font-mono text-slate-900 dark:text-slate-50">
                        {playerModalContent.overallWinrate}%
                      </span>
                    </div>
                  </div>

                  {/* Core Numeric Metrics */}
                  <div className="sm:col-span-2 grid grid-cols-2 gap-3 h-full">
                    <div className="bg-slate-50/50 dark:bg-slate-950/40 border border-slate-150 dark:border-slate-850 rounded-xl p-4 flex flex-col justify-center">
                      <span className="text-[10px] font-mono text-slate-400 uppercase font-bold">Spiele absolviert</span>
                      <span className="text-3xl font-mono font-bold text-slate-800 dark:text-slate-100 mt-1">{playerModalContent.totalGamesCount}</span>
                    </div>
                    <div className="bg-slate-50/50 dark:bg-slate-950/40 border border-slate-150 dark:border-slate-850 rounded-xl p-4 flex flex-col justify-center">
                      <span className="text-[10px] font-mono text-slate-400 uppercase font-bold">Spiele gewonnen</span>
                      <span className="text-3xl font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-1">{playerModalContent.winsCount}</span>
                    </div>
                  </div>
                </div>

                {/* Performance by game types */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-mono font-bold text-slate-400 dark:text-slate-505 uppercase tracking-wider flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-indigo-500" />
                    Erfolge nach Spieltyp (Höchste Winrate zuerst)
                  </h4>
                  {playerModalContent.gameTypesPerformance.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">Noch keine Spiele abgeschlossen.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {playerModalContent.gameTypesPerformance.map((gameType) => (
                        <div key={gameType.name} className="p-3 bg-white dark:bg-slate-950 border border-slate-150 dark:border-slate-850 rounded-xl flex items-center justify-between">
                          <div className="min-w-0">
                            <span className="font-semibold text-xs text-slate-800 dark:text-slate-200 block truncate">{gameType.name}</span>
                            <span className="text-[10px] text-slate-400 mt-0.5 block font-mono">
                              {gameType.won} von {gameType.played} gewonnen
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="font-mono font-bold text-xs text-indigo-650 dark:text-indigo-400 block">{gameType.winRate}%</span>
                            <span className="text-[8px] text-slate-400 font-mono uppercase tracking-widest block mt-0.5">Winrate</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Game History List desc */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-mono font-bold text-slate-400 dark:text-slate-505 uppercase tracking-wider flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-teal-500" />
                    Spiel-Historie (Absteigend nach Datum)
                  </h4>
                  {playerModalContent.playerHistoryList.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">Noch keine Spiele in der Historie.</p>
                  ) : (
                    <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
                      <div className="max-h-60 overflow-y-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="bg-slate-50 dark:bg-slate-950 font-mono text-[9px] uppercase text-slate-400 dark:text-slate-500 border-b border-slate-150 dark:border-slate-850 sticky top-0">
                            <tr>
                              <th className="py-2.5 px-4 font-semibold">Datum</th>
                              <th className="py-2.5 px-4 font-semibold">Spielname</th>
                              <th className="py-2.5 px-4 font-semibold">Modus</th>
                              <th className="py-2.5 px-4 font-semibold text-center">Score</th>
                              <th className="py-2.5 px-4 font-semibold text-right">Ergebnis</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-850 font-sans text-slate-700 dark:text-slate-300">
                            {playerModalContent.playerHistoryList.map((histItem) => (
                              <tr key={histItem.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/10">
                                <td className="py-2.5 px-4 text-slate-405 whitespace-nowrap">
                                  {new Date(histItem.date).toLocaleDateString('de-DE')}
                                </td>
                                <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                  {histItem.gameName}
                                </td>
                                <td className="py-2.5 px-4 text-slate-400 dark:text-slate-500 text-[11px]">
                                  {histItem.gameMode === 'teams' ? 'Teambasiert' : 'Einzel'}
                                </td>
                                <td className="py-2.5 px-4 text-center font-mono font-bold text-slate-800 dark:text-slate-200">
                                  {histItem.score > 0 ? `+${histItem.score}` : histItem.score}
                                </td>
                                <td className="py-2.5 px-4 text-right">
                                  <span className={`inline-block px-2 py-0.5 rounded text-[10px] uppercase font-mono font-bold ${
                                    histItem.won
                                      ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400'
                                      : 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400'
                                  }`}>
                                    {histItem.won ? 'Win' : 'Loss'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 bg-slate-50 dark:bg-slate-950/80 border-t border-slate-100 dark:border-slate-850 flex justify-end">
                <button
                  onClick={() => setSelectedPlayerDetailId(null)}
                  className="px-4 py-2 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg hover:bg-slate-300/40 dark:hover:bg-slate-700/80 cursor-pointer transition-colors"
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
