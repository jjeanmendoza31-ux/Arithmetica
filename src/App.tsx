import { useCallback, useEffect, useState } from 'react';
import {
  CLASS_MAP,
  computeDerivedStats,
  createInitialPlayer,
  getClassPortrait,
  MAP_LOOKUP,
  spawnMonstersForMap,
  xpForNextLevel,
} from './game/data';
import { sfx } from './game/audio';
import { clearPlayerSave, loadPlayer, savePlayer } from './game/storage';
import type {
  Attributes,
  CharacterClassId,
  CharacterGender,
  GameScreen,
  MapId,
  MapMonsterInstance,
  PlayerState,
} from './game/types';
import { OnboardingView } from './components/OnboardingView';
import { MapExplorer } from './components/MapExplorer';
import { CombatArena } from './components/CombatArena';
import { StatsDrawer } from './components/StatsDrawer';
import { WorldAtlasModal } from './components/WorldAtlasModal';
import { PhasedRoadmapModal } from './components/PhasedRoadmapModal';
import { Flame, Volume2, VolumeX } from 'lucide-react';

export default function App() {
  const [player, setPlayer] = useState<PlayerState | null>(() => loadPlayer());
  const [screen, setScreen] = useState<GameScreen>(() =>
    loadPlayer() ? 'EXPLORING' : 'ONBOARDING'
  );
  const [monsters, setMonsters] = useState<MapMonsterInstance[]>(() => {
    const saved = loadPlayer();
    return spawnMonstersForMap(saved ? saved.currentMapId : 'addition_meadow');
  });
  const [activeMonster, setActiveMonster] = useState<MapMonsterInstance | null>(null);

  const [showStats, setShowStats] = useState(false);
  const [showAtlas, setShowAtlas] = useState(false);
  const [showRoadmap, setShowRoadmap] = useState(false);

  // Debounced localStorage save (prevents writing on every animation frame while walking)
  useEffect(() => {
    if (!player) return;
    const t = window.setTimeout(() => {
      savePlayer(player);
    }, 300);
    return () => window.clearTimeout(t);
  }, [player]);

  const handleCreateHero = useCallback(
    (name: string, classId: CharacterClassId, gender: CharacterGender) => {
      const hero = createInitialPlayer(name, classId, gender);
      sfx.levelUp(true);
      setPlayer(hero);
      setMonsters(spawnMonstersForMap(hero.currentMapId));
      setScreen('EXPLORING');
    },
    []
  );

  const handleResetCharacter = useCallback(() => {
    clearPlayerSave();
    setShowStats(false);
    setShowAtlas(false);
    setActiveMonster(null);
    setPlayer(null);
    setScreen('ONBOARDING');
  }, []);

  const handleMovePlayer = useCallback((x: number, y: number) => {
    setPlayer((prev) => (prev ? { ...prev, posX: x, posY: y } : prev));
  }, []);

  const handleTickMonsters = useCallback((next: MapMonsterInstance[]) => {
    setMonsters(next);
  }, []);

  const handleEngageMonster = useCallback((mob: MapMonsterInstance) => {
    setActiveMonster(mob);
    setScreen('COMBAT');
  }, []);

  const handleRestAtFountain = useCallback(() => {
    setPlayer((prev) => {
      if (!prev) return prev;
      sfx.heal(prev.soundEnabled);
      const d = computeDerivedStats(prev);
      return { ...prev, hp: d.maxHp, mp: d.maxMp };
    });
  }, []);

  const handleTravelMap = useCallback((mapId: MapId) => {
    const mapDef = MAP_LOOKUP[mapId];
    setPlayer((prev) => {
      if (!prev || prev.level < mapDef.minLevel) return prev;
      sfx.click(prev.soundEnabled);
      return {
        ...prev,
        currentMapId: mapId,
        posX: mapDef.spawnX,
        posY: mapDef.spawnY,
      };
    });
    setMonsters(spawnMonstersForMap(mapId));
    setActiveMonster(null);
    setShowAtlas(false);
    setScreen('EXPLORING');
  }, []);

  const handleAllocateAttr = useCallback((attr: keyof Attributes) => {
    setPlayer((prev) => {
      if (!prev || prev.unspentPoints <= 0) return prev;
      sfx.click(prev.soundEnabled);
      const updatedAttrs = {
        ...prev.attributes,
        [attr]: prev.attributes[attr] + 1,
      };
      const next = {
        ...prev,
        attributes: updatedAttrs,
        unspentPoints: prev.unspentPoints - 1,
      };
      const d = computeDerivedStats(next);
      return {
        ...next,
        hp: attr === 'vit' ? Math.min(d.maxHp, prev.hp + 18) : Math.min(d.maxHp, prev.hp),
        mp: attr === 'wis' ? Math.min(d.maxMp, prev.mp + 10) : Math.min(d.maxMp, prev.mp),
      };
    });
  }, []);

  const handleVictory = useCallback(
    (mob: MapMonsterInstance, xpGain: number, goldGain: number, gotPotion: boolean) => {
      // Mark defeated monster to respawn on map in 12s
      setMonsters((prev) =>
        prev.map((m) =>
          m.instanceId === mob.instanceId ? { ...m, respawnAt: Date.now() + 12000 } : m
        )
      );

      let leveledUp = false;
      let levelsGained = 0;

      if (player) {
        let xp = player.xp + xpGain;
        let level = player.level;
        while (xp >= xpForNextLevel(level)) {
          xp -= xpForNextLevel(level);
          level += 1;
          leveledUp = true;
          levelsGained += 1;
        }
      }

      if (leveledUp && player?.soundEnabled) {
        sfx.levelUp(true);
      }

      setPlayer((prev) => {
        if (!prev) return prev;
        let xp = prev.xp + xpGain;
        let level = prev.level;
        let unspentPoints = prev.unspentPoints;
        let gainedAny = false;

        while (xp >= xpForNextLevel(level)) {
          xp -= xpForNextLevel(level);
          level += 1;
          unspentPoints += 5;
          gainedAny = true;
        }

        const next: PlayerState = {
          ...prev,
          xp,
          level,
          unspentPoints,
          gold: prev.gold + goldGain,
          potions: prev.potions + (gotPotion ? 1 : 0),
          totalDefeated: prev.totalDefeated + 1,
        };
        const d = computeDerivedStats(next);
        return {
          ...next,
          hp: gainedAny ? d.maxHp : next.hp,
          mp: gainedAny ? d.maxMp : next.mp,
        };
      });

      return { leveledUp, levelsGained };
    },
    [player]
  );

  const handleDefeat = useCallback(() => {
    setPlayer((prev) => {
      if (!prev) return prev;
      const mapDef = MAP_LOOKUP[prev.currentMapId];
      const d = computeDerivedStats(prev);
      return {
        ...prev,
        hp: d.maxHp,
        mp: d.maxMp,
        streak: 0,
        posX: mapDef.fountainX,
        posY: mapDef.fountainY,
      };
    });
  }, []);

  const handleToggleSound = useCallback(() => {
    setPlayer((prev) => (prev ? { ...prev, soundEnabled: !prev.soundEnabled } : prev));
  }, []);

  if (!player || screen === 'ONBOARDING') {
    return <OnboardingView onCreateHero={handleCreateHero} />;
  }

  const cls = CLASS_MAP[player.classId];
  const derived = computeDerivedStats(player);
  const nextXp = xpForNextLevel(player.level);
  const xpPct = Math.min(100, (player.xp / nextXp) * 100);
  const hpPct = Math.min(100, (player.hp / derived.maxHp) * 100);
  const mpPct = Math.min(100, (player.mp / derived.maxMp) * 100);

  return (
    <div className="min-h-screen bg-[#121624] text-[#F5F1E6] flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header className="border-b border-[#D4A24C]/20 bg-[#0E1220]/95">
        <div className="max-w-6xl mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          <span className="font-display text-lg tracking-wide text-[#F5E6C4] whitespace-nowrap shrink-0">
            Arithmetica
          </span>

          <nav className="flex items-center gap-6 text-sm font-medium text-[#B6BDD0]">
            <button
              type="button"
              disabled={screen === 'COMBAT'}
              onClick={() => setShowAtlas(true)}
              className="hover:text-[#FFF8E7] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              World Atlas
            </button>
            <button
              type="button"
              onClick={() => setShowStats(true)}
              className="hover:text-[#FFF8E7] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {player.unspentPoints > 0
                ? `Stats (+${player.unspentPoints})`
                : 'Stats'}
            </button>
            <button
              type="button"
              onClick={() => setShowRoadmap(true)}
              className="hover:text-[#FFF8E7] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              PvP & Phases
            </button>
          </nav>

          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={player.soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="p-2 rounded-lg text-[#B6BDD0] hover:text-[#FFF8E7] hover:bg-white/5 transition-colors cursor-pointer shrink-0"
          >
            {player.soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 flex flex-col gap-4">
        {/* Compact hero summary strip */}
        <section className="rounded-xl bg-[#181E30] ring-1 ring-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={getClassPortrait(player.classId, player.gender)}
              alt={player.name}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover object-top ring-1 ring-[#D4A24C]"
            />
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="font-display text-base text-[#FFF8E7] truncate">
                  {player.name}
                </span>
                <span className="text-xs font-mono text-[#D4A24C] tabular-nums whitespace-nowrap">
                  Lv.{player.level}
                </span>
              </div>
              <div className="text-xs text-[#9BA3B5] flex items-center gap-1.5 tabular-nums whitespace-nowrap">
                <span>{cls.name}</span>
                <span aria-hidden="true">·</span>
                <span>{player.gold} Gold</span>
                <span aria-hidden="true">·</span>
                <span>{player.potions} Potions</span>
              </div>
            </div>
          </div>

          <div className="flex-1 max-w-xl grid grid-cols-3 gap-3 sm:gap-4 min-w-[240px]">
            <div>
              <div className="flex justify-between text-[11px] font-mono text-[#C8CEE0] tabular-nums mb-0.5">
                <span>HP</span>
                <span>
                  {player.hp}/{derived.maxHp}
                </span>
              </div>
              <div className="h-2 rounded-full bg-black/45 overflow-hidden">
                <div
                  className="h-full bg-[#10B981] transition-all duration-200"
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[11px] font-mono text-[#C8CEE0] tabular-nums mb-0.5">
                <span>MP</span>
                <span>
                  {player.mp}/{derived.maxMp}
                </span>
              </div>
              <div className="h-2 rounded-full bg-black/45 overflow-hidden">
                <div
                  className="h-full bg-[#60A5FA] transition-all duration-200"
                  style={{ width: `${mpPct}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[11px] font-mono text-[#C8CEE0] tabular-nums mb-0.5">
                <span>XP</span>
                <span>
                  {player.xp}/{nextXp}
                </span>
              </div>
              <div className="h-2 rounded-full bg-black/45 overflow-hidden">
                <div
                  className="h-full bg-[#D4A24C] transition-all duration-200"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-mono text-[#FDE68A] tabular-nums shrink-0">
            <Flame className="w-4 h-4 text-[#F59E0B]" />
            <span>{player.streak}/5</span>
          </div>
        </section>

        {/* Active game screen */}
        {screen === 'EXPLORING' && (
          <MapExplorer
            player={player}
            monsters={monsters}
            onMovePlayer={handleMovePlayer}
            onEngageMonster={handleEngageMonster}
            onRestAtFountain={handleRestAtFountain}
            onTickMonsters={handleTickMonsters}
          />
        )}

        {screen === 'COMBAT' && activeMonster && (
          <CombatArena
            player={player}
            monster={activeMonster}
            onUpdatePlayer={(updater) =>
              setPlayer((prev) => (prev ? updater(prev) : prev))
            }
            onVictory={handleVictory}
            onDefeat={handleDefeat}
            onFlee={() => {
              setActiveMonster(null);
              setScreen('EXPLORING');
            }}
            onOpenStats={() => setShowStats(true)}
          />
        )}
      </main>

      {/* Modals */}
      {showStats && (
        <StatsDrawer
          player={player}
          onAllocate={handleAllocateAttr}
          onClose={() => setShowStats(false)}
          onResetCharacter={handleResetCharacter}
        />
      )}

      {showAtlas && (
        <WorldAtlasModal
          currentMapId={player.currentMapId}
          playerLevel={player.level}
          onTravel={handleTravelMap}
          onClose={() => setShowAtlas(false)}
        />
      )}

      {showRoadmap && (
        <PhasedRoadmapModal onClose={() => setShowRoadmap(false)} />
      )}
    </div>
  );
}
