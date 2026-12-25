import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type {
  CharacterClassId,
  CharacterGender,
  MapId,
  MathSkillType,
  MonsterArchetype,
} from '../game/types';
import { buildHero3D, buildMonster3D, type HeroRig, type MonsterRig } from '../game/three/models';
import {
  createAfterDrawScheduler,
  createArenaFloorTexture,
  createStudioRenderer,
  disposeHierarchy,
} from '../game/three/stage';

export type BattleAnimAction =
  | 'idle'
  | MathSkillType
  | 'vedic'
  | 'enemy_attack'
  | 'heal'
  | 'victory'
  | 'defeat';

export interface CombatAnimEvent {
  seq: number;
  type: BattleAnimAction;
}

interface CombatStage3DProps {
  mapId: MapId;
  classId: CharacterClassId;
  gender: CharacterGender;
  monsterArchetype: MonsterArchetype;
  vedicReady: boolean;
  animEvent: CombatAnimEvent;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

interface RingWave {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  endScale: number;
}

const _camTarget = new THREE.Vector3();
const _camGoal = new THREE.Vector3();

const REALM_STYLE: Record<
  MapId,
  { bg: number; floorBase: string; ringHex: string; symbol: string; pillarHex: number; keyHex: number }
> = {
  addition_meadow: {
    bg: 0x1c2c24,
    floorBase: '#2F4633',
    ringHex: '#E6BD6A',
    symbol: '+',
    pillarHex: 0xa89f8d,
    keyHex: 0xfff0cc,
  },
  subtraction_canyon: {
    bg: 0x2b1712,
    floorBase: '#693422',
    ringHex: '#F3B469',
    symbol: '−',
    pillarHex: 0x9b5a3c,
    keyHex: 0xffd7b0,
  },
  multiplication_citadel: {
    bg: 0x102326,
    floorBase: '#1C3F44',
    ringHex: '#D4A24C',
    symbol: '×',
    pillarHex: 0x35585e,
    keyHex: 0xd9f2ff,
  },
  division_abyss: {
    bg: 0x0e1226,
    floorBase: '#1E2547',
    ringHex: '#C4B5FD',
    symbol: '÷',
    pillarHex: 0x424a78,
    keyHex: 0xe3dcff,
  },
};

export function CombatStage3D({
  mapId,
  classId,
  gender,
  monsterArchetype,
  vedicReady,
  animEvent,
}: CombatStage3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [contextLost, setContextLost] = useState(false);

  const vedicReadyRef = useRef(vedicReady);
  vedicReadyRef.current = vedicReady;

  const animQueueRef = useRef<CombatAnimEvent>({ seq: 0, type: 'idle' });
  const activeAnimRef = useRef<{ type: BattleAnimAction; t: number; impactFired: boolean }>({
    type: 'idle',
    t: 0,
    impactFired: false,
  });

  useEffect(() => {
    if (animEvent.seq !== animQueueRef.current.seq) {
      animQueueRef.current = animEvent;
      activeAnimRef.current = { type: animEvent.type, t: 0, impactFired: false };
    }
  }, [animEvent]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const style = REALM_STYLE[mapId];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(style.bg);
    scene.fog = new THREE.FogExp2(style.bg, 0.055);

    const w = Math.max(300, container.clientWidth || 900);
    const h = Math.max(220, container.clientHeight || 360);
    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 60);
    const defaultCamPos = new THREE.Vector3(0, 2.75, 8.8);
    camera.position.copy(defaultCamPos);
    camera.lookAt(0, 1.15, 0);

    const { renderer, isSoftwareGl, pmremCleanup } = createStudioRenderer(container, scene);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    // Warm/Cool 3-point studio lighting
    const hemi = new THREE.HemisphereLight(0xc8daff, 0x241d2e, 0.9);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(style.keyHex, 2.15);
    key.position.set(4.5, 8.2, 5.2);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -7;
    key.shadow.camera.right = 7;
    key.shadow.camera.top = 7;
    key.shadow.camera.bottom = -7;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x88b4ff, 0.9);
    rim.position.set(-5, 4.2, -5.5);
    scene.add(rim);

    // Extended natural horizon ground (never floating in empty void)
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(32, 48),
      new THREE.MeshStandardMaterial({ color: style.bg, roughness: 0.95, metalness: 0.02 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.14;
    ground.receiveShadow = true;
    scene.add(ground);

    // Carved circular brass-inlaid battle courtyard
    const arenaTex = createArenaFloorTexture(style.floorBase, style.ringHex, style.symbol, maxAniso);
    const courtyard = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 5.95, 0.16, 48),
      [
        new THREE.MeshStandardMaterial({ color: 0x262936, roughness: 0.72, metalness: 0.25 }),
        new THREE.MeshStandardMaterial({ map: arenaTex, roughness: 0.62, metalness: 0.18 }),
        new THREE.MeshStandardMaterial({ color: 0x161822, roughness: 0.85, metalness: 0.1 }),
      ]
    );
    courtyard.position.y = -0.08;
    courtyard.receiveShadow = true;
    scene.add(courtyard);

    // Surrounding carved architectural pillars & warm lanterns
    const pillarMat = new THREE.MeshStandardMaterial({ color: style.pillarHex, roughness: 0.78, metalness: 0.12 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a24c, roughness: 0.28, metalness: 0.84 });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xffe4a1,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * 0.14 + (i / 5) * Math.PI * 0.72 + Math.PI; // semicircular backdrop
      const px = Math.cos(a) * 6.4;
      const pz = Math.sin(a) * 5.6 - 0.8;
      const pHeight = 2.6 + (i % 2) * 1.1;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, pHeight, 10), pillarMat);
      col.position.set(px, pHeight / 2 - 0.12, pz);
      col.castShadow = !isSoftwareGl;
      col.receiveShadow = true;
      scene.add(col);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.18, 10), brassMat);
      cap.position.set(px, pHeight - 0.04, pz);
      scene.add(cap);

      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), lanternMat);
      flame.position.set(px, pHeight + 0.24, pz);
      scene.add(flame);
    }

    // Build articulated Hero (left, facing +X toward enemy) & Monster (right, facing -X toward hero)
    const HERO_HOME_X = -2.55;
    const ENEMY_HOME_X = 2.55;

    const hero: HeroRig = buildHero3D(classId, gender, maxAniso);
    hero.root.position.set(HERO_HOME_X, 0, 0.2);
    hero.root.rotation.y = Math.PI * 0.44;
    scene.add(hero.root);

    const enemy: MonsterRig = buildMonster3D(monsterArchetype);
    enemy.root.position.set(ENEMY_HOME_X, 0, -0.1);
    enemy.root.rotation.y = -Math.PI * 0.44;
    scene.add(enemy.root);

    // VFX reusable groups (projectiles, beams, slash arc, Vedic mandala)
    const slashArc = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.09, 8, 28, Math.PI * 0.85),
      new THREE.MeshBasicMaterial({
        color: 0xfb923c,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      })
    );
    slashArc.visible = false;
    scene.add(slashArc);

    const beamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.32, 5.4, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      })
    );
    beamMesh.rotation.z = Math.PI / 2;
    beamMesh.visible = false;
    scene.add(beamMesh);

    const projGroup = new THREE.Group();
    const orbGeo = new THREE.SphereGeometry(0.2, 14, 12);
    const orbA = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: 0x60a5fa }));
    const orbB = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: 0x93c5fd }));
    projGroup.add(orbA, orbB);
    projGroup.visible = false;
    scene.add(projGroup);

    // Giant Vedic Sacred Geometry Mandala behind Hero during Sutra Overdrive
    const vedicMandala = new THREE.Group();
    const mMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const mOuter = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.04, 8, 48), mMat);
    const mTri1 = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.035, 6, 3), mMat);
    const mTri2 = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.035, 6, 3), mMat);
    mTri2.rotation.z = Math.PI;
    vedicMandala.add(mOuter, mTri1, mTri2);
    vedicMandala.position.set(HERO_HOME_X, 1.35, -0.35);
    vedicMandala.visible = false;
    scene.add(vedicMandala);

    const particles: Particle[] = [];
    const rings: RingWave[] = [];
    const pGeo = new THREE.OctahedronGeometry(0.08, 0);
    const rGeo = new THREE.RingGeometry(0.35, 0.52, 32);

    const spawnBurst = (pos: THREE.Vector3, colorHex: number, count: number, speed = 4.2, gravity = 6.5) => {
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
        const mesh = new THREE.Mesh(pGeo, mat);
        mesh.position.copy(pos);
        const angle = Math.random() * Math.PI * 2;
        const elev = (Math.random() - 0.15) * speed;
        const vel = new THREE.Vector3(
          Math.cos(angle) * (0.6 + Math.random() * speed),
          Math.abs(elev) + 0.8,
          Math.sin(angle) * (0.6 + Math.random() * speed)
        );
        scene.add(mesh);
        particles.push({ mesh, vel, life: 0, maxLife: 0.45 + Math.random() * 0.45, gravity });
      }
    };

    const spawnShockwave = (pos: THREE.Vector3, colorHex: number, endScale = 3.2, vertical = false) => {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(rGeo, mat);
      mesh.position.copy(pos);
      if (!vertical) {
        mesh.rotation.x = -Math.PI / 2;
      } else {
        mesh.rotation.y = Math.PI / 2;
      }
      scene.add(mesh);
      rings.push({ mesh, life: 0, maxLife: 0.52, endScale });
    };

    const setFlash = (
      mats: THREE.MeshStandardMaterial[],
      bases: number[],
      amount: number,
      flashHex = 0xffffff
    ) => {
      for (let i = 0; i < mats.length; i++) {
        if (amount > 0.01) {
          mats[i].emissive.setHex(flashHex);
          mats[i].emissiveIntensity = bases[i] + amount * 1.4;
        } else {
          mats[i].emissiveIntensity = bases[i];
        }
      }
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const scheduler = createAfterDrawScheduler(renderer, isSoftwareGl);
    let lastTime = performance.now();
    let elapsed = 0;
    let shake = 0;
    let defeatedState = false;
    let victoryState = false;

    const onResize = () => {
      if (!container) return;
      const rw = Math.max(240, container.clientWidth);
      const rh = Math.max(200, container.clientHeight);
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh, false);
    };
    window.addEventListener('resize', onResize);

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      // Ambient rotations
      if (hero.orbital) {
        hero.orbital.rotation.z += dt * 1.8;
        hero.orbital.rotation.y += dt * 1.1;
      }
      if (enemy.orbitRing) {
        enemy.orbitRing.rotation.z += dt * 1.3;
        enemy.orbitRing.rotation.y += dt * 0.7;
      }
      if (enemy.core) {
        enemy.core.rotation.y = Math.sin(elapsed * 2) * 0.2;
      }
      if (enemy.leftAppendage && enemy.rightAppendage) {
        const flap = Math.sin(elapsed * 3.8) * 0.16;
        enemy.leftAppendage.rotation.z = 0.25 + flap;
        enemy.rightAppendage.rotation.z = -0.25 - flap;
      }

      // Hero Vedic Ready aura ring
      const auraMat = hero.auraRing.material as THREE.MeshBasicMaterial;
      auraMat.opacity = vedicReadyRef.current ? 0.52 + Math.sin(elapsed * 5) * 0.2 : 0;
      hero.auraRing.rotation.z += dt * 1.2;

      // Reset subtle baseline
      _camGoal.copy(defaultCamPos);
      _camTarget.set(0, 1.15, 0);

      const act = activeAnimRef.current;

      if (act.type === 'idle') {
        hero.bodyPivot.position.y = defeatedState ? -0.35 : Math.sin(elapsed * 2.5) * 0.04;
        hero.bodyPivot.position.x = THREE.MathUtils.damp(hero.bodyPivot.position.x, 0, 8, dt);
        hero.root.position.x = THREE.MathUtils.damp(hero.root.position.x, HERO_HOME_X, 8, dt);
        hero.rightArm.rotation.x = THREE.MathUtils.damp(
          hero.rightArm.rotation.x,
          classId === 'vedic_sage' ? -0.85 : 0,
          8,
          dt
        );
        hero.leftArm.rotation.x = THREE.MathUtils.damp(
          hero.leftArm.rotation.x,
          classId === 'vedic_sage' ? -0.45 : 0,
          8,
          dt
        );
        hero.bodyPivot.rotation.x = defeatedState ? 0.35 : 0;
        if (!victoryState) {
          enemy.root.position.x = THREE.MathUtils.damp(enemy.root.position.x, ENEMY_HOME_X, 8, dt);
          enemy.bodyPivot.position.y = enemy.hoverBaseY + Math.sin(elapsed * 2.8 + 1) * 0.09;
          enemy.bodyPivot.rotation.z = THREE.MathUtils.damp(enemy.bodyPivot.rotation.z, 0, 8, dt);
        }
        setFlash(hero.hitFlashMaterials, hero.baseEmissives, 0);
        setFlash(enemy.hitFlashMaterials, enemy.baseEmissives, 0);
      } else {
        act.t += dt;
        const t = act.t;

        if (act.type === 'addition') {
          // Sprint forward + leaping slash + golden starburst
          if (t < 0.28) {
            const p = t / 0.28;
            hero.root.position.x = THREE.MathUtils.lerp(HERO_HOME_X, 1.05, p * p);
            hero.bodyPivot.position.y = Math.sin(p * Math.PI) * 0.42;
            hero.rightArm.rotation.x = -2.2 * p;
            hero.leftLeg.rotation.x = Math.sin(p * Math.PI * 2) * 0.6;
            hero.rightLeg.rotation.x = -Math.sin(p * Math.PI * 2) * 0.6;
          } else if (t < 0.48) {
            const p = (t - 0.28) / 0.2;
            hero.rightArm.rotation.x = -2.2 + 3.4 * p;
            if (!act.impactFired) {
              act.impactFired = true;
              shake = 0.22;
              spawnBurst(new THREE.Vector3(ENEMY_HOME_X - 0.2, 1.15, 0), 0x34d399, 22, 4.5);
              spawnBurst(new THREE.Vector3(ENEMY_HOME_X - 0.2, 1.15, 0), 0xfde047, 12, 3.6);
              spawnShockwave(new THREE.Vector3(ENEMY_HOME_X, 0.08, 0), 0x34d399, 2.8);
            }
            enemy.root.position.x = ENEMY_HOME_X + Math.sin(p * Math.PI) * 0.55;
            enemy.bodyPivot.rotation.z = -Math.sin(p * Math.PI) * 0.28;
            setFlash(enemy.hitFlashMaterials, enemy.baseEmissives, 1 - p, 0x6ee7b7);
          } else if (t < 0.92) {
            const p = (t - 0.48) / 0.44;
            hero.root.position.x = THREE.MathUtils.lerp(1.05, HERO_HOME_X, p);
            hero.rightArm.rotation.x = THREE.MathUtils.lerp(1.2, classId === 'vedic_sage' ? -0.85 : 0, p);
            hero.leftLeg.rotation.x = 0;
            hero.rightLeg.rotation.x = 0;
            enemy.root.position.x = THREE.MathUtils.lerp(ENEMY_HOME_X + 0.1, ENEMY_HOME_X, p);
            setFlash(enemy.hitFlashMaterials, enemy.baseEmissives, 0);
          } else {
            act.type = 'idle';
          }
        } else if (act.type === 'subtraction') {
          // Low dash + sweeping orange crescent slash arc
          if (t < 0.24) {
            const p = t / 0.24;
            hero.root.position.x = THREE.MathUtils.lerp(HERO_HOME_X, 1.25, p);
            hero.bodyPivot.position.y = -0.18 * Math.sin(p * Math.PI);
            hero.rightArm.rotation.x = -1.6 * p;
            hero.bodyPivot.rotation.y = -0.5 * p;
          } else if (t < 0.56) {
            const p = (t - 0.24) / 0.32;
            hero.bodyPivot.rotation.y = -0.5 + 1.15 * p;
            hero.rightArm.rotation.x = -1.6 + 2.9 * p;
            slashArc.visible = true;
            slashArc.position.set(ENEMY_HOME_X - 0.15, 1.15, 0.2);
            slashArc.rotation.set(0.25, 0, -0.6 + p * 2.4);
            slashArc.scale.setScalar(0.85 + p * 0.55);
            (slashArc.material as THREE.MeshBasicMaterial).color.setHex(0xf97316);
            (slashArc.material as THREE.MeshBasicMaterial).opacity = Math.sin(p * Math.PI);
            if (!act.impactFired) {
              act.impactFired = true;
              shake = 0.28;
              spawnBurst(new THREE.Vector3(ENEMY_HOME_X, 1.15, 0), 0xf97316, 26, 5.2);
              spawnShockwave(new THREE.Vector3(ENEMY_HOME_X, 1.1, 0), 0xfdba74, 3.0, true);
            }
            enemy.root.position.x = ENEMY_HOME_X + Math.sin(p * Math.PI) * 0.72;
            enemy.bodyPivot.rotation.z = -Math.sin(p * Math.PI) * 0.34;
            setFlash(enemy.hitFlashMaterials, enemy.baseEmissives, 1 - p, 0xfb923c);
          } else if (t < 0.96) {
            slashArc.visible = false;
            const p = (t - 0.56) / 0.4;
            hero.root.position.x = THREE.MathUtils.lerp(1.25, HERO_HOME_X, p);
            hero.bodyPivot.rotation.y = THREE.MathUtils.lerp(0.65, 0, p);
            setFlash(enemy.hitFlashMaterials, enemy.baseEmissives, 0);
          } else {
            slashArc.visible = false;
            act.type = 'idle';
          }
        } else if (act.type === 'multiplication') {
          // Cast twin spiraling sapphire energy bolts + expanding shockwave
          if (t < 0.62) {
            const p = t / 0.62;
            hero.rightArm.rotation.x = -1.45;
            projGroup.visible = true;
            const px = THREE.MathUtils.lerp(HERO_HOME_X + 0.65, ENEMY_HOME_X, p);
            projGroup.position.set(px, 1.2 + Math.sin(p * Math.PI) * 0.5, 0);
            projGroup.rotation.x += dt * 16;
            orbA.position.set(0, Math.sin(p * 18) * 0.35, Math.cos(p * 18) * 0.35);
            orbB.position.set(0, -Math.sin(p * 18) * 0.35, -Math.cos(p * 18) * 0.35);
          } else if (t < 0.96) {
            projGroup.visible = false;
            const p = (t - 0.62) / 0.34;
            if (!act.impactFired) {
              act.impactFired = true;
              shake = 0.32;
              spawnBurst(new THREE.Vector3(ENEMY_HOME_X, 1.15, 0), 0x60a5fa, 32, 5.8);
              spawnShockwave(new THREE.Vector3(ENEMY_HOME_X, 0.12, 0), 0x60a5fa, 4.0);
              spawnShockwave(new THREE.Vector3(ENEMY_HOME_X, 1.15, 0), 0x93c5fd, 3.2, true);
            }
            enemy.root.position.x = ENEMY_HOME_X + Math.sin(p * Math.PI) * 0.85;
            setFlash(enemy.hitFlashMaterials, enemy.baseEmissives, 1 - p, 0x93c5fd);
          } else {
            projGroup.visible = false;
            setFlash(enemy.hitFlashMaterials, enemy.baseEmissives, 0);
            act.type = 'idle';
          }
        } else if (act.type === 'division') {
          // Blazing violet lance beam piercing right through the monster
          if (t < 0.25) {
            const p = t / 0.25;
            hero.rightArm.rotation.x = -2.2 * p;
            hero.bodyPivot.position.y = 0.18 * p;
          } else if (t < 0.72) {
            const p = (t - 0.25) / 0.47;
            beamMesh.visible = true;
            beamMesh.position.set(0.25, 1.25, 0);
            beamMesh.scale.set(0.55 + Math.sin(p * Math.PI) * 0.9, 1, 0.55 + Math.sin(p * Math.PI) * 0.9);
            const bm = beamMesh.material as THREE.MeshBasicMaterial;
            bm.color.setHex(0xc084fc);
            bm.opacity = Math.sin(p * Math.PI) * 0.92;
            if (!act.impactFired) {
              act.impactFired = true;
              shake = 0.36;
              spawnBurst(new THREE.Vector3(ENEMY_HOME_X, 1.25, 0), 0xc084fc, 34, 6.2);
              spawnShockwave(new THREE.Vector3(ENEMY_HOME_X, 1.25, 0), 0xe9d5ff, 3.6, true);
            }
            enemy.root.position.x = ENEMY_HOME_X + Math.sin(p * Math.PI) * 0.95;
            enemy.bodyPivot.rotation.z = -Math.sin(p * Math.PI) * 0.38;
            setFlash(enemy.hitFlashMaterials, enemy.baseEmissives, 1 - p, 0xd8b4fe);
          } else if (t < 1.05) {
            beamMesh.visible = false;
            setFlash(enemy.hitFlashMaterials, enemy.baseEmissives, 0);
            hero.bodyPivot.position.y = THREE.MathUtils.damp(hero.bodyPivot.position.y, 0, 10, dt);
          } else {
            beamMesh.visible = false;
            act.type = 'idle';
          }
        } else if (act.type === 'vedic') {
          // FULL CINEMATIC VEDIC ULTIMATE: Push-in camera + levitate + golden mandala + colossal beam!
          vedicMandala.visible = true;
          vedicMandala.rotation.z += dt * 4.5;
          vedicMandala.position.set(HERO_HOME_X, hero.bodyPivot.position.y + 1.35, -0.35);

          if (t < 0.58) {
            const p = t / 0.58;
            _camGoal.set(-0.6, 2.3, 6.8);
            _camTarget.set(-0.4, 1.3, 0);
            hero.bodyPivot.position.y = p * 0.58;
            hero.rightArm.rotation.x = -2.4 * p;
            hero.leftArm.rotation.x = -1.9 * p;
            vedicMandala.scale.setScalar(0.2 + p * 1.15);
            if (Math.random() < 0.6) {
              spawnBurst(new THREE.Vector3(HERO_HOME_X, 1.2, 0), 0xfde047, 1, 2.5, -2.5);
            }
          } else if (t < 1.28) {
            const p = (t - 0.58) / 0.7;
            _camGoal.set(0.3, 2.5, 7.6);
            beamMesh.visible = true;
            beamMesh.position.set(0.35, 1.32, 0);
            beamMesh.scale.set(1.6 + Math.sin(p * Math.PI) * 1.4, 1.05, 1.6 + Math.sin(p * Math.PI) * 1.4);
            const bm = beamMesh.material as THREE.MeshBasicMaterial;
            bm.color.setHex(0xfde047);
            bm.opacity = Math.sin(p * Math.PI);
            if (!act.impactFired) {
              act.impactFired = true;
              shake = 0.55;
              spawnBurst(new THREE.Vector3(ENEMY_HOME_X, 1.25, 0), 0xfde047, 50, 7.5);
              spawnBurst(new THREE.Vector3(ENEMY_HOME_X, 1.25, 0), 0xffffff, 22, 5.5);
              spawnShockwave(new THREE.Vector3(ENEMY_HOME_X, 0.14, 0), 0xfbbf24, 5.4);
              spawnShockwave(new THREE.Vector3(ENEMY_HOME_X, 1.25, 0), 0xfef08a, 4.4, true);
              spawnShockwave(new THREE.Vector3(HERO_HOME_X, 0.14, 0), 0xfbbf24, 3.8);
            }
            enemy.root.position.x = ENEMY_HOME_X + Math.sin(p * Math.PI) * 1.35;
            enemy.bodyPivot.rotation.z = -Math.sin(p * Math.PI) * 0.55;
            setFlash(enemy.hitFlashMaterials, enemy.baseEmissives, Math.sin(p * Math.PI), 0xfef08a);
          } else if (t < 1.75) {
            beamMesh.visible = false;
            const p = (t - 1.28) / 0.47;
            vedicMandala.scale.setScalar(THREE.MathUtils.lerp(1.35, 0.01, p));
            hero.bodyPivot.position.y = THREE.MathUtils.lerp(0.58, 0, p);
            setFlash(enemy.hitFlashMaterials, enemy.baseEmissives, 0);
          } else {
            beamMesh.visible = false;
            vedicMandala.visible = false;
            act.type = 'idle';
          }
        } else if (act.type === 'enemy_attack') {
          if (t < 0.28) {
            const p = t / 0.28;
            enemy.root.position.x = THREE.MathUtils.lerp(ENEMY_HOME_X, -0.75, p * p);
            enemy.bodyPivot.position.y = enemy.hoverBaseY + Math.sin(p * Math.PI) * 0.48;
          } else if (t < 0.52) {
            const p = (t - 0.28) / 0.24;
            if (!act.impactFired) {
              act.impactFired = true;
              shake = 0.28;
              spawnBurst(new THREE.Vector3(HERO_HOME_X + 0.25, 1.15, 0), 0xf87171, 22, 4.6);
              spawnShockwave(new THREE.Vector3(HERO_HOME_X, 0.1, 0), 0xef4444, 2.8);
            }
            hero.root.position.x = HERO_HOME_X - Math.sin(p * Math.PI) * 0.58;
            hero.bodyPivot.rotation.z = Math.sin(p * Math.PI) * 0.24;
            hero.leftArm.rotation.x = -1.2;
            setFlash(hero.hitFlashMaterials, hero.baseEmissives, 1 - p, 0xef4444);
          } else if (t < 0.92) {
            const p = (t - 0.52) / 0.4;
            enemy.root.position.x = THREE.MathUtils.lerp(-0.75, ENEMY_HOME_X, p);
            hero.root.position.x = THREE.MathUtils.lerp(HERO_HOME_X - 0.1, HERO_HOME_X, p);
            hero.bodyPivot.rotation.z = 0;
            setFlash(hero.hitFlashMaterials, hero.baseEmissives, 0);
          } else {
            act.type = 'idle';
          }
        } else if (act.type === 'heal') {
          if (!act.impactFired) {
            act.impactFired = true;
            spawnBurst(new THREE.Vector3(HERO_HOME_X, 0.45, 0), 0x34d399, 24, 2.4, -4.5);
            spawnShockwave(new THREE.Vector3(HERO_HOME_X, 0.12, 0), 0x34d399, 3.2);
          }
          setFlash(hero.hitFlashMaterials, hero.baseEmissives, Math.max(0, 1 - t / 0.65) * 0.55, 0x34d399);
          if (t > 0.72) {
            setFlash(hero.hitFlashMaterials, hero.baseEmissives, 0);
            act.type = 'idle';
          }
        } else if (act.type === 'victory') {
          victoryState = true;
          if (!act.impactFired) {
            act.impactFired = true;
            spawnBurst(new THREE.Vector3(ENEMY_HOME_X, 1.0, 0), 0xfde047, 42, 6.2);
          }
          const p = Math.min(1, t / 0.9);
          enemy.bodyPivot.scale.setScalar(Math.max(0.01, 1 - p));
          enemy.bodyPivot.position.y = enemy.hoverBaseY - p * 0.8;
          hero.bodyPivot.position.y = Math.abs(Math.sin(t * 6.5)) * (1 - p * 0.5) * 0.35;
          hero.rightArm.rotation.x = -2.35;
        } else if (act.type === 'defeat') {
          defeatedState = true;
          hero.bodyPivot.position.y = THREE.MathUtils.damp(hero.bodyPivot.position.y, -0.35, 8, dt);
          hero.bodyPivot.rotation.x = THREE.MathUtils.damp(hero.bodyPivot.rotation.x, 0.38, 8, dt);
        }
      }

      // Smooth camera damping + micro-shake on impact
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoal.x, 5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoal.y, 5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoal.z, 5, dt);
      if (shake > 0.005) {
        camera.position.x += (Math.random() - 0.5) * shake;
        camera.position.y += (Math.random() - 0.5) * shake;
        shake *= Math.exp(-11 * dt);
      }
      camera.lookAt(_camTarget);

      // Update 3D particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          scene.remove(p.mesh);
          (p.mesh.material as THREE.Material).dispose();
          particles.splice(i, 1);
        } else {
          p.mesh.position.addScaledVector(p.vel, dt);
          p.vel.y -= p.gravity * dt;
          p.mesh.rotation.x += dt * 7;
          p.mesh.rotation.y += dt * 5;
          const k = 1 - p.life / p.maxLife;
          (p.mesh.material as THREE.MeshBasicMaterial).opacity = k;
          p.mesh.scale.setScalar(0.35 + k * 0.9);
        }
      }

      // Update expanding shockwave rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life += dt;
        if (r.life >= r.maxLife) {
          scene.remove(r.mesh);
          (r.mesh.material as THREE.Material).dispose();
          rings.splice(i, 1);
        } else {
          const p = r.life / r.maxLife;
          r.mesh.scale.setScalar(0.4 + p * r.endScale);
          (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.9;
        }
      }

      renderer.render(scene, camera);
      scheduler.schedule(tick);
    };

    scheduler.schedule(tick);

    return () => {
      scheduler.cancel();
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      particles.forEach((p) => {
        scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
      });
      rings.forEach((r) => {
        scene.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
      });
      disposeHierarchy(scene);
      pmremCleanup();
      renderer.dispose();
    };
  }, [mapId, classId, gender, monsterArchetype]);

  return (
    <div className="relative w-full h-full min-h-[270px] sm:min-h-[340px]">
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#111524] text-xs text-[#9BA3B5]">
          3D arena paused — WebGL context lost
        </div>
      )}
    </div>
  );
}
