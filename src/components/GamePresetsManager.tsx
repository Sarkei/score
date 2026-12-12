import React, { useState } from 'react';
import { Check, Edit2, Gamepad2, Info, Plus, Target, Trash2, Users, X } from 'lucide-react';
import { GamePreset, PlayerRoundLimit } from '../types';
import PresetLimitsFields from './PresetLimitsFields';
import { formatPlayerCountRange, formatRoundLimitsSummary } from '../lib/presetRules';

interface GamePresetsManagerProps {
  presets: GamePreset[];
  onAddPreset: (preset: Omit<GamePreset, 'id' | 'createdAt'>) => void;
  onUpdatePreset: (preset: GamePreset) => void;
  onDeletePreset: (id: string) => void;
}

const TEAM_OPTIONS = [
  { value: '2_teams', label: '2 Teams (feste Gruppen)' },
  { value: '2er_teams', label: '2er-Teams (je 2 Spieler)' },
  { value: '3_teams', label: '3 Teams (feste Gruppen)' },
  { value: '3er_teams', label: '3er-Teams (je 3 Spieler)' },
  { value: '4_teams', label: '4 Teams (feste Gruppen)' },
  { value: '4er_teams', label: '4er-Teams (je 4 Spieler)' },
  { value: '5_teams', label: '5 Teams (feste Gruppen)' },
  { value: '5er_teams', label: '5er-Teams (je 5 Spieler)' },
  { value: '6_teams', label: '6 Teams' },
  { value: '6er_teams', label: '6er-Teams' },
  { value: '7_teams', label: '7 Teams' },
  { value: '7er_teams', label: '7er-Teams' },
  { value: '8_teams', label: '8 Teams' },
  { value: '8er_teams', label: '8er-Teams' },
  { value: '9_teams', label: '9 Teams' },
  { value: '9er_teams', label: '9er-Teams' },
  { value: '10_teams', label: '10 Teams' },
  { value: '10er_teams', label: '10er-Teams' },
];

export default function GamePresetsManager({
  presets,
  onAddPreset,
  onUpdatePreset,
  onDeletePreset,
}: GamePresetsManagerProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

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

  const [editName, setEditName] = useState('');
  const [editWinCondition, setEditWinCondition] =
    useState<GamePreset['winCondition']>('highest_wins');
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
    limits: PlayerRoundLimit[],
  ): string | null => {
    if (min != null && max != null && min > max) {
      return 'Mindestens darf nicht größer als höchstens sein.';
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
    limits: PlayerRoundLimit[],
  ) => ({
    minPlayers: min != null && min > 0 ? min : null,
    maxPlayers: max != null && max > 0 ? max : null,
    generalRoundLimit: generalLimit != null && generalLimit > 0 ? generalLimit : null,
    roundLimits:
      limitsEnabled && limits.length > 0
        ? [...limits].sort((a, b) => a.playerCount - b.playerCount)
        : undefined,
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmed = name.trim();
    if (!trimmed) {
      setError('Bitte einen Namen eingeben.');
      return;
    }

    if (presets.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())) {
      setError('Diese Vorlage gibt es schon.');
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
      targetScore:
        winCondition === 'highest_wins' || winCondition === 'lowest_wins' ? null : targetScore,
      gameMode,
      teamConfig: gameMode === 'teams' ? teamConfig : undefined,
      ...limitsPayload(minPlayers, maxPlayers, generalRoundLimit, roundLimitsEnabled, roundLimits),
    });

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

  const handleUpdateSubmit = (id: string) => {
    const trimmed = editName.trim();
    if (!trimmed) return;

    const limitErr = validateLimits(
      editMinPlayers,
      editMaxPlayers,
      editRoundLimitsEnabled,
      editRoundLimits,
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
      targetScore:
        editWinCondition === 'highest_wins' || editWinCondition === 'lowest_wins'
          ? null
          : editTargetScore,
      gameMode: editGameMode,
      teamConfig: editGameMode === 'teams' ? editTeamConfig : undefined,
      ...limitsPayload(
        editMinPlayers,
        editMaxPlayers,
        editGeneralRoundLimit,
        editRoundLimitsEnabled,
        editRoundLimits,
      ),
      createdAt: presets.find((p) => p.id === id)?.createdAt || new Date().toISOString(),
    });

    setEditingId(null);
  };

  const getConditionLabel = (condition: GamePreset['winCondition'], score: number | null) => {
    switch (condition) {
      case 'highest_wins':
        return 'Höchste Punktzahl gewinnt';
      case 'lowest_wins':
        return 'Niedrigste Punktzahl gewinnt';
      case 'first_to_target':
        return `Wer ${score ?? 100} zuerst erreicht`;
      case 'exceeds_target_ends':
        return `Ende über ${score ?? 100}, niedrigste gewinnt`;
      default:
        return '';
    }
  };

  const getTeamConfigLabel = (cfg: string | undefined) => {
    if (!cfg) return '2 Teams';
    const opt = TEAM_OPTIONS.find((o) => o.value === cfg);
    return opt ? opt.label : cfg;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sektion-abstand)' }}>
      {isCreating && (
        <section className="app-card">
          <div className="karte-kopf">
            <h2 className="karte-titel">
              <Gamepad2 size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
              Neue Vorlage
            </h2>
          </div>

          <form onSubmit={handleCreateSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="app-grid app-grid--2">
              <div className="app-field">
                <label className="app-label" htmlFor="preset-name">
                  Name
                </label>
                <input
                  id="preset-name"
                  type="text"
                  className="app-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="z. B. Rummikub, Kniffel"
                />
              </div>

              <div className="app-field">
                <label className="app-label" htmlFor="preset-mode">
                  Modus
                </label>
                <select
                  id="preset-mode"
                  className="app-select"
                  value={gameMode}
                  onChange={(e) => setGameMode(e.target.value as GamePreset['gameMode'])}
                >
                  <option value="individual">Jeder gegen jeden</option>
                  <option value="teams">In Teams</option>
                </select>
              </div>

              {gameMode === 'teams' && (
                <div className="app-field" style={{ gridColumn: '1 / -1' }}>
                  <label className="app-label" htmlFor="preset-team-config">
                    Teamaufteilung
                  </label>
                  <select
                    id="preset-team-config"
                    className="app-select"
                    value={teamConfig}
                    onChange={(e) => setTeamConfig(e.target.value)}
                  >
                    {TEAM_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="app-field">
                <label className="app-label" htmlFor="preset-condition">
                  Gewinnregel
                </label>
                <select
                  id="preset-condition"
                  className="app-select"
                  value={winCondition}
                  onChange={(e) => setWinCondition(e.target.value as GamePreset['winCondition'])}
                >
                  <option value="highest_wins">Höchste Punktzahl gewinnt</option>
                  <option value="lowest_wins">Niedrigste Punktzahl gewinnt</option>
                  <option value="first_to_target">Wer das Ziel zuerst erreicht</option>
                  <option value="exceeds_target_ends">Ende über Ziel, niedrigste gewinnt</option>
                </select>
              </div>

              <div className="app-field">
                <label className="app-label" htmlFor="preset-target">
                  Zielpunktzahl
                </label>
                <input
                  id="preset-target"
                  type="number"
                  className="app-input"
                  disabled={winCondition === 'highest_wins' || winCondition === 'lowest_wins'}
                  value={targetScore ?? ''}
                  onChange={(e) =>
                    setTargetScore(e.target.value === '' ? null : parseInt(e.target.value, 10))
                  }
                  placeholder="ohne Ziel"
                />
              </div>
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

            {error && (
              <p className="hinweis" style={{ color: 'var(--danger)', margin: 0 }}>
                {error}
              </p>
            )}

            <div className="zeile" style={{ justifyContent: 'flex-end' }}>
              <button type="submit" className="btn">
                <Check size={14} /> Vorlage speichern
              </button>
            </div>
          </form>
        </section>
      )}

      <section>
        <div className="karte-kopf">
          <h2 className="karte-titel">Gespeicherte Vorlagen ({presets.length})</h2>
          <button
            type="button"
            className={isCreating ? 'btn btn-ghost' : 'btn'}
            onClick={() => setIsCreating(!isCreating)}
          >
            {isCreating ? <X size={14} /> : <Plus size={14} />}
            {isCreating ? 'Abbrechen' : 'Neue Vorlage'}
          </button>
        </div>

        {presets.length === 0 ? (
          <div className="app-leer">
            <Gamepad2 size={22} style={{ color: 'var(--muted)', marginBottom: 6 }} />
            <p style={{ margin: 0 }}>Noch keine Vorlage gespeichert.</p>
          </div>
        ) : (
          <div className="app-grid app-grid--2">
            {presets.map((preset) => (
              <article className="app-card" key={preset.id}>
                {editingId === preset.id ? (
                  <>
                    <div className="karte-kopf">
                      <h3 className="karte-titel">Bearbeiten</h3>
                      <div className="zeile" style={{ gap: 6 }}>
                        <button
                          type="button"
                          className="btn"
                          style={{ minHeight: 28, padding: '4px 10px', fontSize: 11.5 }}
                          onClick={() => handleUpdateSubmit(preset.id)}
                        >
                          <Check size={12} /> Speichern
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          style={{ minHeight: 28, padding: '4px 10px', fontSize: 11.5 }}
                          onClick={() => setEditingId(null)}
                        >
                          <X size={12} /> Abbrechen
                        </button>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div className="app-field">
                        <label className="app-label">Name</label>
                        <input
                          type="text"
                          className="app-input"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                        />
                      </div>

                      <div className="app-field">
                        <label className="app-label">Modus</label>
                        <select
                          className="app-select"
                          value={editGameMode}
                          onChange={(e) =>
                            setEditGameMode(e.target.value as GamePreset['gameMode'])
                          }
                        >
                          <option value="individual">Jeder gegen jeden</option>
                          <option value="teams">In Teams</option>
                        </select>
                      </div>

                      {editGameMode === 'teams' && (
                        <div className="app-field">
                          <label className="app-label">Teamaufteilung</label>
                          <select
                            className="app-select"
                            value={editTeamConfig}
                            onChange={(e) => setEditTeamConfig(e.target.value)}
                          >
                            {TEAM_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="app-field">
                        <label className="app-label">Gewinnregel</label>
                        <select
                          className="app-select"
                          value={editWinCondition}
                          onChange={(e) =>
                            setEditWinCondition(e.target.value as GamePreset['winCondition'])
                          }
                        >
                          <option value="highest_wins">Höchste Punktzahl gewinnt</option>
                          <option value="lowest_wins">Niedrigste Punktzahl gewinnt</option>
                          <option value="first_to_target">Wer das Ziel zuerst erreicht</option>
                          <option value="exceeds_target_ends">
                            Ende über Ziel, niedrigste gewinnt
                          </option>
                        </select>
                      </div>

                      <div className="app-field">
                        <label className="app-label">Zielpunktzahl</label>
                        <input
                          type="number"
                          className="app-input"
                          disabled={
                            editWinCondition === 'highest_wins' ||
                            editWinCondition === 'lowest_wins'
                          }
                          value={editTargetScore ?? ''}
                          onChange={(e) =>
                            setEditTargetScore(
                              e.target.value === '' ? null : parseInt(e.target.value, 10),
                            )
                          }
                          placeholder="ohne Ziel"
                        />
                      </div>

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

                      {error && (
                        <p className="hinweis" style={{ color: 'var(--danger)', margin: 0 }}>
                          {error}
                        </p>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="zeile" style={{ justifyContent: 'space-between' }}>
                      <span className="app-badge">
                        {preset.gameMode === 'teams' ? (
                          <>
                            <Users size={12} /> {getTeamConfigLabel(preset.teamConfig)}
                          </>
                        ) : (
                          <>
                            <Target size={12} /> Einzel
                          </>
                        )}
                      </span>
                      <div className="zeile" style={{ gap: 2 }}>
                        <button
                          type="button"
                          className="app-iconbtn"
                          style={{ width: 28, height: 28 }}
                          title="Vorlage bearbeiten"
                          aria-label={`Vorlage ${preset.name} bearbeiten`}
                          onClick={() => startEdit(preset)}
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          className="app-iconbtn"
                          style={{ width: 28, height: 28 }}
                          title="Vorlage löschen"
                          aria-label={`Vorlage ${preset.name} löschen`}
                          onClick={() => {
                            if (confirm(`Vorlage „${preset.name}“ wirklich löschen?`)) {
                              onDeletePreset(preset.id);
                            }
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    <h3 className="karte-titel" style={{ marginTop: 10 }}>
                      {preset.name}
                    </h3>
                    <p className="hinweis" style={{ margin: '4px 0 0' }}>
                      {getConditionLabel(preset.winCondition, preset.targetScore)}
                    </p>

                    <div className="zeile" style={{ marginTop: 10 }}>
                      {formatPlayerCountRange(preset.minPlayers, preset.maxPlayers) && (
                        <span className="app-badge">
                          {formatPlayerCountRange(preset.minPlayers, preset.maxPlayers)}
                        </span>
                      )}
                      {preset.generalRoundLimit ? (
                        <span className="app-badge">{preset.generalRoundLimit} Runden</span>
                      ) : null}
                      {preset.roundLimits?.length ? (
                        <span className="app-badge" title={formatRoundLimitsSummary(preset.roundLimits)}>
                          {formatRoundLimitsSummary(preset.roundLimits)}
                        </span>
                      ) : null}
                    </div>
                  </>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <p className="hinweis" style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
        <Info size={15} style={{ flex: 'none', marginTop: 2 }} />
        Die Vorlage ist nur der Startpunkt: Beim Anlegen einer Runde lassen sich Ziel und Name
        ändern, ohne dass die gespeicherten Regeln angefasst werden.
      </p>
    </div>
  );
}
