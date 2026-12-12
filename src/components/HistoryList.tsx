import React, { useState, useMemo } from 'react';
import { Award, Calendar, Filter, Gamepad2, RefreshCw, Trash2, X } from 'lucide-react';
import { GameSession, StoredPlayer } from '../types';
import { formatScoreDisplay } from '../lib/scoreFormat';

interface HistoryListProps {
  history: GameSession[];
  players: StoredPlayer[];
  onDeleteGame: (id: string) => void;
}

export default function HistoryList({ history, players, onDeleteGame }: HistoryListProps) {
  const [filterGameType, setFilterGameType] = useState<string>('all');
  const [filterPlayerId, setFilterPlayerId] = useState<string>('all');
  const [filterStartDate, setFilterStartDate] = useState<string>('');
  const [filterEndDate, setFilterEndDate] = useState<string>('');

  const [selectedDetailGameId, setSelectedDetailGameId] = useState<string | null>(null);

  const uniqueGameNames = Array.from(new Set(history.map((h) => h.settings.name || 'Generisch')));

  const filteredHistory = history.filter((game) => {
    if (filterGameType !== 'all') {
      const gName = game.settings.name || 'Generisch';
      if (gName !== filterGameType) return false;
    }

    if (filterPlayerId !== 'all') {
      const isPlayerInGame =
        game.players.some((p) => p.id === filterPlayerId) ||
        game.teams.some((team) => team.playerIds.includes(filterPlayerId));
      if (!isPlayerInGame) return false;
    }

    if (filterStartDate) {
      const gameDate = new Date(game.startedAt);
      const startDate = new Date(filterStartDate);
      startDate.setHours(0, 0, 0, 0);
      if (gameDate < startDate) return false;
    }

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

  const detailGameObj = useMemo(
    () => history.find((g) => g.id === selectedDetailGameId),
    [history, selectedDetailGameId],
  );

  const sortedDetailParticipants = useMemo(() => {
    if (!detailGameObj) return [];
    return getSortedParticipants(detailGameObj);
  }, [detailGameObj]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sektion-abstand)' }}>
      {/* Filter */}
      <section className="app-card">
        <div className="karte-kopf">
          <h2 className="karte-titel">
            <Filter size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            Filter
          </h2>
          <button type="button" className="btn btn-ghost" onClick={resetFilters}>
            <RefreshCw size={13} /> Zurücksetzen
          </button>
        </div>

        <div className="app-grid app-grid--4" style={{ gap: 10 }}>
          <div className="app-field">
            <label className="app-label" htmlFor="filter-game-type">
              Spielart
            </label>
            <select
              id="filter-game-type"
              className="app-select"
              value={filterGameType}
              onChange={(e) => setFilterGameType(e.target.value)}
            >
              <option value="all">Alle ({uniqueGameNames.length})</option>
              {uniqueGameNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="app-field">
            <label className="app-label" htmlFor="filter-player">
              Spieler
            </label>
            <select
              id="filter-player"
              className="app-select"
              value={filterPlayerId}
              onChange={(e) => setFilterPlayerId(e.target.value)}
            >
              <option value="all">Alle ({players.length})</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="app-field">
            <label className="app-label" htmlFor="filter-start-date">
              ab
            </label>
            <input
              type="date"
              id="filter-start-date"
              className="app-input"
              value={filterStartDate}
              onChange={(e) => setFilterStartDate(e.target.value)}
            />
          </div>

          <div className="app-field">
            <label className="app-label" htmlFor="filter-end-date">
              bis
            </label>
            <input
              type="date"
              id="filter-end-date"
              className="app-input"
              value={filterEndDate}
              onChange={(e) => setFilterEndDate(e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Ergebnisse */}
      <section>
        <div className="karte-kopf">
          <h2 className="karte-titel">Runden ({filteredHistory.length})</h2>
        </div>

        {filteredHistory.length === 0 ? (
          <div className="app-leer">
            <Gamepad2 size={22} style={{ color: 'var(--muted)', marginBottom: 6 }} />
            <p style={{ margin: 0 }}>
              {history.length === 0
                ? 'Noch keine Runde abgeschlossen.'
                : 'Kein Eintrag passt zu diesen Filtern.'}
            </p>
          </div>
        ) : (
          <div
            id="history-sessions-list"
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            {filteredHistory.map((game) => {
              const results = getSortedParticipants(game);
              const gameDate = new Date(game.completedAt || game.startedAt).toLocaleDateString(
                'de-DE',
                {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                },
              );
              const sieger = results
                .filter((p) => game.winnerIds.includes(p.id))
                .map((p) => p.name)
                .join(' & ');

              return (
                <article
                  key={game.id}
                  className="app-card app-card--link"
                  onClick={() => setSelectedDetailGameId(game.id)}
                >
                  <div className="zeile" style={{ justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="zeile" style={{ gap: 8 }}>
                        <span className="app-badge">{game.settings.name || 'Spiel'}</span>
                        <span className="hinweis" style={{ fontSize: 11.5 }}>
                          <Calendar size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                          {gameDate}
                        </span>
                      </div>
                      <h3 className="karte-titel" style={{ marginTop: 8 }}>
                        {game.gameName}
                      </h3>
                      {sieger && (
                        <p className="hinweis" style={{ margin: '3px 0 0' }}>
                          Sieg für {sieger}
                        </p>
                      )}
                    </div>

                    <div className="zeile" style={{ gap: 6, flex: 'none' }}>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ minHeight: 28, padding: '4px 10px', fontSize: 11.5 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedDetailGameId(game.id);
                        }}
                      >
                        {game.rounds.length} Runden
                      </button>
                      <button
                        id={`delete-game-btn-${game.id}`}
                        type="button"
                        className="app-iconbtn"
                        style={{ width: 30, height: 30 }}
                        title="Eintrag löschen"
                        aria-label={`Eintrag ${game.gameName} löschen`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm('Diesen Eintrag wirklich aus der Historie löschen?')) {
                            onDeleteGame(game.id);
                          }
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {results.map((p) => {
                      const isWinner = game.winnerIds.includes(p.id);
                      return (
                        <div
                          key={p.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 10,
                            padding: '7px 10px',
                            borderRadius: 'var(--radius-sm)',
                            background: isWinner ? 'var(--accent-soft)' : 'var(--surface-2)',
                            borderLeft: isWinner
                              ? '2px solid var(--accent)'
                              : '2px solid transparent',
                          }}
                        >
                          <span
                            className="zeile"
                            style={{ gap: 6, minWidth: 0, fontWeight: isWinner ? 700 : 400 }}
                          >
                            {isWinner ? (
                              <Award size={13} style={{ color: 'var(--accent)', flex: 'none' }} />
                            ) : (
                              <span
                                style={{
                                  width: 5,
                                  height: 5,
                                  borderRadius: '50%',
                                  background: 'var(--line-strong)',
                                  flex: 'none',
                                }}
                              />
                            )}
                            <span
                              style={{
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {p.name}
                              {p.members && (
                                <span className="hinweis" style={{ fontWeight: 400 }}>
                                  {' '}
                                  · {p.members}
                                </span>
                              )}
                            </span>
                          </span>
                          <span className="zahl" style={{ fontWeight: 700, flex: 'none' }}>
                            {formatScoreDisplay(p.score)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Rundenübersicht */}
      {detailGameObj && (
        <div
          className="dialog-overlay"
          id="history-detail-modal"
          onClick={() => setSelectedDetailGameId(null)}
        >
          <div className="dialog dialog--breit" onClick={(e) => e.stopPropagation()}>
            <div className="dialog__kopf">
              <div style={{ minWidth: 0 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{detailGameObj.gameName}</h3>
                <p className="hinweis" style={{ margin: '2px 0 0', fontSize: 11.5 }}>
                  {detailGameObj.settings.name || 'Runde'} · beendet am{' '}
                  {new Date(
                    detailGameObj.completedAt || detailGameObj.startedAt,
                  ).toLocaleString('de-DE')}
                </p>
              </div>
              <button
                type="button"
                className="app-iconbtn"
                onClick={() => setSelectedDetailGameId(null)}
                aria-label="Schließen"
              >
                <X size={15} />
              </button>
            </div>

            <div className="dialog__koerper">
              <div>
                <span className="app-label">Endstand</span>
                <div className="app-grid app-grid--2" style={{ marginTop: 8 }}>
                  {sortedDetailParticipants.map((p, idx) => {
                    const isWinner = detailGameObj.winnerIds.includes(p.id);
                    return (
                      <div
                        key={p.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          padding: '8px 10px',
                          borderRadius: 'var(--radius-sm)',
                          background: isWinner ? 'var(--accent-soft)' : 'var(--surface-2)',
                          border: `1px solid ${isWinner ? 'transparent' : 'var(--line)'}`,
                        }}
                      >
                        <span className="zeile" style={{ gap: 6, minWidth: 0 }}>
                          <span className="zahl" style={{ fontSize: 11, color: 'var(--muted)' }}>
                            #{idx + 1}
                          </span>
                          <span
                            style={{
                              fontWeight: isWinner ? 700 : 400,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {p.name}
                            {p.members && (
                              <span className="hinweis" style={{ fontWeight: 400 }}>
                                {' '}
                                · {p.members}
                              </span>
                            )}
                          </span>
                        </span>
                        <span className="zahl" style={{ fontWeight: 700, flex: 'none' }}>
                          {formatScoreDisplay(p.score)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="app-label">Runden</span>
                <div style={{ overflowX: 'auto', marginTop: 8 }}>
                  <table className="app-table">
                    <thead>
                      <tr>
                        <th style={{ width: 70 }}>Runde</th>
                        {sortedDetailParticipants.map((p) => (
                          <th key={p.id} style={{ textAlign: 'center' }}>
                            {p.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {detailGameObj.rounds.length === 0 ? (
                        <tr>
                          <td colSpan={sortedDetailParticipants.length + 1} className="hinweis">
                            Keine Rundenpunkte aufgezeichnet.
                          </td>
                        </tr>
                      ) : (
                        detailGameObj.rounds.map((round) => (
                          <tr key={round.roundNumber}>
                            <td className="zahl" style={{ color: 'var(--muted)' }}>
                              {round.roundNumber}
                            </td>
                            {sortedDetailParticipants.map((p) => {
                              const score = round.scores[p.id] || 0;
                              return (
                                <td
                                  key={p.id}
                                  className="zahl"
                                  style={{
                                    textAlign: 'center',
                                    fontWeight: 600,
                                    color: score < 0 ? 'var(--danger)' : 'var(--ink)',
                                  }}
                                >
                                  {formatScoreDisplay(score)}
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

            <div className="dialog__fuss">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setSelectedDetailGameId(null)}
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
