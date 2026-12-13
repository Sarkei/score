import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowUpDown,
  Award,
  Check,
  Gamepad2,
  Plus,
  Play,
  Save,
  Shuffle,
  ShieldAlert,
  Target,
  Trash,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { StoredPlayer, GameSettings, GameSession, Team, GamePreset, PlayerGroup } from '../types';
import {
  canAddPlayerToSelection,
  getEffectiveMinPlayers,
  meetsMinPlayerCount,
  formatPlayerCountRange,
  getMaxRoundsForPlayerCount,
} from '../lib/presetRules';

interface NewGameFormProps {
  players: StoredPlayer[];
  presets: GamePreset[];
  groups: PlayerGroup[];
  history: GameSession[];
  onStartGame: (session: GameSession) => void;
  onAddPlayer: (name: string) => StoredPlayer;
  onAddPreset: (preset: Omit<GamePreset, 'id' | 'createdAt'>) => void;
}

export default function NewGameForm({
  players,
  presets,
  groups,
  history,
  onStartGame,
  onAddPlayer,
  onAddPreset,
}: NewGameFormProps) {
  const [selectedPresetId, setSelectedPresetId] = useState<string>('');
  const [gameCustomName, setGameCustomName] = useState('Spielerunde');
  const [settings, setSettings] = useState<GameSettings>({
    name: 'Sonstiges',
    winCondition: 'highest_wins',
    targetScore: null,
    gameMode: 'individual',
    teamConfig: undefined,
  });

  const [teamConfig, setTeamConfig] = useState<string>('custom');

  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const [inlinePlayerName, setInlinePlayerName] = useState('');
  const [inlineError, setInlineError] = useState('');
  const [limitHint, setLimitHint] = useState('');

  const activePreset = useMemo(
    () => (selectedPresetId ? presets.find((p) => p.id === selectedPresetId) : null),
    [selectedPresetId, presets],
  );

  const presetMinPlayers = activePreset?.minPlayers ?? null;
  const presetMaxPlayers = activePreset?.maxPlayers ?? null;
  const presetRoundLimits = activePreset?.roundLimits;
  const presetGeneralRoundLimit = activePreset?.generalRoundLimit ?? null;
  const playerCount = selectedPlayerIds.length;
  const effectiveMin = getEffectiveMinPlayers(presetMinPlayers);
  const canAddMorePlayers = canAddPlayerToSelection(playerCount, presetMaxPlayers);
  const hasEnoughPlayers = meetsMinPlayerCount(playerCount, presetMinPlayers);
  const playersStillNeeded = Math.max(0, effectiveMin - playerCount);
  const maxRoundsPreview = getMaxRoundsForPlayerCount(
    presetRoundLimits,
    playerCount,
    presetGeneralRoundLimit,
  );

  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [isPlayerDropdownOpen, setIsPlayerDropdownOpen] = useState(false);
  const [playerSearchQuery, setPlayerSearchQuery] = useState('');
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsPlayerDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Auswahl mit einer gespeicherten Gruppe abgleichen
  useEffect(() => {
    if (groups.length === 0) {
      setSelectedGroupId('');
      return;
    }
    const selectedSet = new Set(selectedPlayerIds);
    const matchedGroup = groups.find((g) => {
      if (g.playerIds.length !== selectedPlayerIds.length) return false;
      return g.playerIds.every((id) => selectedSet.has(id));
    });
    setSelectedGroupId(matchedGroup ? matchedGroup.id : '');
  }, [selectedPlayerIds, groups]);

  // Tippt jemand den Namen einer gespeicherten Vorlage, greifen deren Regeln
  useEffect(() => {
    if (!selectedPresetId) {
      const matchedPreset = presets.find(
        (p) => p.name.trim().toLowerCase() === gameCustomName.trim().toLowerCase(),
      );
      if (matchedPreset) {
        setSelectedPresetId(matchedPreset.id);
        setSettings({
          name: matchedPreset.name,
          winCondition: matchedPreset.winCondition,
          targetScore: matchedPreset.targetScore,
          gameMode: matchedPreset.gameMode,
          teamConfig: matchedPreset.teamConfig,
          minPlayers: matchedPreset.minPlayers ?? null,
          maxPlayers: matchedPreset.maxPlayers ?? null,
          roundLimits: matchedPreset.roundLimits,
          generalRoundLimit: matchedPreset.generalRoundLimit ?? null,
        });
      }
    }
  }, [presets, gameCustomName, selectedPresetId]);

  // Beim ersten Laden die erste Vorlage setzen. Danach nie wieder automatisch
  // eingreifen — sonst springt die Auswahl „Eigene Regeln" sofort zurück.
  const startVorlageGesetzt = useRef(false);
  useEffect(() => {
    if (startVorlageGesetzt.current || presets.length === 0) return;
    startVorlageGesetzt.current = true;
    if (selectedPresetId) return;
    const first = presets[0];
    setSelectedPresetId(first.id);
    setGameCustomName(first.name);
    setSettings({
      name: first.name,
      winCondition: first.winCondition,
      targetScore: first.targetScore,
      gameMode: first.gameMode,
      teamConfig: first.teamConfig,
      minPlayers: first.minPlayers ?? null,
      maxPlayers: first.maxPlayers ?? null,
      roundLimits: first.roundLimits,
      generalRoundLimit: first.generalRoundLimit ?? null,
    });
    setTeamConfig(first.gameMode === 'teams' ? first.teamConfig || '2_teams' : 'custom');
  }, [presets, selectedPresetId]);

  // Zu viele Spieler entfernen, wenn die Maximalgrenze der Vorlage sinkt
  useEffect(() => {
    if (presetMaxPlayers != null && selectedPlayerIds.length > presetMaxPlayers) {
      setSelectedPlayerIds(selectedPlayerIds.slice(0, presetMaxPlayers));
      setLimitHint(`Maximal ${presetMaxPlayers} Spieler für diese Vorlage.`);
    }
  }, [presetMaxPlayers, selectedPresetId]);

  const [teamInputs, setTeamInputs] = useState<Array<{ name: string; playerIds: string[] }>>([
    { name: 'Team Rot', playerIds: [] },
    { name: 'Team Blau', playerIds: [] },
  ]);

  const TEAM_OPTIONS = [
    { value: 'custom', label: 'Eigene Einteilung' },
    ...Array.from({ length: 9 }).flatMap((_, i) => {
      const num = i + 2;
      return [
        { value: `${num}_teams`, label: `${num} Teams (feste Anzahl)` },
        { value: `${num}er_teams`, label: `${num}er-Teams (feste Größe)` },
      ];
    }),
  ];

  const handleSelectPreset = (id: string) => {
    setSelectedPresetId(id);
    const pr = presets.find((p) => p.id === id);
    if (pr) {
      setGameCustomName(pr.name);
      setSettings({
        name: pr.name,
        winCondition: pr.winCondition,
        targetScore: pr.targetScore,
        gameMode: pr.gameMode,
        teamConfig: pr.teamConfig,
        minPlayers: pr.minPlayers ?? null,
        maxPlayers: pr.maxPlayers ?? null,
        roundLimits: pr.roundLimits,
        generalRoundLimit: pr.generalRoundLimit ?? null,
      });
      setLimitHint('');
      if (pr.gameMode === 'teams') {
        const mode = pr.teamConfig || '2_teams';
        setTeamConfig(mode);
        applyTeamModeConfig(mode, selectedPlayerIds);
      } else {
        setTeamConfig('custom');
      }
    }
  };

  const togglePlayerSelection = (id: string) => {
    setSelectedGroupId('');
    setLimitHint('');
    let updatedPlayerIds = [...selectedPlayerIds];
    if (selectedPlayerIds.includes(id)) {
      updatedPlayerIds = selectedPlayerIds.filter((pId) => pId !== id);
      setSelectedPlayerIds(updatedPlayerIds);
      setTeamInputs(
        teamInputs.map((team) => ({
          ...team,
          playerIds: team.playerIds.filter((pId) => pId !== id),
        })),
      );
    } else {
      if (!canAddPlayerToSelection(selectedPlayerIds.length, presetMaxPlayers)) {
        setLimitHint(
          `Maximal ${presetMaxPlayers} Spieler erlaubt (${activePreset?.name ?? 'Vorlage'}).`,
        );
        return;
      }
      updatedPlayerIds = [...selectedPlayerIds, id];
      setSelectedPlayerIds(updatedPlayerIds);
    }

    if (settings.gameMode === 'teams' && teamConfig !== 'custom') {
      applyTeamModeConfig(teamConfig, updatedPlayerIds);
    }
  };

  const handleAddGroupPlayers = (group: PlayerGroup) => {
    let ids = [...group.playerIds];
    if (presetMaxPlayers != null && ids.length > presetMaxPlayers) {
      ids = ids.slice(0, presetMaxPlayers);
      setLimitHint(`Gruppe gekürzt auf ${presetMaxPlayers} Spieler (Maximum der Vorlage).`);
    } else {
      setLimitHint('');
    }
    setSelectedPlayerIds(ids);
    if (settings.gameMode === 'teams' && teamConfig !== 'custom') {
      applyTeamModeConfig(teamConfig, ids);
    }
  };

  const handleClearSelectedPlayers = () => {
    setSelectedGroupId('');
    setSelectedPlayerIds([]);
    setTeamInputs(teamInputs.map((t) => ({ ...t, playerIds: [] })));
  };

  const handleCreateInlinePlayer = (e?: React.FormEvent | React.MouseEvent) => {
    if (e) e.preventDefault();
    setInlineError('');

    const trimmed = inlinePlayerName.trim();
    if (!trimmed) return;

    if (players.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())) {
      setInlineError('Diesen Namen gibt es schon.');
      return;
    }

    setSelectedGroupId('');
    if (!canAddPlayerToSelection(selectedPlayerIds.length, presetMaxPlayers)) {
      setInlineError(`Maximal ${presetMaxPlayers} Spieler für diese Vorlage.`);
      return;
    }
    const newPlayer = onAddPlayer(trimmed);
    const updated = [...selectedPlayerIds, newPlayer.id];
    setSelectedPlayerIds(updated);
    setInlinePlayerName('');

    if (settings.gameMode === 'teams' && teamConfig !== 'custom') {
      applyTeamModeConfig(teamConfig, updated);
    }
  };

  const handleSettingsChange = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    setSettings((prev) => {
      const next = {
        ...prev,
        [key]: value,
      };

      if (key === 'gameMode') {
        if (value === 'individual') {
          setTeamConfig('custom');
          next.teamConfig = undefined;
        } else {
          setTeamConfig('2_teams');
          next.teamConfig = '2_teams';
          applyTeamModeConfig('2_teams', selectedPlayerIds);
        }
      }
      return next;
    });
  };

  const applyTeamModeConfig = (mode: string, playersList: string[]) => {
    if (mode === 'custom') return;

    const matchTeams = mode.match(/^(\d+)_teams$/);
    const matchSize = mode.match(/^(\d+)er_teams$/);

    let requiredTeamCount = 2;

    if (matchTeams) {
      requiredTeamCount = parseInt(matchTeams[1], 10);
    } else if (matchSize) {
      const groupSize = parseInt(matchSize[1], 10);
      requiredTeamCount = Math.max(2, Math.ceil(playersList.length / groupSize));
    }

    const nextTeams = Array.from({ length: requiredTeamCount }).map((_, idx) => {
      const existingTeam = teamInputs[idx];
      return {
        name: existingTeam?.name || `Team ${idx + 1}`,
        playerIds: existingTeam
          ? existingTeam.playerIds.filter((pid) => playersList.includes(pid))
          : ([] as string[]),
      };
    });

    setTeamInputs(nextTeams);
  };

  const handleAutoDistributePlayers = () => {
    if (selectedPlayerIds.length === 0) return;
    const nextTeams = teamInputs.map((t) => ({ ...t, playerIds: [] as string[] }));
    selectedPlayerIds.forEach((pId, idx) => {
      const teamIdx = idx % nextTeams.length;
      nextTeams[teamIdx].playerIds.push(pId);
    });
    setTeamInputs(nextTeams);
  };

  const getPlayerMetrics = (pId: string) => {
    const specific = getPlayerStatsForGame(pId, settings.name);
    if (specific.gamesPlayed >= 3) {
      return { winRate: specific.winRate, games: specific.gamesPlayed };
    }

    let lifetimePlayed = 0;
    let lifetimeWon = 0;
    history.forEach((game) => {
      if (game.status !== 'completed') return;
      const participated =
        game.players.some((p) => p.id === pId) ||
        game.teams.some((t) => t.playerIds.includes(pId));
      if (participated) {
        lifetimePlayed++;
        const won =
          game.winnerIds.includes(pId) ||
          game.teams.some((t) => t.playerIds.includes(pId) && game.winnerIds.includes(t.id));
        if (won) lifetimeWon++;
      }
    });

    const lifetimeWinRate = lifetimePlayed > 0 ? (lifetimeWon / lifetimePlayed) * 100 : 50;
    return { winRate: Math.round(lifetimeWinRate), games: lifetimePlayed };
  };

  const handleFairDistributeTeams = () => {
    if (selectedPlayerIds.length === 0) return;

    const N = teamInputs.length;
    const playersWithMetrics = selectedPlayerIds.map((pId) => {
      const metrics = getPlayerMetrics(pId);
      return { id: pId, winRate: metrics.winRate };
    });

    playersWithMetrics.sort((a, b) => b.winRate - a.winRate);

    const nextTeams = teamInputs.map((t) => ({ ...t, playerIds: [] as string[] }));
    const teamWinSums = new Array(N).fill(0);

    playersWithMetrics.forEach((player) => {
      const minSize = Math.min(...nextTeams.map((t) => t.playerIds.length));
      const candidateIndices: number[] = [];
      nextTeams.forEach((team, idx) => {
        if (team.playerIds.length === minSize) {
          candidateIndices.push(idx);
        }
      });

      let bestTeamIdx = candidateIndices[0];
      let minWinSum = teamWinSums[bestTeamIdx];

      candidateIndices.forEach((idx) => {
        if (teamWinSums[idx] < minWinSum) {
          minWinSum = teamWinSums[idx];
          bestTeamIdx = idx;
        }
      });

      nextTeams[bestTeamIdx].playerIds.push(player.id);
      teamWinSums[bestTeamIdx] += player.winRate;
    });

    setTeamInputs(nextTeams);
  };

  const handleRandomizeTeams = () => {
    if (selectedPlayerIds.length === 0) return;

    const nextTeams = teamInputs.map((t) => ({ ...t, playerIds: [] as string[] }));

    const shuffled = [...selectedPlayerIds];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    shuffled.forEach((pId, idx) => {
      const teamIdx = idx % nextTeams.length;
      nextTeams[teamIdx].playerIds.push(pId);
    });

    setTeamInputs(nextTeams);
  };

  const handleAddTeamInput = () => {
    const num = teamInputs.length + 1;
    setTeamInputs([...teamInputs, { name: `Team ${num}`, playerIds: [] }]);
    setTeamConfig('custom');
  };

  const handleRemoveTeamInput = (index: number) => {
    const newTeams = [...teamInputs];
    newTeams.splice(index, 1);
    setTeamInputs(newTeams);
    setTeamConfig('custom');
  };

  const handleTeamNameChange = (index: number, name: string) => {
    const newTeams = [...teamInputs];
    newTeams[index].name = name;
    setTeamInputs(newTeams);
  };

  const movePlayerToTeam = (teamIndex: number, playerId: string) => {
    const updated = teamInputs.map((team, idx) => {
      if (idx === teamIndex) {
        const isPresent = team.playerIds.includes(playerId);
        return {
          ...team,
          playerIds: isPresent ? team.playerIds : [...team.playerIds, playerId],
        };
      }
      return {
        ...team,
        playerIds: team.playerIds.filter((id) => id !== playerId),
      };
    });
    setTeamInputs(updated);
  };

  const removePlayerFromAllTeams = (playerId: string) => {
    const updated = teamInputs.map((team) => ({
      ...team,
      playerIds: team.playerIds.filter((id) => id !== playerId),
    }));
    setTeamInputs(updated);
  };

  const getPlayerStatsForGame = (playerId: string, gameName: string) => {
    const relevantGames = history.filter(
      (h) => h.settings.name.toLowerCase() === gameName.toLowerCase() && h.status === 'completed',
    );
    let gamesPlayed = 0;
    let gamesWon = 0;

    relevantGames.forEach((g) => {
      if (g.settings.gameMode === 'teams') {
        const playerTeam = g.teams.find((t) => t.playerIds.includes(playerId));
        if (playerTeam) {
          gamesPlayed++;
          if (g.winnerIds.includes(playerTeam.id)) {
            gamesWon++;
          }
        }
      } else {
        const isParticipant = g.players.some((p) => p.id === playerId);
        if (isParticipant) {
          gamesPlayed++;
          if (g.winnerIds.includes(playerId)) {
            gamesWon++;
          }
        }
      }
    });

    const winRate = gamesPlayed > 0 ? Math.round((gamesWon / gamesPlayed) * 100) : 0;
    return { gamesPlayed, gamesWon, winRate };
  };

  const buildSettingsForSession = (): GameSettings => ({
    ...settings,
    teamConfig: teamConfig !== 'custom' ? teamConfig : settings.teamConfig,
    minPlayers: presetMinPlayers,
    maxPlayers: presetMaxPlayers,
    roundLimits: presetRoundLimits,
    generalRoundLimit: presetGeneralRoundLimit,
  });

  const handleStart = () => {
    const cleanGameName = gameCustomName.trim() || 'Gruppe';

    if (!hasEnoughPlayers) {
      alert(
        `Für „${activePreset?.name ?? settings.name}“ werden mindestens ${effectiveMin} Spieler benötigt. Aktuell: ${playerCount}.`,
      );
      return;
    }

    if (settings.gameMode === 'individual') {
      if (selectedPlayerIds.length < 2 && presetMinPlayers == null) {
        alert('Bitte wähle mindestens 2 Spieler für ein Einzelspiel aus.');
        return;
      }

      const activePlayers = players.filter((p) => selectedPlayerIds.includes(p.id));

      const session: GameSession = {
        id: 'session_' + Date.now(),
        gameName: cleanGameName,
        settings: buildSettingsForSession(),
        players: activePlayers,
        teams: [],
        rounds: [],
        status: 'active',
        startedAt: new Date().toISOString(),
        winnerIds: [],
      };
      onStartGame(session);
    } else {
      if (teamInputs.length < 2) {
        alert('Bitte erstelle mindestens 2 Teams.');
        return;
      }

      const emptyTeam = teamInputs.find((t) => !t.name.trim());
      if (emptyTeam) {
        alert('Alle Teams müssen einen Namen haben.');
        return;
      }

      const unassignedTeam = teamInputs.find((t) => t.playerIds.length === 0);
      if (unassignedTeam) {
        alert(
          `Das Team "${unassignedTeam.name}" hat keine Spieler. Bitte ordne mindestens einen Spieler zu.`,
        );
        return;
      }

      const allActivePlayerIds = Array.from(new Set(teamInputs.flatMap((t) => t.playerIds)));
      const activePlayers = players.filter((p) => allActivePlayerIds.includes(p.id));

      const teamsList: Team[] = teamInputs.map((t, idx) => ({
        id: `team_${idx}_${Date.now()}`,
        name: t.name.trim(),
        playerIds: t.playerIds,
      }));

      const session: GameSession = {
        id: 'session_' + Date.now(),
        gameName: cleanGameName,
        settings: buildSettingsForSession(),
        players: activePlayers,
        teams: teamsList,
        rounds: [],
        status: 'active',
        startedAt: new Date().toISOString(),
        winnerIds: [],
      };
      onStartGame(session);
    }
  };

  const assignedPlayerIds = teamInputs.flatMap((t) => t.playerIds);
  const unassignedPlayerIds = selectedPlayerIds.filter((id) => !assignedPlayerIds.includes(id));

  const teamSizes = teamInputs.map((t) => t.playerIds.length);
  const isTeamDivisionUnequal =
    settings.gameMode === 'teams' &&
    selectedPlayerIds.length > 0 &&
    teamSizes.some((size) => size !== teamSizes[0]);

  const [draggedOverTeamIdx, setDraggedOverTeamIdx] = useState<number | null>(null);
  const [draggedOverUnassigned, setDraggedOverUnassigned] = useState<boolean>(false);

  const isCustomNameUnique = !presets.some(
    (p) => p.name.trim().toLowerCase() === gameCustomName.trim().toLowerCase(),
  );
  const isNameNotEmpty = gameCustomName.trim() !== '';
  const canSavePreset = !selectedPresetId && isNameNotEmpty && isCustomNameUnique;

  const handleSavePreset = () => {
    if (!canSavePreset) return;
    onAddPreset({
      name: gameCustomName.trim(),
      winCondition: settings.winCondition,
      targetScore: settings.targetScore,
      gameMode: settings.gameMode,
      teamConfig:
        settings.gameMode === 'teams'
          ? teamConfig !== 'custom'
            ? teamConfig
            : undefined
          : undefined,
    });
    alert(`Vorlage „${gameCustomName.trim()}“ gespeichert.`);
  };

  const gefilterteSpieler = players.filter((p) =>
    p.name.toLowerCase().includes(playerSearchQuery.toLowerCase()),
  );

  const gewaehlteSpieler = selectedPlayerIds
    .map((id) => players.find((p) => p.id === id))
    .filter((p): p is StoredPlayer => Boolean(p));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sektion-abstand)' }}>
      {/* 1 — Vorlage */}
      <section className="app-card">
        <div className="karte-kopf">
          <h2 className="karte-titel">1. Spielart</h2>
          <span className="app-badge">
            <Gamepad2 size={12} /> {activePreset?.name ?? 'Eigene Regeln'}
          </span>
        </div>

        <div className="app-field" style={{ maxWidth: 460 }}>
          <label className="app-label" htmlFor="preset-select">
            Vorlage
          </label>
          <select
            id="preset-select"
            className="app-select"
            value={selectedPresetId || 'custom'}
            onChange={(e) => {
              const val = e.target.value;
              if (val === 'custom') {
                setSelectedPresetId('');
                setGameCustomName('Eigene Regeln');
                handleSettingsChange('name', 'Eigene Regeln');
              } else {
                handleSelectPreset(val);
              }
            }}
          >
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
            <option value="custom">Eigene Regeln festlegen …</option>
          </select>
        </div>

        {activePreset &&
          (presetMinPlayers != null ||
            presetMaxPlayers != null ||
            presetRoundLimits?.length ||
            presetGeneralRoundLimit != null) && (
            <div className="zeile" style={{ marginTop: 12 }}>
              {formatPlayerCountRange(presetMinPlayers, presetMaxPlayers) && (
                <span className="app-badge">
                  {formatPlayerCountRange(presetMinPlayers, presetMaxPlayers)}
                </span>
              )}
              {presetRoundLimits?.length ? (
                <span className="app-badge">
                  Runden{' '}
                  {[...presetRoundLimits]
                    .sort((a, b) => a.playerCount - b.playerCount)
                    .map((r) => `${r.playerCount}→${r.maxRounds}`)
                    .join(' · ')}
                </span>
              ) : null}
              {presetGeneralRoundLimit != null && (
                <span className="app-badge">Runden generell {presetGeneralRoundLimit}</span>
              )}
            </div>
          )}
      </section>

      {/* 2 — Parameter */}
      <section className="app-card">
        <div className="karte-kopf">
          <h2 className="karte-titel">2. Regeln</h2>
          <span className="app-badge">
            <Target size={12} /> {settings.name}
          </span>
        </div>

        <div className="app-grid app-grid--2" style={{ maxWidth: 760 }}>
          {!selectedPresetId && (
            <div className="app-field">
              <label className="app-label" htmlFor="game-custom-name">
                Name der Runde
              </label>
              <input
                type="text"
                id="game-custom-name"
                className="app-input"
                value={gameCustomName}
                onChange={(e) => setGameCustomName(e.target.value)}
                placeholder="z. B. Skat am Dienstag"
              />
            </div>
          )}

          <div className="app-field">
            <label className="app-label" htmlFor="game-win-condition">
              Gewinnregel
            </label>
            <select
              id="game-win-condition"
              className="app-select"
              value={settings.winCondition}
              onChange={(e) => handleSettingsChange('winCondition', e.target.value as any)}
            >
              <option value="highest_wins">Höchste Punktzahl gewinnt</option>
              <option value="lowest_wins">Niedrigste Punktzahl gewinnt</option>
              <option value="first_to_target">Wer das Ziel zuerst erreicht</option>
              <option value="exceeds_target_ends">Ziel erreicht, niedrigste gewinnt</option>
            </select>
          </div>

          <div className="app-field">
            <label className="app-label" htmlFor="game-target-score">
              Zielpunktzahl
            </label>
            <input
              type="number"
              id="game-target-score"
              className="app-input"
              disabled={
                settings.winCondition === 'highest_wins' || settings.winCondition === 'lowest_wins'
              }
              value={settings.targetScore ?? ''}
              onChange={(e) =>
                handleSettingsChange(
                  'targetScore',
                  e.target.value === '' ? null : parseInt(e.target.value, 10),
                )
              }
              placeholder="ohne Ziel"
            />
          </div>
        </div>

        <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
          <span className="app-label">Zählmodus</span>
          <div className="zeile" style={{ marginTop: 8, gap: 10 }}>
            {(
              [
                ['individual', 'Jeder gegen jeden'],
                ['teams', 'In Teams'],
              ] as const
            ).map(([wert, text]) => (
              <label
                key={wert}
                className="app-badge"
                style={{
                  cursor: 'pointer',
                  padding: '8px 12px',
                  fontSize: 12.5,
                  gap: 8,
                  background: settings.gameMode === wert ? 'var(--accent-soft)' : 'var(--surface-2)',
                  color: settings.gameMode === wert ? 'var(--accent-ink)' : 'var(--muted)',
                  borderColor: settings.gameMode === wert ? 'transparent' : 'var(--line)',
                }}
              >
                <input
                  type="radio"
                  name="gameMode"
                  id={`mode-${wert}`}
                  checked={settings.gameMode === wert}
                  onChange={() => handleSettingsChange('gameMode', wert)}
                  style={{ accentColor: 'var(--accent)' }}
                />
                {text}
              </label>
            ))}
          </div>

          {settings.gameMode === 'teams' && (
            <div className="app-field" style={{ marginTop: 14, maxWidth: 420 }}>
              <label className="app-label" htmlFor="team-config">
                Teamaufteilung
              </label>
              <select
                id="team-config"
                className="app-select"
                value={teamConfig}
                onChange={(e) => {
                  setTeamConfig(e.target.value);
                  applyTeamModeConfig(e.target.value, selectedPlayerIds);
                }}
              >
                {TEAM_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </section>

      {/* 3 — Spieler */}
      <section className="app-card">
        <div className="karte-kopf">
          <h2 className="karte-titel">
            3. {settings.gameMode === 'teams' ? 'Spieler und Teams' : 'Spieler'}
          </h2>
          <div className="zeile">
            <span
              className={`app-badge${!hasEnoughPlayers && activePreset ? ' app-badge--warn' : ''}`}
            >
              {settings.gameMode === 'individual'
                ? `${playerCount}${presetMaxPlayers != null ? ` / ${presetMaxPlayers}` : ''} Spieler`
                : `${assignedPlayerIds.length} von ${playerCount} zugewiesen`}
            </span>
            {selectedPlayerIds.length > 0 && (
              <button
                type="button"
                className="btn btn-ghost"
                style={{ minHeight: 28, padding: '4px 10px', fontSize: 11.5 }}
                onClick={handleClearSelectedPlayers}
              >
                <X size={12} /> Auswahl leeren
              </button>
            )}
          </div>
        </div>

        {!hasEnoughPlayers && (
          <div className="app-badge app-badge--warn" style={{ marginBottom: 14, fontSize: 12, padding: '8px 11px' }}>
            <ShieldAlert size={14} /> Noch {playersStillNeeded} Spieler bis zum Minimum von{' '}
            {effectiveMin}
            {activePreset ? ` für „${activePreset.name}“` : ''}.
          </div>
        )}

        {presetMaxPlayers != null && playerCount >= presetMaxPlayers && (
          <div className="app-badge" style={{ marginBottom: 14, fontSize: 12, padding: '8px 11px' }}>
            <UserPlus size={14} /> Maximal {presetMaxPlayers} Spieler für diese Vorlage erreicht.
          </div>
        )}

        {limitHint && (
          <p className="hinweis" style={{ color: 'var(--danger)', marginBottom: 12 }}>
            {limitHint}
          </p>
        )}

        {maxRoundsPreview != null && playerCount > 0 && (
          <p className="hinweis" style={{ marginBottom: 12 }}>
            Bei {playerCount} Spielern endet die Runde nach höchstens {maxRoundsPreview} Runden.
          </p>
        )}

        {groups.length > 0 && (
          <div className="app-field" style={{ maxWidth: 460, marginBottom: 14 }}>
            <label className="app-label" htmlFor="group-select">
              Gruppe übernehmen
            </label>
            <select
              id="group-select"
              className="app-select"
              value={selectedGroupId}
              onChange={(e) => {
                const val = e.target.value;
                if (val) {
                  const group = groups.find((g) => g.id === val);
                  if (group) handleAddGroupPlayers(group);
                } else {
                  handleClearSelectedPlayers();
                }
              }}
            >
              <option value="">— keine Gruppe —</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.playerIds.length})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Auswahl */}
        <div className="app-field" style={{ position: 'relative', maxWidth: 460 }} ref={dropdownRef}>
          <span className="app-label">Spieler wählen</span>
          <button
            id="multi-player-select-trigger"
            type="button"
            className="app-input"
            style={{ textAlign: 'left', display: 'flex', justifyContent: 'space-between', gap: 8, cursor: 'pointer' }}
            onClick={() => setIsPlayerDropdownOpen(!isPlayerDropdownOpen)}
            aria-expanded={isPlayerDropdownOpen}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {selectedPlayerIds.length === 0
                ? 'Noch niemand gewählt'
                : `${selectedPlayerIds.length} gewählt`}
            </span>
            <span style={{ color: 'var(--muted)' }}>{isPlayerDropdownOpen ? '▲' : '▼'}</span>
          </button>

          {isPlayerDropdownOpen && (
            <div
              className="app-card"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: 'calc(100% + 4px)',
                zIndex: 50,
                boxShadow: '0 18px 40px rgb(0 0 0 / 0.35)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                maxHeight: 320,
                padding: 12,
              }}
            >
              <input
                type="text"
                className="app-input"
                placeholder="Suchen …"
                value={playerSearchQuery}
                onChange={(e) => setPlayerSearchQuery(e.target.value)}
              />
              <div className="zeile" style={{ justifyContent: 'space-between', fontSize: 11 }}>
                <span className="app-label">{gefilterteSpieler.length} Treffer</span>
                <div className="zeile" style={{ gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ minHeight: 24, padding: '2px 8px', fontSize: 11 }}
                    disabled={!canAddMorePlayers}
                    onClick={() => {
                      let next = Array.from(
                        new Set([...selectedPlayerIds, ...gefilterteSpieler.map((p) => p.id)]),
                      );
                      if (presetMaxPlayers != null && next.length > presetMaxPlayers) {
                        next = next.slice(0, presetMaxPlayers);
                        setLimitHint(`Nur ${presetMaxPlayers} Spieler erlaubt — Auswahl begrenzt.`);
                      }
                      setSelectedPlayerIds(next);
                      if (settings.gameMode === 'teams' && teamConfig !== 'custom') {
                        applyTeamModeConfig(teamConfig, next);
                      }
                    }}
                  >
                    Alle
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ minHeight: 24, padding: '2px 8px', fontSize: 11 }}
                    onClick={handleClearSelectedPlayers}
                  >
                    Leeren
                  </button>
                </div>
              </div>

              <div style={{ overflowY: 'auto' }}>
                {players.length === 0 ? (
                  <p className="hinweis">Noch keine Spieler angelegt.</p>
                ) : gefilterteSpieler.length === 0 ? (
                  <p className="hinweis">Kein Treffer.</p>
                ) : (
                  gefilterteSpieler.map((p) => {
                    const isSelected = selectedPlayerIds.includes(p.id);
                    const isDisabled = !isSelected && !canAddMorePlayers;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => togglePlayerSelection(p.id)}
                        className="app-nav-item"
                        style={{
                          width: '100%',
                          justifyContent: 'space-between',
                          opacity: isDisabled ? 0.4 : 1,
                          cursor: isDisabled ? 'not-allowed' : 'pointer',
                        }}
                      >
                        <span>{p.name}</span>
                        <span
                          style={{
                            display: 'grid',
                            placeItems: 'center',
                            width: 18,
                            height: 18,
                            borderRadius: 4,
                            border: '1px solid ' + (isSelected ? 'var(--accent)' : 'var(--line-strong)'),
                            background: isSelected ? 'var(--accent)' : 'transparent',
                            color: 'var(--on-accent)',
                          }}
                        >
                          {isSelected && <Check size={12} />}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {gewaehlteSpieler.length > 0 && (
          <div className="zeile" style={{ marginTop: 12 }}>
            {gewaehlteSpieler.map((p) => (
              <span key={p.id} className="app-badge" style={{ paddingRight: 6 }}>
                {p.name}
                <button
                  type="button"
                  className="app-iconbtn"
                  style={{ width: 18, height: 18, border: 0, background: 'transparent' }}
                  aria-label={`${p.name} abwählen`}
                  onClick={() => togglePlayerSelection(p.id)}
                >
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="zeile" style={{ marginTop: 14, maxWidth: 460 }}>
          <input
            type="text"
            id="inline-player-input"
            className="app-input"
            style={{ flex: '1 1 auto' }}
            value={inlinePlayerName}
            onChange={(e) => {
              setInlinePlayerName(e.target.value);
              if (inlineError) setInlineError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreateInlinePlayer(e);
            }}
            placeholder="Neuen Spieler anlegen …"
            aria-label="Neuer Spieler"
          />
          <button
            id="inline-player-submit"
            type="button"
            className="btn btn-outline"
            disabled={!canAddMorePlayers}
            onClick={handleCreateInlinePlayer}
          >
            <Plus size={14} /> Anlegen
          </button>
        </div>
        {inlineError && (
          <p className="hinweis" style={{ color: 'var(--danger)', marginTop: 6 }}>
            {inlineError}
          </p>
        )}

        {/* Teams */}
        {settings.gameMode === 'teams' && (
          <div style={{ marginTop: 'var(--sektion-abstand)' }}>
            <div className="zeile" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
              <span className="app-label">Team-Aufstellung</span>
              <div className="zeile" style={{ gap: 6 }}>
                <button type="button" className="btn btn-ghost" onClick={handleAutoDistributePlayers}>
                  <ArrowUpDown size={14} /> Der Reihe nach
                </button>
                <button type="button" className="btn btn-ghost" onClick={handleFairDistributeTeams}>
                  <Award size={14} /> Fair
                </button>
                <button type="button" className="btn btn-ghost" onClick={handleRandomizeTeams}>
                  <Shuffle size={14} /> Zufällig
                </button>
                <button type="button" className="btn btn-ghost" onClick={handleAddTeamInput}>
                  <Plus size={14} /> Team
                </button>
              </div>
            </div>

            {isTeamDivisionUnequal && (
              <div
                className="app-badge app-badge--warn"
                style={{ marginBottom: 12, padding: '8px 11px', fontSize: 12 }}
              >
                <ShieldAlert size={14} /> Teams ungleich groß:{' '}
                {teamInputs.map((t) => `${t.name} ${t.playerIds.length}`).join(' · ')}
              </div>
            )}

            {selectedPlayerIds.length === 0 ? (
              <div className="app-leer">
                <Users size={22} style={{ color: 'var(--muted)', marginBottom: 6 }} />
                <p style={{ margin: 0 }}>
                  Erst Spieler wählen, dann hier auf die Teams verteilen.
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDraggedOverUnassigned(true);
                  }}
                  onDragLeave={() => setDraggedOverUnassigned(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDraggedOverUnassigned(false);
                    const pId = e.dataTransfer.getData('text/plain');
                    if (pId) removePlayerFromAllTeams(pId);
                  }}
                  style={{
                    minHeight: 62,
                    padding: 12,
                    borderRadius: 'var(--radius)',
                    border: `1px dashed ${draggedOverUnassigned ? 'var(--accent)' : 'var(--line-strong)'}`,
                    background: draggedOverUnassigned ? 'var(--accent-soft)' : 'var(--surface-2)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 8,
                    alignItems: 'center',
                  }}
                >
                  {unassignedPlayerIds.length === 0 ? (
                    <p className="hinweis" style={{ margin: '0 auto' }}>
                      Alle gewählten Spieler sind zugeteilt. Hierher ziehen, um sie wieder zu lösen.
                    </p>
                  ) : (
                    unassignedPlayerIds.map((pId) => {
                      const p = players.find((pl) => pl.id === pId);
                      if (!p) return null;
                      const stats = getPlayerStatsForGame(pId, settings.name);
                      return (
                        <button
                          key={pId}
                          type="button"
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', pId);
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                          onClick={() => {
                            const minTeamIdx = teamInputs.reduce(
                              (minIdx, team, currentIdx, arr) =>
                                team.playerIds.length < arr[minIdx].playerIds.length
                                  ? currentIdx
                                  : minIdx,
                              0,
                            );
                            movePlayerToTeam(minTeamIdx, pId);
                          }}
                          className="app-badge"
                          style={{ cursor: 'grab', padding: '6px 10px', fontSize: 12.5 }}
                          title={`${stats.gamesPlayed} Spiele, ${stats.gamesWon} Siege (${stats.winRate} %)`}
                        >
                          <strong>{p.name}</strong>
                          <span className="zahl" style={{ fontSize: 10.5 }}>
                            {stats.winRate} %
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                {teamInputs.map((val, teamIdx) => {
                  const isOver = draggedOverTeamIdx === teamIdx;
                  return (
                    <div
                      key={teamIdx}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDraggedOverTeamIdx(teamIdx);
                      }}
                      onDragLeave={() => {
                        if (draggedOverTeamIdx === teamIdx) setDraggedOverTeamIdx(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDraggedOverTeamIdx(null);
                        const pId = e.dataTransfer.getData('text/plain');
                        if (pId) movePlayerToTeam(teamIdx, pId);
                      }}
                      className="app-card"
                      style={{
                        padding: 0,
                        borderColor: isOver ? 'var(--accent)' : 'var(--line)',
                        background: isOver ? 'var(--accent-soft)' : 'var(--surface)',
                      }}
                    >
                      <div
                        className="zeile"
                        style={{
                          justifyContent: 'space-between',
                          padding: '10px 12px',
                          borderBottom: '1px solid var(--line)',
                          background: 'var(--surface-2)',
                        }}
                      >
                        <input
                          type="text"
                          id={`team-name-input-${teamIdx}`}
                          value={val.name}
                          onChange={(e) => handleTeamNameChange(teamIdx, e.target.value)}
                          placeholder="Teamname"
                          aria-label={`Name von Team ${teamIdx + 1}`}
                          style={{
                            background: 'transparent',
                            border: '1px solid transparent',
                            borderRadius: 'var(--radius-sm)',
                            padding: '3px 6px',
                            fontWeight: 600,
                            fontSize: 13.5,
                            flex: '1 1 auto',
                            minWidth: 0,
                          }}
                        />
                        <div className="zeile" style={{ gap: 8 }}>
                          <span className="app-badge">{val.playerIds.length} Spieler</span>
                          {teamInputs.length > 2 && (
                            <button
                              type="button"
                              className="app-iconbtn"
                              style={{ width: 26, height: 26 }}
                              aria-label={`Team ${val.name} entfernen`}
                              onClick={() => handleRemoveTeamInput(teamIdx)}
                            >
                              <Trash size={13} />
                            </button>
                          )}
                        </div>
                      </div>

                      <div style={{ overflowX: 'auto' }}>
                        <table className="app-table">
                          <thead>
                            <tr>
                              <th>Mitglied</th>
                              <th style={{ textAlign: 'center' }}>Spiele</th>
                              <th style={{ textAlign: 'center' }}>Siege</th>
                              <th style={{ textAlign: 'center' }}>Quote</th>
                              <th style={{ textAlign: 'right' }}> </th>
                            </tr>
                          </thead>
                          <tbody>
                            {val.playerIds.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="hinweis" style={{ textAlign: 'center' }}>
                                  Noch niemand hier — Spieler aus dem Pool herüberziehen.
                                </td>
                              </tr>
                            ) : (
                              val.playerIds.map((pId) => {
                                const p = players.find((pl) => pl.id === pId);
                                if (!p) return null;
                                const stats = getPlayerStatsForGame(pId, settings.name);
                                return (
                                  <tr
                                    key={pId}
                                    draggable
                                    onDragStart={(e) => {
                                      e.dataTransfer.setData('text/plain', pId);
                                      e.dataTransfer.effectAllowed = 'move';
                                    }}
                                    style={{ cursor: 'grab' }}
                                  >
                                    <td style={{ fontWeight: 600 }}>{p.name}</td>
                                    <td className="zahl" style={{ textAlign: 'center' }}>
                                      {stats.gamesPlayed}
                                    </td>
                                    <td
                                      className="zahl"
                                      style={{ textAlign: 'center', color: 'var(--success)' }}
                                    >
                                      {stats.gamesWon}
                                    </td>
                                    <td
                                      className="zahl"
                                      style={{ textAlign: 'center', color: 'var(--accent)' }}
                                    >
                                      {stats.gamesPlayed > 0 ? `${stats.winRate} %` : '—'}
                                    </td>
                                    <td style={{ textAlign: 'right' }}>
                                      <button
                                        type="button"
                                        className="btn btn-ghost"
                                        style={{ minHeight: 24, padding: '2px 8px', fontSize: 11 }}
                                        onClick={() => removePlayerFromAllTeams(pId)}
                                      >
                                        Entfernen
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Abschluss */}
      <div className="zeile" style={{ justifyContent: 'space-between', gap: 12 }}>
        <div className="zeile">
          {!selectedPresetId && (
            <button
              id="save-custom-preset-btn"
              type="button"
              className="btn btn-outline"
              disabled={!canSavePreset}
              onClick={handleSavePreset}
              title={
                !isNameNotEmpty
                  ? 'Erst einen Namen eingeben'
                  : !isCustomNameUnique
                    ? 'Diesen Namen gibt es schon'
                    : 'Regeln als Vorlage speichern'
              }
            >
              <Save size={15} /> Als Vorlage speichern
            </button>
          )}
        </div>

        <button
          id="start-game-btn"
          type="button"
          className="btn"
          disabled={!hasEnoughPlayers}
          onClick={handleStart}
          title={!hasEnoughPlayers ? `Mindestens ${effectiveMin} Spieler nötig` : 'Runde starten'}
          style={{ minHeight: 46, padding: '12px 22px', fontSize: 14.5 }}
        >
          <Play size={16} /> Runde starten
        </button>
      </div>
    </div>
  );
}
