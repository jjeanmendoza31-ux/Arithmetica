import { useEffect, useRef, useState } from 'react';
import { getClassPortrait, MAP_LOOKUP } from '../game/data';
import { sfx } from '../game/audio';
import type { MapMonsterInstance, PlayerState } from '../game/types';
import { MonsterArtwork } from './MonsterArtwork';
import { ProceduralMapBackdrop } from './ProceduralMaps';
import { Droplets, Swords } from 'lucide-react';

interface MapExplorerProps {
  player: PlayerState;
  monsters: MapMonsterInstance[];
  onMovePlayer: (x: number, y: number) => void;
  onEngageMonster: (monster: MapMonsterInstance) => void;
  onRestAtFountain: () => void;
  onTickMonsters: (monsters: MapMonsterInstance[]) => void;
}

export function MapExplorer({
  player,
  monsters,
  onMovePlayer,
  onEngageMonster,
  onRestAtFountain,
  onTickMonsters,
}: MapExplorerProps) {
  const mapDef = MAP_LOOKUP[player.currentMapId];
  const portraitUrl = getClassPortrait(player.classId, player.gender);
  const stageRef = useRef<HTMLDivElement>(null);

  const [imgFailed, setImgFailed] = useState(false);
  const [targetPos, setTargetPos] = useState<{ x: number; y: number } | null>(null);
  const [pendingMonsterId, setPendingMonsterId] = useState<string | null>(null);
  const [pendingFountain, setPendingFountain] = useState(false);
  const [hoveredMonsterId, setHoveredMonsterId] = useState<string | null>(null);
  const [fountainMsg, setFountainMsg] = useState<string | null>(null);

  const playerPosRef = useRef({ x: player.posX, y: player.posY });
  const targetRef = useRef<{ x: number; y: number } | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const monstersRef = useRef<MapMonsterInstance[]>(monsters);
  const pendingMonsterRef = useRef<string | null>(null);
  const pendingFountainRef = useRef(false);

  useEffect(() => {
    setImgFailed(false);
    playerPosRef.current = { x: player.posX, y: player.posY };
    targetRef.current = null;
    setTargetPos(null);
    pendingMonsterRef.current = null;
    setPendingMonsterId(null);
    pendingFountainRef.current = false;
    setPendingFountain(false);
  }, [player.currentMapId]);

  useEffect(() => {
    monstersRef.current = monsters;
  }, [monsters]);

  useEffect(() => {
    pendingMonsterRef.current = pendingMonsterId;
  }, [pendingMonsterId]);

  useEffect(() => {
    pendingFountainRef.current = pendingFountain;
  }, [pendingFountain]);

  // Keyboard movement (WASD / Arrows)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(e.key)) {
        keysRef.current.add(e.key.toLowerCase());
        targetRef.current = null;
        setTargetPos(null);
        pendingMonsterRef.current = null;
        setPendingMonsterId(null);
        pendingFountainRef.current = false;
        setPendingFountain(false);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Combined movement + monster patrol loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let patrolCommitAccum = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // 1. Update player movement
      let { x, y } = playerPosRef.current;
      let moved = false;
      const speed = 28; // percentage per second

      let dx = 0;
      let dy = 0;
      if (keysRef.current.has('arrowup') || keysRef.current.has('w')) dy -= 1;
      if (keysRef.current.has('arrowdown') || keysRef.current.has('s')) dy += 1;
      if (keysRef.current.has('arrowleft') || keysRef.current.has('a')) dx -= 1;
      if (keysRef.current.has('arrowright') || keysRef.current.has('d')) dx += 1;

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        x += (dx / len) * speed * dt;
        y += (dy / len) * speed * dt;
        moved = true;
      } else if (targetRef.current) {
        // Track moving monster if chasing
        if (pendingMonsterRef.current) {
          const targetMob = monstersRef.current.find(
            (m) => m.instanceId === pendingMonsterRef.current && !m.respawnAt
          );
          if (targetMob) {
            targetRef.current = { x: targetMob.x, y: targetMob.y };
          }
        }
        const tx = targetRef.current.x;
        const ty = targetRef.current.y;
        const dist = Math.hypot(tx - x, ty - y);
        const stopDist = pendingMonsterRef.current ? 7 : pendingFountainRef.current ? 5 : 0.8;

        if (dist <= stopDist) {
          const hitMobId = pendingMonsterRef.current;
          const hitFountain = pendingFountainRef.current;
          targetRef.current = null;
          setTargetPos(null);
          pendingMonsterRef.current = null;
          setPendingMonsterId(null);
          pendingFountainRef.current = false;
          setPendingFountain(false);

          if (hitMobId) {
            const mob = monstersRef.current.find((m) => m.instanceId === hitMobId && !m.respawnAt);
            if (mob) {
              onEngageMonster(mob);
            }
          } else if (hitFountain) {
            onRestAtFountain();
            setFountainMsg('HP & MP restored at the Sanctuary');
            window.setTimeout(() => setFountainMsg(null), 2200);
          }
        } else {
          const step = Math.min(dist, speed * dt);
          x += ((tx - x) / dist) * step;
          y += ((ty - y) / dist) * step;
          moved = true;
        }
      }

      if (moved) {
        x = Math.max(6, Math.min(94, x));
        y = Math.max(12, Math.min(90, y));
        playerPosRef.current = { x, y };
        onMovePlayer(x, y);
      }

      // 2. Smoothly patrol roaming monsters and handle respawns
      const nextMonsters = monstersRef.current.map((m) => {
        if (m.respawnAt && Date.now() >= m.respawnAt) {
          return { ...m, respawnAt: null, x: m.homeX, y: m.homeY };
        }
        if (m.respawnAt) return m;
        const angle = m.patrolAngle + m.patrolSpeed * dt;
        const mx = Math.max(8, Math.min(92, m.homeX + Math.cos(angle) * m.patrolRadius));
        const my = Math.max(14, Math.min(88, m.homeY + Math.sin(angle * 0.8) * (m.patrolRadius * 0.72)));
        return { ...m, patrolAngle: angle, x: mx, y: my };
      });
      monstersRef.current = nextMonsters;

      patrolCommitAccum += dt;
      if (patrolCommitAccum >= 0.05) {
        patrolCommitAccum = 0;
        onTickMonsters(nextMonsters);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [onMovePlayer, onEngageMonster, onRestAtFountain, onTickMonsters]);

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.max(6, Math.min(94, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(12, Math.min(90, ((e.clientY - rect.top) / rect.height) * 100));
    targetRef.current = { x, y };
    setTargetPos({ x, y });
    pendingMonsterRef.current = null;
    setPendingMonsterId(null);
    pendingFountainRef.current = false;
    setPendingFountain(false);
    sfx.step(player.soundEnabled);
  };

  const handleMonsterClick = (e: React.MouseEvent, mob: MapMonsterInstance) => {
    e.stopPropagation();
    sfx.click(player.soundEnabled);
    const dist = Math.hypot(mob.x - playerPosRef.current.x, mob.y - playerPosRef.current.y);
    if (dist <= 11) {
      onEngageMonster(mob);
      return;
    }
    targetRef.current = { x: mob.x, y: mob.y };
    setTargetPos({ x: mob.x, y: mob.y });
    pendingMonsterRef.current = mob.instanceId;
    setPendingMonsterId(mob.instanceId);
    pendingFountainRef.current = false;
    setPendingFountain(false);
  };

  const handleFountainClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    sfx.click(player.soundEnabled);
    const dist = Math.hypot(
      mapDef.fountainX - playerPosRef.current.x,
      mapDef.fountainY - playerPosRef.current.y
    );
    if (dist <= 9) {
      onRestAtFountain();
      setFountainMsg('HP & MP restored at the Sanctuary');
      window.setTimeout(() => setFountainMsg(null), 2200);
      return;
    }
    targetRef.current = { x: mapDef.fountainX, y: mapDef.fountainY };
    setTargetPos({ x: mapDef.fountainX, y: mapDef.fountainY });
    pendingFountainRef.current = true;
    setPendingFountain(true);
    pendingMonsterRef.current = null;
    setPendingMonsterId(null);
  };

  const activeMonsters = monsters.filter((m) => !m.respawnAt);

  return (
    <div className="flex flex-col gap-3">
      {/* Interactive map stage */}
      <div
        ref={stageRef}
        onClick={handleStageClick}
        className="relative w-full aspect-[16/9] max-h-[68vh] rounded-xl overflow-hidden ring-1 ring-[#D4A24C]/35 shadow-2xl shadow-black/50 cursor-crosshair select-none"
        style={{ backgroundColor: mapDef.palette.backdrop }}
      >
        {/* Background artwork */}
        {mapDef.backgroundUrl && !imgFailed ? (
          <img
            src={mapDef.backgroundUrl}
            alt={mapDef.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover pointer-events-none select-none"
          />
        ) : (
          <ProceduralMapBackdrop mapId={mapDef.id} />
        )}

        {/* Soft edge vignette for high nameplate legibility */}
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_48%,rgba(10,12,20,0.48)_100%)]" />

        {/* Subtle click-to-walk destination indicator */}
        {targetPos && !pendingMonsterId && (
          <div
            className="absolute pointer-events-none -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${targetPos.x}%`, top: `${targetPos.y}%` }}
          >
            <div className="w-7 h-7 rounded-full border-2 border-[#FDE68A]/80 animate-pulse-ring" />
          </div>
        )}

        {/* Sanctuary Healing Fountain */}
        <button
          type="button"
          onClick={handleFountainClick}
          className="absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer focus-visible:outline-none z-10"
          style={{ left: `${mapDef.fountainX}%`, top: `${mapDef.fountainY}%` }}
          aria-label="Rest at Sanctuary Fountain to restore HP and MP"
        >
          <div className="flex flex-col items-center">
            <div className="w-10 h-10 rounded-full bg-[#0F2A33]/90 ring-2 ring-[#38BDF8] shadow-lg flex items-center justify-center group-hover:scale-110 transition-transform">
              <Droplets className="w-5 h-5 text-[#7DD3FC]" />
            </div>
            <span className="mt-1 px-2 py-0.5 rounded bg-[#0E1322]/85 text-[10px] font-medium text-[#BAE6FD] whitespace-nowrap shadow">
              Sanctuary · Heal
            </span>
          </div>
        </button>

        {/* Roaming math monsters */}
        {activeMonsters.map((mob) => {
          const isHovered = hoveredMonsterId === mob.instanceId || pendingMonsterId === mob.instanceId;
          return (
            <button
              key={mob.instanceId}
              type="button"
              onClick={(e) => handleMonsterClick(e, mob)}
              onMouseEnter={() => setHoveredMonsterId(mob.instanceId)}
              onMouseLeave={() => setHoveredMonsterId(null)}
              className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer focus-visible:outline-none z-20 group"
              style={{ left: `${mob.x}%`, top: `${mob.y}%` }}
              aria-label={`Attack ${mob.name}, Level ${mob.level}`}
            >
              <div className="relative flex flex-col items-center">
                {/* Hover / target ring */}
                <div
                  className={`absolute -bottom-1 w-14 h-5 rounded-full border-2 transition-opacity pointer-events-none ${
                    isHovered
                      ? mob.isElite
                        ? 'border-[#FBBF24] opacity-100'
                        : 'border-[#F87171] opacity-100'
                      : mob.isElite
                        ? 'border-[#FBBF24]/60 opacity-80'
                        : 'border-white/25 opacity-0'
                  }`}
                />
                {/* Nameplate */}
                <div className="mb-0.5 px-2 py-0.5 rounded bg-[#0E1220]/85 ring-1 ring-white/10 text-[10px] sm:text-[11px] flex items-center gap-1 whitespace-nowrap shadow">
                  {isHovered && <Swords className="w-3 h-3 text-[#FBBF24]" />}
                  <span className={mob.isElite ? 'text-[#FDE68A] font-semibold' : 'text-[#F5F1E6] font-medium'}>
                    {mob.name}
                  </span>
                  <span className="font-mono text-[#9BA3B5] tabular-nums">Lv.{mob.level}</span>
                </div>
                <MonsterArtwork
                  archetype={mob.templateId}
                  size={mob.isElite ? 68 : 54}
                  className={`transition-transform duration-150 ${
                    isHovered ? 'scale-110 -translate-y-1' : 'animate-float-slow'
                  }`}
                />
              </div>
            </button>
          );
        })}

        {/* Player hero token */}
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none z-30"
          style={{ left: `${player.posX}%`, top: `${player.posY}%` }}
        >
          <div className="flex flex-col items-center">
            <div className="mb-0.5 px-2 py-0.5 rounded bg-[#141928]/90 ring-1 ring-[#D4A24C]/60 text-[10px] sm:text-[11px] font-medium text-[#FFF8E7] whitespace-nowrap shadow">
              {player.name} <span className="font-mono text-[#D4A24C] tabular-nums">Lv.{player.level}</span>
            </div>
            <div className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-full overflow-hidden ring-2 ring-[#FDE68A] shadow-xl shadow-black/60 bg-[#121624]">
              <img
                src={portraitUrl}
                alt={player.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            </div>
            <div className="mt-0.5 w-10 h-2 rounded-full bg-black/45 blur-[1px]" />
          </div>
        </div>

        {/* Fountain heal toast */}
        {fountainMsg && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-lg bg-[#0C2A36]/95 ring-1 ring-[#38BDF8]/60 text-xs font-medium text-[#E0F2FE] shadow-lg whitespace-nowrap">
            {fountainMsg}
          </div>
        )}

        {/* Map corner title */}
        <div className="absolute bottom-3 left-3 z-10 pointer-events-none px-3 py-1.5 rounded-lg bg-[#0E1220]/80 backdrop-blur-xs">
          <div className="font-display text-sm text-[#FFF8E7] leading-tight">
            {mapDef.name}
          </div>
          <div className="text-[11px] text-[#B6BDD0]">
            {mapDef.themeLabel} · Click any monster to battle
          </div>
        </div>
      </div>

      {/* Compact exploration guidance strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9BA3B5] px-1">
        <span>Click ground or use WASD / Arrow keys to walk · Click a monster to start combat</span>
        <span className="tabular-nums">
          Active monsters: {activeMonsters.length} · Realm req: Lv. {mapDef.minLevel}+
        </span>
      </div>
    </div>
  );
}
