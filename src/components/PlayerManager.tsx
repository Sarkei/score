import React, { useState, useMemo } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Pencil,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { StoredPlayer, GameSession, PlayerGroup } from '../types';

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
  const [newPlayerName, setNewPlayerName] = useState('');
  const [playerError, setPlayerError] = useState('');

  const [newGroupName, setNewGroupName] = useState('');
  const [selectedGroupPlayerIds, setSelectedGroupPlayerIds] = useState<string[]>([]);
  const [groupError, setGroupError] = useState('');
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);

  const [selectedPlayerDetailId, setSelectedPlayerDetailId] = useState<string | null>(null);

  const [sortField, setSortField] = useState<SortField>('name');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  const [searchQuery, setSearchQuery] = useState('');

  const getPlayerStats = (playerId: string) => {
    let gamesPlayed = 0;
    let wins = 0;

    history.forEach((game) => {
      if (game.status !== 'completed') return;

      const participated =
        game.players.some((p) => p.id === playerId) ||
        game.teams.some((t) => t.playerIds.includes(playerId));

      if (participated) {
        gamesPlayed++;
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

  const playersWithStats = useMemo(() => {
    return players.map((p) => {
      const stats = getPlayerStats(p.id);
      return { ...p, ...stats };
    });
  }, [players, history]);

  const detailPlayer = useMemo(
    () => players.find((p) => p.id === selectedPlayerDetailId),
    [players, selectedPlayerDetailId],
  );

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

    const playerHistoryList = completedParticipated
      .map((game) => {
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
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const overallWinrate = totalGamesCount > 0 ? Math.round((winsCount / totalGamesCount) * 100) : 0;

    const gameTypesPerformance = Object.entries(gamesStats)
      .map(([name, stat]) => {
        const rate = stat.played > 0 ? Math.round((stat.won / stat.played) * 100) : 0;
        return { name, played: stat.played, won: stat.won, winRate: rate };
      })
      .sort((a, b) => b.winRate - a.winRate || b.played - a.played);

    return { totalGamesCount, winsCount, overallWinrate, gameTypesPerformance, playerHistoryList };
  }, [selectedPlayerDetailId, detailPlayer, history]);

  const requestSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const processedPlayers = useMemo(() => {
    let list = [...playersWithStats];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(q));
    }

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
  }, [playersWithStats, sortField, sortOrder, searchQuery]);

  const handlePlayerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPlayerError('');

    const trimmed = newPlayerName.trim();
    if (!trimmed) return;

    if (players.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())) {
      setPlayerError('Diesen Namen gibt es schon.');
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
      (g) => g.id !== editingGroupId && g.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (isDuplicate) {
      setGroupError('Diese Gruppe gibt es schon.');
      return;
    }

    if (selectedGroupPlayerIds.length === 0) {
      setGroupError('Bitte mindestens einen Spieler wählen.');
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

  const sortIcon = (field: SortField) =>
    sortField === field ? (
      sortOrder === 'asc' ? (
        <ChevronUp size={13} style={{ display: 'inline', verticalAlign: '-2px' }} />
      ) : (
        <ChevronDown size={13} style={{ display: 'inline', verticalAlign: '-2px' }} />
      )
    ) : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sektion-abstand)' }}>
      <div
        style={{
          display: 'grid',
          gap: 'var(--raster-abstand)',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          alignItems: 'start',
        }}
      >
        {/* Spieler anlegen */}
        <section className="app-card">
          <div className="karte-kopf">
            <h2 className="karte-titel">
              <UserPlus size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
              Spieler anlegen
            </h2>
          </div>
          <form onSubmit={handlePlayerSubmit} className="app-field">
            <label className="app-label" htmlFor="new-player-name">
              Name
            </label>
            <input
              id="new-player-name"
              type="text"
              className="app-input"
              value={newPlayerName}
              onChange={(e) => {
                setNewPlayerName(e.target.value);
                if (playerError) setPlayerError('');
              }}
              placeholder="z. B. Sophia, Lukas, Oma"
            />
            {playerError && (
              <p className="hinweis" style={{ color: 'var(--danger)', margin: 0 }}>
                {playerError}
              </p>
            )}
            <button type="submit" className="btn" style={{ marginTop: 4 }}>
              Hinzufügen
            </button>
          </form>
        </section>

        {/* Gruppen */}
        <section className="app-card">
          <div className="karte-kopf">
            <h2 className="karte-titel">
              <Users size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
              Gruppen
            </h2>
            {!isCreatingGroup && (
              <button
                type="button"
                className="btn btn-ghost"
                style={{ minHeight: 28, padding: '4px 10px', fontSize: 11.5 }}
                onClick={() => setIsCreatingGroup(true)}
              >
                Neue Gruppe
              </button>
            )}
          </div>

          {isCreatingGroup ? (
            <form onSubmit={handleGroupSubmit} className="app-field">
              <label className="app-label" htmlFor="new-group-name">
                Name der Gruppe
              </label>
              <input
                id="new-group-name"
                type="text"
                className="app-input"
                value={newGroupName}
                onChange={(e) => {
                  setNewGroupName(e.target.value);
                  if (groupError) setGroupError('');
                }}
                placeholder="z. B. Stammtisch, Familie"
              />

              <span className="app-label" style={{ marginTop: 8 }}>
                Mitglieder ({selectedGroupPlayerIds.length})
              </span>
              {players.length === 0 ? (
                <p className="hinweis" style={{ margin: 0 }}>
                  Erst Spieler anlegen, dann bündeln.
                </p>
              ) : (
                <div
                  style={{
                    maxHeight: 210,
                    overflowY: 'auto',
                    border: '1px solid var(--line)',
                    borderRadius: 'var(--radius)',
                    padding: 6,
                  }}
                >
                  {players.map((p) => {
                    const isSelected = selectedGroupPlayerIds.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => togglePlayerInGroupSelection(p.id)}
                        className="app-nav-item"
                        style={{
                          width: '100%',
                          justifyContent: 'space-between',
                          fontSize: 12.5,
                          background: isSelected ? 'var(--accent-soft)' : 'transparent',
                          color: isSelected ? 'var(--accent-ink)' : 'var(--ink)',
                        }}
                      >
                        <span>{p.name}</span>
                        {isSelected && <Check size={13} />}
                      </button>
                    );
                  })}
                </div>
              )}

              {groupError && (
                <p className="hinweis" style={{ color: 'var(--danger)', margin: 0 }}>
                  {groupError}
                </p>
              )}

              <div className="zeile" style={{ marginTop: 6 }}>
                <button type="submit" className="btn">
                  {editingGroupId ? 'Aktualisieren' : 'Speichern'}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setIsCreatingGroup(false);
                    setNewGroupName('');
                    setSelectedGroupPlayerIds([]);
                    setGroupError('');
                    setEditingGroupId(null);
                  }}
                >
                  Abbrechen
                </button>
              </div>
            </form>
          ) : groups.length === 0 ? (
            <p className="hinweis" style={{ margin: 0 }}>
              Noch keine Gruppe. Bündele Spieler, die oft zusammen spielen — dann reicht beim Start
              ein Klick.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {groups.map((group) => (
                <div
                  key={group.id}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '8px 0',
                    borderBottom: '1px solid var(--line)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <span style={{ fontWeight: 600, fontSize: 13 }}>{group.name}</span>
                    <p className="hinweis" style={{ margin: '2px 0 0', fontSize: 11.5 }}>
                      {group.playerIds
                        .map((id) => players.find((p) => p.id === id)?.name || 'gelöscht')
                        .join(', ')}
                    </p>
                  </div>
                  <div className="zeile" style={{ gap: 2, flex: 'none' }}>
                    <button
                      type="button"
                      className="app-iconbtn"
                      style={{ width: 26, height: 26 }}
                      title="Gruppe bearbeiten"
                      aria-label={`Gruppe ${group.name} bearbeiten`}
                      onClick={() => {
                        setEditingGroupId(group.id);
                        setNewGroupName(group.name);
                        setSelectedGroupPlayerIds(group.playerIds);
                        setIsCreatingGroup(true);
                        setGroupError('');
                      }}
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      className="app-iconbtn"
                      style={{ width: 26, height: 26 }}
                      title="Gruppe löschen"
                      aria-label={`Gruppe ${group.name} löschen`}
                      onClick={() => onDeleteGroup(group.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Spielerliste */}
      <section className="app-card">
        <div className="karte-kopf">
          <h2 className="karte-titel">Registrierte Spieler ({players.length})</h2>
          <input
            type="text"
            className="app-input"
            style={{ width: 200 }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Suchen …"
            aria-label="Spieler suchen"
          />
        </div>

        {processedPlayers.length === 0 ? (
          <div className="app-leer">
            <Users size={22} style={{ color: 'var(--muted)', marginBottom: 6 }} />
            <p style={{ margin: 0 }}>
              {players.length === 0
                ? 'Noch kein Spieler angelegt. Oben rechts eintragen.'
                : 'Kein Treffer für diese Suche.'}
            </p>
          </div>
        ) : (
          <>
            <div style={{ overflowX: 'auto' }}>
              <table className="app-table" id="players-stats-table">
                <thead>
                  <tr>
                    <th onClick={() => requestSort('name')}>Name {sortIcon('name')}</th>
                    <th onClick={() => requestSort('gamesPlayed')} style={{ textAlign: 'center' }}>
                      Spiele {sortIcon('gamesPlayed')}
                    </th>
                    <th onClick={() => requestSort('wins')} style={{ textAlign: 'center' }}>
                      Siege {sortIcon('wins')}
                    </th>
                    <th onClick={() => requestSort('winRate')} style={{ textAlign: 'center' }}>
                      Quote {sortIcon('winRate')}
                    </th>
                    <th style={{ textAlign: 'right' }}> </th>
                  </tr>
                </thead>
                <tbody>
                  {processedPlayers.map((player) => (
                    <tr key={player.id}>
                      <td>
                        <button
                          type="button"
                          onClick={() => setSelectedPlayerDetailId(player.id)}
                          style={{
                            background: 'transparent',
                            border: 0,
                            padding: 0,
                            fontWeight: 600,
                            color: 'var(--accent)',
                            cursor: 'pointer',
                          }}
                        >
                          {player.name}
                        </button>
                      </td>
                      <td className="zahl" style={{ textAlign: 'center' }}>
                        {player.gamesPlayed}
                      </td>
                      <td className="zahl" style={{ textAlign: 'center', color: 'var(--success)' }}>
                        {player.wins}
                      </td>
                      <td className="zahl" style={{ textAlign: 'center', fontWeight: 700 }}>
                        {player.winRate}%
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          id={`delete-player-btn-${player.id}`}
                          type="button"
                          className="btn btn-ghost"
                          style={{ minHeight: 26, padding: '3px 9px', fontSize: 11 }}
                          onClick={() => onDeletePlayer(player.id)}
                          title="Spieler löschen"
                        >
                          <Trash2 size={12} /> Löschen
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="hinweis" style={{ margin: '10px 0 0', fontSize: 11 }}>
              Spaltenüberschrift antippen zum Sortieren. Zahlen zählen nur abgeschlossene Runden.
            </p>
          </>
        )}
      </section>

      {/* Spielerprofil */}
      {selectedPlayerDetailId && detailPlayer && playerModalContent && (
        <div
          className="dialog-overlay"
          id="player-detail-modal"
          onClick={() => setSelectedPlayerDetailId(null)}
        >
          <div className="dialog dialog--breit" onClick={(e) => e.stopPropagation()}>
            <div className="dialog__kopf">
              <div className="zeile" style={{ gap: 12 }}>
                <span
                  style={{
                    display: 'grid',
                    placeItems: 'center',
                    width: 40,
                    height: 40,
                    borderRadius: 'var(--radius)',
                    background: 'var(--accent-soft)',
                    color: 'var(--accent-ink)',
                    fontWeight: 700,
                    fontSize: 17,
                    flex: 'none',
                  }}
                >
                  {detailPlayer.name[0]?.toUpperCase()}
                </span>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
                    {detailPlayer.name}
                  </h3>
                  <p className="hinweis" style={{ margin: '2px 0 0', fontSize: 11.5 }}>
                    dabei seit {new Date(detailPlayer.createdAt).toLocaleDateString('de-DE')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="app-iconbtn"
                onClick={() => setSelectedPlayerDetailId(null)}
                aria-label="Schließen"
              >
                <X size={15} />
              </button>
            </div>

            <div className="dialog__koerper">
              <div className="stat-row" style={{ ['--stats' as string]: 3 }}>
                <div className="stat">
                  <div className="stat__wert">{playerModalContent.totalGamesCount}</div>
                  <div className="stat__label">Spiele</div>
                </div>
                <div className="stat">
                  <div className="stat__wert" style={{ color: 'var(--success)' }}>
                    {playerModalContent.winsCount}
                  </div>
                  <div className="stat__label">Siege</div>
                </div>
                <div className="stat">
                  <div className="stat__wert stat__wert--akzent">
                    {playerModalContent.overallWinrate}%
                  </div>
                  <div className="stat__label">Quote</div>
                </div>
              </div>

              <div>
                <span className="app-label">
                  <Trophy size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                  Nach Spielart
                </span>
                {playerModalContent.gameTypesPerformance.length === 0 ? (
                  <p className="hinweis" style={{ margin: '8px 0 0' }}>
                    Noch keine Runde abgeschlossen.
                  </p>
                ) : (
                  <div className="app-grid app-grid--2" style={{ marginTop: 8 }}>
                    {playerModalContent.gameTypesPerformance.map((gameType) => (
                      <div
                        key={gameType.name}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: 10,
                          padding: '9px 11px',
                          border: '1px solid var(--line)',
                          borderRadius: 'var(--radius)',
                          background: 'var(--surface-2)',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <span style={{ fontWeight: 600, fontSize: 12.5 }}>{gameType.name}</span>
                          <span className="hinweis" style={{ display: 'block', fontSize: 11 }}>
                            {gameType.won} von {gameType.played}
                          </span>
                        </div>
                        <span
                          className="zahl"
                          style={{ fontWeight: 700, color: 'var(--accent)', flex: 'none' }}
                        >
                          {gameType.winRate}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <span className="app-label">
                  <Calendar size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                  Verlauf
                </span>
                {playerModalContent.playerHistoryList.length === 0 ? (
                  <p className="hinweis" style={{ margin: '8px 0 0' }}>
                    Noch keine Runde abgeschlossen.
                  </p>
                ) : (
                  <div style={{ marginTop: 8, maxHeight: 260, overflowY: 'auto' }}>
                    <table className="app-table">
                      <thead>
                        <tr>
                          <th>Datum</th>
                          <th>Spiel</th>
                          <th style={{ textAlign: 'center' }}>Score</th>
                          <th style={{ textAlign: 'right' }}>Ergebnis</th>
                        </tr>
                      </thead>
                      <tbody>
                        {playerModalContent.playerHistoryList.map((item) => (
                          <tr key={item.id}>
                            <td className="zahl" style={{ fontSize: 11.5 }}>
                              {new Date(item.date).toLocaleDateString('de-DE')}
                            </td>
                            <td>{item.gameName}</td>
                            <td className="zahl" style={{ textAlign: 'center' }}>
                              {item.score > 0 ? `+${item.score}` : item.score}
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <span
                                className={`app-badge ${item.won ? 'app-badge--ok' : 'app-badge--danger'}`}
                              >
                                {item.won ? 'Sieg' : 'Niederlage'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="dialog__fuss">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setSelectedPlayerDetailId(null)}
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
