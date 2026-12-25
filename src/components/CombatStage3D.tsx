import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type {
  CharacterClassId,
  CharacterGender,
  MapId,
  MonsterArchetype,
} from '../game/types';
import { buildHero3D, buildMonster3D, type HeroRig, type MonsterRig } from '../game/three/models';
import { buildCombatRealm3D } from '../game/three/realms';
import {
  applyClassIdlePose,
  hideAllSkillVfx,
  stepClassSkillAnimation,
  type BattleAnimAction,
  type SkillVfxRefs,
} from '../game/three/skillAnimations';
import {
  createAfterDrawScheduler,
  createStudioRenderer,
  disposeHierarchy,
} from '../game/three/stage';

export type { BattleAnimAction };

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
  const activeAnimRef = useRef<{
    type: BattleAnimAction;
    t: number;
    flags: number;
  }>({
    type: 'idle',
    t: 0,
    flags: 0,
  });

  useEffect(() => {
    if (animEvent.seq !== animQueueRef.current.seq) {
      animQueueRef.current = animEvent;
      activeAnimRef.current = { type: animEvent.type, t: 0, flags: 0 };
    }
  }, [animEvent]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();

    const w = Math.max(300, container.clientWidth || 900);
    const h = Math.max(220, container.clientHeight || 360);
    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 80);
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

    const realm = buildCombatRealm3D(mapId, scene, isSoftwareGl, maxAniso);
    scene.background = new THREE.Color(realm.bgHex);
    scene.fog = new THREE.FogExp2(realm.bgHex, realm.fogDensity);

    const hemi = new THREE.HemisphereLight(realm.hemiSky, realm.hemiGround, realm.hemiIntensity);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(realm.keyColor, realm.keyIntensity);
    key.position.set(...realm.keyPos);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -7;
    key.shadow.camera.right = 7;
    key.shadow.camera.top = 7;
    key.shadow.camera.bottom = -7;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    scene.add(key);

    const rim = new THREE.DirectionalLight(realm.rimColor, realm.rimIntensity);
    rim.position.set(-5, 4.2, -5.5);
    scene.add(rim);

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

    // Reusable class-aware VFX kit
    const makeSlashArc = (hex: number) => {
      const m = new THREE.Mesh(
        new THREE.TorusGeometry(1.35, 0.095, 8, 28, Math.PI * 0.88),
        new THREE.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      m.visible = false;
      scene.add(m);
      return m;
    };

    const slashArcA = makeSlashArc(0xfb923c);
    const slashArcB = makeSlashArc(0x34d399);

    const beamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.34, 5.4, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beamMesh.rotation.z = Math.PI / 2;
    beamMesh.visible = false;
    scene.add(beamMesh);

    const skyBeamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.44, 5.2, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    skyBeamMesh.visible = false;
    scene.add(skyBeamMesh);

    const enemyHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.06, 8, 36),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    enemyHalo.visible = false;
    scene.add(enemyHalo);

    const projGroup = new THREE.Group();
    const orbGeo = classId === 'geometer' ? new THREE.OctahedronGeometry(0.22, 0) : new THREE.SphereGeometry(0.19, 14, 12);
    const projOrbs: THREE.Mesh[] = [0x60a5fa, 0x93c5fd, 0x34d399, 0xfbbf24].map((hex) => {
      const m = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: hex }));
      projGroup.add(m);
      return m;
    });
    projGroup.visible = false;
    scene.add(projGroup);

    // Layered sacred Vedic mandala
    const vedicMandala = new THREE.Group();
    const mMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mOuter = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.042, 8, 48), mMat);
    const mMid = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.028, 8, 36), mMat);
    const mTri1 = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.036, 6, 3), mMat);
    const mTri2 = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.036, 6, 3), mMat);
    mTri2.rotation.z = Math.PI;
    vedicMandala.add(mOuter, mMid, mTri1, mTri2);
    vedicMandala.position.set(HERO_HOME_X, 1.35, -0.35);
    vedicMandala.visible = false;
    scene.add(vedicMandala);

    // Spinning polyhedron geometric cage (Geometer / Algebrist Ultimate)
    const cageGroup = new THREE.Group();
    const cageMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      wireframe: true,
      transparent: true,
      opacity: 0.85,
    });
    cageGroup.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.12, 0), cageMat));
    cageGroup.visible = false;
    scene.add(cageGroup);

    const vfx: SkillVfxRefs = {
      slashArcA,
      slashArcB,
      beamMesh,
      skyBeamMesh,
      enemyHalo,
      projGroup,
      projOrbs,
      vedicMandala,
      cageGroup,
    };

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

    const flashEnemy = (amt: number, hex: number) =>
      setFlash(enemy.hitFlashMaterials, enemy.baseEmissives, amt, hex);
    const flashHero = (amt: number, hex: number) =>
      setFlash(hero.hitFlashMaterials, hero.baseEmissives, amt, hex);

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      realm.tick(elapsed, dt);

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

      const auraMat = hero.auraRing.material as THREE.MeshBasicMaterial;
      auraMat.opacity = vedicReadyRef.current ? 0.52 + Math.sin(elapsed * 5) * 0.2 : 0;
      hero.auraRing.rotation.z += dt * 1.2;

      _camGoal.copy(defaultCamPos);
      _camTarget.set(0, 1.15, 0);

      const act = activeAnimRef.current;

      if (act.type === 'idle') {
        hideAllSkillVfx(vfx);
        hero.root.position.x = THREE.MathUtils.damp(hero.root.position.x, HERO_HOME_X, 8, dt);
        hero.root.rotation.y = THREE.MathUtils.damp(hero.root.rotation.y, Math.PI * 0.44, 10, dt);
        applyClassIdlePose(classId, hero, elapsed, dt, defeatedState);
        if (!victoryState) {
          enemy.root.position.x = THREE.MathUtils.damp(enemy.root.position.x, ENEMY_HOME_X, 8, dt);
          enemy.bodyPivot.position.y = enemy.hoverBaseY + Math.sin(elapsed * 2.8 + 1) * 0.09;
          enemy.bodyPivot.rotation.z = THREE.MathUtils.damp(enemy.bodyPivot.rotation.z, 0, 8, dt);
          enemy.bodyPivot.rotation.y = THREE.MathUtils.damp(enemy.bodyPivot.rotation.y, 0, 8, dt);
        }
        flashHero(0, 0xffffff);
        flashEnemy(0, 0xffffff);
      } else {
        act.t += dt;
        const t = act.t;
        const triggerOnce = (slot: number, fn: () => void) => {
          const bit = 1 << slot;
          if ((act.flags & bit) === 0) {
            act.flags |= bit;
            fn();
          }
        };

        if (
          act.type === 'addition' ||
          act.type === 'subtraction' ||
          act.type === 'multiplication' ||
          act.type === 'division' ||
          act.type === 'vedic'
        ) {
          const done = stepClassSkillAnimation(act.type, {
            classId,
            hero,
            enemy,
            vfx,
            heroHomeX: HERO_HOME_X,
            enemyHomeX: ENEMY_HOME_X,
            t,
            dt,
            elapsed,
            camGoal: _camGoal,
            camTarget: _camTarget,
            triggerOnce,
            setShake: (amt) => {
              shake = Math.max(shake, amt);
            },
            spawnBurst,
            spawnShockwave,
            flashEnemy,
            flashHero,
          });
          if (done) {
            hideAllSkillVfx(vfx);
            act.type = 'idle';
          }
        } else if (act.type === 'enemy_attack') {
          if (t < 0.28) {
            const p = t / 0.28;
            enemy.root.position.x = THREE.MathUtils.lerp(ENEMY_HOME_X, -0.75, p * p);
            enemy.bodyPivot.position.y = enemy.hoverBaseY + Math.sin(p * Math.PI) * 0.48;
          } else if (t < 0.52) {
            const p = (t - 0.28) / 0.24;
            triggerOnce(0, () => {
              shake = 0.28;
              spawnBurst(new THREE.Vector3(HERO_HOME_X + 0.25, 1.15, 0), 0xf87171, 22, 4.6);
              spawnShockwave(new THREE.Vector3(HERO_HOME_X, 0.1, 0), 0xef4444, 2.8);
            });
            hero.root.position.x = HERO_HOME_X - Math.sin(p * Math.PI) * 0.58;
            hero.bodyPivot.rotation.z = Math.sin(p * Math.PI) * 0.24;
            hero.leftArm.rotation.x = classId === 'geometer' ? -1.45 : -1.2;
            flashHero(1 - p, 0xef4444);
          } else if (t < 0.92) {
            const p = (t - 0.52) / 0.4;
            enemy.root.position.x = THREE.MathUtils.lerp(-0.75, ENEMY_HOME_X, p);
            hero.root.position.x = THREE.MathUtils.lerp(HERO_HOME_X - 0.1, HERO_HOME_X, p);
            hero.bodyPivot.rotation.z = 0;
            flashHero(0, 0xef4444);
          } else {
            act.type = 'idle';
          }
        } else if (act.type === 'heal') {
          triggerOnce(0, () => {
            spawnBurst(new THREE.Vector3(HERO_HOME_X, 0.45, 0), 0x34d399, 24, 2.4, -4.5);
            spawnShockwave(new THREE.Vector3(HERO_HOME_X, 0.12, 0), 0x34d399, 3.2);
          });
          flashHero(Math.max(0, 1 - t / 0.65) * 0.55, 0x34d399);
          if (t > 0.72) {
            flashHero(0, 0x34d399);
            act.type = 'idle';
          }
        } else if (act.type === 'victory') {
          victoryState = true;
          triggerOnce(0, () => {
            spawnBurst(new THREE.Vector3(ENEMY_HOME_X, 1.0, 0), 0xfde047, 42, 6.2);
          });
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

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoal.x, 5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoal.y, 5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoal.z, 5, dt);
      if (shake > 0.005) {
        camera.position.x += (Math.random() - 0.5) * shake;
        camera.position.y += (Math.random() - 0.5) * shake;
        shake *= Math.exp(-11 * dt);
      }
      camera.lookAt(_camTarget);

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
