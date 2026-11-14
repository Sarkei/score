import React from 'react';
import { PlayerRoundLimit } from '../types';
import { Plus, Trash2, Users, Hash } from 'lucide-react';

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
  const inputCls = compact
    ? 'w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-900 dark:text-slate-100'
    : 'w-full px-3 py-2 bg-slate-50/50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500';

  const labelCls =
    'text-[10px] font-mono font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider block';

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
    const next = roundLimits.map((r, i) =>
      i === index ? { ...r, [field]: parsed } : r
    );
    onRoundLimitsChange(next);
  };

  const removeRoundLimit = (index: number) => {
    onRoundLimitsChange(roundLimits.filter((_, i) => i !== index));
  };

  return (
    <div className={`space-y-4 ${compact ? '' : 'col-span-1 md:col-span-2 pt-2 border-t border-slate-100 dark:border-slate-800'}`}>
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
        <Users className="w-4 h-4 text-indigo-500 shrink-0" />
        Spieleranzahl &amp; Rundenlimits
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1">
          <label className={labelCls}>Mindest-Spieler (leer = 2 beim Start)</label>
          <input
            type="number"
            min={1}
            max={20}
            value={minPlayers ?? ''}
            onChange={(e) =>
              onMinPlayersChange(e.target.value === '' ? null : parseInt(e.target.value, 10))
            }
            placeholder="z. B. 3"
            className={inputCls}
          />
        </div>
        <div className="space-y-1">
          <label className={labelCls}>Maximal-Spieler (leer = unbegrenzt)</label>
          <input
            type="number"
            min={1}
            max={20}
            value={maxPlayers ?? ''}
            onChange={(e) =>
              onMaxPlayersChange(e.target.value === '' ? null : parseInt(e.target.value, 10))
            }
            placeholder="z. B. 6"
            className={inputCls}
          />
        </div>
        <div className="space-y-1">
          <label className={labelCls}>Generelles Rundenende (optional)</label>
          <input
            type="number"
            min={1}
            max={999}
            value={generalRoundLimit ?? ''}
            onChange={(e) =>
              onGeneralRoundLimitChange(e.target.value === '' ? null : parseInt(e.target.value, 10))
            }
            placeholder="z. B. 10"
            className={inputCls}
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={roundLimitsEnabled}
          onChange={(e) => {
            onRoundLimitsEnabledChange(e.target.checked);
            if (e.target.checked && roundLimits.length === 0) {
              onRoundLimitsChange([{ playerCount: 3, maxRounds: 20 }]);
            }
          }}
          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
        />
        <Hash className="w-3.5 h-3.5 text-slate-400" />
        Rundenbegrenzung je nach Spieleranzahl (z. B. Wizard)
      </label>

      {roundLimitsEnabled && (
        <div className="space-y-2 pl-1">
          <p className="text-[10px] text-slate-400 font-sans">
            Pro Zeile: Bei exakt dieser Spieleranzahl gilt das Rundenlimit im laufenden Spiel.
          </p>
          {roundLimits.map((rule, idx) => (
            <div
              key={idx}
              className="flex flex-wrap items-center gap-2 p-2.5 bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-lg"
            >
              <input
                type="number"
                min={1}
                max={20}
                value={rule.playerCount}
                onChange={(e) => updateRoundLimit(idx, 'playerCount', e.target.value)}
                className="w-16 px-2 py-1.5 text-xs font-mono text-center border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900"
                aria-label="Spieleranzahl"
              />
              <span className="text-xs text-slate-500 shrink-0">Spieler →</span>
              <input
                type="number"
                min={1}
                max={999}
                value={rule.maxRounds}
                onChange={(e) => updateRoundLimit(idx, 'maxRounds', e.target.value)}
                className="w-16 px-2 py-1.5 text-xs font-mono text-center border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900"
                aria-label="Maximale Runden"
              />
              <span className="text-xs text-slate-500 shrink-0">Runden</span>
              <button
                type="button"
                onClick={() => removeRoundLimit(idx)}
                className="ml-auto p-1.5 text-slate-400 hover:text-rose-500 rounded-lg"
                title="Regel entfernen"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={addRoundLimit}
            className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Weitere Spieleranzahl hinzufügen
          </button>
        </div>
      )}
    </div>
  );
}
