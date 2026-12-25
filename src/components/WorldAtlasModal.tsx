import { WORLD_MAPS } from '../game/data';
import type { MapId } from '../game/types';
import { Lock, MapPin, X } from 'lucide-react';

interface WorldAtlasModalProps {
  currentMapId: MapId;
  playerLevel: number;
  onTravel: (mapId: MapId) => void;
  onClose: () => void;
}

export function WorldAtlasModal({
  currentMapId,
  playerLevel,
  onTravel,
  onClose,
}: WorldAtlasModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
      <div className="w-full max-w-3xl rounded-xl bg-[#181E30] ring-1 ring-[#D4A24C]/30 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl text-[#FFF8E7]">World Atlas</h2>
            <p className="text-xs text-[#9BA3B5]">
              Higher realms unlock as your hero levels up.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close world atlas"
            className="p-2 rounded-lg text-[#9BA3B5] hover:text-[#FFF8E7] hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 overflow-y-auto">
          {WORLD_MAPS.map((map) => {
            const locked = playerLevel < map.minLevel;
            const isHere = map.id === currentMapId;
            return (
              <div
                key={map.id}
                className={`rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isHere
                    ? 'bg-[#222B42] ring-2 ring-[#D4A24C]'
                    : locked
                      ? 'bg-[#141928] ring-1 ring-white/5 opacity-75'
                      : 'bg-[#1C2336] ring-1 ring-white/10'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs mb-1">
                    <span style={{ color: map.palette.accent }}>
                      {map.themeLabel}
                    </span>
                    <span className="font-mono text-[#9BA3B5] tabular-nums">
                      Req. Lv. {map.minLevel}
                    </span>
                  </div>
                  <h3 className="font-display text-lg text-[#FFF8E7]">
                    {map.name}
                  </h3>
                  <p className="mt-1.5 text-xs text-[#AAB3C8] leading-relaxed">
                    {map.description}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                  <span className="text-[11px] text-[#8E98AE] tabular-nums">
                    Monsters {map.recommendedRange}
                  </span>
                  {isHere ? (
                    <span className="flex items-center gap-1 text-xs font-medium text-[#D4A24C] whitespace-nowrap">
                      <MapPin className="w-3.5 h-3.5" />
                      Current Map
                    </span>
                  ) : locked ? (
                    <span className="flex items-center gap-1 text-xs text-[#8E98AE] whitespace-nowrap">
                      <Lock className="w-3.5 h-3.5" />
                      Level {map.minLevel} required
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onTravel(map.id)}
                      className="px-4 py-1.5 rounded-lg bg-[#D4A24C] hover:bg-[#E2B25C] text-[#14110A] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Travel
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
