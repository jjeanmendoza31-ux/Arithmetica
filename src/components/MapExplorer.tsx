import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { MAP_LOOKUP } from '../game/data';
import { sfx } from '../game/audio';
import type { MapId, MapMonsterInstance, PlayerState } from '../game/types';
import { buildHero3D, buildMonster3D, type HeroRig, type MonsterRig } from '../game/three/models';
import { buildWorldRealm3D } from '../game/three/realms';
import {
  createAfterDrawScheduler,
  createStudioRenderer,
  disposeHierarchy,
} from '../game/three/stage';

interface MapExplorerProps {
  player: PlayerState;
  monsters: MapMonsterInstance[];
  onMovePlayer: (x: number, y: number) => void;
  onEngageMonster: (monster: MapMonsterInstance) => void;
  onRestAtFountain: () => void;
  onTickMonsters: (monsters: MapMonsterInstance[]) => void;
}

// Large MMORPG-scale playable area (0..100% mapped onto 76 x 56 3D world units)
const WORLD_W = 76;
const WORLD_D = 56;

function pctToWorldX(pct: number): number {
  return ((pct - 50) / 100) * WORLD_W;
}
function pctToWorldZ(pct: number): number {
  return ((pct - 50) / 100) * WORLD_D;
}
function worldToPctX(wx: number): number {
  return Math.max(6, Math.min(94, (wx / WORLD_W) * 100 + 50));
}
function worldToPctY(wz: number): number {
  return Math.max(12, Math.min(90, (wz / WORLD_D) * 100 + 50));
}

const _proj = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _ndc = new THREE.Vector2();

export function MapExplorer({
  player,
  monsters,
  onMovePlayer,
  onEngageMonster,
  onRestAtFountain,
  onTickMonsters,
}: MapExplorerProps) {
  const mapDef = MAP_LOOKUP[player.currentMapId];
  const mountRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const [contextLost, setContextLost] = useState(false);
  const [fountainMsg, setFountainMsg] = useState<string | null>(null);

  // Refs so the stable WebGL loop reads latest props/callbacks without tearing down the scene
  const playerRef = useRef(player);
  playerRef.current = player;

  const monstersDataRef = useRef(monsters);
  const minimapDotRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const lastMonsterSigRef = useRef('');
  const nextSig = monsters.map((m) => `${m.instanceId}:${m.respawnAt ?? 0}`).join('|');
  if (nextSig !== lastMonsterSigRef.current) {
    lastMonsterSigRef.current = nextSig;
    monstersDataRef.current = monsters;
  }

  const callbacksRef = useRef({ onMovePlayer, onEngageMonster, onRestAtFountain, onTickMonsters });
  callbacksRef.current = { onMovePlayer, onEngageMonster, onRestAtFountain, onTickMonsters };

  // Keep DOM label elements mapped by ID for lag-free 3D→2D projection updates
  const labelElsRef = useRef<Map<string, HTMLDivElement>>(new Map());

  const activeMonsters = monsters.filter((m) => !m.respawnAt);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();

    const w = Math.max(320, container.clientWidth || 960);
    const h = Math.max(220, container.clientHeight || 540);
    const camera = new THREE.PerspectiveCamera(44, w / h, 0.2, 180);

    const startHeroX = pctToWorldX(playerRef.current.posX);
    const startHeroZ = pctToWorldZ(playerRef.current.posY);
    camera.position.set(startHeroX, 13.6, startHeroZ + 15.8);
    camera.lookAt(startHeroX, 0.6, startHeroZ - 0.6);

    const { renderer, isSoftwareGl, pmremCleanup } = createStudioRenderer(container, scene);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    // Build genuinely unique handcrafted 3D realm environment!
    const realm = buildWorldRealm3D(mapDef.id, scene, isSoftwareGl, maxAniso);
    const ground = realm.groundObject;
    scene.background = new THREE.Color(realm.bgHex);
    scene.fog = new THREE.FogExp2(realm.bgHex, realm.fogDensity);

    // Realm-tuned 3-point warm/cool lighting
    const hemi = new THREE.HemisphereLight(realm.hemiSky, realm.hemiGround, realm.hemiIntensity);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(realm.keyColor, realm.keyIntensity);
    key.position.set(...realm.keyPos);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -36;
    key.shadow.camera.right = 36;
    key.shadow.camera.top = 28;
    key.shadow.camera.bottom = -28;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    scene.add(key);

    const rim = new THREE.DirectionalLight(realm.rimColor, realm.rimIntensity);
    rim.position.set(-10, 8, -12);
    scene.add(rim);

    // Glowing 3D Healing Sanctuary Fountain
    const fx = pctToWorldX(mapDef.fountainX);
    const fz = pctToWorldZ(mapDef.fountainY);
    const fountainGroup = new THREE.Group();
    fountainGroup.position.set(fx, 0, fz);

    const basin = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.5, 0.42, 20),
      new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.72, metalness: 0.15 })
    );
    basin.position.y = 0.21;
    basin.castShadow = !isSoftwareGl;
    basin.receiveShadow = true;

    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(1.12, 1.12, 0.1, 20),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.65,
        roughness: 0.12,
        metalness: 0.2,
      })
    );
    water.position.y = 0.41;

    const spout = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.28, 1.05, 12),
      new THREE.MeshStandardMaterial({ color: 0xd4a24c, roughness: 0.25, metalness: 0.85 })
    );
    spout.position.y = 0.75;

    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26, 0),
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.1,
        roughness: 0.1,
      })
    );
    orb.position.y = 1.55;

    const fountainHit = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.5, 2.2, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    fountainHit.position.y = 1.1;
    fountainHit.userData = { kind: 'fountain' };

    fountainGroup.add(basin, water, spout, orb, fountainHit);
    scene.add(fountainGroup);

    // Click-to-walk destination ring
    const destRing = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.52, 32),
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    destRing.rotation.x = -Math.PI / 2;
    destRing.position.y = 0.06;
    destRing.visible = false;
    scene.add(destRing);

    // Monster hover/target ring
    const targetRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.05, 32),
      new THREE.MeshBasicMaterial({
        color: 0xf87171,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    targetRing.rotation.x = -Math.PI / 2;
    targetRing.position.y = 0.05;
    targetRing.visible = false;
    scene.add(targetRing);

    // Build Articulated 3D Hero!
    const hero: HeroRig = buildHero3D(
      playerRef.current.classId,
      playerRef.current.gender,
      maxAniso
    );
    hero.root.position.set(startHeroX, 0, startHeroZ);
    hero.root.scale.setScalar(0.92);
    scene.add(hero.root);

    // Build 3D Monsters keyed by instanceId
    const monsterRigs = new Map<string, { rig: MonsterRig; hitMesh: THREE.Mesh }>();
    const hitTargets: THREE.Object3D[] = [fountainHit];

    const baseRingGeo = new THREE.RingGeometry(0.68, 0.84, 24);
    const baseRingMatReg = new THREE.MeshBasicMaterial({
      color: 0xf87171,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const baseRingMatElite = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const ensureMonsterRig = (m: MapMonsterInstance) => {
      let entry = monsterRigs.get(m.instanceId);
      if (!entry) {
        const rig = buildMonster3D(m.templateId);
        rig.root.scale.setScalar(m.isElite ? 1.18 : 0.96);
        const baseRing = new THREE.Mesh(baseRingGeo, m.isElite ? baseRingMatElite : baseRingMatReg);
        baseRing.rotation.x = -Math.PI / 2;
        baseRing.position.y = 0.04;
        rig.root.add(baseRing);
        const hitMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(1.22, 1.22, 2.8, 10),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitMesh.position.y = 1.3;
        hitMesh.userData = { kind: 'monster', instanceId: m.instanceId };
        rig.root.add(hitMesh);
        scene.add(rig.root);
        hitTargets.push(hitMesh);
        entry = { rig, hitMesh };
        monsterRigs.set(m.instanceId, entry);
      }
      return entry;
    };

    monstersDataRef.current.forEach(ensureMonsterRig);

    // Movement & interaction state
    const heroPos = { x: startHeroX, z: startHeroZ };
    let heroYaw = 0;
    let targetPos: { x: number; z: number } | null = null;
    let chaseMonsterId: string | null = null;
    let chaseFountain = false;
    let hoveredMonsterId: string | null = null;
    let walkPhase = 0;
    let healBurstTimer = 0;
    let moveSyncAccum = 0;
    let patrolCommitAccum = 0;

    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
        keys.add(k);
        targetPos = null;
        chaseMonsterId = null;
        chaseFountain = false;
        destRing.visible = false;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const raycaster = new THREE.Raycaster();

    const updatePointerNdc = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    let lastHoverCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;
      updatePointerNdc(e);
      raycaster.setFromCamera(_ndc, camera);
      const hits = raycaster.intersectObjects(hitTargets, false);
      const mobHit = hits.find((hit) => hit.object.userData.kind === 'monster');
      if (mobHit) {
        hoveredMonsterId = mobHit.object.userData.instanceId as string;
        renderer.domElement.style.cursor = 'pointer';
      } else if (hits.some((hit) => hit.object.userData.kind === 'fountain')) {
        hoveredMonsterId = null;
        renderer.domElement.style.cursor = 'pointer';
      } else {
        hoveredMonsterId = null;
        renderer.domElement.style.cursor = 'crosshair';
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      updatePointerNdc(e);
      raycaster.setFromCamera(_ndc, camera);

      const hits = raycaster.intersectObjects(hitTargets, false);
      if (hits.length > 0) {
        const first = hits[0].object.userData;
        if (first.kind === 'monster') {
          const mobId = first.instanceId as string;
          const mob = monstersDataRef.current.find((m) => m.instanceId === mobId && !m.respawnAt);
          if (mob) {
            sfx.click(playerRef.current.soundEnabled);
            const mx = pctToWorldX(mob.x);
            const mz = pctToWorldZ(mob.y);
            const dist = Math.hypot(mx - heroPos.x, mz - heroPos.z);
            if (dist <= 2.7) {
              callbacksRef.current.onEngageMonster(mob);
            } else {
              chaseMonsterId = mob.instanceId;
              chaseFountain = false;
              targetPos = { x: mx, z: mz };
              destRing.visible = false;
            }
            return;
          }
        } else if (first.kind === 'fountain') {
          sfx.click(playerRef.current.soundEnabled);
          const dist = Math.hypot(fx - heroPos.x, fz - heroPos.z);
          if (dist <= 2.4) {
            callbacksRef.current.onRestAtFountain();
            healBurstTimer = 0.85;
            setFountainMsg('HP & MP restored at the Sanctuary');
            window.setTimeout(() => setFountainMsg(null), 2200);
          } else {
            chaseFountain = true;
            chaseMonsterId = null;
            targetPos = { x: fx, z: fz };
            destRing.visible = true;
            destRing.position.set(fx, 0.06, fz);
          }
          return;
        }
      }

      // Click on ground plane to walk there
      const gHits = raycaster.intersectObject(ground, false);
      if (gHits.length > 0) {
        const pt = gHits[0].point;
        const tx = Math.max(-WORLD_W * 0.44, Math.min(WORLD_W * 0.44, pt.x));
        const tz = Math.max(-WORLD_D * 0.44, Math.min(WORLD_D * 0.44, pt.z));
        targetPos = { x: tx, z: tz };
        chaseMonsterId = null;
        chaseFountain = false;
        destRing.visible = true;
        destRing.position.set(tx, 0.06, tz);
        sfx.step(playerRef.current.soundEnabled);
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const onResize = () => {
      if (!container) return;
      const rw = Math.max(240, container.clientWidth);
      const rh = Math.max(200, container.clientHeight);
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh, false);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const scheduler = createAfterDrawScheduler(renderer, isSoftwareGl);
    let lastTime = performance.now();
    let elapsed = 0;

    const projectLabel = (id: string, wx: number, wy: number, wz: number, visible: boolean) => {
      const el = labelElsRef.current.get(id);
      if (!el) return;
      if (!visible) {
        el.style.opacity = '0';
        return;
      }
      _proj.set(wx, wy, wz).project(camera);
      if (_proj.z < -1 || _proj.z > 1 || Math.abs(_proj.x) > 1.08 || Math.abs(_proj.y) > 1.08) {
        el.style.opacity = '0';
        return;
      }
      const rect = renderer.domElement;
      const sx = (_proj.x * 0.5 + 0.5) * rect.clientWidth;
      const sy = (-_proj.y * 0.5 + 0.5) * rect.clientHeight;
      el.style.opacity = '1';
      el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
    };

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      // Animate unique realm props (rotating gears, floating monoliths, pollen, stars, orrery)
      realm.tick(elapsed, dt);

      // Floating sanctuary crystal orb
      orb.position.y = 1.55 + Math.sin(elapsed * 2.5) * 0.14;
      orb.rotation.y += dt * 1.2;

      // Move player via WASD/Arrows or click-to-walk target (crisp speed for large maps)
      const speed = 9.4;
      let moveX = 0;
      let moveZ = 0;
      if (keys.has('arrowleft') || keys.has('a')) moveX -= 1;
      if (keys.has('arrowright') || keys.has('d')) moveX += 1;
      if (keys.has('arrowup') || keys.has('w')) moveZ -= 1;
      if (keys.has('arrowdown') || keys.has('s')) moveZ += 1;

      let moving = false;
      if (moveX !== 0 || moveZ !== 0) {
        const len = Math.hypot(moveX, moveZ);
        moveX = (moveX / len) * speed * dt;
        moveZ = (moveZ / len) * speed * dt;
        heroPos.x = Math.max(-WORLD_W * 0.44, Math.min(WORLD_W * 0.44, heroPos.x + moveX));
        heroPos.z = Math.max(-WORLD_D * 0.44, Math.min(WORLD_D * 0.44, heroPos.z + moveZ));
        heroYaw = Math.atan2(moveX, moveZ);
        moving = true;
      } else if (targetPos) {
        if (chaseMonsterId) {
          const mob = monstersDataRef.current.find(
            (m) => m.instanceId === chaseMonsterId && !m.respawnAt
          );
          if (mob) {
            targetPos = { x: pctToWorldX(mob.x), z: pctToWorldZ(mob.y) };
          } else {
            chaseMonsterId = null;
            targetPos = null;
          }
        }
        if (targetPos) {
          const dx = targetPos.x - heroPos.x;
          const dz = targetPos.z - heroPos.z;
          const dist = Math.hypot(dx, dz);
          const stopDist = chaseMonsterId ? 2.2 : chaseFountain ? 1.85 : 0.16;

          if (dist <= stopDist) {
            const hitMobId = chaseMonsterId;
            const hitFountain = chaseFountain;
            targetPos = null;
            chaseMonsterId = null;
            chaseFountain = false;
            destRing.visible = false;

            if (hitMobId) {
              const mob = monstersDataRef.current.find((m) => m.instanceId === hitMobId && !m.respawnAt);
              if (mob) {
                callbacksRef.current.onEngageMonster(mob);
              }
            } else if (hitFountain) {
              callbacksRef.current.onRestAtFountain();
              healBurstTimer = 0.85;
              setFountainMsg('HP & MP restored at the Sanctuary');
              window.setTimeout(() => setFountainMsg(null), 2200);
            }
          } else {
            const step = Math.min(dist, speed * dt);
            moveX = (dx / dist) * step;
            moveZ = (dz / dist) * step;
            heroPos.x += moveX;
            heroPos.z += moveZ;
            heroYaw = Math.atan2(dx, dz);
            moving = true;
          }
        }
      }

      // Apply hero transform & smooth articulated walk/idle animation
      hero.root.position.set(heroPos.x, 0, heroPos.z);
      // Shortest-angle yaw damping
      let yawDiff = heroYaw - hero.root.rotation.y;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      hero.root.rotation.y += yawDiff * Math.min(1, dt * 12);

      if (moving) {
        walkPhase += dt * 11.5;
        hero.bodyPivot.position.y = Math.abs(Math.sin(walkPhase)) * 0.11;
        hero.leftLeg.rotation.x = Math.sin(walkPhase) * 0.58;
        hero.rightLeg.rotation.x = -Math.sin(walkPhase) * 0.58;
        hero.leftArm.rotation.x = -Math.sin(walkPhase) * 0.42;
        hero.rightArm.rotation.x =
          playerRef.current.classId === 'vedic_sage' ? -0.85 : Math.sin(walkPhase) * 0.42;
        if (hero.cape) hero.cape.rotation.x = 0.34 + Math.sin(walkPhase * 2) * 0.08;
      } else {
        hero.bodyPivot.position.y = Math.sin(elapsed * 2.5) * 0.035;
        hero.leftLeg.rotation.x = THREE.MathUtils.damp(hero.leftLeg.rotation.x, 0, 10, dt);
        hero.rightLeg.rotation.x = THREE.MathUtils.damp(hero.rightLeg.rotation.x, 0, 10, dt);
        hero.leftArm.rotation.x = THREE.MathUtils.damp(hero.leftArm.rotation.x, 0, 10, dt);
        hero.rightArm.rotation.x = THREE.MathUtils.damp(
          hero.rightArm.rotation.x,
          playerRef.current.classId === 'vedic_sage' ? -0.85 : 0,
          10,
          dt
        );
        if (hero.cape) hero.cape.rotation.x = 0.14 + Math.sin(elapsed * 2) * 0.04;
      }

      if (hero.orbital) {
        hero.orbital.rotation.z += dt * 1.6;
        hero.orbital.rotation.y += dt * 1.0;
      }

      // Sanctuary heal glow on hero
      if (healBurstTimer > 0) {
        healBurstTimer = Math.max(0, healBurstTimer - dt);
        const auraMat = hero.auraRing.material as THREE.MeshBasicMaterial;
        auraMat.color.setHex(0x34d399);
        auraMat.opacity = (healBurstTimer / 0.85) * 0.85;
        hero.auraRing.scale.setScalar(1 + (1 - healBurstTimer / 0.85) * 0.8);
      } else {
        const auraMat = hero.auraRing.material as THREE.MeshBasicMaterial;
        auraMat.color.setHex(0xfbbf24);
        auraMat.opacity = playerRef.current.streak >= 5 ? 0.48 + Math.sin(elapsed * 5) * 0.18 : 0;
        hero.auraRing.scale.setScalar(1);
      }

      // Pulse destination ring
      if (destRing.visible) {
        const pulse = 1 + Math.sin(elapsed * 7) * 0.16;
        destRing.scale.setScalar(pulse);
      }

      // Sync player coordinates back to React state calmly (~6 Hz)
      moveSyncAccum += dt;
      if (moving && moveSyncAccum >= 0.16) {
        moveSyncAccum = 0;
        callbacksRef.current.onMovePlayer(worldToPctX(heroPos.x), worldToPctY(heroPos.z));
      }

      // Update roaming 3D monsters patrol & orientation
      const currentMobs = monstersDataRef.current;
      let mutated = false;
      const nextMobs = currentMobs.map((m) => {
        if (m.respawnAt && Date.now() >= m.respawnAt) {
          mutated = true;
          return { ...m, respawnAt: null, x: m.homeX, y: m.homeY };
        }
        if (m.respawnAt) return m;
        const angle = m.patrolAngle + m.patrolSpeed * dt;
        const mxPct = Math.max(8, Math.min(92, m.homeX + Math.cos(angle) * m.patrolRadius));
        const myPct = Math.max(14, Math.min(88, m.homeY + Math.sin(angle * 0.8) * (m.patrolRadius * 0.72)));
        return { ...m, patrolAngle: angle, x: mxPct, y: myPct };
      });
      monstersDataRef.current = nextMobs;

      let hoveredWorldPos: { x: number; z: number; isElite?: boolean } | null = null;

      for (const m of nextMobs) {
        const entry = ensureMonsterRig(m);
        if (m.respawnAt) {
          entry.rig.root.visible = false;
          entry.hitMesh.visible = false;
          projectLabel(m.instanceId, 0, 0, 0, false);
          continue;
        }
        entry.rig.root.visible = true;
        entry.hitMesh.visible = true;
        const wx = pctToWorldX(m.x);
        const wz = pctToWorldZ(m.y);
        const prevX = entry.rig.root.position.x;
        const prevZ = entry.rig.root.position.z;
        entry.rig.root.position.set(wx, 0, wz);

        const dot = minimapDotRefs.current.get(m.instanceId);
        if (dot) {
          dot.style.left = `${m.x}%`;
          dot.style.top = `${m.y}%`;
        }

        if (Math.hypot(wx - prevX, wz - prevZ) > 0.001) {
          entry.rig.root.rotation.y = Math.atan2(wx - prevX, wz - prevZ);
        }

        entry.rig.bodyPivot.position.y =
          entry.rig.hoverBaseY + Math.sin(elapsed * 2.8 + m.patrolAngle) * 0.08;
        if (entry.rig.orbitRing) {
          entry.rig.orbitRing.rotation.z += dt * 1.4;
        }
        if (entry.rig.leftAppendage && entry.rig.rightAppendage) {
          const flap = Math.sin(elapsed * 3.8 + m.patrolAngle) * 0.16;
          entry.rig.leftAppendage.rotation.z = 0.25 + flap;
          entry.rig.rightAppendage.rotation.z = -0.25 - flap;
        }

        if (hoveredMonsterId === m.instanceId || chaseMonsterId === m.instanceId) {
          hoveredWorldPos = { x: wx, z: wz, isElite: m.isElite };
        }

        projectLabel(m.instanceId, wx, m.isElite ? 2.85 : 2.25, wz, true);
      }

      if (hoveredWorldPos) {
        targetRing.visible = true;
        targetRing.position.set(hoveredWorldPos.x, 0.06, hoveredWorldPos.z);
        (targetRing.material as THREE.MeshBasicMaterial).color.setHex(
          hoveredWorldPos.isElite ? 0xfbbf24 : 0xf87171
        );
        targetRing.scale.setScalar(hoveredWorldPos.isElite ? 1.25 : 1.0);
      } else {
        targetRing.visible = false;
      }

      // Project hero & fountain labels smoothly
      projectLabel('__hero__', heroPos.x, 2.05, heroPos.z, true);
      projectLabel('__fountain__', fx, 2.05, fz, true);

      // Update React monster list only if a monster respawned
      patrolCommitAccum += dt;
      if (mutated || patrolCommitAccum >= 1.5) {
        patrolCommitAccum = 0;
        if (mutated) {
          callbacksRef.current.onTickMonsters(nextMobs);
        }
      }

      // True smooth follow camera across the entire expansive realm
      _camGoal.set(heroPos.x, 13.6, heroPos.z + 15.8);
      _camLook.set(heroPos.x, 0.6, heroPos.z - 0.6);
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoal.x, 5.2, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoal.y, 5.2, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoal.z, 5.2, dt);
      camera.lookAt(_camLook);

      renderer.render(scene, camera);
      scheduler.schedule(tick);
    };

    scheduler.schedule(tick);

    return () => {
      scheduler.cancel();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      disposeHierarchy(scene);
      pmremCleanup();
      renderer.dispose();
    };
  }, [mapDef.id, mapDef.fountainX, mapDef.fountainY, player.classId, player.gender]);

  const setLabelRef = (id: string) => (el: HTMLDivElement | null) => {
    if (el) {
      labelElsRef.current.set(id, el);
    } else {
      labelElsRef.current.delete(id);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="relative w-full aspect-[16/9] max-h-[68vh] rounded-xl overflow-hidden ring-1 ring-[#D4A24C]/35 shadow-2xl shadow-black/50 bg-[#111524] select-none">
        {/* Live 3D World Canvas */}
        <div ref={mountRef} className="w-full h-full" />

        {/* Projected 2D crisp HTML nameplates (zero React re-renders per frame!) */}
        <div ref={overlayRef} className="absolute inset-0 pointer-events-none overflow-hidden">
          <div
            ref={setLabelRef('__hero__')}
            className="absolute top-0 left-0 px-2 py-0.5 rounded bg-[#141928]/90 ring-1 ring-[#D4A24C]/70 text-[10px] sm:text-[11px] font-medium text-[#FFF8E7] whitespace-nowrap shadow will-change-transform"
          >
            {player.name}{' '}
            <span className="font-mono text-[#D4A24C] tabular-nums">Lv.{player.level}</span>
          </div>

          <div
            ref={setLabelRef('__fountain__')}
            className="absolute top-0 left-0 px-2 py-0.5 rounded bg-[#0C2A36]/90 ring-1 ring-[#38BDF8]/60 text-[10px] font-medium text-[#BAE6FD] whitespace-nowrap shadow will-change-transform"
          >
            Sanctuary · Heal
          </div>

          {activeMonsters.map((m) => (
            <div
              key={m.instanceId}
              ref={setLabelRef(m.instanceId)}
              style={{ opacity: 0 }}
              className="absolute top-0 left-0 px-2 py-0.5 rounded bg-[#0E1220]/90 ring-1 ring-white/15 text-[10px] sm:text-[11px] whitespace-nowrap shadow will-change-transform"
            >
              <span className={m.isElite ? 'text-[#FDE68A] font-semibold' : 'text-[#F5F1E6] font-medium'}>
                {m.name}
              </span>{' '}
              <span className="font-mono text-[#9BA3B5] tabular-nums">Lv.{m.level}</span>
            </div>
          ))}
        </div>

        {/* Fountain heal toast */}
        {fountainMsg && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-lg bg-[#0C2A36]/95 ring-1 ring-[#38BDF8]/60 text-xs font-medium text-[#E0F2FE] shadow-lg whitespace-nowrap pointer-events-none">
            {fountainMsg}
          </div>
        )}

        {/* Compact live realm minimap (top-right, solid rgba backing) */}
        <div className="absolute top-3 right-3 z-10 pointer-events-none w-28 h-20 sm:w-36 sm:h-24 rounded-lg bg-[#0E1220]/85 ring-1 ring-[#D4A24C]/40 overflow-hidden">
          <div className="relative w-full h-full">
            {/* Center sanctuary axis crosshairs */}
            <div className="absolute inset-x-0 top-1/2 h-px bg-white/10" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-white/10" />
            {/* Healing fountain dot */}
            <div
              className="absolute w-2 h-2 rounded-full bg-[#38BDF8] -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${mapDef.fountainX}%`, top: `${mapDef.fountainY}%` }}
            />
            {/* Active monster dots (live synced directly via refs) */}
            {activeMonsters.map((m) => (
              <div
                key={m.instanceId}
                ref={(el) => {
                  if (el) minimapDotRefs.current.set(m.instanceId, el);
                  else minimapDotRefs.current.delete(m.instanceId);
                }}
                className={`absolute rounded-full -translate-x-1/2 -translate-y-1/2 ${
                  m.isElite ? 'w-2 h-2 bg-[#FBBF24]' : 'w-1.5 h-1.5 bg-[#F87171]'
                }`}
                style={{ left: `${m.x}%`, top: `${m.y}%` }}
              />
            ))}
            {/* Player dot */}
            <div
              className="absolute w-2.5 h-2.5 rounded-full bg-[#34D399] ring-1 ring-[#FFF8E7] -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${player.posX}%`, top: `${player.posY}%` }}
            />
          </div>
          <div className="absolute bottom-0.5 right-1.5 text-[9px] font-mono text-[#B6BDD0] tabular-nums">
            {Math.round(player.posX)},{Math.round(player.posY)}
          </div>
        </div>

        {/* Map corner title (solid rgba backing, no backdrop-filter over WebGL) */}
        <div className="absolute bottom-3 left-3 z-10 pointer-events-none px-3 py-1.5 rounded-lg bg-[#0E1220]/85 ring-1 ring-white/10">
          <div className="font-display text-sm text-[#FFF8E7] leading-tight">
            {mapDef.name}
          </div>
          <div className="text-[11px] text-[#B6BDD0]">
            {mapDef.themeLabel} · Click any 3D monster to battle
          </div>
        </div>

        {contextLost && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#111524] text-xs text-[#9BA3B5]">
            3D world paused — WebGL context lost
          </div>
        )}
      </div>

      {/* Compact guidance strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9BA3B5] px-1">
        <span>Click ground or use WASD / Arrow keys to walk · Click a monster to fight in 3D</span>
        <span className="tabular-nums">
          Active monsters: {activeMonsters.length} · Realm req: Lv. {mapDef.minLevel}+
        </span>
      </div>
    </div>
  );
}
