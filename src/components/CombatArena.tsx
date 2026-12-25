import { useCallback, useEffect, useRef, useState } from 'react';
import {
  computeDerivedStats,
  MAP_LOOKUP,
  MATH_SKILLS,
  MONSTER_TEMPLATES,
  SKILL_MAP,
} from '../game/data';
import { sfx } from '../game/audio';
import { generateSkillQuestion, generateVedicQuestion } from '../game/mathEngine';
import type {
  ActiveQuestion,
  CombatLogEntry,
  FloatingNumber,
  MapMonsterInstance,
  MathSkillType,
  PlayerState,
} from '../game/types';
import {
  CombatStage3D,
  type BattleAnimAction,
  type CombatAnimEvent,
} from './CombatStage3D';
import {
  ArrowLeft,
  Flame,
  FlaskConical,
  Lightbulb,
  Sparkles,
  Swords,
  Timer,
} from 'lucide-react';

type CombatPhase =
  | 'PLAYER_CHOOSE'
  | 'QUESTION_ACTIVE'
  | 'FEEDBACK'
  | 'ENEMY_TURN'
  | 'VICTORY'
  | 'DEFEAT';

interface CombatArenaProps {
  player: PlayerState;
  monster: MapMonsterInstance;
  onUpdatePlayer: (updater: (prev: PlayerState) => PlayerState) => void;
  onVictory: (monster: MapMonsterInstance, xpGain: number, goldGain: number, gotPotion: boolean) => {
    leveledUp: boolean;
    levelsGained: number;
  };
  onDefeat: () => void;
  onFlee: () => void;
  onOpenStats: () => void;
}

export function CombatArena({
  player,
  monster,
  onUpdatePlayer,
  onVictory,
  onDefeat,
  onFlee,
  onOpenStats,
}: CombatArenaProps) {
  const mapDef = MAP_LOOKUP[player.currentMapId];
  const monsterTpl = MONSTER_TEMPLATES[monster.templateId];
  const derived = computeDerivedStats(player);

  const [phase, setPhase] = useState<CombatPhase>('PLAYER_CHOOSE');
  const [enemyHp, setEnemyHp] = useState(monster.maxHp);
  const [activeQuestion, setActiveQuestion] = useState<ActiveQuestion | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [showVedicHint, setShowVedicHint] = useState(false);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    title: string;
    detail: string;
    tone: 'good' | 'crit' | 'vedic' | 'bad';
  } | null>(null);

  const [animEvent, setAnimEvent] = useState<CombatAnimEvent>({ seq: 0, type: 'idle' });
  const [floats, setFloats] = useState<FloatingNumber[]>([]);
  const [log, setLog] = useState<CombatLogEntry[]>([
    {
      id: 'init',
      text: `${monster.name} (Lv.${monster.level}) steps into the arena.`,
      tone: 'neutral',
    },
  ]);

  const [victoryResult, setVictoryResult] = useState<{
    xpGain: number;
    goldGain: number;
    gotPotion: boolean;
    leveledUp: boolean;
    levelsGained: number;
  } | null>(null);

  const timerRef = useRef<number | null>(null);
  const resolvedRef = useRef(false);
  const seqRef = useRef(0);
  const timeLeftRef = useRef(0);
  const handleAnswerRef = useRef<(chosen: number | null) => void>(() => {});

  const triggerAnim = useCallback((type: BattleAnimAction) => {
    seqRef.current += 1;
    setAnimEvent({ seq: seqRef.current, type });
  }, []);

  const addFloat = useCallback(
    (side: 'player' | 'enemy', text: string, kind: FloatingNumber['kind']) => {
      const id = `${Date.now()}_${Math.random()}`;
      setFloats((prev) => [...prev, { id, side, text, kind }]);
      window.setTimeout(() => {
        setFloats((prev) => prev.filter((f) => f.id !== id));
      }, 1150);
    },
    []
  );

  const addLog = useCallback((text: string, tone: CombatLogEntry['tone'] = 'neutral') => {
    setLog((prev) => [{ id: `${Date.now()}_${Math.random()}`, text, tone }, ...prev].slice(0, 4));
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearTimer();
  }, [clearTimer]);

  const triggerEnemyTurn = useCallback(
    (currentPlayerHp: number, damageScale = 1, reasonPrefix = '') => {
      setPhase('ENEMY_TURN');
      window.setTimeout(() => {
        triggerAnim('enemy_attack');

        window.setTimeout(() => {
          const raw = monster.atk * (0.9 + Math.random() * 0.2) * damageScale;
          const mitigated = Math.max(3, Math.round(raw - derived.def * 0.65));
          const finalDmg =
            player.classId === 'geometer' && reasonPrefix
              ? Math.max(2, Math.round(mitigated * 0.8))
              : mitigated;

          sfx.wrong(player.soundEnabled);
          addFloat('player', `−${finalDmg}`, 'damage');

          const newHp = Math.max(0, currentPlayerHp - finalDmg);
          onUpdatePlayer((prev) => {
            const d = computeDerivedStats(prev);
            return {
              ...prev,
              hp: Math.max(0, prev.hp - finalDmg),
              mp: Math.min(d.maxMp, prev.mp + d.mpRegen),
            };
          });

          addLog(`${reasonPrefix}${monster.name} hits you for ${finalDmg} damage.`, 'bad');

          if (newHp <= 0) {
            window.setTimeout(() => {
              triggerAnim('defeat');
              setPhase('DEFEAT');
              onDefeat();
            }, 650);
          } else {
            window.setTimeout(() => {
              setFeedbackBanner(null);
              setSelectedOption(null);
              setPhase('PLAYER_CHOOSE');
            }, 720);
          }
        }, 280);
      }, 320);
    },
    [addFloat, addLog, derived.def, monster.atk, monster.name, onDefeat, onUpdatePlayer, player.classId, player.soundEnabled, triggerAnim]
  );

  const handleAnswer = useCallback(
    (chosen: number | null) => {
      if (!activeQuestion || resolvedRef.current) return;
      resolvedRef.current = true;
      clearTimer();
      setSelectedOption(chosen);

      const isCorrect = chosen !== null && chosen === activeQuestion.answer;

      if (activeQuestion.kind === 'vedic') {
        if (isCorrect) {
          sfx.vedic(player.soundEnabled);
          triggerAnim('vedic');

          const isSage = player.classId === 'vedic_sage';
          const baseDmg = derived.atk * (isSage ? 3.65 : 2.85);
          const damage = Math.max(18, Math.round(baseDmg - monster.def * 0.15));
          const healAmt = isSage ? Math.round(derived.maxHp * 0.15) : 0;

          window.setTimeout(() => {
            addFloat('enemy', `−${damage} VEDIC`, 'vedic');
            if (healAmt > 0) addFloat('player', `+${healAmt} HP`, 'heal');
          }, 560);

          const newEnemyHp = Math.max(0, enemyHp - damage);
          setEnemyHp(newEnemyHp);

          onUpdatePlayer((prev) => {
            const d = computeDerivedStats(prev);
            return {
              ...prev,
              streak: 0,
              totalCorrect: prev.totalCorrect + 1,
              vedicCastCount: prev.vedicCastCount + 1,
              hp: Math.min(d.maxHp, prev.hp + healAmt),
            };
          });

          setFeedbackBanner({
            title: `${activeQuestion.sutraName} unleashed for ${damage} damage!`,
            detail: activeQuestion.trickExplanation,
            tone: 'vedic',
          });
          addLog(`Sutra Overdrive struck for ${damage} damage!`, 'vedic');
          setPhase('FEEDBACK');

          window.setTimeout(() => {
            if (newEnemyHp <= 0) {
              sfx.victory(player.soundEnabled);
              triggerAnim('victory');
              const gotPotion = Math.random() < monster.potionDropChance;
              const res = onVictory(monster, monster.xpReward, monster.goldReward, gotPotion);
              setVictoryResult({
                xpGain: monster.xpReward,
                goldGain: monster.goldReward,
                gotPotion,
                ...res,
              });
              setPhase('VICTORY');
            } else {
              triggerEnemyTurn(Math.min(derived.maxHp, player.hp + healAmt), 0.75);
            }
          }, 2300);
        } else {
          sfx.wrong(player.soundEnabled);
          onUpdatePlayer((prev) => ({ ...prev, streak: 0 }));
          setFeedbackBanner({
            title: chosen === null ? 'Time expired!' : `Missed — answer was ${activeQuestion.answer}`,
            detail: `Vedic trick: ${activeQuestion.trickExplanation}`,
            tone: 'bad',
          });
          addLog(`Vedic Ultimate fizzled. Streak reset.`, 'bad');
          setPhase('FEEDBACK');
          window.setTimeout(() => {
            triggerEnemyTurn(player.hp, 1.0, 'Counter! ');
          }, 2000);
        }
        return;
      }

      // Standard Math Skill (Add / Sub / Mul / Div)
      const skillDef = SKILL_MAP[activeQuestion.skill];
      if (isCorrect) {
        const isCrit = Math.random() < derived.critChance + skillDef.critBonus;
        const speedBonus = activeQuestion.timeLimitSec > 0 ? 1 + (timeLeftRef.current / activeQuestion.timeLimitSec) * 0.18 : 1;
        const isAlgebristBonus =
          player.classId === 'algebrist' &&
          (activeQuestion.skill === 'multiplication' || activeQuestion.skill === 'division')
            ? 1.2
            : 1;

        const effectiveDef = monster.def * (1 - skillDef.armorPen);
        const raw = derived.atk * skillDef.damageMultiplier * speedBonus * isAlgebristBonus - effectiveDef * 0.55;
        const damage = Math.max(6, Math.round(raw * (isCrit ? 1.55 : 1)));

        if (isCrit) {
          sfx.crit(player.soundEnabled);
        } else {
          sfx.hit(player.soundEnabled);
        }

        triggerAnim(activeQuestion.skill);

        const impactDelay =
          activeQuestion.skill === 'multiplication' ? 600 : 280;
        window.setTimeout(() => {
          addFloat('enemy', isCrit ? `−${damage}!` : `−${damage}`, isCrit ? 'crit' : 'damage');
        }, impactDelay);

        const newEnemyHp = Math.max(0, enemyHp - damage);
        setEnemyHp(newEnemyHp);

        const nextStreak = Math.min(5, player.streak + 1);
        onUpdatePlayer((prev) => {
          const ns = Math.min(5, prev.streak + 1);
          return {
            ...prev,
            streak: ns,
            bestStreak: Math.max(prev.bestStreak, ns),
            totalCorrect: prev.totalCorrect + 1,
          };
        });

        setFeedbackBanner({
          title: isCrit
            ? `Critical ${skillDef.name}! −${damage}`
            : `${skillDef.name} hits for ${damage}`,
          detail:
            nextStreak === 5
              ? '5 consecutive correct answers! Vedic Ultimate is ready.'
              : `Correct! Combo streak ${nextStreak}/5.`,
          tone: isCrit ? 'crit' : 'good',
        });
        addLog(`${skillDef.name} dealt ${damage}${isCrit ? ' (Crit!)' : ''}.`, isCrit ? 'crit' : 'good');
        setPhase('FEEDBACK');

        window.setTimeout(() => {
          if (newEnemyHp <= 0) {
            sfx.victory(player.soundEnabled);
            triggerAnim('victory');
            const gotPotion = Math.random() < monster.potionDropChance;
            const res = onVictory(monster, monster.xpReward, monster.goldReward, gotPotion);
            setVictoryResult({
              xpGain: monster.xpReward,
              goldGain: monster.goldReward,
              gotPotion,
              ...res,
            });
            setPhase('VICTORY');
          } else {
            triggerEnemyTurn(player.hp);
          }
        }, 1250);
      } else {
        sfx.wrong(player.soundEnabled);
        onUpdatePlayer((prev) => ({ ...prev, streak: 0 }));
        setFeedbackBanner({
          title: chosen === null ? 'Time expired!' : `Incorrect · Answer was ${activeQuestion.answer}`,
          detail: `${activeQuestion.prompt} = ${activeQuestion.answer}. Streak reset.`,
          tone: 'bad',
        });
        addLog(`Missed ${skillDef.name}. Streak reset.`, 'bad');
        setPhase('FEEDBACK');
        window.setTimeout(() => {
          triggerEnemyTurn(player.hp, 1.05, 'Opening! ');
        }, 1250);
      }
    },
    [
      activeQuestion,
      addFloat,
      addLog,
      clearTimer,
      derived.atk,
      derived.critChance,
      derived.maxHp,
      enemyHp,
      monster,
      onUpdatePlayer,
      onVictory,
      player.classId,
      player.hp,
      player.soundEnabled,
      player.streak,
      triggerAnim,
      triggerEnemyTurn,
    ]
  );

  handleAnswerRef.current = handleAnswer;

  // Question countdown timer (depends ONLY on phase & activeQuestion so it never resets mid-tick)
  useEffect(() => {
    if (phase !== 'QUESTION_ACTIVE' || !activeQuestion) return;
    resolvedRef.current = false;
    timeLeftRef.current = activeQuestion.timeLimitSec;
    setTimeLeft(activeQuestion.timeLimitSec);

    const startAt = Date.now();
    const durationMs = activeQuestion.timeLimitSec * 1000;

    timerRef.current = window.setInterval(() => {
      const remaining = Math.max(0, (durationMs - (Date.now() - startAt)) / 1000);
      timeLeftRef.current = remaining;
      setTimeLeft(remaining);
      if (remaining <= 0) {
        clearTimer();
        handleAnswerRef.current(null);
      }
    }, 60);

    return () => clearTimer();
  }, [phase, activeQuestion, clearTimer]);

  // Keyboard shortcuts 1-4 during active math question
  useEffect(() => {
    if (phase !== 'QUESTION_ACTIVE' || !activeQuestion) return;
    const onKey = (e: KeyboardEvent) => {
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx !== -1 && activeQuestion.options[idx] !== undefined) {
        handleAnswerRef.current(activeQuestion.options[idx]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, activeQuestion]);

  const startSkill = (skill: MathSkillType) => {
    const def = SKILL_MAP[skill];
    if (player.mp < def.mpCost) return;
    sfx.click(player.soundEnabled);
    onUpdatePlayer((prev) => ({ ...prev, mp: Math.max(0, prev.mp - def.mpCost) }));
    const q = generateSkillQuestion(skill, player.level, derived.timerBonusSec);
    setActiveQuestion(q);
    setShowVedicHint(false);
    setSelectedOption(null);
    setFeedbackBanner(null);
    setPhase('QUESTION_ACTIVE');
  };

  const startVedicUltimate = () => {
    if (player.streak < 5) return;
    sfx.vedic(player.soundEnabled);
    const q = generateVedicQuestion(player.level);
    setActiveQuestion(q);
    setShowVedicHint(false);
    setSelectedOption(null);
    setFeedbackBanner(null);
    setPhase('QUESTION_ACTIVE');
  };

  const usePotion = () => {
    if (player.potions <= 0 || player.hp >= derived.maxHp || phase !== 'PLAYER_CHOOSE') return;
    sfx.heal(player.soundEnabled);
    triggerAnim('heal');
    const healAmt = Math.round(derived.maxHp * 0.45);
    addFloat('player', `+${healAmt} HP`, 'heal');
    addLog(`Drank HP Potion (+${healAmt} HP).`, 'good');
    onUpdatePlayer((prev) => {
      const d = computeDerivedStats(prev);
      return {
        ...prev,
        potions: Math.max(0, prev.potions - 1),
        hp: Math.min(d.maxHp, prev.hp + healAmt),
      };
    });
  };

  const hpPct = Math.max(0, Math.min(100, (player.hp / derived.maxHp) * 100));
  const mpPct = Math.max(0, Math.min(100, (player.mp / derived.maxMp) * 100));
  const enemyPct = Math.max(0, Math.min(100, (enemyHp / monster.maxHp) * 100));
  const vedicReady = player.streak >= 5;
  const timePct = activeQuestion ? Math.max(0, (timeLeft / activeQuestion.timeLimitSec) * 100) : 0;

  return (
    <div className="flex flex-col gap-4">
      {/* Live 3D Battle Stage */}
      <div className="relative rounded-xl overflow-hidden ring-1 ring-[#D4A24C]/35 shadow-2xl h-[300px] sm:h-[360px] bg-[#111524]">
        <CombatStage3D
          mapId={player.currentMapId}
          classId={player.classId}
          gender={player.gender}
          monsterArchetype={monster.templateId}
          vedicReady={vedicReady}
          animEvent={animEvent}
        />

        {/* Top arena bar (solid rgba surface, no backdrop-filter over WebGL) */}
        <div className="absolute top-0 inset-x-0 px-5 py-2.5 flex items-center justify-between text-xs bg-gradient-to-b from-[#0E1220]/90 to-transparent pointer-events-none">
          <span className="font-display text-sm text-[#F5E6C4]">{mapDef.name}</span>
          <span className="font-mono text-[#D4A24C] tabular-nums">
            {phase === 'ENEMY_TURN'
              ? `${monster.name}'s Turn`
              : phase === 'VICTORY'
                ? 'Victory'
                : phase === 'DEFEAT'
                  ? 'Defeated'
                  : 'Your Turn'}
          </span>
        </div>

        {/* Floating Damage / Heal Numbers */}
        <div className="absolute inset-0 pointer-events-none">
          {floats.map((f) => (
            <div
              key={f.id}
              className={`absolute top-[30%] font-mono font-bold text-xl sm:text-3xl whitespace-nowrap animate-pop-up drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] ${
                f.side === 'player' ? 'left-[26%]' : 'left-[74%]'
              } ${
                f.kind === 'vedic'
                  ? 'text-[#FDE047]'
                  : f.kind === 'crit'
                    ? 'text-[#FB923C]'
                    : f.kind === 'heal'
                      ? 'text-[#34D399]'
                      : 'text-[#FFF8E7]'
              }`}
            >
              {f.text}
            </div>
          ))}
        </div>

        {/* Bottom HUD overlay strips for Hero & Monster */}
        <div className="absolute bottom-0 inset-x-0 px-4 sm:px-6 pb-3 pt-10 bg-gradient-to-t from-[#0E1220]/95 via-[#0E1220]/65 to-transparent flex items-end justify-between gap-4 pointer-events-none">
          {/* Hero meters */}
          <div className="w-[46%] max-w-[240px]">
            <div className="flex items-baseline justify-between text-xs mb-1">
              <span className="font-display text-sm text-[#FFF8E7] truncate">
                {player.name}
              </span>
              <span className="font-mono text-[#D4A24C] tabular-nums">
                Lv.{player.level}
              </span>
            </div>
            <div className="h-2 rounded-full bg-black/60 overflow-hidden ring-1 ring-white/10">
              <div
                className="h-full bg-[#10B981] transition-all duration-300"
                style={{ width: `${hpPct}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] font-mono text-[#C8CEE0] mt-0.5 tabular-nums">
              <span>HP {player.hp}/{derived.maxHp}</span>
              <span>MP {player.mp}/{derived.maxMp}</span>
            </div>
            <div className="h-1.5 rounded-full bg-black/60 overflow-hidden ring-1 ring-white/10 mt-1">
              <div
                className="h-full bg-[#60A5FA] transition-all duration-300"
                style={{ width: `${mpPct}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center gap-1.5">
              <span className="text-[10px] text-[#D4A24C] font-medium flex items-center gap-1 shrink-0">
                <Flame className="w-3 h-3" />
                {player.streak}/5
              </span>
              <div className="flex-1 flex gap-1">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className={`h-1 flex-1 rounded-full transition-colors ${
                      i < player.streak ? 'bg-[#FBBF24]' : 'bg-white/20'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Center last combat event */}
          {log[0] && (
            <div className="hidden md:block text-center text-[11px] text-[#D6DCEF] max-w-xs truncate pb-1">
              {log[0].text}
            </div>
          )}

          {/* Monster meters */}
          <div className="w-[46%] max-w-[240px]">
            <div className="flex items-baseline justify-between text-xs mb-1">
              <span className="font-display text-sm text-[#FFF8E7] truncate">
                {monster.name}
              </span>
              <span className="font-mono text-[#F87171] tabular-nums">
                Lv.{monster.level}
              </span>
            </div>
            <div className="h-2 rounded-full bg-black/60 overflow-hidden ring-1 ring-white/10">
              <div
                className="h-full bg-[#EF4444] transition-all duration-300"
                style={{ width: `${enemyPct}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] font-mono text-[#C8CEE0] mt-0.5 tabular-nums">
              <span>{monsterTpl.traitLabel}</span>
              <span>
                {enemyHp}/{monster.maxHp}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Action Panel */}
      <div className="rounded-xl bg-[#181E30] ring-1 ring-[#D4A24C]/25 p-5 sm:p-6">
        {phase === 'PLAYER_CHOOSE' && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {MATH_SKILLS.map((skill) => {
                const canAfford = player.mp >= skill.mpCost;
                return (
                  <button
                    key={skill.id}
                    type="button"
                    disabled={!canAfford}
                    onClick={() => startSkill(skill.id)}
                    className={`text-left rounded-lg p-3.5 transition-all flex flex-col justify-between gap-2 ${
                      canAfford
                        ? 'bg-[#21283F] hover:bg-[#29324E] ring-1 ring-white/10 hover:ring-[#D4A24C]/60 cursor-pointer'
                        : 'bg-[#141928] ring-1 ring-white/5 opacity-45 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="font-mono text-2xl font-bold leading-none"
                        style={{ color: skill.accentHex }}
                      >
                        {skill.symbol}
                      </span>
                      <span className="font-mono text-xs text-[#9BA3B5] tabular-nums">
                        {skill.damageMultiplier.toFixed(2)}× ATK
                      </span>
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-[#FFF8E7]">
                        {skill.name}
                      </div>
                      <div className="text-[11px] text-[#9BA3B5] mt-0.5">
                        {skill.effectText}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-white/10">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={!vedicReady}
                  onClick={startVedicUltimate}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
                    vedicReady
                      ? 'bg-[#D4A24C] hover:bg-[#E2B25C] text-[#14110A] shadow-lg shadow-[#D4A24C]/25 cursor-pointer'
                      : 'bg-white/5 text-[#7F89A0] ring-1 ring-white/10 cursor-not-allowed'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {vedicReady
                      ? 'Vedic Ultimate Ready'
                      : `Vedic Ultimate (${player.streak}/5)`}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={player.potions <= 0 || player.hp >= derived.maxHp}
                  onClick={usePotion}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    player.potions > 0 && player.hp < derived.maxHp
                      ? 'bg-[#10B981]/20 hover:bg-[#10B981]/30 text-[#6EE7B7] ring-1 ring-[#10B981]/40 cursor-pointer'
                      : 'bg-white/5 text-[#7F89A0] ring-1 ring-white/10 cursor-not-allowed'
                  }`}
                >
                  <FlaskConical className="w-4 h-4" />
                  <span className="tabular-nums">HP Potion ({player.potions})</span>
                </button>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4">
                <span className="text-[11px] text-[#8E98AE]">
                  Potions disabled in PvP duels
                </span>
                <button
                  type="button"
                  onClick={onFlee}
                  className="flex items-center gap-1.5 text-xs text-[#9BA3B5] hover:text-[#FFF8E7] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Flee</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {(phase === 'QUESTION_ACTIVE' || phase === 'FEEDBACK') && activeQuestion && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-4">
              <div className="text-xs">
                {activeQuestion.kind === 'vedic' ? (
                  <span className="text-[#FDE047] font-medium">
                    Vedic Sutra · {activeQuestion.sutraName} ({activeQuestion.sutraMeaning})
                  </span>
                ) : (
                  <span className="text-[#D4A24C] font-medium">
                    {SKILL_MAP[activeQuestion.skill].name} · Tier {activeQuestion.difficultyTier}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 font-mono text-sm tabular-nums text-[#FFF8E7]">
                <Timer className={`w-4 h-4 ${timePct < 25 ? 'text-[#F87171]' : 'text-[#D4A24C]'}`} />
                <span className={timePct < 25 ? 'text-[#F87171]' : ''}>
                  {timeLeft.toFixed(1)}s
                </span>
              </div>
            </div>

            <div className="h-1.5 w-full rounded-full bg-black/40 overflow-hidden">
              <div
                className={`h-full transition-all duration-75 ${
                  timePct < 25 ? 'bg-[#EF4444]' : timePct < 50 ? 'bg-[#F59E0B]' : 'bg-[#D4A24C]'
                }`}
                style={{ width: `${phase === 'FEEDBACK' ? 0 : timePct}%` }}
              />
            </div>

            <div className="py-3 text-center">
              <div className="font-mono text-3xl sm:text-5xl font-bold tracking-tight text-[#FFF8E7] tabular-nums">
                {activeQuestion.prompt} = ?
              </div>

              {activeQuestion.kind === 'vedic' && phase === 'QUESTION_ACTIVE' && (
                <div className="mt-2.5">
                  {showVedicHint ? (
                    <p className="text-xs text-[#FDE68A]">
                      Hint: {activeQuestion.hintBefore}
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowVedicHint(true)}
                      className="inline-flex items-center gap-1.5 text-xs text-[#D4A24C] hover:text-[#FDE68A] transition-colors cursor-pointer"
                    >
                      <Lightbulb className="w-3.5 h-3.5" />
                      <span>Show Vedic hint</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {phase === 'FEEDBACK' && feedbackBanner && (
              <div
                className={`rounded-lg px-4 py-2.5 text-center ${
                  feedbackBanner.tone === 'vedic'
                    ? 'bg-[#D4A24C]/20 ring-1 ring-[#FDE047]/60 text-[#FEF08A]'
                    : feedbackBanner.tone === 'crit'
                      ? 'bg-[#F97316]/20 ring-1 ring-[#FB923C]/50 text-[#FFEDD5]'
                      : feedbackBanner.tone === 'good'
                        ? 'bg-[#10B981]/20 ring-1 ring-[#34D399]/50 text-[#D1FAE5]'
                        : 'bg-[#EF4444]/20 ring-1 ring-[#F87171]/50 text-[#FEE2E2]'
                }`}
              >
                <div className="text-sm font-semibold">{feedbackBanner.title}</div>
                <div className="text-xs opacity-90 mt-0.5">{feedbackBanner.detail}</div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {activeQuestion.options.map((opt, idx) => {
                const isSelected = selectedOption === opt;
                const isCorrect = opt === activeQuestion.answer;
                let style =
                  'bg-[#21283F] hover:bg-[#2C3554] ring-1 ring-white/15 hover:ring-[#D4A24C] text-[#FFF8E7] cursor-pointer';

                if (phase === 'FEEDBACK') {
                  if (isCorrect) {
                    style = 'bg-[#10B981]/30 ring-2 ring-[#34D399] text-[#ECFDF5]';
                  } else if (isSelected && !isCorrect) {
                    style = 'bg-[#EF4444]/30 ring-2 ring-[#F87171] text-[#FEE2E2]';
                  } else {
                    style = 'bg-[#141928] ring-1 ring-white/5 text-[#647089]';
                  }
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={phase !== 'QUESTION_ACTIVE'}
                    onClick={() => handleAnswer(opt)}
                    className={`min-h-[54px] rounded-lg px-4 py-3 font-mono text-xl font-semibold tabular-nums transition-all flex items-center justify-center gap-2 ${style}`}
                  >
                    <span className="text-[11px] opacity-50">{idx + 1}.</span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {phase === 'ENEMY_TURN' && (
          <div className="py-8 text-center text-sm text-[#D6DCEF] flex flex-col items-center gap-2">
            <Swords className="w-6 h-6 text-[#F87171]" />
            <span>{monster.name} lunges forward…</span>
          </div>
        )}

        {phase === 'VICTORY' && victoryResult && (
          <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div>
              <h3 className="font-display text-2xl text-[#FDE68A]">
                {monster.name} defeated
              </h3>
              <p className="mt-1 text-sm text-[#C8CEE0] tabular-nums">
                +{victoryResult.xpGain} XP · +{victoryResult.goldGain} Gold
                {victoryResult.gotPotion ? ' · +1 HP Potion' : ''}
              </p>
              {victoryResult.leveledUp && (
                <p className="mt-1.5 text-sm font-semibold text-[#34D399]">
                  Level Up! +{victoryResult.levelsGained * 5} Attribute Points ready to spend.
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {victoryResult.leveledUp && (
                <button
                  type="button"
                  onClick={onOpenStats}
                  className="px-4 py-2.5 rounded-lg bg-[#252E47] hover:bg-[#313C5A] ring-1 ring-[#D4A24C]/50 text-sm font-medium text-[#FFF8E7] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Allocate Points
                </button>
              )}
              <button
                type="button"
                onClick={onFlee}
                className="px-5 py-2.5 rounded-lg bg-[#D4A24C] hover:bg-[#E2B25C] text-[#14110A] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Return to Map
              </button>
            </div>
          </div>
        )}

        {phase === 'DEFEAT' && (
          <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-2xl text-[#FCA5A5]">
                Fallen in battle
              </h3>
              <p className="mt-1 text-sm text-[#C8CEE0]">
                You awaken safely at the Sanctuary Fountain with HP and MP restored.
              </p>
            </div>
            <button
              type="button"
              onClick={onFlee}
              className="px-5 py-2.5 rounded-lg bg-[#D4A24C] hover:bg-[#E2B25C] text-[#14110A] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Return to Map
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
