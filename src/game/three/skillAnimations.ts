import * as THREE from 'three';
import type { CharacterClassId } from '../types';
import type { HeroRig, MonsterRig } from './models';

export type BattleAnimAction =
  | 'idle'
  | 'addition'
  | 'subtraction'
  | 'multiplication'
  | 'division'
  | 'vedic'
  | 'enemy_attack'
  | 'heal'
  | 'victory'
  | 'defeat';

export interface SkillVfxRefs {
  slashArcA: THREE.Mesh;
  slashArcB: THREE.Mesh;
  beamMesh: THREE.Mesh;
  skyBeamMesh: THREE.Mesh;
  enemyHalo: THREE.Mesh;
  projGroup: THREE.Group;
  projOrbs: THREE.Mesh[];
  vedicMandala: THREE.Group;
  cageGroup: THREE.Group;
}

export interface AnimContext {
  classId: CharacterClassId;
  hero: HeroRig;
  enemy: MonsterRig;
  vfx: SkillVfxRefs;
  heroHomeX: number;
  enemyHomeX: number;
  t: number;
  dt: number;
  elapsed: number;
  camGoal: THREE.Vector3;
  camTarget: THREE.Vector3;
  triggerOnce: (slot: number, fn: () => void) => void;
  setShake: (amount: number) => void;
  spawnBurst: (pos: THREE.Vector3, colorHex: number, count: number, speed?: number, gravity?: number) => void;
  spawnShockwave: (pos: THREE.Vector3, colorHex: number, endScale?: number, vertical?: boolean) => void;
  flashEnemy: (amount: number, colorHex: number) => void;
  flashHero: (amount: number, colorHex: number) => void;
}

// Pre-allocated scratch vectors (zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();

/** Class-specific neutral combat stances */
export function applyClassIdlePose(
  classId: CharacterClassId,
  hero: HeroRig,
  elapsed: number,
  dt: number,
  defeated: boolean
) {
  const breath = Math.sin(elapsed * 2.5);
  let targetY = breath * 0.04;
  let rArmX = 0;
  let lArmX = 0;
  let rArmZ = 0;
  let lArmZ = 0;
  let torsoRotX = 0;
  let torsoRotY = 0;

  if (classId === 'geometer') {
    // Stalwart guard: shield forward, sword poised
    rArmX = -0.22 + breath * 0.04;
    lArmX = -0.62 - breath * 0.03;
    lArmZ = -0.1;
    torsoRotY = 0.14;
  } else if (classId === 'algebrist') {
    // Upright arcane poise with astrolabe raised slightly
    rArmX = -0.45 + breath * 0.05;
    lArmX = -0.18;
    rArmZ = 0.12;
  } else if (classId === 'calculist') {
    // Agile low striker stance, blades angled back
    targetY = -0.07 + Math.sin(elapsed * 3.4) * 0.035;
    torsoRotX = 0.16;
    torsoRotY = 0.18;
    rArmX = -0.35;
    lArmX = -0.58;
    rArmZ = 0.18;
    lArmZ = -0.18;
  } else {
    // Vedic Sage serenely hovering slightly off the ground
    targetY = 0.16 + Math.sin(elapsed * 2.2) * 0.07;
    rArmX = -0.88 + breath * 0.05;
    lArmX = -0.52 - breath * 0.04;
    rArmZ = 0.08;
    lArmZ = -0.08;
  }

  if (defeated) {
    targetY = -0.35;
    torsoRotX = 0.35;
  }

  hero.bodyPivot.position.y = THREE.MathUtils.damp(hero.bodyPivot.position.y, targetY, 8, dt);
  hero.bodyPivot.position.x = THREE.MathUtils.damp(hero.bodyPivot.position.x, 0, 8, dt);
  hero.bodyPivot.position.z = THREE.MathUtils.damp(hero.bodyPivot.position.z, 0, 8, dt);
  hero.bodyPivot.rotation.x = THREE.MathUtils.damp(hero.bodyPivot.rotation.x, torsoRotX, 8, dt);
  hero.bodyPivot.rotation.y = THREE.MathUtils.damp(hero.bodyPivot.rotation.y, torsoRotY, 8, dt);
  hero.bodyPivot.rotation.z = THREE.MathUtils.damp(hero.bodyPivot.rotation.z, 0, 8, dt);

  hero.rightArm.rotation.x = THREE.MathUtils.damp(hero.rightArm.rotation.x, rArmX, 8, dt);
  hero.leftArm.rotation.x = THREE.MathUtils.damp(hero.leftArm.rotation.x, lArmX, 8, dt);
  hero.rightArm.rotation.z = THREE.MathUtils.damp(hero.rightArm.rotation.z, rArmZ, 8, dt);
  hero.leftArm.rotation.z = THREE.MathUtils.damp(hero.leftArm.rotation.z, lArmZ, 8, dt);
  hero.leftLeg.rotation.x = THREE.MathUtils.damp(hero.leftLeg.rotation.x, 0, 10, dt);
  hero.rightLeg.rotation.x = THREE.MathUtils.damp(hero.rightLeg.rotation.x, 0, 10, dt);
}

/** Hide all transient VFX meshes safely */
export function hideAllSkillVfx(vfx: SkillVfxRefs) {
  vfx.slashArcA.visible = false;
  vfx.slashArcB.visible = false;
  vfx.beamMesh.visible = false;
  vfx.skyBeamMesh.visible = false;
  vfx.enemyHalo.visible = false;
  vfx.projGroup.visible = false;
  vfx.vedicMandala.visible = false;
  vfx.cageGroup.visible = false;
}

function setOrbColor(orbs: THREE.Mesh[], hexA: number, hexB: number) {
  for (let i = 0; i < orbs.length; i++) {
    const mat = orbs[i].material as THREE.MeshBasicMaterial;
    mat.color.setHex(i % 2 === 0 ? hexA : hexB);
    orbs[i].visible = true;
  }
}

/**
 * Plays a distinct 3D skill choreography tailored to BOTH character class AND math skill.
 * Returns `true` when the animation is complete and should transition back to idle.
 */
export function stepClassSkillAnimation(action: BattleAnimAction, ctx: AnimContext): boolean {
  const { classId } = ctx;
  if (action === 'addition') return runAddition(classId, ctx);
  if (action === 'subtraction') return runSubtraction(classId, ctx);
  if (action === 'multiplication') return runMultiplication(classId, ctx);
  if (action === 'division') return runDivision(classId, ctx);
  if (action === 'vedic') return runVedicUltimate(classId, ctx);
  return true;
}

// ─────────────────────────── ADDITION (+) ───────────────────────────
function runAddition(classId: CharacterClassId, c: AnimContext): boolean {
  const { hero, enemy, vfx, heroHomeX, enemyHomeX, t, triggerOnce, setShake, spawnBurst, spawnShockwave, flashEnemy } = c;

  if (classId === 'geometer') {
    // Shield Bash into heavy overhead sword slam
    if (t < 0.28) {
      const p = t / 0.28;
      hero.root.position.x = THREE.MathUtils.lerp(heroHomeX, enemyHomeX - 1.35, p * p);
      hero.leftArm.rotation.x = -1.65 * p;
      hero.rightArm.rotation.x = -2.35 * p;
      hero.bodyPivot.position.y = Math.sin(p * Math.PI) * 0.28;
      hero.leftLeg.rotation.x = Math.sin(p * Math.PI * 2) * 0.55;
      hero.rightLeg.rotation.x = -Math.sin(p * Math.PI * 2) * 0.55;
    } else if (t < 0.52) {
      const p = (t - 0.28) / 0.24;
      hero.leftArm.rotation.x = -1.65 + 1.1 * p;
      hero.rightArm.rotation.x = -2.35 + 3.55 * p;
      triggerOnce(0, () => {
        setShake(0.24);
        _v1.set(enemyHomeX - 0.25, 1.1, 0);
        spawnBurst(_v1, 0xd4a24c, 18, 4.4);
        spawnBurst(_v1, 0x34d399, 14, 3.8);
        _v2.set(enemyHomeX, 0.08, 0);
        spawnShockwave(_v2, 0xd4a24c, 3.1);
      });
      enemy.root.position.x = enemyHomeX + Math.sin(p * Math.PI) * 0.6;
      enemy.bodyPivot.rotation.z = -Math.sin(p * Math.PI) * 0.26;
      flashEnemy(1 - p, 0xf5d07a);
    } else if (t < 0.96) {
      const p = (t - 0.52) / 0.44;
      hero.root.position.x = THREE.MathUtils.lerp(enemyHomeX - 1.35, heroHomeX, p);
      hero.leftLeg.rotation.x = 0;
      hero.rightLeg.rotation.x = 0;
      enemy.root.position.x = THREE.MathUtils.lerp(enemyHomeX + 0.12, enemyHomeX, p);
      flashEnemy(0, 0xf5d07a);
    } else return true;
    return false;
  }

  if (classId === 'algebrist') {
    // Ranged arcane convergence: 3 orbs curve out and fuse on the target
    if (t < 0.62) {
      const p = t / 0.62;
      hero.rightArm.rotation.x = -1.75 * Math.sin(Math.min(1, p * 1.6) * Math.PI * 0.5);
      hero.bodyPivot.position.y = Math.sin(p * Math.PI) * 0.18;
      vfx.projGroup.visible = true;
      setOrbColor(vfx.projOrbs, 0x34d399, 0x60a5fa);
      vfx.projGroup.position.set(THREE.MathUtils.lerp(heroHomeX + 0.7, enemyHomeX, p), 1.25, 0);
      vfx.projGroup.rotation.set(0, 0, 0);
      const spread = (1 - p) * 0.75;
      for (let i = 0; i < vfx.projOrbs.length; i++) {
        if (i < 3) {
          const ang = (i * Math.PI * 2) / 3 + p * 6.5;
          vfx.projOrbs[i].position.set(0, Math.sin(ang) * spread, Math.cos(ang) * spread);
          vfx.projOrbs[i].scale.setScalar(0.85 + p * 0.4);
        } else {
          vfx.projOrbs[i].visible = false;
        }
      }
    } else if (t < 0.94) {
      vfx.projGroup.visible = false;
      const p = (t - 0.62) / 0.32;
      triggerOnce(0, () => {
        setShake(0.18);
        _v1.set(enemyHomeX, 1.2, 0);
        spawnBurst(_v1, 0x34d399, 20, 4.2);
        spawnBurst(_v1, 0x93c5fd, 12, 3.6);
        spawnShockwave(_v1, 0x6ee7b7, 2.8, true);
      });
      enemy.root.position.x = enemyHomeX + Math.sin(p * Math.PI) * 0.45;
      flashEnemy(1 - p, 0x6ee7b7);
    } else {
      vfx.projGroup.visible = false;
      flashEnemy(0, 0x6ee7b7);
      return true;
    }
    return false;
  }

  if (classId === 'calculist') {
    // High-speed twin dagger double-slash flurry
    if (t < 0.16) {
      const p = t / 0.16;
      hero.root.position.x = THREE.MathUtils.lerp(heroHomeX, enemyHomeX - 1.2, p);
      hero.bodyPivot.rotation.x = 0.28;
    } else if (t < 0.34) {
      const p = (t - 0.16) / 0.18;
      hero.rightArm.rotation.x = -2.0 + 3.4 * p;
      hero.bodyPivot.rotation.y = 0.5 * Math.sin(p * Math.PI);
      vfx.slashArcA.visible = true;
      vfx.slashArcA.position.set(enemyHomeX - 0.15, 1.15, 0.2);
      vfx.slashArcA.rotation.set(0.2, 0, -0.5 + p * 1.4);
      vfx.slashArcA.scale.setScalar(0.85);
      (vfx.slashArcA.material as THREE.MeshBasicMaterial).color.setHex(0x34d399);
      (vfx.slashArcA.material as THREE.MeshBasicMaterial).opacity = Math.sin(p * Math.PI);
      triggerOnce(0, () => {
        setShake(0.14);
        _v1.set(enemyHomeX - 0.2, 1.2, 0);
        spawnBurst(_v1, 0x34d399, 12, 4.2);
      });
      enemy.root.position.x = enemyHomeX + Math.sin(p * Math.PI) * 0.28;
      flashEnemy(0.75 * (1 - p), 0x6ee7b7);
    } else if (t < 0.52) {
      vfx.slashArcA.visible = false;
      const p = (t - 0.34) / 0.18;
      hero.leftArm.rotation.x = -2.1 + 3.5 * p;
      hero.bodyPivot.rotation.y = -0.6 * Math.sin(p * Math.PI);
      vfx.slashArcB.visible = true;
      vfx.slashArcB.position.set(enemyHomeX - 0.1, 1.1, 0.2);
      vfx.slashArcB.rotation.set(-0.2, 0, 1.5 - p * 1.8);
      vfx.slashArcB.scale.setScalar(0.95);
      (vfx.slashArcB.material as THREE.MeshBasicMaterial).color.setHex(0xfde047);
      (vfx.slashArcB.material as THREE.MeshBasicMaterial).opacity = Math.sin(p * Math.PI);
      triggerOnce(1, () => {
        setShake(0.22);
        _v1.set(enemyHomeX - 0.1, 1.1, 0);
        spawnBurst(_v1, 0xfde047, 16, 4.8);
        _v2.set(enemyHomeX, 0.08, 0);
        spawnShockwave(_v2, 0x34d399, 2.6);
      });
      enemy.root.position.x = enemyHomeX + Math.sin(p * Math.PI) * 0.52;
      flashEnemy(1 - p, 0xfde047);
    } else if (t < 0.84) {
      vfx.slashArcB.visible = false;
      const p = (t - 0.52) / 0.32;
      hero.root.position.x = THREE.MathUtils.lerp(enemyHomeX - 1.2, heroHomeX, p);
      hero.bodyPivot.position.y = Math.sin(p * Math.PI) * 0.34;
      hero.bodyPivot.rotation.x = 0.16;
      hero.bodyPivot.rotation.y = 0;
      flashEnemy(0, 0xfde047);
    } else {
      vfx.slashArcA.visible = false;
      vfx.slashArcB.visible = false;
      return true;
    }
    return false;
  }

  // Vedic Sage: Golden Lotus Palm gliding ring wave
  if (t < 0.22) {
    const p = t / 0.22;
    hero.bodyPivot.position.y = 0.18 + p * 0.22;
    hero.rightArm.rotation.x = -1.35;
    hero.leftArm.rotation.x = -1.15;
  } else if (t < 0.68) {
    const p = (t - 0.22) / 0.46;
    vfx.enemyHalo.visible = true;
    vfx.enemyHalo.position.set(THREE.MathUtils.lerp(heroHomeX + 0.8, enemyHomeX, p), 1.18, 0);
    vfx.enemyHalo.rotation.set(0, Math.PI / 2, p * 8);
    vfx.enemyHalo.scale.setScalar(0.55 + Math.sin(p * Math.PI) * 0.55);
    const hm = vfx.enemyHalo.material as THREE.MeshBasicMaterial;
    hm.color.setHex(0xfbbf24);
    hm.opacity = 0.92;
  } else if (t < 1.0) {
    vfx.enemyHalo.visible = false;
    const p = (t - 0.68) / 0.32;
    triggerOnce(0, () => {
      setShake(0.2);
      _v1.set(enemyHomeX, 1.18, 0);
      spawnBurst(_v1, 0xfbbf24, 18, 4.4);
      spawnBurst(_v1, 0x34d399, 14, 3.8);
      spawnShockwave(_v1, 0xfde047, 3.2, true);
    });
    enemy.root.position.x = enemyHomeX + Math.sin(p * Math.PI) * 0.48;
    flashEnemy(1 - p, 0xfde047);
  } else {
    vfx.enemyHalo.visible = false;
    flashEnemy(0, 0xfde047);
    return true;
  }
  return false;
}

// ─────────────────────────── SUBTRACTION (−) ───────────────────────────
function runSubtraction(classId: CharacterClassId, c: AnimContext): boolean {
  const { hero, enemy, vfx, heroHomeX, enemyHomeX, t, triggerOnce, setShake, spawnBurst, spawnShockwave, flashEnemy } = c;

  if (classId === 'geometer') {
    // Grounded spin carving a giant golden-orange protractor arc
    if (t < 0.24) {
      const p = t / 0.24;
      hero.root.position.x = THREE.MathUtils.lerp(heroHomeX, enemyHomeX - 1.3, p);
      hero.bodyPivot.rotation.y = -0.8 * p;
      hero.rightArm.rotation.x = -1.45 * p;
    } else if (t < 0.58) {
      const p = (t - 0.24) / 0.34;
      hero.bodyPivot.rotation.y = -0.8 + Math.PI * 2 * p;
      vfx.slashArcA.visible = true;
      vfx.slashArcA.position.set(enemyHomeX - 0.2, 1.05, 0.2);
      vfx.slashArcA.rotation.set(Math.PI * 0.45, 0, -0.8 + p * 3.2);
      vfx.slashArcA.scale.setScalar(1.05 + p * 0.48);
      (vfx.slashArcA.material as THREE.MeshBasicMaterial).color.setHex(0xf97316);
      (vfx.slashArcA.material as THREE.MeshBasicMaterial).opacity = Math.sin(p * Math.PI);
      triggerOnce(0, () => {
        setShake(0.29);
        _v1.set(enemyHomeX, 1.08, 0);
        spawnBurst(_v1, 0xf97316, 26, 5.2);
        _v2.set(enemyHomeX, 0.1, 0);
        spawnShockwave(_v2, 0xfb923c, 3.4);
      });
      enemy.root.position.x = enemyHomeX + Math.sin(p * Math.PI) * 0.72;
      enemy.bodyPivot.rotation.z = -Math.sin(p * Math.PI) * 0.32;
      flashEnemy(1 - p, 0xfb923c);
    } else if (t < 0.96) {
      vfx.slashArcA.visible = false;
      const p = (t - 0.58) / 0.38;
      hero.root.position.x = THREE.MathUtils.lerp(enemyHomeX - 1.3, heroHomeX, p);
      hero.bodyPivot.rotation.y = THREE.MathUtils.lerp(0.5, 0.14, p);
      flashEnemy(0, 0xfb923c);
    } else return true;
    return false;
  }

  if (classId === 'algebrist') {
    // Telekinetic Deficit Vortex around enemy that snaps inward
    if (t < 0.62) {
      const p = t / 0.62;
      hero.rightArm.rotation.x = -1.75;
      hero.leftArm.rotation.x = -1.05;
      hero.bodyPivot.position.y = Math.sin(p * Math.PI) * 0.25;
      vfx.enemyHalo.visible = true;
      vfx.enemyHalo.position.set(enemyHomeX, 1.15, 0);
      vfx.enemyHalo.rotation.set(Math.PI / 2, 0, p * 12);
      const shrink = p < 0.65 ? THREE.MathUtils.lerp(2.2, 0.7, p / 0.65) : THREE.MathUtils.lerp(0.7, 0.12, (p - 0.65) / 0.35);
      vfx.enemyHalo.scale.setScalar(shrink);
      const hm = vfx.enemyHalo.material as THREE.MeshBasicMaterial;
      hm.color.setHex(0xf97316);
      hm.opacity = 0.88;
      enemy.bodyPivot.rotation.y = p * 2.4;
      if (p > 0.62) {
        triggerOnce(0, () => {
          setShake(0.28);
          _v1.set(enemyHomeX, 1.15, 0);
          spawnBurst(_v1, 0xf97316, 28, 5.4);
          spawnShockwave(_v1, 0xfdba74, 3.6, true);
        });
        flashEnemy(1 - (p - 0.62) / 0.38, 0xf97316);
      }
    } else if (t < 0.96) {
      vfx.enemyHalo.visible = false;
      enemy.bodyPivot.rotation.y = THREE.MathUtils.lerp(2.4, 0, (t - 0.62) / 0.34);
      flashEnemy(0, 0xf97316);
    } else {
      vfx.enemyHalo.visible = false;
      enemy.bodyPivot.rotation.y = 0;
      return true;
    }
    return false;
  }

  if (classId === 'calculist') {
    // Low slide + soaring diagonal crescent flip slash
    if (t < 0.22) {
      const p = t / 0.22;
      hero.root.position.x = THREE.MathUtils.lerp(heroHomeX, enemyHomeX - 1.0, p);
      hero.bodyPivot.position.y = -0.25 * Math.sin(p * Math.PI);
      hero.bodyPivot.rotation.x = 0.48 * p;
    } else if (t < 0.54) {
      const p = (t - 0.22) / 0.32;
      hero.bodyPivot.position.y = Math.sin(p * Math.PI) * 1.15;
      hero.bodyPivot.rotation.x = -p * Math.PI * 2;
      hero.rightArm.rotation.x = -2.2;
      hero.leftArm.rotation.x = -2.2;
      vfx.slashArcA.visible = true;
      vfx.slashArcA.position.set(enemyHomeX - 0.1, 1.25, 0.2);
      vfx.slashArcA.rotation.set(0.3, 0, -1.2 + p * 3.0);
      vfx.slashArcA.scale.setScalar(1.25);
      (vfx.slashArcA.material as THREE.MeshBasicMaterial).color.setHex(0xfb923c);
      (vfx.slashArcA.material as THREE.MeshBasicMaterial).opacity = Math.sin(p * Math.PI);
      triggerOnce(0, () => {
        setShake(0.3);
        _v1.set(enemyHomeX, 1.2, 0);
        spawnBurst(_v1, 0xf97316, 26, 5.6);
        spawnShockwave(_v1, 0xfdba74, 3.0, true);
      });
      enemy.root.position.x = enemyHomeX + Math.sin(p * Math.PI) * 0.78;
      enemy.bodyPivot.rotation.z = -Math.sin(p * Math.PI) * 0.38;
      flashEnemy(1 - p, 0xfb923c);
    } else if (t < 0.92) {
      vfx.slashArcA.visible = false;
      const p = (t - 0.54) / 0.38;
      hero.root.position.x = THREE.MathUtils.lerp(enemyHomeX - 1.0, heroHomeX, p);
      hero.bodyPivot.position.y = 0;
      hero.bodyPivot.rotation.x = 0.16;
      flashEnemy(0, 0xfb923c);
    } else return true;
    return false;
  }

  // Vedic Sage: Towering vertical saffron chakra disc slicing straight through
  if (t < 0.24) {
    const p = t / 0.24;
    hero.bodyPivot.position.y = 0.25 + p * 0.2;
    hero.leftArm.rotation.z = -0.8 * p;
    hero.rightArm.rotation.z = 0.8 * p;
  } else if (t < 0.7) {
    const p = (t - 0.24) / 0.46;
    vfx.slashArcA.visible = true;
    vfx.slashArcA.position.set(THREE.MathUtils.lerp(heroHomeX + 0.9, enemyHomeX + 0.3, p), 1.15, 0.1);
    vfx.slashArcA.rotation.set(0, Math.PI * 0.08, p * 14);
    vfx.slashArcA.scale.setScalar(0.95 + Math.sin(p * Math.PI) * 0.35);
    (vfx.slashArcA.material as THREE.MeshBasicMaterial).color.setHex(0xf97316);
    (vfx.slashArcA.material as THREE.MeshBasicMaterial).opacity = 0.95;
    if (p > 0.65) {
      triggerOnce(0, () => {
        setShake(0.28);
        _v1.set(enemyHomeX, 1.15, 0);
        spawnBurst(_v1, 0xf97316, 26, 5.5);
        spawnBurst(_v1, 0xfde047, 14, 4.2);
        spawnShockwave(_v1, 0xfb923c, 3.2, true);
      });
      enemy.root.position.x = enemyHomeX + Math.sin(((p - 0.65) / 0.35) * Math.PI) * 0.68;
      flashEnemy(1 - (p - 0.65) / 0.35, 0xfdba74);
    }
  } else if (t < 1.0) {
    vfx.slashArcA.visible = false;
    flashEnemy(0, 0xfdba74);
  } else return true;
  return false;
}

// ─────────────────────────── MULTIPLICATION (×) ───────────────────────────
function runMultiplication(classId: CharacterClassId, c: AnimContext): boolean {
  const { hero, enemy, vfx, heroHomeX, enemyHomeX, t, dt, triggerOnce, setShake, spawnBurst, spawnShockwave, flashEnemy } = c;

  if (classId === 'geometer') {
    // 2×2 Matrix Prism barrage launched from planted sword
    if (t < 0.24) {
      const p = t / 0.24;
      hero.rightArm.rotation.x = -2.0 * p;
      hero.bodyPivot.position.y = Math.sin(p * Math.PI) * 0.14;
    } else if (t < 0.72) {
      const p = (t - 0.24) / 0.48;
      hero.rightArm.rotation.x = 0.55;
      vfx.projGroup.visible = true;
      setOrbColor(vfx.projOrbs, 0x60a5fa, 0xd4a24c);
      vfx.projGroup.position.set(THREE.MathUtils.lerp(heroHomeX + 0.9, enemyHomeX, p), 1.2, 0);
      vfx.projGroup.rotation.x += dt * 9;
      const offs = [
        [-0.36, -0.36],
        [-0.36, 0.36],
        [0.36, -0.36],
        [0.36, 0.36],
      ];
      for (let i = 0; i < vfx.projOrbs.length; i++) {
        const [oy, oz] = offs[i % 4];
        vfx.projOrbs[i].position.set(0, oy, oz);
        vfx.projOrbs[i].scale.setScalar(1.05);
      }
    } else if (t < 1.04) {
      vfx.projGroup.visible = false;
      const p = (t - 0.72) / 0.32;
      triggerOnce(0, () => {
        setShake(0.34);
        _v1.set(enemyHomeX, 1.15, 0);
        spawnBurst(_v1, 0x60a5fa, 24, 5.8);
        spawnBurst(_v1, 0xd4a24c, 16, 4.8);
        _v2.set(enemyHomeX, 0.12, 0);
        spawnShockwave(_v2, 0x60a5fa, 4.0);
      });
      enemy.root.position.x = enemyHomeX + Math.sin(p * Math.PI) * 0.85;
      flashEnemy(1 - p, 0x93c5fd);
    } else return true;
    return false;
  }

  if (classId === 'algebrist') {
    // Classic accelerated quadruple helix of sapphire arcane bolts
    if (t < 0.64) {
      const p = t / 0.64;
      hero.rightArm.rotation.x = -1.65;
      hero.bodyPivot.position.y = Math.sin(p * Math.PI) * 0.28;
      vfx.projGroup.visible = true;
      setOrbColor(vfx.projOrbs, 0x60a5fa, 0xa5f3fc);
      vfx.projGroup.position.set(
        THREE.MathUtils.lerp(heroHomeX + 0.65, enemyHomeX, p),
        1.25 + Math.sin(p * Math.PI) * 0.52,
        0
      );
      vfx.projGroup.rotation.x += dt * 18;
      for (let i = 0; i < vfx.projOrbs.length; i++) {
        const ang = (i * Math.PI) / 2 + p * 18;
        vfx.projOrbs[i].position.set(0, Math.sin(ang) * 0.42, Math.cos(ang) * 0.42);
        vfx.projOrbs[i].scale.setScalar(0.95);
      }
    } else if (t < 0.98) {
      vfx.projGroup.visible = false;
      const p = (t - 0.64) / 0.34;
      triggerOnce(0, () => {
        setShake(0.34);
        _v1.set(enemyHomeX, 1.15, 0);
        spawnBurst(_v1, 0x60a5fa, 34, 6.2);
        _v2.set(enemyHomeX, 0.12, 0);
        spawnShockwave(_v2, 0x60a5fa, 4.2);
        spawnShockwave(_v1, 0xa5f3fc, 3.2, true);
      });
      enemy.root.position.x = enemyHomeX + Math.sin(p * Math.PI) * 0.92;
      flashEnemy(1 - p, 0x93c5fd);
    } else return true;
    return false;
  }

  if (classId === 'calculist') {
    // Lightning blink dash + massive glowing crossed "X" double slash!
    if (t < 0.14) {
      const p = t / 0.14;
      hero.root.position.x = THREE.MathUtils.lerp(heroHomeX, enemyHomeX - 1.15, p * p);
    } else if (t < 0.54) {
      const p = (t - 0.14) / 0.4;
      hero.rightArm.rotation.x = -2.2 + 3.5 * p;
      hero.leftArm.rotation.x = -2.2 + 3.5 * p;
      vfx.slashArcA.visible = true;
      vfx.slashArcB.visible = true;
      vfx.slashArcA.position.set(enemyHomeX - 0.1, 1.2, 0.22);
      vfx.slashArcB.position.set(enemyHomeX - 0.1, 1.2, 0.22);
      vfx.slashArcA.rotation.set(0.15, 0, Math.PI * 0.25);
      vfx.slashArcB.rotation.set(-0.15, 0, -Math.PI * 0.25);
      const sc = 0.85 + p * 0.72;
      vfx.slashArcA.scale.setScalar(sc);
      vfx.slashArcB.scale.setScalar(sc);
      const op = Math.sin(p * Math.PI);
      (vfx.slashArcA.material as THREE.MeshBasicMaterial).color.setHex(0x60a5fa);
      (vfx.slashArcB.material as THREE.MeshBasicMaterial).color.setHex(0x34d399);
      (vfx.slashArcA.material as THREE.MeshBasicMaterial).opacity = op;
      (vfx.slashArcB.material as THREE.MeshBasicMaterial).opacity = op;
      triggerOnce(0, () => {
        setShake(0.36);
        _v1.set(enemyHomeX, 1.2, 0);
        spawnBurst(_v1, 0x60a5fa, 22, 6.2);
        spawnBurst(_v1, 0x34d399, 18, 5.4);
        spawnShockwave(_v1, 0x93c5fd, 3.6, true);
      });
      enemy.root.position.x = enemyHomeX + Math.sin(p * Math.PI) * 0.92;
      flashEnemy(1 - p, 0x93c5fd);
    } else if (t < 0.88) {
      vfx.slashArcA.visible = false;
      vfx.slashArcB.visible = false;
      const p = (t - 0.54) / 0.34;
      hero.root.position.x = THREE.MathUtils.lerp(enemyHomeX - 1.15, heroHomeX, p);
      flashEnemy(0, 0x93c5fd);
    } else return true;
    return false;
  }

  // Vedic Sage: Expanding diamond array of 4 nodes firing straight into the monster
  if (t < 0.28) {
    const p = t / 0.28;
    hero.bodyPivot.position.y = 0.28 + p * 0.25;
    hero.rightArm.rotation.x = -2.1 * p;
    hero.leftArm.rotation.x = -2.1 * p;
    vfx.projGroup.visible = true;
    setOrbColor(vfx.projOrbs, 0xfbbf24, 0x60a5fa);
    vfx.projGroup.position.set(heroHomeX + 0.55, 1.55, 0);
    for (let i = 0; i < vfx.projOrbs.length; i++) {
      const ang = (i * Math.PI) / 2;
      vfx.projOrbs[i].position.set(0, Math.sin(ang) * 0.72 * p, Math.cos(ang) * 0.72 * p);
      vfx.projOrbs[i].scale.setScalar(0.85);
    }
  } else if (t < 0.72) {
    const p = (t - 0.28) / 0.44;
    vfx.projGroup.position.set(THREE.MathUtils.lerp(heroHomeX + 0.55, enemyHomeX, p), 1.35, 0);
    vfx.projGroup.rotation.x += dt * 12;
  } else if (t < 1.04) {
    vfx.projGroup.visible = false;
    const p = (t - 0.72) / 0.32;
    triggerOnce(0, () => {
      setShake(0.36);
      _v1.set(enemyHomeX, 1.25, 0);
      spawnBurst(_v1, 0xfbbf24, 24, 6.0);
      spawnBurst(_v1, 0x60a5fa, 20, 5.5);
      _v2.set(enemyHomeX, 0.14, 0);
      spawnShockwave(_v2, 0x60a5fa, 4.3);
      spawnShockwave(_v1, 0xfde047, 3.3, true);
    });
    enemy.root.position.x = enemyHomeX + Math.sin(p * Math.PI) * 0.9;
    flashEnemy(1 - p, 0xfde047);
  } else return true;
  return false;
}

// ─────────────────────────── DIVISION (÷) ───────────────────────────
function runDivision(classId: CharacterClassId, c: AnimContext): boolean {
  const { hero, enemy, vfx, heroHomeX, enemyHomeX, t, triggerOnce, setShake, spawnBurst, spawnShockwave, flashEnemy } = c;

  if (classId === 'geometer') {
    // Shield-lens locks forward + piercing violet bisecting beam
    if (t < 0.26) {
      const p = t / 0.26;
      hero.leftArm.rotation.x = -1.55 * p;
      hero.rightArm.rotation.x = -1.9 * p;
      vfx.enemyHalo.visible = true;
      vfx.enemyHalo.position.set(heroHomeX + 0.85, 1.22, 0);
      vfx.enemyHalo.rotation.set(0, Math.PI / 2, p * 5);
      vfx.enemyHalo.scale.setScalar(0.3 + p * 0.65);
      (vfx.enemyHalo.material as THREE.MeshBasicMaterial).color.setHex(0xc084fc);
      (vfx.enemyHalo.material as THREE.MeshBasicMaterial).opacity = 0.9;
    } else if (t < 0.72) {
      const p = (t - 0.26) / 0.46;
      vfx.beamMesh.visible = true;
      vfx.beamMesh.position.set(0.25, 1.22, 0);
      vfx.beamMesh.scale.set(0.55 + Math.sin(p * Math.PI) * 0.95, 1, 0.55 + Math.sin(p * Math.PI) * 0.95);
      const bm = vfx.beamMesh.material as THREE.MeshBasicMaterial;
      bm.color.setHex(0xc084fc);
      bm.opacity = Math.sin(p * Math.PI) * 0.95;
      triggerOnce(0, () => {
        setShake(0.38);
        _v1.set(enemyHomeX, 1.22, 0);
        spawnBurst(_v1, 0xc084fc, 34, 6.2);
        spawnShockwave(_v1, 0xd4a24c, 3.8, true);
      });
      enemy.root.position.x = enemyHomeX + Math.sin(p * Math.PI) * 1.0;
      enemy.bodyPivot.rotation.z = -Math.sin(p * Math.PI) * 0.4;
      flashEnemy(1 - p, 0xd8b4fe);
    } else if (t < 1.02) {
      vfx.beamMesh.visible = false;
      vfx.enemyHalo.visible = false;
      flashEnemy(0, 0xd8b4fe);
    } else return true;
    return false;
  }

  if (classId === 'algebrist') {
    // Levitating violet astrolabe beam piercing with dual rings
    if (t < 0.24) {
      const p = t / 0.24;
      hero.bodyPivot.position.y = p * 0.35;
      hero.rightArm.rotation.x = -1.75 * p;
      vfx.enemyHalo.visible = true;
      vfx.enemyHalo.position.set(enemyHomeX, 1.25, 0);
      vfx.enemyHalo.rotation.set(0, Math.PI / 2, p * 9);
      vfx.enemyHalo.scale.setScalar(1.3 - p * 0.45);
      (vfx.enemyHalo.material as THREE.MeshBasicMaterial).color.setHex(0xa855f7);
      (vfx.enemyHalo.material as THREE.MeshBasicMaterial).opacity = 0.85;
    } else if (t < 0.74) {
      const p = (t - 0.24) / 0.5;
      vfx.beamMesh.visible = true;
      vfx.beamMesh.position.set(0.3, 1.32, 0);
      vfx.beamMesh.scale.set(0.65 + Math.sin(p * Math.PI) * 1.05, 1.02, 0.65 + Math.sin(p * Math.PI) * 1.05);
      const bm = vfx.beamMesh.material as THREE.MeshBasicMaterial;
      bm.color.setHex(0xa855f7);
      bm.opacity = Math.sin(p * Math.PI);
      triggerOnce(0, () => {
        setShake(0.4);
        _v1.set(enemyHomeX, 1.25, 0);
        spawnBurst(_v1, 0xc084fc, 38, 6.6);
        spawnShockwave(_v1, 0xe9d5ff, 4.0, true);
      });
      enemy.root.position.x = enemyHomeX + Math.sin(p * Math.PI) * 1.08;
      enemy.bodyPivot.rotation.z = -Math.sin(p * Math.PI) * 0.44;
      flashEnemy(1 - p, 0xe9d5ff);
    } else if (t < 1.04) {
      vfx.beamMesh.visible = false;
      vfx.enemyHalo.visible = false;
      flashEnemy(0, 0xe9d5ff);
    } else return true;
    return false;
  }

  if (classId === 'calculist') {
    // Blazing phantom dash straight THROUGH the monster leaving a bisecting slash!
    if (t < 0.16) {
      const p = t / 0.16;
      hero.bodyPivot.position.y = -0.15;
      hero.bodyPivot.rotation.x = 0.42;
      hero.root.position.x = THREE.MathUtils.lerp(heroHomeX, heroHomeX - 0.55, p);
    } else if (t < 0.34) {
      const p = (t - 0.16) / 0.18;
      hero.root.position.x = THREE.MathUtils.lerp(heroHomeX - 0.55, enemyHomeX + 1.55, p);
      vfx.beamMesh.visible = true;
      vfx.beamMesh.position.set(0.3, 1.08, 0);
      vfx.beamMesh.scale.set(0.28, 1.25, 0.28);
      const bm = vfx.beamMesh.material as THREE.MeshBasicMaterial;
      bm.color.setHex(0xc084fc);
      bm.opacity = 0.95;
      if (p > 0.5) {
        triggerOnce(0, () => {
          setShake(0.42);
          _v1.set(enemyHomeX, 1.12, 0);
          spawnBurst(_v1, 0xc084fc, 36, 7.0);
          spawnShockwave(_v1, 0xe9d5ff, 3.8, true);
        });
        flashEnemy(1, 0xe9d5ff);
      }
    } else if (t < 0.68) {
      vfx.beamMesh.visible = false;
      const p = (t - 0.34) / 0.34;
      hero.root.rotation.y = -Math.PI * 0.44;
      enemy.bodyPivot.rotation.z = -Math.sin(p * Math.PI) * 0.42;
      enemy.root.position.x = enemyHomeX + Math.sin(p * Math.PI) * 0.72;
      flashEnemy(1 - p, 0xd8b4fe);
    } else if (t < 0.98) {
      const p = (t - 0.68) / 0.3;
      hero.root.rotation.y = Math.PI * 0.44;
      hero.root.position.x = THREE.MathUtils.lerp(enemyHomeX + 1.55, heroHomeX, p);
      hero.bodyPivot.position.y = Math.sin(p * Math.PI) * 0.58;
      flashEnemy(0, 0xd8b4fe);
    } else {
      hero.root.rotation.y = Math.PI * 0.44;
      return true;
    }
    return false;
  }

  // Vedic Sage: Vertical Sky-Pillar Quotient Strike descending directly onto the foe!
  if (t < 0.28) {
    const p = t / 0.28;
    hero.bodyPivot.position.y = 0.32 + p * 0.22;
    hero.rightArm.rotation.x = -2.35 * p;
    hero.leftArm.rotation.x = -2.35 * p;
    vfx.enemyHalo.visible = true;
    vfx.enemyHalo.position.set(enemyHomeX, 3.45, 0);
    vfx.enemyHalo.rotation.set(Math.PI / 2, 0, p * 8);
    vfx.enemyHalo.scale.setScalar(0.3 + p * 1.35);
    (vfx.enemyHalo.material as THREE.MeshBasicMaterial).color.setHex(0xc084fc);
    (vfx.enemyHalo.material as THREE.MeshBasicMaterial).opacity = 0.95;
  } else if (t < 0.74) {
    const p = (t - 0.28) / 0.46;
    vfx.skyBeamMesh.visible = true;
    vfx.skyBeamMesh.position.set(enemyHomeX, 2.2, 0);
    vfx.skyBeamMesh.scale.set(0.65 + Math.sin(p * Math.PI) * 1.1, 1, 0.65 + Math.sin(p * Math.PI) * 1.1);
    const sm = vfx.skyBeamMesh.material as THREE.MeshBasicMaterial;
    sm.color.setHex(0xc084fc);
    sm.opacity = Math.sin(p * Math.PI) * 0.95;
    triggerOnce(0, () => {
      setShake(0.42);
      _v1.set(enemyHomeX, 0.9, 0);
      spawnBurst(_v1, 0xc084fc, 34, 6.4);
      spawnBurst(_v1, 0xfde047, 16, 4.8);
      _v2.set(enemyHomeX, 0.14, 0);
      spawnShockwave(_v2, 0xc084fc, 4.4);
    });
    enemy.bodyPivot.position.y = enemy.hoverBaseY - Math.sin(p * Math.PI) * 0.25;
    flashEnemy(1 - p, 0xe9d5ff);
  } else if (t < 1.05) {
    vfx.skyBeamMesh.visible = false;
    vfx.enemyHalo.visible = false;
    flashEnemy(0, 0xe9d5ff);
  } else return true;
  return false;
}

// ─────────────────────────── VEDIC ULTIMATE ───────────────────────────
function runVedicUltimate(classId: CharacterClassId, c: AnimContext): boolean {
  const { hero, enemy, vfx, heroHomeX, enemyHomeX, t, dt, camGoal, camTarget, triggerOnce, setShake, spawnBurst, spawnShockwave, flashEnemy } = c;

  // All ultimates showcase the sacred Vedic mandala, yet each class executes a distinct cinematic finisher!
  vfx.vedicMandala.visible = true;
  vfx.vedicMandala.rotation.z += dt * (classId === 'calculist' ? 8 : 4.5);

  if (classId === 'geometer') {
    // Euclid's Monolith: Giant golden polyhedron cage traps the enemy, then sky-pillar crushes it!
    vfx.vedicMandala.position.set(heroHomeX, hero.bodyPivot.position.y + 1.35, -0.35);
    if (t < 0.55) {
      const p = t / 0.55;
      camGoal.set(-0.5, 2.35, 6.9);
      camTarget.set(0.3, 1.35, 0);
      hero.bodyPivot.position.y = p * 0.65;
      hero.rightArm.rotation.x = -2.45 * p;
      hero.leftArm.rotation.x = -2.1 * p;
      vfx.vedicMandala.scale.setScalar(0.2 + p * 1.15);
      vfx.cageGroup.visible = true;
      vfx.cageGroup.position.set(enemyHomeX, 1.25, 0);
      vfx.cageGroup.rotation.y += dt * 4;
      vfx.cageGroup.scale.setScalar(2.4 - p * 1.05);
    } else if (t < 1.32) {
      const p = (t - 0.55) / 0.77;
      camGoal.set(0.5, 2.6, 8.2);
      hero.bodyPivot.position.y = (1 - Math.min(1, p * 3)) * 0.65;
      hero.rightArm.rotation.x = 1.2;
      vfx.skyBeamMesh.visible = true;
      vfx.skyBeamMesh.position.set(enemyHomeX, 2.2, 0);
      vfx.skyBeamMesh.scale.set(1.4 + Math.sin(p * Math.PI) * 1.4, 1.2, 1.4 + Math.sin(p * Math.PI) * 1.4);
      const sm = vfx.skyBeamMesh.material as THREE.MeshBasicMaterial;
      sm.color.setHex(0xfde047);
      sm.opacity = Math.sin(p * Math.PI);
      vfx.cageGroup.scale.setScalar(1.35 + p * 0.9);
      triggerOnce(0, () => {
        setShake(0.6);
        _v1.set(enemyHomeX, 1.15, 0);
        spawnBurst(_v1, 0xfde047, 52, 8.0);
        spawnBurst(_v1, 0xffffff, 22, 6.0);
        _v2.set(enemyHomeX, 0.14, 0);
        spawnShockwave(_v2, 0xfbbf24, 5.8);
        spawnShockwave(_v2, 0xd4a24c, 4.0);
      });
      enemy.root.position.x = enemyHomeX + Math.sin(p * Math.PI) * 1.05;
      flashEnemy(Math.sin(p * Math.PI), 0xfef08a);
    } else if (t < 1.78) {
      vfx.skyBeamMesh.visible = false;
      vfx.cageGroup.visible = false;
      const p = (t - 1.32) / 0.46;
      vfx.vedicMandala.scale.setScalar(THREE.MathUtils.lerp(1.35, 0.01, p));
      flashEnemy(0, 0xfef08a);
    } else {
      vfx.vedicMandala.visible = false;
      return true;
    }
    return false;
  }

  if (classId === 'calculist') {
    // Zero-Latency Omni-Cut: 3 rapid golden cross-strikes from left, right, and center!
    vfx.vedicMandala.position.set(enemyHomeX, 1.25, -0.35);
    vfx.vedicMandala.scale.setScalar(Math.min(1.5, 0.35 + t * 1.8));
    if (t < 0.35) {
      camGoal.set(-0.2, 2.2, 6.8);
      hero.bodyPivot.position.y = -0.2;
      hero.root.position.x = THREE.MathUtils.lerp(heroHomeX, heroHomeX - 0.35, t / 0.35);
    } else if (t < 0.65) {
      const p = (t - 0.35) / 0.3;
      hero.root.position.x = enemyHomeX - 1.3;
      hero.bodyPivot.position.y = 0.05;
      vfx.slashArcA.visible = true;
      vfx.slashArcA.position.set(enemyHomeX, 1.2, 0.25);
      vfx.slashArcA.rotation.set(0.2, 0, Math.PI * 0.22);
      vfx.slashArcA.scale.setScalar(1.35);
      (vfx.slashArcA.material as THREE.MeshBasicMaterial).color.setHex(0xfde047);
      (vfx.slashArcA.material as THREE.MeshBasicMaterial).opacity = Math.sin(p * Math.PI);
      triggerOnce(0, () => {
        setShake(0.32);
        _v1.set(enemyHomeX, 1.2, 0);
        spawnBurst(_v1, 0xfde047, 22, 6.4);
      });
      flashEnemy(1 - p, 0xfef08a);
    } else if (t < 0.95) {
      const p = (t - 0.65) / 0.3;
      hero.root.position.x = enemyHomeX + 1.35;
      hero.root.rotation.y = -Math.PI * 0.44;
      vfx.slashArcB.visible = true;
      vfx.slashArcB.position.set(enemyHomeX, 1.25, 0.25);
      vfx.slashArcB.rotation.set(-0.2, 0, -Math.PI * 0.25);
      vfx.slashArcB.scale.setScalar(1.45);
      (vfx.slashArcB.material as THREE.MeshBasicMaterial).color.setHex(0x34d399);
      (vfx.slashArcB.material as THREE.MeshBasicMaterial).opacity = Math.sin(p * Math.PI);
      triggerOnce(1, () => {
        setShake(0.36);
        _v1.set(enemyHomeX, 1.25, 0);
        spawnBurst(_v1, 0x34d399, 24, 6.8);
      });
      flashEnemy(1 - p, 0x6ee7b7);
    } else if (t < 1.36) {
      const p = (t - 0.95) / 0.41;
      hero.root.position.x = enemyHomeX - 1.1;
      hero.root.rotation.y = Math.PI * 0.44;
      vfx.slashArcA.visible = true;
      vfx.slashArcB.visible = true;
      vfx.slashArcA.scale.setScalar(1.65 + p * 0.5);
      vfx.slashArcB.scale.setScalar(1.65 + p * 0.5);
      (vfx.slashArcA.material as THREE.MeshBasicMaterial).opacity = 1 - p;
      (vfx.slashArcB.material as THREE.MeshBasicMaterial).opacity = 1 - p;
      triggerOnce(2, () => {
        setShake(0.58);
        _v1.set(enemyHomeX, 1.2, 0);
        spawnBurst(_v1, 0xfde047, 46, 8.2);
        spawnBurst(_v1, 0xffffff, 22, 6.0);
        spawnShockwave(_v1, 0xfbbf24, 5.2, true);
        _v2.set(enemyHomeX, 0.14, 0);
        spawnShockwave(_v2, 0x34d399, 5.0);
      });
      enemy.root.position.x = enemyHomeX + Math.sin(p * Math.PI) * 1.4;
      enemy.bodyPivot.rotation.z = -Math.sin(p * Math.PI) * 0.55;
      flashEnemy(1 - p, 0xffffff);
    } else if (t < 1.75) {
      vfx.slashArcA.visible = false;
      vfx.slashArcB.visible = false;
      const p = (t - 1.36) / 0.39;
      hero.root.position.x = THREE.MathUtils.lerp(enemyHomeX - 1.1, heroHomeX, p);
      vfx.vedicMandala.scale.setScalar(THREE.MathUtils.lerp(1.5, 0.01, p));
      flashEnemy(0, 0xffffff);
    } else {
      hero.root.rotation.y = Math.PI * 0.44;
      vfx.vedicMandala.visible = false;
      return true;
    }
    return false;
  }

  // Algebrist & Vedic Sage: Celestial Levitation + Colossal Mandala Beam (Algebrist adds spinning sky cage, Vedic Sage doubles solar scale!)
  const isSage = classId === 'vedic_sage';
  vfx.vedicMandala.position.set(heroHomeX, hero.bodyPivot.position.y + 1.35, -0.35);

  if (t < 0.58) {
    const p = t / 0.58;
    camGoal.set(-0.6, 2.3, isSage ? 6.6 : 6.9);
    camTarget.set(-0.35, 1.32, 0);
    hero.bodyPivot.position.y = p * (isSage ? 0.72 : 0.58);
    hero.rightArm.rotation.x = -2.4 * p;
    hero.leftArm.rotation.x = -1.95 * p;
    vfx.vedicMandala.scale.setScalar(0.2 + p * (isSage ? 1.45 : 1.18));
    if (!isSage) {
      vfx.cageGroup.visible = true;
      vfx.cageGroup.position.set(heroHomeX, hero.bodyPivot.position.y + 1.3, 0);
      vfx.cageGroup.rotation.y += dt * 5;
      vfx.cageGroup.scale.setScalar(0.85 + p * 0.45);
    }
    if (Math.random() < 0.65) {
      _v1.set(heroHomeX, 1.25, 0);
      spawnBurst(_v1, isSage ? 0xfde047 : 0x60a5fa, 1, 2.6, -2.5);
    }
  } else if (t < 1.3) {
    const p = (t - 0.58) / 0.72;
    camGoal.set(0.35, 2.55, 7.8);
    vfx.beamMesh.visible = true;
    vfx.beamMesh.position.set(0.35, 1.35, 0);
    const girth = (isSage ? 1.9 : 1.55) + Math.sin(p * Math.PI) * 1.45;
    vfx.beamMesh.scale.set(girth, 1.05, girth);
    const bm = vfx.beamMesh.material as THREE.MeshBasicMaterial;
    bm.color.setHex(isSage ? 0xfde047 : 0x93c5fd);
    bm.opacity = Math.sin(p * Math.PI);
    if (isSage) {
      vfx.skyBeamMesh.visible = true;
      vfx.skyBeamMesh.position.set(enemyHomeX, 2.2, 0);
      vfx.skyBeamMesh.scale.set(1.25 + Math.sin(p * Math.PI) * 0.9, 1, 1.25 + Math.sin(p * Math.PI) * 0.9);
      const sm = vfx.skyBeamMesh.material as THREE.MeshBasicMaterial;
      sm.color.setHex(0xfbbf24);
      sm.opacity = Math.sin(p * Math.PI) * 0.8;
    }
    triggerOnce(0, () => {
      setShake(isSage ? 0.62 : 0.52);
      _v1.set(enemyHomeX, 1.25, 0);
      spawnBurst(_v1, isSage ? 0xfde047 : 0x60a5fa, 50, 7.8);
      spawnBurst(_v1, 0xffffff, 22, 5.5);
      _v2.set(enemyHomeX, 0.14, 0);
      spawnShockwave(_v2, isSage ? 0xfbbf24 : 0x60a5fa, 5.5);
      spawnShockwave(_v1, isSage ? 0xfef08a : 0xa5f3fc, 4.4, true);
    });
    enemy.root.position.x = enemyHomeX + Math.sin(p * Math.PI) * 1.38;
    enemy.bodyPivot.rotation.z = -Math.sin(p * Math.PI) * 0.56;
    flashEnemy(Math.sin(p * Math.PI), isSage ? 0xfef08a : 0xbfdbfe);
  } else if (t < 1.78) {
    vfx.beamMesh.visible = false;
    vfx.skyBeamMesh.visible = false;
    vfx.cageGroup.visible = false;
    const p = (t - 1.3) / 0.48;
    vfx.vedicMandala.scale.setScalar(THREE.MathUtils.lerp(isSage ? 1.65 : 1.38, 0.01, p));
    hero.bodyPivot.position.y = THREE.MathUtils.lerp(isSage ? 0.72 : 0.58, 0.16, p);
    flashEnemy(0, 0xfef08a);
  } else {
    vfx.beamMesh.visible = false;
    vfx.skyBeamMesh.visible = false;
    vfx.cageGroup.visible = false;
    vfx.vedicMandala.visible = false;
    return true;
  }
  return false;
}
