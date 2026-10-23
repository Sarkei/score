import React, { useState, useMemo } from 'react';
import { GameSession, StoredPlayer } from '../types';
import { Award, Gamepad2, Calendar, Trophy, Percent, ChevronUp, ChevronDown, X, BarChart3 } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';

interface StatsDashboardProps {
  history: GameSession[];
  players: StoredPlayer[];
}

export default function StatsDashboard({ history, players }: StatsDashboardProps) {
  // Aggregate Stats
  const totalGames = history.length;
  const completedGames = history.filter((g) => g.status === 'completed');

  // Calculating averages
  const avgRounds = completedGames.length > 0
    ? Math.round((completedGames.reduce((acc, curr) => acc + curr.rounds.length, 0) / completedGames.length) * 10) / 10
    : 0;

  // Player Performance aggregates
  const playerPerformance = useMemo(() => {
    return players.map((player) => {
      let appearances = 0;
      let wins = 0;
      let totalScoreSum = 0;

      completedGames.forEach((game) => {
        // Check if player participated individually or in team
        const isInTeam = game.teams.some((team) => team.playerIds.includes(player.id));
        const isIndividual = game.players.some((p) => p.id === player.id);

        if (isIndividual) {
          appearances++;
          const won = game.winnerIds.includes(player.id);
          if (won) wins++;
          totalScoreSum += game.rounds.reduce((sum, r) => sum + (r.scores[player.id] || 0), 0);
        } else if (isInTeam) {
          appearances++;
          const tId = game.teams.find((team) => team.playerIds.includes(player.id))?.id;
          if (tId && game.winnerIds.includes(tId)) {
            wins++;
          }
          if (tId) {
            totalScoreSum += game.rounds.reduce((sum, r) => sum + (r.scores[tId] || 0), 0);
          }
        }
      });

      const winRate = appearances > 0 ? Math.round((wins / appearances) * 100) : 0;
      const avgScore = appearances > 0 ? Math.round((totalScoreSum / appearances) * 10) / 10 : 0;

      return {
        id: player.id,
        name: player.name,
        appearances,
        wins,
        winRate,
        avgScore,
      };
    });
  }, [players, completedGames]);

  // Sorting states
  const [sortField, setSortField] = useState<'name' | 'appearances' | 'wins' | 'winRate' | 'avgScore'>('winRate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [showAllGamesModal, setShowAllGamesModal] = useState(false);

  // Apply sorting to player stats
  const sortedPerformance = useMemo(() => {
    const list = [...playerPerformance];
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
  }, [playerPerformance, sortField, sortOrder]);

  // Game Type Popularity Frequency
  const gamesFrequency = useMemo(() => {
    const freq: { [name: string]: number } = {};
    completedGames.forEach((g) => {
      const key = g.settings.name || g.gameName || 'Generisch';
      freq[key] = (freq[key] || 0) + 1;
    });

    return Object.keys(freq).map((name) => ({
      name,
      Anzahl: freq[name],
    })).sort((a, b) => b.Anzahl - a.Anzahl);
  }, [completedGames]);

  const requestSort = (field: 'name' | 'appearances' | 'wins' | 'winRate' | 'avgScore') => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const getSortIcon = (field: 'name' | 'appearances' | 'wins' | 'winRate' | 'avgScore') => {
    if (sortField !== field) return null;
    return sortOrder === 'asc' ? <ChevronUp className="w-3.5 h-3.5 inline-block ml-1" /> : <ChevronDown className="w-3.5 h-3.5 inline-block ml-1" />;
  };

  const BAR_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6'];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-sans font-medium text-slate-950 dark:text-slate-50 tracking-tight">
          Ergebnis-Statistiken
        </h2>
        <p className="text-sm font-sans text-slate-505">
          Grafisch aggregierte Berichte über alle Spielrunden und Gewinne.
        </p>
      </div>

      {totalGames === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-slate-950 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
          <p className="text-sm text-slate-400">
            Noch keine Spieldaten vorhanden. Starte eine neue Runde, um die Auswertung freizuschalten!
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Detailed Player Performance Leaderboard at the top */}
          <div className="p-5 bg-white dark:bg-slate-950 border border-slate-200/85 dark:border-slate-800/85 rounded-2xl space-y-3">
            <h3 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100 dark:border-slate-800">
              <Percent className="w-4 h-4 text-teal-500" />
              Bestenliste der Spieler-Effizienzen (Lifetime)
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600 dark:text-slate-350 border-collapse">
                <thead>
                  <tr className="text-slate-400 font-mono text-[10px] uppercase border-b border-slate-100 dark:border-slate-800 select-none">
                    <th
                      onClick={() => requestSort('name')}
                      className="py-3 px-2 font-semibold hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer transition-colors"
                    >
                      Spieler {getSortIcon('name')}
                    </th>
                    <th
                      onClick={() => requestSort('appearances')}
                      className="py-3 px-2 text-center font-semibold hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer transition-colors"
                    >
                      Spiele {getSortIcon('appearances')}
                    </th>
                    <th
                      onClick={() => requestSort('wins')}
                      className="py-3 px-2 text-center font-semibold hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer transition-colors"
                    >
                      Siege {getSortIcon('wins')}
                    </th>
                    <th
                      onClick={() => requestSort('winRate')}
                      className="py-3 px-2 text-center font-semibold hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer transition-colors text-indigo-600 dark:text-indigo-400"
                    >
                      Winrate {getSortIcon('winRate')}
                    </th>
                    <th
                      onClick={() => requestSort('avgScore')}
                      className="py-3 px-2 text-center font-semibold hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer transition-colors"
                    >
                      ø Score / Spiel {getSortIcon('avgScore')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-850">
                  {sortedPerformance.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/10 transition-colors">
                      <td className="py-3.5 px-2 font-semibold text-slate-900 dark:text-slate-100">{p.name}</td>
                      <td className="py-3.5 px-2 text-center font-mono">{p.appearances}</td>
                      <td className="py-3.5 px-2 text-center font-mono text-emerald-650 dark:text-emerald-400 font-semibold">{p.wins}</td>
                      <td className="py-3.5 px-2 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <span className="font-mono font-bold text-indigo-650 dark:text-indigo-400">{p.winRate}%</span>
                          <span className="w-12 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden block shrink-0">
                            <span className="bg-indigo-650 dark:bg-indigo-505 h-full block" style={{ width: `${p.winRate}%` }}></span>
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-2 text-center font-mono">{p.avgScore}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="text-[10px] text-slate-404 font-mono text-right mt-1">
              * Klicke Spaltenüberschriften zum Sortieren (Winrate, Spiele, Siege...)
            </div>
          </div>

          {/* Game Frequency bar chart below */}
          <div className="p-5 bg-white dark:bg-slate-950 border border-slate-200/85 dark:border-slate-800/85 rounded-2xl space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-indigo-500" />
                Spielhäufigkeit (Top 5 meistgespielte Spiele)
              </h3>
              {gamesFrequency.length > 5 && (
                <button
                  onClick={() => setShowAllGamesModal(true)}
                  className="px-3 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-lg text-xs font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors cursor-pointer"
                >
                  Mehr...
                </button>
              )}
            </div>

            {gamesFrequency.length === 0 ? (
              <p className="text-xs text-slate-400 italic">Noch keine Spiele in der Historie.</p>
            ) : (
              <div className="space-y-2">
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="105%">
                    <BarChart data={gamesFrequency.slice(0, 5)}>
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis label={{ value: 'Anzahl Spiele', angle: -90, position: 'insideLeft', fontSize: 10, fill: '#64748b' }} tick={{ fontSize: 10, fill: '#64748b' }} allowDecimals={false} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '6.5px', color: '#fff', fontSize: '11px' }} />
                      <Bar dataKey="Anzahl" radius={[4, 4, 0, 0]} fill="#6366f1">
                        {gamesFrequency.slice(0, 5).map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={BAR_COLORS[index % BAR_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PopUp for All Games sorted desc by popularity */}
      {showAllGamesModal && (
        <div
          id="all-games-frequency-modal"
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setShowAllGamesModal(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col max-h-[80vh]"
            onClick={(e) => e.stopPropagation()}
          >
              {/* Header */}
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-950/60">
                <div className="flex items-center gap-2">
                  <Gamepad2 className="w-4 h-4 text-indigo-500" />
                  <h3 className="text-sm font-sans font-semibold text-slate-900 dark:text-slate-50">
                    Alle Spiele nach Häufigkeit
                  </h3>
                </div>
                <button
                  onClick={() => setShowAllGamesModal(false)}
                  className="p-1 hover:bg-slate-201 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-650 dark:hover:text-slate-200 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Content Table list */}
              <div className="p-4 overflow-y-auto flex-1">
                <div className="border border-slate-150 dark:border-slate-850 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 dark:bg-slate-950 text-[9px] font-mono text-slate-400 dark:text-slate-505 uppercase border-b border-slate-150 dark:border-slate-850 sticky top-0">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">Platz</th>
                        <th className="py-2.5 px-4 font-semibold">Spielname</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Anzahl Spiele</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-850 font-sans text-slate-700 dark:text-slate-300">
                      {gamesFrequency.map((item, index) => (
                        <tr key={item.name} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/10">
                          <td className="py-2.5 px-4 font-mono font-bold text-slate-400">
                            #{index + 1}
                          </td>
                          <td className="py-2.5 px-4 font-semibold text-slate-850 dark:text-slate-100">
                            {item.name}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">
                            {item.Anzahl}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Footer */}
              <div className="p-3.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                <button
                  onClick={() => setShowAllGamesModal(false)}
                  className="px-4 py-1.5 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg hover:bg-slate-300/45 dark:hover:bg-slate-700/80 cursor-pointer transition-colors"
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
