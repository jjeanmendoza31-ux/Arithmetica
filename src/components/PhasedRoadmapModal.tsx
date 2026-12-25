import { CheckCircle2, Clock, Swords, X } from 'lucide-react';

interface PhasedRoadmapModalProps {
  onClose: () => void;
}

export function PhasedRoadmapModal({ onClose }: PhasedRoadmapModalProps) {
  const phases = [
    {
      label: 'Phase 1 · Live Now',
      title: 'Core Math MMORPG Foundation',
      done: true,
      items:
        'Character onboarding with 4 classes, 4 math-themed level-gated maps, roaming clickable monsters (12 species), timed Add / Sub / Mul / Div skills, 5-streak Vedic Ultimate combo, HP potions, and attribute leveling.',
    },
    {
      label: 'Phase 2 · Next',
      title: 'Online Players, Live PvP Duels & Cloud Saves',
      done: false,
      items:
        'Real-time nearby online players sharing each map over WebSockets, live duel requests between players with HP potions disabled for fast matches, plus Google sign-in & persistent cloud character saves.',
    },
    {
      label: 'Phase 3 · Planned',
      title: 'Gear Shop, Realm Bosses & Vedic Codex',
      done: false,
      items:
        'Spend earned gold on math-themed weapons and relics, challenge multi-phase realm bosses, and review unlocked Vedic mental-math techniques anytime.',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl rounded-xl bg-[#181E30] ring-1 ring-[#D4A24C]/30 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Swords className="w-4 h-4 text-[#D4A24C]" />
            <h2 className="font-display text-xl text-[#FFF8E7]">
              PvP Duels & Development Phases
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close roadmap"
            className="p-2 rounded-lg text-[#9BA3B5] hover:text-[#FFF8E7] hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 divide-y divide-white/10">
          {phases.map((p) => (
            <div key={p.label} className="py-4 first:pt-0 last:pb-0">
              <div className="flex items-center gap-2 text-xs mb-1">
                {p.done ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" />
                ) : (
                  <Clock className="w-3.5 h-3.5 text-[#D4A24C]" />
                )}
                <span className={p.done ? 'text-[#34D399]' : 'text-[#D4A24C]'}>
                  {p.label}
                </span>
              </div>
              <h3 className="text-sm font-semibold text-[#FFF8E7]">{p.title}</h3>
              <p className="mt-1 text-xs text-[#AAB3C8] leading-relaxed">{p.items}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
