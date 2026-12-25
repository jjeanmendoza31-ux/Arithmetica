import { useState } from 'react';
import { CHARACTER_CLASSES, getClassPortrait } from '../game/data';
import type { CharacterClassId, CharacterGender } from '../game/types';
import { HeroPreview3D } from './HeroPreview3D';
import { ArrowRight, Shield, Sparkles, Swords, Timer } from 'lucide-react';

interface OnboardingViewProps {
  onCreateHero: (name: string, classId: CharacterClassId, gender: CharacterGender) => void;
}

export function OnboardingView({ onCreateHero }: OnboardingViewProps) {
  const [selectedId, setSelectedId] = useState<CharacterClassId>('geometer');
  const [gender, setGender] = useState<CharacterGender>('female');
  const [heroName, setHeroName] = useState('');
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  const activeClass =
    CHARACTER_CLASSES.find((c) => c.id === selectedId) ?? CHARACTER_CLASSES[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = heroName.trim() || `${activeClass.name} Initiate`;
    onCreateHero(cleaned, selectedId, gender);
  };

  return (
    <div className="min-h-screen bg-[#121624] text-[#F5F1E6] flex flex-col">
      {/* Subtle geometric top hairline */}
      <div className="border-b border-[#D4A24C]/20 bg-[#0E1220]/90">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <span className="font-display text-xl tracking-wide text-[#F5E6C4] whitespace-nowrap shrink-0">
            Arithmetica
          </span>
          <span className="text-xs text-[#9BA3B5] whitespace-nowrap shrink-0">
            Phase 1 · Character Creation
          </span>
        </div>
      </div>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 md:py-12 flex flex-col gap-8">
        {/* Heading + Gender toggle */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs text-[#D4A24C] tracking-wide mb-2">
              Math-Realm MMORPG · Turn-Based Combat & Vedic Combos
            </p>
            <h1 className="font-display text-3xl md:text-5xl text-[#FFF8E7] leading-tight text-balance">
              Choose your scholar and enter the realms of number
            </h1>
            <p className="mt-3 text-sm md:text-base text-[#B6BDD0] leading-relaxed">
              Explore math-themed lands, challenge roaming monsters with timed Addition, Subtraction,
              Multiplication, and Division skills, and unleash a Vedic math ultimate after five
              consecutive correct answers.
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label="Character gender"
            className="inline-flex items-center p-1 rounded-lg bg-[#191F30] ring-1 ring-white/10 shrink-0 self-start md:self-end"
          >
            {(['female', 'male'] as const).map((option) => {
              const active = gender === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setGender(option)}
                  className={`px-5 py-2 rounded-md text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#D4A24C] text-[#14110A] shadow-sm'
                      : 'text-[#B6BDD0] hover:text-[#FFF8E7]'
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </header>

        {/* Main 2-column class picker + details */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Class grid */}
          <div className="lg:col-span-7 grid grid-cols-2 gap-4">
            {CHARACTER_CLASSES.map((cls) => {
              const isSelected = cls.id === selectedId;
              const imgKey = `${cls.id}_${gender}`;
              const portraitSrc = getClassPortrait(cls.id, gender);
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => setSelectedId(cls.id)}
                  className={`group text-left rounded-xl overflow-hidden transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A24C] ${
                    isSelected
                      ? 'bg-[#1F263B] ring-2 ring-[#D4A24C] shadow-lg shadow-black/40'
                      : 'bg-[#191F30] ring-1 ring-white/10 hover:ring-[#D4A24C]/50 hover:bg-[#1E2438]'
                  }`}
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0F1320]">
                    {!imgErrors[imgKey] ? (
                      <img
                        src={portraitSrc}
                        alt={`${gender} ${cls.name}`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setImgErrors((prev) => ({ ...prev, [imgKey]: true }))
                        }
                        className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#1E293B] to-[#0F172A] font-display text-3xl text-[#D4A24C]">
                        {cls.name[0]}
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#121624]/90 via-[#121624]/20 to-transparent" />
                    <div className="absolute bottom-2.5 left-3 right-3 flex items-baseline justify-between gap-2">
                      <span className="font-display text-base md:text-lg text-[#FFF8E7] truncate">
                        {cls.name}
                      </span>
                      <span className="text-[11px] text-[#D4A24C] whitespace-nowrap shrink-0">
                        {cls.role}
                      </span>
                    </div>
                  </div>
                  <div className="px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#9BA3B5] tabular-nums">
                    <span>VIT {cls.baseAttributes.vit}</span>
                    <span aria-hidden="true">·</span>
                    <span>ATK {cls.baseAttributes.atk}</span>
                    <span aria-hidden="true">·</span>
                    <span>DEF {cls.baseAttributes.def}</span>
                    <span aria-hidden="true">·</span>
                    <span>WIS {cls.baseAttributes.wis}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected class showcase & form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 rounded-xl bg-[#191F30] ring-1 ring-[#D4A24C]/25 p-6 flex flex-col justify-between gap-6"
          >
            <div className="flex flex-col gap-4">
              <HeroPreview3D classId={activeClass.id} gender={gender} />

              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-[#D4A24C] mb-0.5 capitalize">
                  <span>{gender}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeClass.role}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{activeClass.weaponLabel}</span>
                </div>
                <h2 className="font-display text-2xl text-[#FFF8E7] truncate">
                  {activeClass.name}
                </h2>
              </div>

              <div className="border-t border-white/10 pt-4">
                <p className="text-xs font-medium text-[#D4A24C] mb-1">
                  Passive · {activeClass.passiveTitle}
                </p>
                <p className="text-sm text-[#D6DCEF] leading-relaxed">
                  {activeClass.passiveSummary}
                </p>
              </div>

              <div className="grid grid-cols-5 gap-2 text-center py-3 border-y border-white/10 tabular-nums">
                {[
                  { label: 'VIT', val: activeClass.baseAttributes.vit },
                  { label: 'WIS', val: activeClass.baseAttributes.wis },
                  { label: 'DEF', val: activeClass.baseAttributes.def },
                  { label: 'ATK', val: activeClass.baseAttributes.atk },
                  { label: 'CRT', val: activeClass.baseAttributes.crt },
                ].map((s) => (
                  <div key={s.label}>
                    <div className="font-mono text-lg font-semibold text-[#FFF8E7]">
                      {s.val}
                    </div>
                    <div className="text-[11px] text-[#8E98AE]">{s.label}</div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-2">
                <label
                  htmlFor="hero-name"
                  className="text-xs font-medium text-[#C8CEE0]"
                >
                  Hero Name
                </label>
                <input
                  id="hero-name"
                  type="text"
                  maxLength={18}
                  value={heroName}
                  onChange={(e) => setHeroName(e.target.value)}
                  placeholder="e.g. Arya, Euclid, Gauss..."
                  className="w-full rounded-lg bg-[#0F1320] px-4 py-2.5 text-sm text-[#FFF8E7] placeholder:text-[#656F85] ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-[#D4A24C]"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#D4A24C] hover:bg-[#E2B25C] text-[#14110A] font-semibold text-sm py-3 px-5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Start Adventure</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <div className="flex items-center justify-between text-[11px] text-[#8E98AE]">
                <span className="flex items-center gap-1">
                  <Swords className="w-3.5 h-3.5 text-[#D4A24C]" />
                  4 Math Skills
                </span>
                <span className="flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#D4A24C]" />
                  5-Streak Vedic Ultimate
                </span>
                <span className="flex items-center gap-1">
                  <Timer className="w-3.5 h-3.5 text-[#D4A24C]" />
                  Timed Turns
                </span>
                <span className="hidden sm:flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5 text-[#D4A24C]" />
                  4 Maps
                </span>
              </div>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
