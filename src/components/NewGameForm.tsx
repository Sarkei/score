import React, { useState, useEffect, useMemo } from 'react';
import { StoredPlayer, GameSettings, GameSession, Team, GamePreset, PlayerGroup } from '../types';
import { Target, Users, ShieldAlert, Award, Play, Plus, Trash, Check, X, ArrowUpDown, Shuffle, Save, UserPlus } from 'lucide-react';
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
  history: GameSession[]; // Passed history to calculate specific game stats
  onStartGame: (session: GameSession) => void;
  onAddPlayer: (name: string) => StoredPlayer; // Allows inline creation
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
  // Preset or Custom setup
  const [selectedPresetId, setSelectedPresetId] = useState<string>('');
  const [gameCustomName, setGameCustomName] = useState('Spielerunde');
  const [settings, setSettings] = useState<GameSettings>({
    name: 'Sonstiges',
    winCondition: 'highest_wins',
    targetScore: null,
    gameMode: 'individual',
    teamConfig: undefined,
  });

  // Track team settings
  const [teamConfig, setTeamConfig] = useState<string>('custom'); // 'custom', '2_teams', '2er_teams', '3_teams', '3er_teams', etc.

  // Player search/selection
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const [inlinePlayerName, setInlinePlayerName] = useState('');
  const [inlineError, setInlineError] = useState('');
  const [limitHint, setLimitHint] = useState('');

  const activePreset = useMemo(
    () => (selectedPresetId ? presets.find((p) => p.id === selectedPresetId) : null),
    [selectedPresetId, presets]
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
    presetGeneralRoundLimit
  );

  // Multiselect dropdown and group selection state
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

  // Sync selected players back to group dropdown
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
    if (matchedGroup) {
      setSelectedGroupId(matchedGroup.id);
    } else {
      setSelectedGroupId('');
    }
  }, [selectedPlayerIds, groups]);

  // Sync saved template detection automatically
  useEffect(() => {
    if (!selectedPresetId) {
      const matchedPreset = presets.find(
        (p) => p.name.trim().toLowerCase() === gameCustomName.trim().toLowerCase()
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

  // Sync with first loaded preset if none is currently selected
  useEffect(() => {
    if (presets.length > 0 && !selectedPresetId) {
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
      if (first.gameMode === 'teams') {
        setTeamConfig(first.teamConfig || '2_teams');
      } else {
        setTeamConfig('custom');
      }
    }
  }, [presets, selectedPresetId]);

  // Zu viele Spieler entfernen, wenn Maximalgrenze der Vorlage sinkt
  useEffect(() => {
    if (presetMaxPlayers != null && selectedPlayerIds.length > presetMaxPlayers) {
      setSelectedPlayerIds(selectedPlayerIds.slice(0, presetMaxPlayers));
      setLimitHint(`Maximal ${presetMaxPlayers} Spieler für diese Vorlage.`);
    }
  }, [presetMaxPlayers, selectedPresetId]);

  // Team configurations (only relevant if settings.gameMode is 'teams')
  const [teamInputs, setTeamInputs] = useState<Array<{ name: string; playerIds: string[] }>>([
    { name: 'Team Rot', playerIds: [] },
    { name: 'Team Blau', playerIds: [] },
  ]);

  // Options list for teams up to 10
  const TEAM_OPTIONS = [
    { value: 'custom', label: 'Eigene Team-Einteilung' },
    ...Array.from({ length: 9 }).flatMap((_, i) => {
      const num = i + 2; // from 2 to 10
      return [
        { value: `${num}_teams`, label: `${num} Teams (Feste Gruppenanzahl)` },
        { value: `${num}er_teams`, label: `${num}er Teams (${num}er-Gruppengröße)` },
      ];
    }),
  ];

  // Handle Preset selection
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

  // Toggle player selection for individual mode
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
        }))
      );
    } else {
      if (!canAddPlayerToSelection(selectedPlayerIds.length, presetMaxPlayers)) {
        setLimitHint(
          `Maximal ${presetMaxPlayers} Spieler erlaubt (${activePreset?.name ?? 'Vorlage'}).`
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

  // Set players from a saved Spielergruppe directly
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
    setSelectedGroupId(''); // Deselect group dropdown as requested!
    setSelectedPlayerIds([]);
    setTeamInputs(teamInputs.map(t => ({ ...t, playerIds: [] })));
  };

  // Inline player creator
  const handleCreateInlinePlayer = (e?: React.FormEvent | React.MouseEvent) => {
    if (e) e.preventDefault();
    setInlineError('');

    const trimmed = inlinePlayerName.trim();
    if (!trimmed) return;

    if (players.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())) {
      setInlineError('Namen gibt es bereits!');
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
      
      // If switching game mode to individual, clear team config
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

  // Dynamically initialize team count and layout based on selected Mode Choice
  const applyTeamModeConfig = (mode: string, playersList: string[]) => {
    if (mode === 'custom') return;

    const matchTeams = mode.match(/^(\d+)_teams$/);
    const matchSize = mode.match(/^(\d+)er_teams$/);

    let requiredTeamCount = 2;

    if (matchTeams) {
      requiredTeamCount = parseInt(matchTeams[1], 10);
    } else if (matchSize) {
      const groupSize = parseInt(matchSize[1], 10);
      const playerCount = playersList.length;
      requiredTeamCount = Math.max(2, Math.ceil(playerCount / groupSize));
    }

    // Generate teams
    const nextTeams = Array.from({ length: requiredTeamCount }).map((_, idx) => {
      const existingTeam = teamInputs[idx];
      return {
        name: existingTeam?.name || `Team ${idx + 1}`,
        playerIds: existingTeam ? existingTeam.playerIds.filter(pid => playersList.includes(pid)) : [] as string[],
      };
    });

    setTeamInputs(nextTeams);
  };

  // Distribute all selected players auto-magically into preset teams equally!
  const handleAutoDistributePlayers = () => {
    if (selectedPlayerIds.length === 0) return;
    
    // Copy teamInputs
    const nextTeams = teamInputs.map(t => ({ ...t, playerIds: [] as string[] }));
    
    // Simple round-robin distribution
    selectedPlayerIds.forEach((pId, idx) => {
      const teamIdx = idx % nextTeams.length;
      nextTeams[teamIdx].playerIds.push(pId);
    });

    setTeamInputs(nextTeams);
  };

  // Helper to get comprehensive metrics for a player (either specific game stats or lifetime fallback)
  const getPlayerMetrics = (pId: string) => {
    const specific = getPlayerStatsForGame(pId, settings.name);
    // If the player has some games played in this specific preset, use it
    if (specific.gamesPlayed >= 3) {
      return { winRate: specific.winRate, games: specific.gamesPlayed };
    }

    // Otherwise, fallback to lifetime win rate from history
    let lifetimePlayed = 0;
    let lifetimeWon = 0;
    history.forEach((game) => {
      if (game.status !== 'completed') return;
      const participated =
        game.players.some((p) => p.id === pId) ||
        game.teams.some((t) => t.playerIds.includes(pId));
      if (participated) {
        lifetimePlayed++;
        const won = game.winnerIds.includes(pId) ||
                    game.teams.some((t) => t.playerIds.includes(pId) && game.winnerIds.includes(t.id));
        if (won) lifetimeWon++;
      }
    });

    const lifetimeWinRate = lifetimePlayed > 0 ? (lifetimeWon / lifetimePlayed) * 100 : 50; // default to 50% if unplayed
    return { winRate: Math.round(lifetimeWinRate), games: lifetimePlayed };
  };

  // Distribute players such that the sum of winrates in each team is balanced (equal sizes)
  const handleFairDistributeTeams = () => {
    if (selectedPlayerIds.length === 0) return;

    const N = teamInputs.length;
    const playersWithMetrics = selectedPlayerIds.map(pId => {
      const metrics = getPlayerMetrics(pId);
      return { id: pId, winRate: metrics.winRate };
    });

    // Sort players descending by winRate
    playersWithMetrics.sort((a, b) => b.winRate - a.winRate);

    // Initialize empty playerIds for each team
    const nextTeams = teamInputs.map(t => ({ ...t, playerIds: [] as string[] }));
    const teamWinSums = new Array(N).fill(0);

    // Greedy distribution preserving identical sized teams (diff max 1)
    playersWithMetrics.forEach((player) => {
      // Find the minimum size among teams
      const minSize = Math.min(...nextTeams.map(t => t.playerIds.length));
      
      // Filter teams that currently have this minimum size
      const candidateIndices: number[] = [];
      nextTeams.forEach((team, idx) => {
        if (team.playerIds.length === minSize) {
          candidateIndices.push(idx);
        }
      });

      // From candidate teams, greedy grab the one with the lowest sum of win rates
      let bestTeamIdx = candidateIndices[0];
      let minWinSum = teamWinSums[bestTeamIdx];

      candidateIndices.forEach((idx) => {
        if (teamWinSums[idx] < minWinSum) {
          minWinSum = teamWinSums[idx];
          bestTeamIdx = idx;
        }
      });

      // Assign player to the chosen team
      nextTeams[bestTeamIdx].playerIds.push(player.id);
      teamWinSums[bestTeamIdx] += player.winRate;
    });

    setTeamInputs(nextTeams);
  };

  // Shuffle and randomize selected players to teams equally
  const handleRandomizeTeams = () => {
    if (selectedPlayerIds.length === 0) return;
    
    // Copy teamInputs
    const nextTeams = teamInputs.map(t => ({ ...t, playerIds: [] as string[] }));
    
    // Fisher-Yates Shuffle
    const shuffled = [...selectedPlayerIds];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    // Distribute shuffled players round-robin
    shuffled.forEach((pId, idx) => {
      const teamIdx = idx % nextTeams.length;
      nextTeams[teamIdx].playerIds.push(pId);
    });

    setTeamInputs(nextTeams);
  };

  // Add / Remove Teams manually
  const handleAddTeamInput = () => {
    const num = teamInputs.length + 1;
    setTeamInputs([...teamInputs, { name: `Team ${num}`, playerIds: [] }]);
    setTeamConfig('custom'); // revert to custom/manual mode
  };

  const handleRemoveTeamInput = (index: number) => {
    const newTeams = [...teamInputs];
    newTeams.splice(index, 1);
    setTeamInputs(newTeams);
    setTeamConfig('custom'); // revert to custom/manual mode
  };

  const handleTeamNameChange = (index: number, name: string) => {
    const newTeams = [...teamInputs];
    newTeams[index].name = name;
    setTeamInputs(newTeams);
  };

  // Force move a player to a specific team (assigning them and removing from others)
  const movePlayerToTeam = (teamIndex: number, playerId: string) => {
    const updated = teamInputs.map((team, idx) => {
      if (idx === teamIndex) {
        const isPresent = team.playerIds.includes(playerId);
        return {
          ...team,
          playerIds: isPresent ? team.playerIds : [...team.playerIds, playerId],
        };
      } else {
        return {
          ...team,
          playerIds: team.playerIds.filter(id => id !== playerId),
        };
      }
    });
    setTeamInputs(updated);
  };

  // Remove a player entirely from all teams (returns them to unassigned pool)
  const removePlayerFromAllTeams = (playerId: string) => {
    const updated = teamInputs.map((team) => ({
      ...team,
      playerIds: team.playerIds.filter(id => id !== playerId),
    }));
    setTeamInputs(updated);
  };

  // Game-specific statistics calculation helper
  const getPlayerStatsForGame = (playerId: string, gameName: string) => {
    const relevantGames = history.filter(
      (h) => h.settings.name.toLowerCase() === gameName.toLowerCase() && h.status === 'completed'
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

  // Check validations & start game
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
        `Für „${activePreset?.name ?? settings.name}“ werden mindestens ${effectiveMin} Spieler benötigt. Aktuell: ${playerCount}.`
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
      // Team mode validations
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
        alert(`Das Team "${unassignedTeam.name}" hat keine Spieler. Bitte ordne mindestens einen Spieler zu.`);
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

  // Helper variables for layout warnings
  const assignedPlayerIds = teamInputs.flatMap(t => t.playerIds);
  const unassignedPlayerIds = selectedPlayerIds.filter(id => !assignedPlayerIds.includes(id));

  // Inequality Warning computation
  const teamSizes = teamInputs.map(t => t.playerIds.length);
  const isTeamDivisionUnequal = settings.gameMode === 'teams' && selectedPlayerIds.length > 0 && teamSizes.some(size => size !== teamSizes[0]);

  // Drag visual highlight state
  const [draggedOverTeamIdx, setDraggedOverTeamIdx] = useState<number | null>(null);
  const [draggedOverUnassigned, setDraggedOverUnassigned] = useState<boolean>(false);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-sans font-semibold text-slate-900 dark:text-slate-50 tracking-tight">
          Neues Spiel starten
        </h2>
        <p className="text-sm font-sans text-slate-500">
          Wähle ein schnelles Spiel-Preset oder erstelle deine eigenen Punkterunde-Regeln.
        </p>
      </div>

      {/* Select Dropdown for game presets */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 shadow-sm">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <Gamepad2Icon className="w-4 h-4 text-indigo-500 animate-pulse" />
          <h3 className="text-xs font-mono font-medium text-slate-400 dark:text-slate-500 uppercase tracking-widest block">
            1. Spieltyp / Regel-Vorlage
          </h3>
        </div>

        <div className="space-y-2 max-w-xl">
          <label htmlFor="preset-select" className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
            Wähle eine Spielvorlage (z.B. Kniffel, Rommé, Catan, Skat oder Doppelkopf)
          </label>
          <select
            id="preset-select"
            value={selectedPresetId}
            onChange={(e) => {
              const val = e.target.value;
              if (val === 'custom') {
                setSelectedPresetId('');
                handleSettingsChange('name', 'Eigene Regeln');
              } else {
                handleSelectPreset(val);
              }
            }}
            className="w-full max-w-full px-3.5 py-2.5 bg-slate-50/50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold font-sans transition-all text-ellipsis overflow-hidden"
          >
            {presets.map((p) => {
              return (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              );
            })}
            <option value="custom">Eigene Spielregeln festlegen &gt;</option>
          </select>
          {activePreset && (presetMinPlayers != null || presetMaxPlayers != null || presetRoundLimits?.length || presetGeneralRoundLimit != null) && (
            <div className="mt-2 p-3 rounded-lg bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 text-xs text-slate-600 dark:text-slate-350 space-y-1">
              {formatPlayerCountRange(presetMinPlayers, presetMaxPlayers) && (
                <p>
                  <strong>Spieler:</strong> {formatPlayerCountRange(presetMinPlayers, presetMaxPlayers)}
                </p>
              )}
              {presetRoundLimits?.length ? (
                <p>
                  <strong>Runden:</strong>{' '}
                  {presetRoundLimits
                    .sort((a, b) => a.playerCount - b.playerCount)
                    .map((r) => `${r.playerCount}→${r.maxRounds}`)
                    .join(' · ')}
                </p>
              ) : null}
              {presetGeneralRoundLimit != null && (
                <p>
                  <strong>Runden (generell):</strong> {presetGeneralRoundLimit}
                </p>
              )}
            </div>
          )}
        </div>
      </div>



      {/* Rules Details */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 shadow-sm">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <Target className="w-4 h-4 text-emerald-500" />
          <h3 className="text-xs font-mono font-medium text-slate-400 dark:text-slate-500 uppercase tracking-widest block">
            2. Match-Parameter ({settings.name})
          </h3>
        </div>

        {/* 
          - Match-Bezeichnung completely removed when a preset is selected.
          - Displayed ONLY when "Eigene Spielregeln festlegen" is chosen (!selectedPresetId / custom mode).
          - Gewinnregel and Zielpunkt-Schwelle are vertically underneath each other (stacked).
        */}
        <div className={!selectedPresetId ? "grid grid-cols-1 md:grid-cols-2 gap-4" : "max-w-xl"}>
          {!selectedPresetId && (
            <div className="space-y-1">
              <label htmlFor="game-custom-name" className="text-[10px] font-mono font-medium text-slate-450 dark:text-slate-500 uppercase block">
                Match-Bezeichnung (Anzeige)
              </label>
              <input
                type="text"
                id="game-custom-name"
                value={gameCustomName}
                onChange={(e) => {
                  setGameCustomName(e.target.value);
                }}
                placeholder="z. B. Skat am Dienstag, Kniffel-Session"
                className="w-full px-3 py-2 bg-slate-50/50 dark:bg-slate-950 border border-slate-200 dark:border-slate-850 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold"
              />
            </div>
          )}

          <div className="space-y-3.5">
            <div className="space-y-1">
              <label htmlFor="game-win-condition" className="text-[10px] font-mono font-medium text-slate-450 dark:text-slate-500 uppercase block">
                Gewinnregel
              </label>
              <select
                id="game-win-condition"
                value={settings.winCondition}
                onChange={(e) => handleSettingsChange('winCondition', e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50/50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
              >
                <option value="highest_wins">Höchste Pkt. gewinnt</option>
                <option value="lowest_wins">Niedrigste Pkt. gewinnt</option>
                <option value="first_to_target">Zielpunkt-Erster gewinnt</option>
                <option value="exceeds_target_ends">Ziel-Ende (Niedrigste gewinnt)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="game-target-score" className="text-[10px] font-mono font-medium text-slate-450 dark:text-slate-500 uppercase block">
                Ziel-Punkteschwelle
              </label>
              <input
                type="number"
                id="game-target-score"
                disabled={settings.winCondition === 'highest_wins' || settings.winCondition === 'lowest_wins'}
                value={settings.targetScore ?? ''}
                onChange={(e) =>
                  handleSettingsChange(
                    'targetScore',
                    e.target.value === '' ? null : parseInt(e.target.value, 10)
                  )
                }
                placeholder="Inaktiv bei offen"
                className="w-full px-3 py-2 bg-slate-50/50 dark:bg-slate-950 disabled:opacity-40 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Zähl-Modus selection inside Card 2 */}
        <div className="space-y-1.5 pt-4 border-t border-slate-100 dark:border-slate-800/60 mt-4">
          <label className="text-[10px] font-mono font-medium text-slate-450 dark:text-slate-500 uppercase block font-bold">
            Zähl-Modus
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-350 cursor-pointer bg-slate-50/55 dark:bg-slate-950 border border-slate-150 dark:border-slate-850 px-3 py-2.5 rounded-lg flex-1">
              <input
                type="radio"
                id="mode-individual"
                name="gameMode"
                checked={settings.gameMode === 'individual'}
                onChange={() => handleSettingsChange('gameMode', 'individual')}
                className="text-indigo-600 focus:ring-indigo-500"
              />
              <span className="font-sans font-medium text-slate-800 dark:text-slate-200">Jeder gegen Jeden (Einzelspieler)</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-350 cursor-pointer bg-slate-50/55 dark:bg-slate-950 border border-slate-155 dark:border-slate-850 px-3 py-2.5 rounded-lg flex-1">
              <input
                type="radio"
                id="mode-teams"
                name="gameMode"
                checked={settings.gameMode === 'teams'}
                onChange={() => handleSettingsChange('gameMode', 'teams')}
                className="text-indigo-600 focus:ring-indigo-500"
              />
              <span className="font-sans font-medium text-slate-800 dark:text-slate-200">Teambasiertes Zählen</span>
            </label>
          </div>

          {settings.gameMode === 'teams' && (
            <div className="mt-3 bg-indigo-50/20 dark:bg-indigo-950/10 border border-indigo-100/40 dark:border-indigo-900/30 rounded-xl p-4 space-y-2 animate-fadeIn">
              <label htmlFor="team-config" className="text-xs font-semibold text-indigo-950 dark:text-indigo-300 block">
                Teamaufteilung &amp; Teamgröße festlegen:
              </label>
              <select
                id="team-config"
                value={teamConfig}
                onChange={(e) => {
                  setTeamConfig(e.target.value);
                  applyTeamModeConfig(e.target.value, selectedPlayerIds);
                }}
                className="w-full sm:max-w-md px-3 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold"
              >
                {TEAM_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-slate-400 font-normal">
                Ändere die Einstellung, um das Team-Einteilungs-Panel unten automatisch vorzustrukturieren.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 3. Spieler auswählen & Teams besetzen */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-500" />
            <h3 className="text-xs font-mono font-medium text-slate-400 dark:text-slate-500 uppercase tracking-widest block font-bold">
              3. Spieler auswählen &amp; Teams besetzen
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {selectedPlayerIds.length > 0 && (
              <button
                type="button"
                onClick={handleClearSelectedPlayers}
                className="text-[10px] font-semibold text-rose-500 hover:underline cursor-pointer bg-transparent border-none p-0 font-sans"
              >
                Auswahl aufheben
              </button>
            )}
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold ${
                !hasEnoughPlayers && activePreset
                  ? 'text-amber-800 dark:text-amber-200 bg-amber-100 dark:bg-amber-950/40'
                  : 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40'
              }`}
            >
              {settings.gameMode === 'individual'
                ? `${playerCount}${presetMaxPlayers != null ? `/${presetMaxPlayers}` : ''} Spieler`
                : `${teamInputs.flatMap((t) => t.playerIds).length} von ${playerCount} zugewiesen`}
            </span>
          </div>
        </div>

        {activePreset && !hasEnoughPlayers && (
          <div className="p-3.5 bg-amber-500/10 border border-amber-400/50 dark:border-amber-700/40 rounded-xl flex items-start gap-2.5 text-amber-900 dark:text-amber-100">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <p className="font-bold">
                Noch {playersStillNeeded} Spieler bis Minimum ({effectiveMin})
              </p>
              <p className="text-amber-800/90 dark:text-amber-200/80">
                „{activePreset.name}“ benötigt mindestens {effectiveMin} Teilnehmer, bevor die Runde
                gestartet werden kann.
              </p>
            </div>
          </div>
        )}

        {activePreset && presetMaxPlayers != null && playerCount >= presetMaxPlayers && (
          <div className="p-3 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2">
            <UserPlus className="w-4 h-4 shrink-0 opacity-50" />
            Maximale Spieleranzahl ({presetMaxPlayers}) erreicht – weitere Spieler können nicht
            hinzugefügt werden.
          </div>
        )}

        {maxRoundsPreview != null && playerCount > 0 && (
          <p className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 px-1">
            Bei {playerCount} Spielern: maximal {maxRoundsPreview} Runden laut Vorlage.
          </p>
        )}

        {limitHint && (
          <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold px-1">{limitHint}</p>
        )}

        {/* Spielergruppen Schnell-Add as Dropdown */}
        {groups.length > 0 && (
          <div className="space-y-1.5 max-w-xl">
            <label htmlFor="group-select" className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
              Gruppenauswahl (Hinzufügen)
            </label>
            <select
              id="group-select"
              value={selectedGroupId}
              onChange={(e) => {
                const val = e.target.value;
                if (val) {
                  const group = groups.find((g) => g.id === val);
                  if (group) {
                    handleAddGroupPlayers(group);
                  }
                } else {
                  handleClearSelectedPlayers();
                }
              }}
              className="w-full max-w-full px-3 py-2.5 bg-slate-50/50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer overflow-hidden text-ellipsis font-sans"
            >
              <option value="">Bitte Gruppe auswählen...</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Dynamic Searchable Multiselect for Players selection */}
        <div className="space-y-4">
          <div className="space-y-1.5 relative max-w-xl" ref={dropdownRef}>
            <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
              Personenauswahl (Multiselect)
            </label>
            
            <button
              id="multi-player-select-trigger"
              type="button"
              onClick={() => setIsPlayerDropdownOpen(!isPlayerDropdownOpen)}
              className="w-full flex items-center justify-between px-3.5 py-2.5 bg-slate-55 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer text-left shadow-sm"
            >
              <span className="truncate pr-4">
                {selectedPlayerIds.length === 0
                  ? 'Bitte Spieler auswählen...'
                  : `${selectedPlayerIds.length} Spieler aktiv: ${selectedPlayerIds
                      .map((id) => players.find((p) => p.id === id)?.name)
                      .filter(Boolean)
                      .join(', ')}`}
              </span>
              <span className="text-slate-400 dark:text-slate-500 text-[10px] shrink-0">▼</span>
            </button>

            {isPlayerDropdownOpen && (
              <div className="absolute left-0 mt-1 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 p-3 space-y-2.5 animate-fadeIn max-h-[300px] flex flex-col">
                <input
                  type="text"
                  placeholder="Spieler suchen..."
                  value={playerSearchQuery}
                  onChange={(e) => setPlayerSearchQuery(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />

                <div className="flex items-center justify-between text-[10px] font-semibold text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-1.5 shrink-0">
                  <span>Suchergebnisse ({players.filter((p) => p.name.toLowerCase().includes(playerSearchQuery.toLowerCase())).length})</span>
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        const filteredIds = players
                          .filter((p) => p.name.toLowerCase().includes(playerSearchQuery.toLowerCase()))
                          .map((p) => p.id);
                        let next = Array.from(new Set([...selectedPlayerIds, ...filteredIds]));
                        if (presetMaxPlayers != null && next.length > presetMaxPlayers) {
                          next = next.slice(0, presetMaxPlayers);
                          setLimitHint(`Nur ${presetMaxPlayers} Spieler erlaubt – Auswahl begrenzt.`);
                        }
                        setSelectedPlayerIds(next);
                        if (settings.gameMode === 'teams' && teamConfig !== 'custom') {
                          applyTeamModeConfig(teamConfig, next);
                        }
                      }}
                      disabled={!canAddMorePlayers}
                      className="text-indigo-650 dark:text-indigo-400 hover:underline cursor-pointer disabled:opacity-40 disabled:no-underline disabled:cursor-not-allowed"
                    >
                      Alle anwählen
                    </button>
                    <span>•</span>
                    <button
                      type="button"
                      onClick={handleClearSelectedPlayers}
                      className="text-rose-500 hover:underline cursor-pointer"
                    >
                      Leeren
                    </button>
                  </div>
                </div>

                <div className="overflow-y-auto flex-1 divide-y divide-slate-100 dark:divide-slate-800/40 pr-0.5">
                  {players.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-4">Keine Spieler vorhanden.</p>
                  ) : players.filter((p) => p.name.toLowerCase().includes(playerSearchQuery.toLowerCase())).length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-4">Keine Übereinstimmung.</p>
                  ) : (
                    players
                      .filter((p) => p.name.toLowerCase().includes(playerSearchQuery.toLowerCase()))
                      .map((p) => {
                        const isSelected = selectedPlayerIds.includes(p.id);
                        const isDisabled = !isSelected && !canAddMorePlayers;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            disabled={isDisabled}
                            onClick={() => togglePlayerSelection(p.id)}
                            className={`w-full text-left flex items-center justify-between py-2 px-1 rounded transition-colors text-xs ${
                              isDisabled
                                ? 'opacity-40 cursor-not-allowed'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-850/20 cursor-pointer'
                            }`}
                          >
                            <span className="font-semibold text-slate-750 dark:text-slate-300 truncate pr-2">{p.name}</span>
                            <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all shrink-0 ${
                              isSelected
                                ? 'bg-indigo-600 border-indigo-600 text-white'
                                : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-750'
                            }`}>
                              {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </div>
                          </button>
                        );
                      })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Quick Create Inline Player */}
          <div className="flex gap-2 max-w-xl">
            <input
              type="text"
              id="inline-player-input"
              value={inlinePlayerName}
              onChange={(e) => {
                setInlinePlayerName(e.target.value);
                if (inlineError) setInlineError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleCreateInlinePlayer(e);
                }
              }}
              placeholder="Neuen Spieler direkt erstellen..."
              className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <button
              id="inline-player-submit"
              type="button"
              disabled={!canAddMorePlayers}
              onClick={handleCreateInlinePlayer}
              className="px-4 py-2 bg-indigo-50 dark:bg-indigo-950/20 text-indigo-650 hover:bg-indigo-100 dark:hover:bg-indigo-900/30 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              Schnell-Add
            </button>
          </div>
          {inlineError && <p className="text-[11px] text-rose-500 font-sans">{inlineError}</p>}
        </div>

        {settings.gameMode === 'teams' && (
          <div className="mt-6 p-4 rounded-xl bg-slate-50/60 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 space-y-4 animate-fadeIn">
            {/* Header of Team Placement with heading above equal buttons */}
            <div className="space-y-3 pb-2 border-b border-slate-150 dark:border-slate-800">
              <span className="text-xs font-mono font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-widest block">
                Team-Gruppenaufstellung
              </span>
              
              <div className="flex flex-col gap-2 w-full">
                <button
                  onClick={handleAutoDistributePlayers}
                  type="button"
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs text-slate-750 dark:text-slate-300 font-bold rounded-lg transition-all shadow-sm cursor-pointer"
                  title="Ausgewählte Spieler nacheinander auf alle Teams aufteilen"
                >
                  <ArrowUpDown className="w-3.5 h-3.5 text-indigo-505 shrink-0" />
                  <span>Sequentiell aufteilen</span>
                </button>

                <button
                  onClick={handleFairDistributeTeams}
                  type="button"
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 border border-indigo-200 dark:border-indigo-900 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/20 dark:hover:bg-indigo-900/30 text-xs text-indigo-700 dark:text-indigo-300 font-bold rounded-lg transition-all shadow-sm cursor-pointer"
                  title="Spieler nach Winrate-Metrik möglichst ausgeglichen auf Teams verteilen"
                >
                  <Award className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span>Fair verteilen</span>
                </button>
                
                <button
                  onClick={handleRandomizeTeams}
                  type="button"
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs text-slate-755 dark:text-slate-300 font-bold rounded-lg transition-all shadow-sm cursor-pointer"
                  title="Spieler komplett mischen und zufällig verteilen"
                >
                  <Shuffle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>Zufällig verteilen</span>
                </button>

                <button
                  id="add-team-btn"
                  type="button"
                  onClick={handleAddTeamInput}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs text-slate-755 dark:text-slate-300 font-bold rounded-lg transition-all shadow-sm cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Team hinzufügen</span>
                </button>
              </div>
            </div>

            {/* Inequality Warning */}
            {isTeamDivisionUnequal && (
              <div className="p-3 bg-amber-500/10 border border-amber-550/30 text-amber-800 dark:text-amber-300 text-xs rounded-xl flex items-center gap-2.5 animate-pulse">
                <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
                <span>
                  <strong>Warnung:</strong> Die Teams sind nicht gleichmäßig aufgeteilt! ({teamInputs.map((t) => `${t.name}: ${t.playerIds.length}`).join(', ')})
                </span>
              </div>
            )}

            {selectedPlayerIds.length === 0 ? (
              <div className="text-center py-10 bg-white dark:bg-slate-900 rounded-lg border border-dashed border-slate-205 dark:border-slate-800">
                <Users className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                <p className="text-xs text-slate-400 font-sans">
                  Markiere zuerst oben im Schritt 3 die teilnehmenden Spieler (blau!), um anschließend hier die Teams zu besetzen.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Available Pool of Unassigned Players */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 uppercase tracking-wider block font-bold">
                    Spieler-Pool (Ziehe Spieler von hier auf die Teamtabellen oben, oder klicke):
                  </span>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDraggedOverUnassigned(true);
                    }}
                    onDragLeave={() => {
                      setDraggedOverUnassigned(false);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDraggedOverUnassigned(false);
                      const pId = e.dataTransfer.getData('text/plain');
                      if (pId) {
                        removePlayerFromAllTeams(pId);
                      }
                    }}
                    className={`p-4 bg-slate-100/50 dark:bg-slate-950/60 border border-dashed rounded-xl flex flex-wrap gap-2 items-center transition-all min-h-[66px] ${
                      draggedOverUnassigned
                        ? 'border-indigo-500 bg-indigo-50/20 dark:bg-indigo-950/20'
                        : 'border-slate-200 dark:border-slate-850'
                    }`}
                  >
                    {unassignedPlayerIds.length === 0 ? (
                      <p className="text-xs text-slate-400 italic mx-auto text-center">
                        Alle ausgewählten Spieler sind den Teams zugeteilt. Ziehe Spieler zurück hierhin, um sie zu entfernen.
                      </p>
                    ) : (
                      unassignedPlayerIds.map((pId) => {
                        const p = players.find((pl) => pl.id === pId);
                        if (!p) return null;
                        const stats = getPlayerStatsForGame(pId, settings.name);
                        return (
                          <div
                            key={pId}
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData('text/plain', pId);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onClick={() => {
                              // Auto assign to first team with lowest player count or team idx 0
                              const minTeamIdx = teamInputs.reduce((minIdx, team, currentIdx, arr) => {
                                return team.playerIds.length < arr[minIdx].playerIds.length ? currentIdx : minIdx;
                              }, 0);
                              movePlayerToTeam(minTeamIdx, pId);
                            }}
                            className="px-3 py-1.5 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-500 hover:text-indigo-600 transition-all font-medium cursor-grab active:cursor-grabbing flex items-center gap-1.5 shadow-sm hover:scale-[1.01]"
                            title={`Drag & Drop oder Klick für Zuteilung • ${settings.name}-Statistik: ${stats.gamesPlayed} Spiele, ${stats.gamesWon} Siege (${stats.winRate}%)`}
                          >
                            <span className="text-slate-400 font-mono text-[10px]">☰</span>
                            <strong>{p.name}</strong>
                            <span className="text-[9px] font-mono bg-slate-50 dark:bg-slate-950 text-slate-400 dark:text-slate-500 px-1 py-0.5 rounded">
                              {stats.winRate}% WR
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Vertical Full-Width Tables as requested */}
                <div className="space-y-4">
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
                          if (pId) {
                            movePlayerToTeam(teamIdx, pId);
                          }
                        }}
                        className={`bg-white dark:bg-slate-900 border rounded-xl overflow-hidden shadow-sm transition-all ${
                          isOver
                            ? 'border-indigo-500 ring-2 ring-indigo-500/10 bg-indigo-50/10 dark:bg-indigo-950/5'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {/* Table Header/Controls bar */}
                        <div className="p-3 bg-slate-50/80 dark:bg-slate-955/40 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                          <div className="flex items-center gap-2 flex-1">
                            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse"></span>
                            <input
                              type="text"
                              id={`team-name-input-${teamIdx}`}
                              value={val.name}
                              onChange={(e) => handleTeamNameChange(teamIdx, e.target.value)}
                              placeholder="Teamname..."
                              className="text-xs font-bold text-slate-800 dark:text-slate-100 bg-transparent border-none p-0 focus:ring-1 focus:ring-indigo-500 font-sans rounded w-full"
                            />
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono text-slate-400 font-bold bg-slate-150/40 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                              {val.playerIds.length} Spieler
                            </span>
                            {teamInputs.length > 2 && (
                              <button
                                id={`delete-team-btn-${teamIdx}`}
                                type="button"
                                onClick={() => handleRemoveTeamInput(teamIdx)}
                                className="p-1 text-slate-400 hover:text-rose-500 transition-colors"
                              >
                                <Trash className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Team Players Table */}
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse table-fixed">
                            <thead>
                              <tr className="bg-slate-50/30 dark:bg-slate-950/20 border-b border-slate-100 dark:border-slate-800/60 text-[9px] font-mono uppercase text-slate-400 tracking-wider">
                                <th className="py-2.5 px-4 font-semibold w-[42%]">Mitglied (Draggable ☰)</th>
                                <th className="py-2.5 px-4 font-semibold text-center w-[16%]">{settings.name}-Spiele</th>
                                <th className="py-2.5 px-4 font-semibold text-center w-[14%]">Siege</th>
                                <th className="py-2.5 px-4 font-semibold text-center w-[14%]">Win-Rate</th>
                                <th className="py-2.5 px-4 font-semibold text-right w-[14%]">Aktion</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40">
                              {val.playerIds.length === 0 ? (
                                <tr>
                                  <td colSpan={5} className="py-5 px-4 text-center text-xs text-slate-400 dark:text-slate-500 italic bg-slate-50/10 dark:bg-slate-900/5">
                                    Keine Spieler in diesem Team. Ziehe Spieler hierhin, um sie diesem Team zuzuweisen!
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
                                      className="hover:bg-slate-50/50 dark:hover:bg-slate-850/20 transition-colors text-xs cursor-grab active:cursor-grabbing font-sans"
                                    >
                                      <td className="py-2.5 px-4 w-[42%] font-semibold text-slate-800 dark:text-slate-200">
                                        <div className="flex items-center gap-2 truncate">
                                          <span className="text-slate-300 dark:text-slate-600 font-mono select-none shrink-0">☰</span>
                                          <span className="truncate" title={p.name}>{p.name}</span>
                                        </div>
                                      </td>
                                      <td className="py-2.5 px-4 w-[16%] text-slate-500 dark:text-slate-400 text-center font-mono font-medium truncate">
                                        {stats.gamesPlayed}
                                      </td>
                                      <td className="py-2.5 px-4 w-[14%] text-emerald-600 dark:text-emerald-405 text-center font-mono font-bold truncate">
                                        {stats.gamesWon}
                                      </td>
                                      <td className="py-2.5 px-4 w-[14%] text-indigo-600 dark:text-indigo-400 text-center font-mono font-extrabold truncate">
                                        {stats.gamesPlayed > 0 ? `${stats.winRate}%` : '0%'}
                                      </td>
                                      <td className="py-2.5 px-4 w-[14%] text-right whitespace-nowrap">
                                        <button
                                          type="button"
                                          onClick={() => removePlayerFromAllTeams(pId)}
                                          className="text-[10px] text-rose-500 hover:text-rose-600 hover:underline font-bold"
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
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Buttons: Save Preset & Start Game placement */}
      {/*
        - Save preset button shown ONLY when custom rule named Eigene Spielregeln festlegen is selected (!selectedPresetId / custom rules).
        - Enabled/clickable only if name matches preset and is not duplicate or empty (canSavePreset).
      */}
      {(() => {
        const isPresetNameUnique = !presets.some(p => p.name.trim().toLowerCase() === gameCustomName.trim().toLowerCase());
        const isNameNotEmpty = gameCustomName.trim() !== '';
        const canSavePreset = !selectedPresetId && isNameNotEmpty && isPresetNameUnique;

        const handleSavePreset = () => {
          if (!canSavePreset) return;
          onAddPreset({
            name: gameCustomName.trim(),
            winCondition: settings.winCondition,
            targetScore: settings.targetScore,
            gameMode: settings.gameMode,
            teamConfig: settings.gameMode === 'teams' ? (teamConfig !== 'custom' ? teamConfig : undefined) : undefined,
          });
          alert(`Spielvorlage "${gameCustomName.trim()}" wurde erfolgreich gespeichert!`);
        };

        return (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div>
              {!selectedPresetId && (
                <button
                  id="save-custom-preset-btn"
                  type="button"
                  disabled={!canSavePreset}
                  onClick={handleSavePreset}
                  className={`flex items-center gap-1.5 px-5 py-3 rounded-xl text-xs font-bold font-sans shadow-sm transition-all ${
                    canSavePreset
                      ? 'bg-indigo-600 hover:bg-indigo-550 text-white hover:scale-[1.01] cursor-pointer'
                      : 'bg-slate-100 dark:bg-slate-850 text-slate-405 cursor-not-allowed border border-slate-200 dark:border-slate-800'
                  }`}
                  title={
                    !isNameNotEmpty
                      ? 'Gebe einen neuen Spielnamen ein'
                      : !isPresetNameUnique
                      ? 'Name existiert bereits'
                      : 'Match Parameter als neue Spielvorlage dauerhaft speichern'
                  }
                >
                  <Save className="w-3.5 h-3.5 shrink-0" />
                  Spieltyp Speichern
                </button>
              )}
            </div>

            <button
              id="start-game-btn"
              type="button"
              disabled={!hasEnoughPlayers}
              onClick={handleStart}
              className={`flex items-center justify-center gap-2 px-6 py-3 font-semibold text-sm rounded-xl shadow-md transition-all font-sans w-full sm:w-auto text-center ${
                hasEnoughPlayers
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/10 hover:shadow-emerald-600/20 hover:scale-[1.01] cursor-pointer'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed shadow-none'
              }`}
              title={
                !hasEnoughPlayers
                  ? `Mindestens ${effectiveMin} Spieler erforderlich`
                  : 'Spiel starten'
              }
            >
              <Play className="w-4 h-4 fill-current animate-pulse shrink-0" />
              Spielerunde starten
            </button>
          </div>
        );
      })()}
    </div>
  );
}

// Icon fallbacks to ensure compliance
function Gamepad2Icon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <line x1="6" x2="10" y1="12" y y2="12" />
      <line x1="8" x2="8" y1="10" y2="14" />
      <line x1="15" x2="15.01" y1="13" y2="13" />
      <line x1="18" x2="18.01" y1="11" y2="11" />
      <rect width="20" height="12" x="2" y="6" rx="3" />
    </svg>
  );
}
