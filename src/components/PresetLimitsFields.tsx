import React from 'react';
import { Hash, Plus, Trash2, Users } from 'lucide-react';
import { PlayerRoundLimit } from '../types';

interface PresetLimitsFieldsProps {
  minPlayers: number | null;
  maxPlayers: number | null;
  generalRoundLimit: number | null;
  roundLimitsEnabled: boolean;
  roundLimits: PlayerRoundLimit[];
  onMinPlayersChange: (v: number | null) => void;
  onMaxPlayersChange: (v: number | null) => void;
  onGeneralRoundLimitChange: (v: number | null) => void;
  onRoundLimitsEnabledChange: (v: boolean) => void;
  onRoundLimitsChange: (v: PlayerRoundLimit[]) => void;
  compact?: boolean;
}

/** Spieleranzahl und Rundenlimits — gilt in Vorlagen und beim Anlegen neuer Regeln. */
export default function PresetLimitsFields({
  minPlayers,
  maxPlayers,
  generalRoundLimit,
  roundLimitsEnabled,
  roundLimits,
  onMinPlayersChange,
  onMaxPlayersChange,
  onGeneralRoundLimitChange,
  onRoundLimitsEnabledChange,
  onRoundLimitsChange,
  compact = false,
}: PresetLimitsFieldsProps) {
  const addRoundLimit = () => {
    const used = new Set(roundLimits.map((r) => r.playerCount));
    let nextCount = 2;
    while (used.has(nextCount) && nextCount <= 10) nextCount++;
    if (nextCount > 10) return;
    onRoundLimitsChange([...roundLimits, { playerCount: nextCount, maxRounds: 10 }]);
  };

  const updateRoundLimit = (index: number, field: 'playerCount' | 'maxRounds', raw: string) => {
    const parsed = parseInt(raw, 10);
    if (Number.isNaN(parsed) || parsed < 1) return;
    const next = roundLimits.map((r, i) => (i === index ? { ...r, [field]: parsed } : r));
    onRoundLimitsChange(next);
  };

  const removeRoundLimit = (index: number) => {
    onRoundLimitsChange(roundLimits.filter((_, i) => i !== index));
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        paddingTop: compact ? 0 : 14,
        borderTop: compact ? 'none' : '1px solid var(--line)',
      }}
    >
      <span className="app-label">
        <Users size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
        Spieleranzahl und Rundenlimits
      </span>

      <div
        style={{
          display: 'grid',
          gap: 10,
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
        }}
      >
        <div className="app-field">
          <label className="app-label" htmlFor="preset-min-players">
            mindestens
          </label>
          <input
            id="preset-min-players"
            type="number"
            min={1}
            max={20}
            className="app-input"
            value={minPlayers ?? ''}
            onChange={(e) =>
              onMinPlayersChange(e.target.value === '' ? null : parseInt(e.target.value, 10))
            }
            placeholder="2"
          />
        </div>
        <div className="app-field">
          <label className="app-label" htmlFor="preset-max-players">
            höchstens
          </label>
          <input
            id="preset-max-players"
            type="number"
            min={1}
            max={20}
            className="app-input"
            value={maxPlayers ?? ''}
            onChange={(e) =>
              onMaxPlayersChange(e.target.value === '' ? null : parseInt(e.target.value, 10))
            }
            placeholder="unbegrenzt"
          />
        </div>
        <div className="app-field">
          <label className="app-label" htmlFor="preset-general-limit">
            Runden insgesamt
          </label>
          <input
            id="preset-general-limit"
            type="number"
            min={1}
            max={999}
            className="app-input"
            value={generalRoundLimit ?? ''}
            onChange={(e) =>
              onGeneralRoundLimitChange(e.target.value === '' ? null : parseInt(e.target.value, 10))
            }
            placeholder="ohne Limit"
          />
        </div>
      </div>

      <label className="zeile" style={{ fontSize: 12.5, cursor: 'pointer', gap: 8 }}>
        <input
          type="checkbox"
          checked={roundLimitsEnabled}
          onChange={(e) => {
            onRoundLimitsEnabledChange(e.target.checked);
            if (e.target.checked && roundLimits.length === 0) {
              onRoundLimitsChange([{ playerCount: 3, maxRounds: 20 }]);
            }
          }}
          style={{ accentColor: 'var(--accent)', width: 16, height: 16 }}
        />
        <Hash size={13} style={{ color: 'var(--muted)' }} />
        Rundenlimit je Spieleranzahl (wie bei Wizard)
      </label>

      {roundLimitsEnabled && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <p className="hinweis" style={{ margin: 0, fontSize: 11.5 }}>
            Pro Zeile: bei genau dieser Spieleranzahl endet die Runde nach so vielen Runden.
          </p>
          {roundLimits.map((rule, idx) => (
            <div
              key={idx}
              className="zeile"
              style={{
                padding: '8px 10px',
                border: '1px solid var(--line)',
                borderRadius: 'var(--radius)',
                background: 'var(--surface-2)',
                gap: 8,
              }}
            >
              <input
                type="number"
                min={1}
                max={20}
                value={rule.playerCount}
                onChange={(e) => updateRoundLimit(idx, 'playerCount', e.target.value)}
                className="app-input zahl"
                style={{ width: 68, textAlign: 'center', padding: '6px 8px' }}
                aria-label="Spieleranzahl"
              />
              <span className="hinweis">Spieler →</span>
              <input
                type="number"
                min={1}
                max={999}
                value={rule.maxRounds}
                onChange={(e) => updateRoundLimit(idx, 'maxRounds', e.target.value)}
                className="app-input zahl"
                style={{ width: 68, textAlign: 'center', padding: '6px 8px' }}
                aria-label="Maximale Runden"
              />
              <span className="hinweis">Runden</span>
              <button
                type="button"
                onClick={() => removeRoundLimit(idx)}
                className="app-iconbtn"
                style={{ width: 28, height: 28, marginLeft: 'auto' }}
                title="Regel entfernen"
                aria-label="Regel entfernen"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-ghost"
            style={{ alignSelf: 'flex-start', minHeight: 30, padding: '5px 11px', fontSize: 11.5 }}
            onClick={addRoundLimit}
          >
            <Plus size={13} /> Spieleranzahl hinzufügen
          </button>
        </div>
      )}
    </div>
  );
}
