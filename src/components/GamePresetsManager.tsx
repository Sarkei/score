import React, { useState } from 'react';
import { GamePreset, PlayerRoundLimit } from '../types';
import { Gamepad2, Plus, Trash2, Edit2, Check, X, Target, Info, Users, Sliders } from 'lucide-react';
import PresetLimitsFields from './PresetLimitsFields';
import { formatPlayerCountRange, formatRoundLimitsSummary } from '../lib/presetRules';

interface GamePresetsManagerProps {
  presets: GamePreset[];
  onAddPreset: (preset: Omit<GamePreset, 'id' | 'createdAt'>) => void;
  onUpdatePreset: (preset: GamePreset) => void;
  onDeletePreset: (id: string) => void;
}

export default function GamePresetsManager({
  presets,
  onAddPreset,
  onUpdatePreset,
  onDeletePreset,
}: GamePresetsManagerProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form states for creating & editing
  const [name, setName] = useState('');
  const [winCondition, setWinCondition] = useState<GamePreset['winCondition']>('highest_wins');
  const [targetScore, setTargetScore] = useState<number | null>(null);
  const [gameMode, setGameMode] = useState<GamePreset['gameMode']>('individual');
  const [teamConfig, setTeamConfig] = useState<string>('2_teams');
  const [minPlayers, setMinPlayers] = useState<number | null>(null);
  const [maxPlayers, setMaxPlayers] = useState<number | null>(null);
  const [generalRoundLimit, setGeneralRoundLimit] = useState<number | null>(null);
  const [roundLimitsEnabled, setRoundLimitsEnabled] = useState(false);
  const [roundLimits, setRoundLimits] = useState<PlayerRoundLimit[]>([]);
  const [error, setError] = useState('');

  // Form states for editing specifically
  const [editName, setEditName] = useState('');
  const [editWinCondition, setEditWinCondition] = useState<GamePreset['winCondition']>('highest_wins');
  const [editTargetScore, setEditTargetScore] = useState<number | null>(null);
  const [editGameMode, setEditGameMode] = useState<GamePreset['gameMode']>('individual');
  const [editTeamConfig, setEditTeamConfig] = useState<string>('2_teams');
  const [editMinPlayers, setEditMinPlayers] = useState<number | null>(null);
  const [editMaxPlayers, setEditMaxPlayers] = useState<number | null>(null);
  const [editGeneralRoundLimit, setEditGeneralRoundLimit] = useState<number | null>(null);
  const [editRoundLimitsEnabled, setEditRoundLimitsEnabled] = useState(false);
  const [editRoundLimits, setEditRoundLimits] = useState<PlayerRoundLimit[]>([]);

  const validateLimits = (
    min: number | null,
    max: number | null,
    limitsEnabled: boolean,
    limits: PlayerRoundLimit[]
  ): string | null => {
    if (min != null && max != null && min > max) {
      return 'Mindest-Spieler darf nicht größer als Maximal-Spieler sein.';
    }
    if (limitsEnabled) {
      const counts = limits.map((r) => r.playerCount);
      if (new Set(counts).size !== counts.length) {
        return 'Jede Spieleranzahl darf nur einmal vorkommen.';
      }
    }
    return null;
  };

  const limitsPayload = (
    min: number | null,
    max: number | null,
    generalLimit: number | null,
    limitsEnabled: boolean,
    limits: PlayerRoundLimit[]
  ) => ({
    minPlayers: min != null && min > 0 ? min : null,
    maxPlayers: max != null && max > 0 ? max : null,
    generalRoundLimit: generalLimit != null && generalLimit > 0 ? generalLimit : null,
    roundLimits:
      limitsEnabled && limits.length > 0
        ? [...limits].sort((a, b) => a.playerCount - b.playerCount)
        : undefined,
  });

  // Multi-team choice options
  const TEAM_OPTIONS = [
    { value: '2_teams', label: '2 Teams (Feste Gruppen)' },
    { value: '2er_teams', label: '2er Teams (Teams von je 2 Spielern)' },
    { value: '3_teams', label: '3 Teams (Feste Gruppen)' },
    { value: '3er_teams', label: '3er Teams (Teams von je 3 Spielern)' },
    { value: '4_teams', label: '4 Teams (Feste Gruppen)' },
    { value: '4er_teams', label: '4er Teams (Teams von je 4 Spielern)' },
    { value: '5_teams', label: '5 Teams (Feste Gruppen)' },
    { value: '5er_teams', label: '5er Teams (Teams von je 5 Spielern)' },
    { value: '6_teams', label: '6 Teams' },
    { value: '6er_teams', label: '6er Teams' },
    { value: '7_teams', label: '7 Teams' },
    { value: '7er_teams', label: '7er Teams' },
    { value: '8_teams', label: '8 Teams' },
    { value: '8er_teams', label: '8er Teams' },
    { value: '9_teams', label: '9 Teams' },
    { value: '9er_teams', label: '9er Teams' },
    { value: '10_teams', label: '10 Teams' },
    { value: '10er_teams', label: '10er Teams' },
  ];

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmed = name.trim();
    if (!trimmed) {
      setError('Bitte einen Namen für das Spiel eingeben.');
      return;
    }

    if (presets.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())) {
      setError('Eine Vorlage mit diesem Namen existiert bereits.');
      return;
    }

    const limitErr = validateLimits(minPlayers, maxPlayers, roundLimitsEnabled, roundLimits);
    if (limitErr) {
      setError(limitErr);
      return;
    }

    onAddPreset({
      name: trimmed,
      winCondition,
      targetScore: (winCondition === 'highest_wins' || winCondition === 'lowest_wins') ? null : targetScore,
      gameMode,
      teamConfig: gameMode === 'teams' ? teamConfig : undefined,
      ...limitsPayload(minPlayers, maxPlayers, generalRoundLimit, roundLimitsEnabled, roundLimits),
    });

    // Reset Form
    setName('');
    setWinCondition('highest_wins');
    setTargetScore(null);
    setGameMode('individual');
    setTeamConfig('2_teams');
    setMinPlayers(null);
    setMaxPlayers(null);
    setGeneralRoundLimit(null);
    setRoundLimitsEnabled(false);
    setRoundLimits([]);
    setIsCreating(false);
  };

  const startEdit = (preset: GamePreset) => {
    setEditingId(preset.id);
    setEditName(preset.name);
    setEditWinCondition(preset.winCondition);
    setEditTargetScore(preset.targetScore);
    setEditGameMode(preset.gameMode);
    setEditTeamConfig(preset.teamConfig || '2_teams');
    setEditMinPlayers(preset.minPlayers ?? null);
    setEditMaxPlayers(preset.maxPlayers ?? null);
    setEditGeneralRoundLimit(preset.generalRoundLimit ?? null);
    setEditRoundLimitsEnabled(!!preset.roundLimits?.length);
    setEditRoundLimits(preset.roundLimits ? [...preset.roundLimits] : []);
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const handleUpdateSubmit = (id: string) => {
    const trimmed = editName.trim();
    if (!trimmed) return;

    const limitErr = validateLimits(
      editMinPlayers,
      editMaxPlayers,
      editRoundLimitsEnabled,
      editRoundLimits
    );
    if (limitErr) {
      setError(limitErr);
      return;
    }
    setError('');

    onUpdatePreset({
      id,
      name: trimmed,
      winCondition: editWinCondition,
      targetScore: (editWinCondition === 'highest_wins' || editWinCondition === 'lowest_wins') ? null : editTargetScore,
      gameMode: editGameMode,
      teamConfig: editGameMode === 'teams' ? editTeamConfig : undefined,
      ...limitsPayload(editMinPlayers, editMaxPlayers, editGeneralRoundLimit, editRoundLimitsEnabled, editRoundLimits),
      createdAt: presets.find((p) => p.id === id)?.createdAt || new Date().toISOString(),
    });

    setEditingId(null);
  };

  const getConditionLabel = (condition: GamePreset['winCondition'], score: number | null) => {
    switch (condition) {
      case 'highest_wins':
        return 'Höchste Punktzahl gewinnt (Open-End)';
      case 'lowest_wins':
        return 'Niedrigste Punktzahl gewinnt (Open-End)';
      case 'first_to_target':
        return `Erster zu ${score ?? 100} gewinnt`;
      case 'exceeds_target_ends':
        return `Aus bei >${score ?? 100} (Niedrigste gewinnt)`;
      default:
        return '';
    }
  };

  const getTeamConfigLabel = (cfg: string | undefined) => {
    if (!cfg) return '2 Teams vorbestimmt';
    const opt = TEAM_OPTIONS.find(o => o.value === cfg);
    return opt ? opt.label : cfg;
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-sans font-semibold text-slate-900 dark:text-slate-50 tracking-tight">
            Spiel-Vorlagen (Globale Regeln)
          </h2>
          <p className="text-sm font-sans text-slate-500">
            Erstelle und konfiguriere vordefinierte Spieltypen. Diese dienen als Standardregeln beim Starten einer neuen Runde.
          </p>
        </div>
        <button
          onClick={() => setIsCreating(!isCreating)}
          className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer shadow-sm border ${
            isCreating
              ? 'bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-450 border-rose-200 dark:border-rose-900/50 hover:bg-rose-100/60'
              : 'bg-indigo-600 hover:bg-indigo-500 hover:scale-[1.01] text-white border-transparent shadow-indigo-650/10'
          }`}
        >
          {isCreating ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          {isCreating ? 'Erstellen abbrechen' : 'Neue Vorlage erstellen'}
        </button>
      </div>

      {isCreating && (
        <div
          className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm space-y-4"
        >
          <h3 className="text-sm font-sans font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <Gamepad2 className="w-4 h-4 text-indigo-500" />
            Einstellungen der neuen Spiel-Vorlage
          </h3>

          <form onSubmit={handleCreateSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-mono font-medium text-slate-405 dark:text-slate-500 uppercase tracking-wider block">
                Name des Spiels (z. B. Doppelkopf, Dart)
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="z. B. Rummikub, Rommé, Kniffel"
                className="w-full px-3 py-2 bg-slate-50/50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono font-medium text-slate-405 dark:text-slate-500 uppercase tracking-wider block">
                Spielmodus (Standard)
              </label>
              <select
                value={gameMode}
                onChange={(e) => setGameMode(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50/50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="individual">Einzelspieler (Jeder gegen Jeden)</option>
                <option value="teams">Team-Modus (Mehrere Teams)</option>
              </select>
            </div>

            {gameMode === 'teams' && (
              <div className="space-y-1 col-span-1 md:col-span-2">
                <label className="text-[10px] font-mono font-medium text-slate-405 dark:text-slate-500 uppercase tracking-wider block">
                  Team-Konfigurationsauswahl (Bis zu 10er Teams / 10 Teams)
                </label>
                <select
                  value={teamConfig}
                  onChange={(e) => setTeamConfig(e.target.value)}
                  className="w-full px-3 py-2 bg-indigo-50/20 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
                >
                  {TEAM_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[10px] font-mono font-medium text-slate-405 dark:text-slate-500 uppercase tracking-wider block">
                Gewinn- & Endbedingung
              </label>
              <select
                value={winCondition}
                onChange={(e) => setWinCondition(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50/50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="highest_wins">Höchste Punktzahl gewinnt (No-Limit)</option>
                <option value="lowest_wins">Niedrigste Punktzahl gewinnt (No-Limit)</option>
                <option value="first_to_target">Erster am Punktelimit gewinnt sofort</option>
                <option value="exceeds_target_ends">Bei Überschreiten gewinnt die niedrigste Punktzahl</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono font-medium text-slate-405 dark:text-slate-500 uppercase tracking-wider block">
                Standard Punktelimit
              </label>
              <input
                type="number"
                disabled={winCondition === 'highest_wins' || winCondition === 'lowest_wins'}
                value={targetScore ?? ''}
                onChange={(e) => setTargetScore(e.target.value === '' ? null : parseInt(e.target.value, 10))}
                placeholder="Inaktiv bei offenem Spiel"
                className="w-full px-3 py-2 bg-slate-50/50 dark:bg-slate-950 disabled:opacity-50 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <PresetLimitsFields
              minPlayers={minPlayers}
              maxPlayers={maxPlayers}
              generalRoundLimit={generalRoundLimit}
              roundLimitsEnabled={roundLimitsEnabled}
              roundLimits={roundLimits}
              onMinPlayersChange={setMinPlayers}
              onMaxPlayersChange={setMaxPlayers}
              onGeneralRoundLimitChange={setGeneralRoundLimit}
              onRoundLimitsEnabledChange={setRoundLimitsEnabled}
              onRoundLimitsChange={setRoundLimits}
            />

            {error && <p className="text-xs text-rose-500 col-span-2">{error}</p>}

            <div className="col-span-1 md:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="submit"
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors cursor-pointer"
              >
                Vorlage speichern
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="space-y-4">
        <h3 className="text-xs font-mono font-medium text-slate-400 dark:text-slate-500 uppercase tracking-widest block">
          Aktive Vorlagen ({presets.length})
        </h3>

        {presets.length === 0 ? (
          <div className="text-center py-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm">
            <Gamepad2 className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-755 mb-2.5" />
            <p className="text-sm font-sans text-slate-400">Keine Vorlagen gespeichert.</p>
            <p className="text-xs text-slate-400 mt-1">Erstelle oben deine erste Vorlage!</p>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse" id="presets-table">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800/80 text-[10px] font-mono text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                    <th className="py-4 px-4 font-semibold text-slate-800 dark:text-slate-400">Spielname</th>
                    <th className="py-4 px-4 font-semibold text-slate-800 dark:text-slate-400">Modus</th>
                    <th className="py-4 px-4 font-semibold text-slate-800 dark:text-slate-400">Regel-Reglement</th>
                    <th className="py-4 px-4 font-semibold text-slate-805 dark:text-slate-400 hidden sm:table-cell">Erstellt am</th>
                    <th className="py-4 px-4 font-semibold text-slate-800 dark:text-slate-400 text-right">Aktionen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-150 dark:divide-slate-850 text-slate-705 dark:text-slate-300">
                  {presets.map((preset) => (
                    <tr
                      key={preset.id}
                      className="hover:bg-slate-50/40 dark:hover:bg-slate-900/40 transition-colors group text-xs"
                    >
                      {editingId === preset.id ? (
                        /* Inline Edit Form Row */
                        <td colSpan={5} className="p-4 bg-slate-50/80 dark:bg-slate-950/45 text-slate-900 dark:text-slate-100">
                          <div className="space-y-4">
                            <div className="flex justify-between items-center pb-2 border-b border-slate-200/50 dark:border-slate-850">
                              <span className="font-mono font-bold text-xs text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                                <Sliders className="w-3.5 h-3.5" /> Vorlage [{editName || preset.name}] anpassen
                              </span>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => handleUpdateSubmit(preset.id)}
                                  className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                                >
                                  <Check className="w-3 h-3" /> Speichern
                                </button>
                                <button
                                  onClick={cancelEdit}
                                  className="px-2.5 py-1.5 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <X className="w-3 h-3" /> Abbrechen
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-1">
                              <div className="space-y-1">
                                <label className="text-[10px] font-mono text-slate-400 uppercase font-semibold">Spielname</label>
                                <input
                                  type="text"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-250 dark:border-slate-800 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-900 dark:text-slate-100"
                                />
                              </div>

                              <div className="space-y-1">
                                <label className="text-[10px] font-mono text-slate-400 uppercase font-semibold">Spielmodus</label>
                                <select
                                  value={editGameMode}
                                  onChange={(e) => setEditGameMode(e.target.value as any)}
                                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-250 dark:border-slate-800 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-900 dark:text-slate-100"
                                >
                                  <option value="individual">Einzelspieler (Jeder gegen Jeden)</option>
                                  <option value="teams">Team-Modus (Mehrere Teams)</option>
                                </select>
                              </div>

                              {editGameMode === 'teams' && (
                                <div className="space-y-1 col-span-1 md:col-span-4 animate-fade-in">
                                  <label className="text-[10px] font-mono text-slate-405 dark:text-slate-500 uppercase font-semibold block">
                                    Team-Modus Auswahl
                                  </label>
                                  <select
                                    value={editTeamConfig}
                                    onChange={(e) => setEditTeamConfig(e.target.value)}
                                    className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-250 dark:border-slate-800 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-900 dark:text-slate-100 font-medium"
                                  >
                                    {TEAM_OPTIONS.map(opt => (
                                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                                    ))}
                                  </select>
                                </div>
                              )}

                              <div className="space-y-1">
                                <label className="text-[10px] font-mono text-slate-400 uppercase font-semibold">Regel-Bedingung</label>
                                <select
                                  value={editWinCondition}
                                  onChange={(e) => setEditWinCondition(e.target.value as any)}
                                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-250 dark:border-slate-800 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-900 dark:text-slate-100"
                                >
                                  <option value="highest_wins">Höchste gewinnt (No-Limit)</option>
                                  <option value="lowest_wins">Niedrigste gewinnt (No-Limit)</option>
                                  <option value="first_to_target">Erster am Limit gewinnt</option>
                                  <option value="exceeds_target_ends">Überschreiten beendet Runde</option>
                                </select>
                              </div>

                              <div className="space-y-1">
                                <label className="text-[10px] font-mono text-slate-400 uppercase font-semibold">Standard Limit</label>
                                <input
                                  type="number"
                                  disabled={editWinCondition === 'highest_wins' || editWinCondition === 'lowest_wins'}
                                  value={editTargetScore ?? ''}
                                  onChange={(e) => setEditTargetScore(e.target.value === '' ? null : parseInt(e.target.value, 10))}
                                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border disabled:opacity-50 border-slate-250 dark:border-slate-800 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-900 dark:text-slate-100"
                                />
                              </div>

                              <div className="col-span-1 md:col-span-4">
                                <PresetLimitsFields
                                  compact
                                  minPlayers={editMinPlayers}
                                  maxPlayers={editMaxPlayers}
                                  generalRoundLimit={editGeneralRoundLimit}
                                  roundLimitsEnabled={editRoundLimitsEnabled}
                                  roundLimits={editRoundLimits}
                                  onMinPlayersChange={setEditMinPlayers}
                                  onMaxPlayersChange={setEditMaxPlayers}
                                  onGeneralRoundLimitChange={setEditGeneralRoundLimit}
                                  onRoundLimitsEnabledChange={setEditRoundLimitsEnabled}
                                  onRoundLimitsChange={setEditRoundLimits}
                                />
                              </div>
                            </div>
                          </div>
                        </td>
                      ) : (
                        /* Read-Only Table Row */
                        <>
                          <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-50 text-sm whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <span className="p-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-550 dark:text-indigo-400 rounded-md">
                                <Gamepad2 className="w-3.5 h-3.5" />
                              </span>
                              <span>{preset.name}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-350 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              {preset.gameMode === 'teams' ? (
                                <>
                                  <Users className="w-3.5 h-3.5 text-teal-500" />
                                  <span className="font-medium text-teal-600 dark:text-teal-400">
                                    {getTeamConfigLabel(preset.teamConfig)}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Target className="w-3.5 h-3.5 text-indigo-500" />
                                  <span>Einzelspieler</span>
                                </>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-slate-500 dark:text-slate-400 max-w-xs">
                            <div className="truncate">{getConditionLabel(preset.winCondition, preset.targetScore)}</div>
                            {formatPlayerCountRange(preset.minPlayers, preset.maxPlayers) && (
                              <div className="text-[10px] text-indigo-600 dark:text-indigo-400 mt-0.5">
                                {formatPlayerCountRange(preset.minPlayers, preset.maxPlayers)}
                              </div>
                            )}
                            {preset.roundLimits?.length ? (
                              <div className="text-[10px] text-slate-400 mt-0.5 truncate" title={formatRoundLimitsSummary(preset.roundLimits)}>
                                {formatRoundLimitsSummary(preset.roundLimits)}
                              </div>
                            ) : null}
                            {preset.generalRoundLimit ? (
                              <div className="text-[10px] text-slate-500 mt-0.5">
                                Generell: {preset.generalRoundLimit} Runden
                              </div>
                            ) : null}
                          </td>
                          <td className="py-3 px-4 text-slate-400 dark:text-slate-500 whitespace-nowrap hidden sm:table-cell font-mono text-[10px]">
                            {new Date(preset.createdAt).toLocaleDateString('de-DE')}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => startEdit(preset)}
                                className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                                title="Regelwerk bearbeiten"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => {
                                  if (confirm(`Möchtest du die Vorlage für "${preset.name}" wirklich löschen?`)) {
                                    onDeletePreset(preset.id);
                                  }
                                }}
                                className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50/50 dark:hover:bg-rose-950/20 rounded-lg transition-colors cursor-pointer"
                                title="Löschen"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="p-3 bg-slate-50/55 dark:bg-slate-950/30 border-t border-slate-155 dark:border-slate-850 text-[10px] font-mono text-slate-400">
              Insgesamt {presets.length} Spielregeln-Vorlagen gespeichert
            </div>
          </div>
        )}
      </div>

      <div className="p-4 bg-indigo-50/40 dark:bg-indigo-950/10 border border-indigo-150/50 dark:border-indigo-900/40 rounded-xl flex gap-3 text-xs text-indigo-805 dark:text-indigo-305 shadow-inner">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-indigo-500" />
        <p className="leading-normal font-sans">
          <strong>Hinweis:</strong> Wenn du eine Spielrunde im "Neues Spiel"-Bereich unter Verwendung eines dieser Presets startest, kannst du für das konkrete Match die Punktlimits und Bezeichnungen nach Belieben verändern – ohne dass deine hier hinterlegten Standardregeln verändert werden!
        </p>
      </div>
    </div>
  );
}
