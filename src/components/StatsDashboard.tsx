import React, { useState, useMemo } from 'react';
import { Award, BarChart3, ChevronDown, ChevronUp, Gamepad2, X } from 'lucide-react';
import { Cell, Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { GameSession, StoredPlayer } from '../types';

interface StatsDashboardProps {
  history: GameSession[];
  players: StoredPlayer[];
}

type SortField = 'name' | 'appearances' | 'wins' | 'winRate' | 'avgScore';

export default function StatsDashboard({ history, players }: StatsDashboardProps) {
  const totalGames = history.length;
  const completedGames = useMemo(() => history.filter((g) => g.status === 'completed'), [history]);

  const avgRounds =
    completedGames.length > 0
      ? Math.round(
          (completedGames.reduce((acc, curr) => acc + curr.rounds.length, 0) /
            completedGames.length) *
            10,
        ) / 10
      : 0;

  const playerPerformance = useMemo(() => {
    return players.map((player) => {
      let appearances = 0;
      let wins = 0;
      let totalScoreSum = 0;

      completedGames.forEach((game) => {
        const isInTeam = game.teams.some((team) => team.playerIds.includes(player.id));
        const isIndividual = game.players.some((p) => p.id === player.id);

        if (isIndividual) {
          appearances++;
          if (game.winnerIds.includes(player.id)) wins++;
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

      return { id: player.id, name: player.name, appearances, wins, winRate, avgScore };
    });
  }, [players, completedGames]);

  const [sortField, setSortField] = useState<SortField>('winRate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [showAllGamesModal, setShowAllGamesModal] = useState(false);

  const sortedPerformance = useMemo(() => {
    const list = [...playerPerformance];
    list.sort((a, b) => {
      let valA: any = a[sortField];
      let valB: any = b[sortField];

      if (sortField === 'name') {
        valA = valA.toLowerCase();
        valB = valB.toLowerCase();
      }

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
    return list;
  }, [playerPerformance, sortField, sortOrder]);

  const gamesFrequency = useMemo(() => {
    const freq: { [name: string]: number } = {};
    completedGames.forEach((g) => {
      const key = g.settings.name || g.gameName || 'Generisch';
      freq[key] = (freq[key] || 0) + 1;
    });

    return Object.keys(freq)
      .map((name) => ({ name, Anzahl: freq[name] }))
      .sort((a, b) => b.Anzahl - a.Anzahl);
  }, [completedGames]);

  const requestSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const sortIcon = (field: SortField) =>
    sortField === field ? (
      sortOrder === 'asc' ? (
        <ChevronUp size={12} style={{ display: 'inline', verticalAlign: '-2px' }} />
      ) : (
        <ChevronDown size={12} style={{ display: 'inline', verticalAlign: '-2px' }} />
      )
    ) : null;

  const beste = sortedPerformance[0];
  const starksteSpielart = gamesFrequency[0];

  if (totalGames === 0) {
    return (
      <div className="app-leer" style={{ marginTop: 8 }}>
        <BarChart3 size={22} style={{ color: 'var(--muted)', marginBottom: 8 }} />
        <p style={{ margin: 0 }}>
          Noch keine abgeschlossene Runde — die Auswertung entsteht mit dem ersten Spiel.
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sektion-abstand)' }}>
      {/* Kennzahlen aus den Daten, nicht aus dem Bauch */}
      <div className="stat-row" style={{ ['--stats' as string]: 3 }}>
        <div className="stat">
          <div className="stat__wert">{completedGames.length}</div>
          <div className="stat__label">Abgeschlossene Runden</div>
        </div>
        <div className="stat">
          <div className="stat__wert">{avgRounds}</div>
          <div className="stat__label">Runden je Spiel</div>
        </div>
        <div className="stat">
          <div className="stat__wert stat__wert--akzent">{starksteSpielart?.Anzahl ?? 0}</div>
          <div className="stat__label">{starksteSpielart?.name ?? 'Meistgespielt'}</div>
        </div>
      </div>

      {beste && beste.appearances > 0 && (
        <section className="app-card held">
          <div>
            <span className="app-eyebrow">Beste Quote</span>
            <h2 className="held__name">{beste.name}</h2>
            <p className="hinweis" style={{ marginTop: 6 }}>
              {beste.wins} von {beste.appearances} Runden gewonnen, ø {beste.avgScore} Punkte je
              Runde.
            </p>
          </div>
          <div className="held__zahl">
            <span className="held__wert">{beste.winRate}%</span>
            <span className="app-label">Siegquote</span>
          </div>
        </section>
      )}

      {/* Spielertabelle */}
      <section className="app-card">
        <div className="karte-kopf">
          <h2 className="karte-titel">Alle Spieler</h2>
          <span className="app-label">Spalte antippen zum Sortieren</span>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="app-table">
            <thead>
              <tr>
                <th onClick={() => requestSort('name')}>Spieler {sortIcon('name')}</th>
                <th onClick={() => requestSort('appearances')} style={{ textAlign: 'center' }}>
                  Spiele {sortIcon('appearances')}
                </th>
                <th onClick={() => requestSort('wins')} style={{ textAlign: 'center' }}>
                  Siege {sortIcon('wins')}
                </th>
                <th onClick={() => requestSort('winRate')} style={{ textAlign: 'center' }}>
                  Quote {sortIcon('winRate')}
                </th>
                <th onClick={() => requestSort('avgScore')} style={{ textAlign: 'right' }}>
                  ø Punkte {sortIcon('avgScore')}
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedPerformance.map((p) => (
                <tr key={p.id}>
                  <td>
                    <span className="zeile" style={{ gap: 6 }}>
                      {p.winRate >= 60 && p.appearances > 0 && (
                        <Award size={13} style={{ color: 'var(--accent)', flex: 'none' }} />
                      )}
                      <span style={{ fontWeight: 600 }}>{p.name}</span>
                    </span>
                  </td>
                  <td className="zahl" style={{ textAlign: 'center' }}>
                    {p.appearances}
                  </td>
                  <td className="zahl" style={{ textAlign: 'center', color: 'var(--success)' }}>
                    {p.wins}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span className="zeile" style={{ justifyContent: 'center', gap: 6 }}>
                      <span className="zahl" style={{ fontWeight: 700 }}>
                        {p.winRate}%
                      </span>
                      <span
                        style={{
                          width: 46,
                          height: 4,
                          borderRadius: 999,
                          background: 'var(--surface-3)',
                          overflow: 'hidden',
                          flex: 'none',
                        }}
                      >
                        <span
                          style={{
                            display: 'block',
                            width: `${p.winRate}%`,
                            height: '100%',
                            background: 'var(--accent)',
                          }}
                        />
                      </span>
                    </span>
                  </td>
                  <td className="zahl" style={{ textAlign: 'right' }}>
                    {p.avgScore}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Spielhäufigkeit */}
      <section className="app-card">
        <div className="karte-kopf">
          <h2 className="karte-titel">
            <BarChart3 size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            Meistgespielte Spielarten
          </h2>
          {gamesFrequency.length > 5 && (
            <button
              type="button"
              className="btn btn-ghost"
              style={{ minHeight: 28, padding: '4px 10px', fontSize: 11.5 }}
              onClick={() => setShowAllGamesModal(true)}
            >
              Alle {gamesFrequency.length}
            </button>
          )}
        </div>

        <div style={{ height: 240, width: '100%' }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={gamesFrequency.slice(0, 5)} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
              <XAxis
                dataKey="name"
                tick={{ fontSize: 10, fill: 'var(--muted)' }}
                axisLine={false}
                tickLine={false}
                interval={0}
              />
              <YAxis
                tick={{ fontSize: 10, fill: 'var(--muted)' }}
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  background: 'var(--surface-2)',
                  border: '1px solid var(--line-strong)',
                  borderRadius: 8,
                  color: 'var(--ink)',
                  fontSize: 11.5,
                }}
                labelStyle={{ color: 'var(--muted)' }}
                cursor={{ fill: 'var(--accent-soft)' }}
              />
              <Bar dataKey="Anzahl" radius={[4, 4, 0, 0]}>
                {gamesFrequency.slice(0, 5).map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={index === 0 ? 'var(--accent)' : 'color-mix(in srgb, var(--accent) 55%, var(--surface-3))'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {showAllGamesModal && (
        <div
          className="dialog-overlay"
          id="all-games-frequency-modal"
          onClick={() => setShowAllGamesModal(false)}
        >
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <div className="dialog__kopf">
              <div className="zeile" style={{ gap: 8 }}>
                <Gamepad2 size={15} style={{ color: 'var(--accent)' }} />
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
                  Alle Spielarten nach Häufigkeit
                </h3>
              </div>
              <button
                type="button"
                className="app-iconbtn"
                onClick={() => setShowAllGamesModal(false)}
                aria-label="Schließen"
              >
                <X size={15} />
              </button>
            </div>
            <div className="dialog__koerper">
              <table className="app-table">
                <thead>
                  <tr>
                    <th style={{ width: 60 }}>Platz</th>
                    <th>Spielart</th>
                    <th style={{ textAlign: 'right' }}>Runden</th>
                  </tr>
                </thead>
                <tbody>
                  {gamesFrequency.map((item, index) => (
                    <tr key={item.name}>
                      <td className="zahl" style={{ color: 'var(--muted)' }}>
                        #{index + 1}
                      </td>
                      <td style={{ fontWeight: 600 }}>{item.name}</td>
                      <td className="zahl" style={{ textAlign: 'right', color: 'var(--accent)' }}>
                        {item.Anzahl}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="dialog__fuss">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setShowAllGamesModal(false)}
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
