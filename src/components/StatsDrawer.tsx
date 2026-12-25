import { ATTRIBUTE_META, CLASS_MAP, computeDerivedStats, xpForNextLevel } from '../game/data';
import type { Attributes, PlayerState } from '../game/types';
import { Plus, RotateCcw, X } from 'lucide-react';

interface StatsDrawerProps {
  player: PlayerState;
  onAllocate: (attr: keyof Attributes) => void;
  onClose: () => void;
  onResetCharacter: () => void;
}

export function StatsDrawer({
  player,
  onAllocate,
  onClose,
  onResetCharacter,
}: StatsDrawerProps) {
  const cls = CLASS_MAP[player.classId];
  const derived = computeDerivedStats(player);
  const nextXp = xpForNextLevel(player.level);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl rounded-xl bg-[#181E30] ring-1 ring-[#D4A24C]/30 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl text-[#FFF8E7]">
              {player.name}
            </h2>
            <p className="text-xs text-[#9BA3B5] tabular-nums">
              Level {player.level} ·{' '}
              <span className="capitalize">{player.gender}</span> {cls.name} · XP{' '}
              {player.xp} / {nextXp}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close character panel"
            className="p-2 rounded-lg text-[#9BA3B5] hover:text-[#FFF8E7] hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex flex-col gap-6">
          {/* Derived combat stats summary */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 py-3 border-b border-white/10 text-center tabular-nums">
            <div>
              <div className="font-mono text-base font-semibold text-[#34D399]">
                {derived.maxHp}
              </div>
              <div className="text-[11px] text-[#8E98AE]">Max HP</div>
            </div>
            <div>
              <div className="font-mono text-base font-semibold text-[#60A5FA]">
                {derived.maxMp}
              </div>
              <div className="text-[11px] text-[#8E98AE]">Max MP</div>
            </div>
            <div>
              <div className="font-mono text-base font-semibold text-[#FBBF24]">
                {derived.atk}
              </div>
              <div className="text-[11px] text-[#8E98AE]">Attack</div>
            </div>
            <div>
              <div className="font-mono text-base font-semibold text-[#CBD5E1]">
                {derived.def}
              </div>
              <div className="text-[11px] text-[#8E98AE]">Defense</div>
            </div>
            <div>
              <div className="font-mono text-base font-semibold text-[#F472B6]">
                {Math.round(derived.critChance * 100)}%
              </div>
              <div className="text-[11px] text-[#8E98AE]">Crit</div>
            </div>
            <div>
              <div className="font-mono text-base font-semibold text-[#A78BFA]">
                +{derived.timerBonusSec}s
              </div>
              <div className="text-[11px] text-[#8E98AE]">Timer</div>
            </div>
          </div>

          {/* Attribute points allocation */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#FFF8E7]">
                Attribute Points
              </h3>
              <span className="text-xs font-mono font-semibold text-[#D4A24C] tabular-nums">
                {player.unspentPoints} available
              </span>
            </div>

            <div className="divide-y divide-white/10 border-y border-white/10">
              {ATTRIBUTE_META.map((meta) => {
                const value = player.attributes[meta.key];
                const canSpend = player.unspentPoints > 0;
                return (
                  <div
                    key={meta.key}
                    className="py-3 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2">
                        <span className="text-sm font-medium text-[#FFF8E7]">
                          {meta.name}
                        </span>
                        <span className="text-xs font-mono text-[#8E98AE]">
                          {meta.abbr}
                        </span>
                      </div>
                      <p className="text-xs text-[#9BA3B5]">{meta.effect}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-lg font-semibold text-[#FFF8E7] w-8 text-right tabular-nums">
                        {value}
                      </span>
                      <button
                        type="button"
                        disabled={!canSpend}
                        onClick={() => onAllocate(meta.key)}
                        aria-label={`Increase ${meta.name}`}
                        className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                          canSpend
                            ? 'bg-[#D4A24C] hover:bg-[#E2B25C] text-[#14110A] cursor-pointer'
                            : 'bg-white/5 text-[#566078] cursor-not-allowed'
                        }`}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Records & passive */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#9BA3B5]">
            <div className="flex flex-wrap items-center gap-2 tabular-nums">
              <span>Monsters defeated: {player.totalDefeated}</span>
              <span aria-hidden="true">·</span>
              <span>Best streak: {player.bestStreak}</span>
              <span aria-hidden="true">·</span>
              <span>Vedic ultimates: {player.vedicCastCount}</span>
            </div>
            <button
              type="button"
              onClick={onResetCharacter}
              className="flex items-center gap-1.5 text-xs text-[#F87171] hover:text-[#FCA5A5] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>New Character</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
