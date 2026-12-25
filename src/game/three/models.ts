import * as THREE from 'three';
import type { CharacterClassId, CharacterGender, MonsterArchetype } from '../types';
import { createCompassShieldTexture, createContactShadowTexture } from './stage';

export interface HeroRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  cape?: THREE.Object3D;
  orbital?: THREE.Object3D;
  auraRing: THREE.Mesh;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  baseEmissives: number[];
}

export interface MonsterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  core?: THREE.Object3D;
  leftAppendage?: THREE.Object3D;
  rightAppendage?: THREE.Object3D;
  orbitRing?: THREE.Object3D;
  hoverBaseY: number;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  baseEmissives: number[];
}

function stdMat(
  color: number,
  roughness: number,
  metalness = 0.05,
  emissive = 0x000000,
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });
}

function addShadowDisc(parent: THREE.Group, radius = 0.68, opacity = 0.52) {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  const mat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(geo, mat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.015;
  parent.add(disc);
}

function collectFlashMats(root: THREE.Object3D): {
  mats: THREE.MeshStandardMaterial[];
  emissives: number[];
} {
  const mats: THREE.MeshStandardMaterial[] = [];
  const emissives: number[] = [];
  const seen = new Set<THREE.Material>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.material instanceof THREE.MeshStandardMaterial) {
      if (!seen.has(mesh.material)) {
        seen.add(mesh.material);
        mats.push(mesh.material);
        emissives.push(mesh.material.emissiveIntensity);
      }
    }
  });
  return { mats, emissives };
}

/**
 * Builds an articulated, composite 3D hero character (12–18+ parts)
 * differentiated cleanly by class AND gender (male vs female proportions, hair, armor/robe silhouette).
 */
export function buildHero3D(
  classId: CharacterClassId,
  gender: CharacterGender,
  maxAnisotropy = 4
): HeroRig {
  const isFemale = gender === 'female';
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  addShadowDisc(root, 0.72, 0.55);

  // Palette per class
  const primaryHex =
    classId === 'geometer'
      ? 0x2c3b57
      : classId === 'algebrist'
        ? 0x1d4088
        : classId === 'calculist'
          ? 0x16654e
          : 0x6b1d36;
  const trimHex = 0xd4a24c;
  const clothHex =
    classId === 'vedic_sage' ? 0xf3ead8 : classId === 'calculist' ? 0x222633 : 0x1e2436;
  const glowHex =
    classId === 'geometer'
      ? 0xf5c86b
      : classId === 'algebrist'
        ? 0x60a5fa
        : classId === 'calculist'
          ? 0x34d399
          : 0xfbbf24;

  const skinColor =
    classId === 'vedic_sage'
      ? isFemale
        ? 0xc8956c
        : 0xba845a
      : classId === 'geometer'
        ? isFemale
          ? 0xa4714c
          : 0xd9ac87
        : isFemale
          ? 0xe2b896
          : 0xd8ab86;

  const hairColor =
    classId === 'algebrist'
      ? isFemale
        ? 0x5f6470
        : 0xb7bdc7
      : classId === 'vedic_sage'
        ? isFemale
          ? 0x261a1b
          : 0xc2c6cf
        : 0x2d221c;

  const armorMat = stdMat(primaryHex, classId === 'geometer' ? 0.34 : 0.78, classId === 'geometer' ? 0.68 : 0.08);
  const brassMat = stdMat(trimHex, 0.22, 0.88);
  const clothMat = stdMat(clothHex, 0.86, 0.04);
  const skinMat = stdMat(skinColor, 0.64, 0.02);
  const hairMat = stdMat(hairColor, 0.72, 0.05);
  const bootMat = stdMat(0x28211b, 0.75, 0.12);
  const glowMat = stdMat(glowHex, 0.2, 0.3, glowHex, 0.9);

  // Subtle floor aura ring (ignites during Vedic ready state)
  const auraGeo = new THREE.RingGeometry(0.62, 0.78, 36);
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(auraGeo, auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.03;
  root.add(auraRing);

  // Legs (articulated at hips)
  const shoulderWidth = isFemale ? 0.25 : 0.3;
  const hipSpacing = isFemale ? 0.12 : 0.135;

  const makeLeg = (xOffset: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xOffset, 0.72, 0);
    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.095 : 0.105, isFemale ? 0.08 : 0.09, 0.56, 12),
      clothMat
    );
    thigh.position.y = -0.28;
    thigh.castShadow = true;
    leg.add(thigh);

    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.098, 0.26, 12), bootMat);
    boot.position.y = -0.56;
    boot.castShadow = true;
    leg.add(boot);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.26), bootMat);
    foot.position.set(0, -0.67, 0.05);
    foot.castShadow = true;
    leg.add(foot);
    return leg;
  };

  const leftLeg = makeLeg(-hipSpacing);
  const rightLeg = makeLeg(hipSpacing);
  bodyPivot.add(leftLeg, rightLeg);

  // Robe / Skirt lower silhouette for Algebrist, Vedic Sage, or Female tunic
  if (classId === 'algebrist' || classId === 'vedic_sage') {
    const skirtPts = [
      new THREE.Vector2(isFemale ? 0.42 : 0.38, 0),
      new THREE.Vector2(isFemale ? 0.32 : 0.31, 0.36),
      new THREE.Vector2(isFemale ? 0.19 : 0.23, 0.72),
    ];
    const robeSkirt = new THREE.Mesh(new THREE.LatheGeometry(skirtPts, 20), armorMat);
    robeSkirt.position.y = 0.08;
    robeSkirt.castShadow = true;
    robeSkirt.receiveShadow = true;
    bodyPivot.add(robeSkirt);

    const hemTrim = new THREE.Mesh(
      new THREE.TorusGeometry(isFemale ? 0.41 : 0.37, 0.024, 8, 28),
      brassMat
    );
    hemTrim.rotation.x = Math.PI / 2;
    hemTrim.position.y = 0.1;
    bodyPivot.add(hemTrim);
  } else if (isFemale) {
    const tunicPts = [
      new THREE.Vector2(0.32, 0),
      new THREE.Vector2(0.24, 0.18),
      new THREE.Vector2(0.19, 0.34),
    ];
    const tunic = new THREE.Mesh(new THREE.LatheGeometry(tunicPts, 16), armorMat);
    tunic.position.y = 0.46;
    tunic.castShadow = true;
    bodyPivot.add(tunic);
  }

  // Torso (male broader chest, female tapered waist)
  const torsoTopR = isFemale ? 0.22 : 0.27;
  const torsoBotR = isFemale ? 0.17 : 0.22;
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(torsoTopR, torsoBotR, 0.56, 16),
    armorMat
  );
  torso.scale.set(1.18, 1, 0.76);
  torso.position.y = 1.02;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Brass waist belt & buckle
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(torsoBotR + 0.025, torsoBotR + 0.025, 0.085, 16),
    bootMat
  );
  belt.scale.set(1.2, 1, 0.82);
  belt.position.y = 0.76;
  bodyPivot.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.06), brassMat);
  buckle.position.set(0, 0.76, 0.18);
  bodyPivot.add(buckle);

  // Chest geometric emblem
  const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), brassMat);
  emblem.scale.set(1, 1.25, 0.45);
  emblem.position.set(0, 1.08, isFemale ? 0.19 : 0.21);
  bodyPivot.add(emblem);

  // Collar / neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.14, 10), skinMat);
  neck.position.y = 1.32;
  bodyPivot.add(neck);

  // Head Group
  const head = new THREE.Group();
  head.position.set(0, 1.54, 0);
  bodyPivot.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 16), skinMat);
  cranium.scale.set(0.95, 1.04, 0.94);
  cranium.castShadow = true;
  head.add(cranium);

  // Expressive eyes facing +Z
  const eyeMat = stdMat(0x161822, 0.25, 0.1);
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), eyeMat);
  eyeL.position.set(-0.075, 0.015, 0.185);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.075;
  head.add(eyeL, eyeR);

  // Subtle eyebrow accents
  const browGeo = new THREE.BoxGeometry(0.065, 0.018, 0.02);
  const browL = new THREE.Mesh(browGeo, hairMat);
  browL.position.set(-0.075, 0.065, 0.188);
  const browR = browL.clone();
  browR.position.x = 0.075;
  head.add(browL, browR);

  // Hair / Headgear differentiated clearly by Gender & Class
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.226, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairCap.position.y = 0.018;
  hairCap.rotation.x = -0.2;
  head.add(hairCap);

  if (isFemale) {
    // Graceful braid / ponytail or flowing hair behind head
    const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.035, 0.42, 10), hairMat);
    braid.position.set(0, -0.14, -0.18);
    braid.rotation.x = 0.25;
    head.add(braid);

    // Side framing locks
    const lockGeo = new THREE.CylinderGeometry(0.038, 0.025, 0.28, 8);
    const lockL = new THREE.Mesh(lockGeo, hairMat);
    lockL.position.set(-0.18, -0.06, 0.04);
    const lockR = lockL.clone();
    lockR.position.x = 0.18;
    head.add(lockL, lockR);

    // Delicate brass circlet / tiara
    const circlet = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.014, 8, 24), brassMat);
    circlet.rotation.x = Math.PI / 2 - 0.18;
    circlet.position.y = 0.095;
    head.add(circlet);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), glowMat);
    gem.position.set(0, 0.125, 0.215);
    head.add(gem);
  } else {
    // Male hair crest or beard depending on class
    if (classId === 'algebrist' || classId === 'vedic_sage' || classId === 'geometer') {
      const beard = new THREE.Mesh(
        new THREE.ConeGeometry(classId === 'vedic_sage' ? 0.14 : 0.11, classId === 'vedic_sage' ? 0.28 : 0.14, 10),
        hairMat
      );
      beard.rotation.x = Math.PI;
      beard.position.set(0, classId === 'vedic_sage' ? -0.19 : -0.13, 0.12);
      head.add(beard);
    }
    if (classId === 'vedic_sage') {
      const topBun = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), hairMat);
      topBun.position.set(0, 0.24, -0.05);
      head.add(topBun);
    }
  }

  // Hood for Calculist
  if (classId === 'calculist') {
    const hood = new THREE.Mesh(
      new THREE.ConeGeometry(0.29, 0.44, 12, 1, false),
      armorMat
    );
    hood.position.set(0, 0.13, -0.07);
    hood.rotation.x = -0.35;
    head.add(hood);
  }

  // Shoulders / Pauldrons
  const pauldronSize = classId === 'geometer' ? (isFemale ? 0.14 : 0.175) : isFemale ? 0.11 : 0.13;
  const pauldronGeo = new THREE.SphereGeometry(pauldronSize, 12, 10);
  const pMat = classId === 'geometer' ? brassMat : armorMat;

  const makeArm = (isRight: boolean): THREE.Group => {
    const side = isRight ? 1 : -1;
    const arm = new THREE.Group();
    arm.position.set(side * (shoulderWidth + 0.06), 1.24, 0);

    const pauldron = new THREE.Mesh(pauldronGeo, pMat);
    pauldron.scale.set(1.1, 0.82, 1.05);
    pauldron.castShadow = true;
    arm.add(pauldron);

    const upper = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.068 : 0.08, isFemale ? 0.06 : 0.07, 0.46, 10),
      clothMat
    );
    upper.position.y = -0.24;
    upper.castShadow = true;
    arm.add(upper);

    const bracer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.074, 0.066, 0.2, 10),
      classId === 'geometer' ? brassMat : bootMat
    );
    bracer.position.y = -0.44;
    arm.add(bracer);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), skinMat);
    hand.position.y = -0.56;
    arm.add(hand);

    return arm;
  };

  const leftArm = makeArm(false);
  const rightArm = makeArm(true);
  bodyPivot.add(leftArm, rightArm);

  // Flowing Cape for Geometer & Calculist
  let cape: THREE.Object3D | undefined;
  if (classId === 'geometer' || classId === 'calculist') {
    const capeGeo = new THREE.BoxGeometry(isFemale ? 0.46 : 0.54, 0.88, 0.045);
    const capeMesh = new THREE.Mesh(capeGeo, classId === 'geometer' ? armorMat : stdMat(0x134e4a, 0.86, 0.05));
    capeMesh.position.set(0, 0.82, -0.22);
    capeMesh.rotation.x = 0.14;
    capeMesh.castShadow = true;
    bodyPivot.add(capeMesh);
    cape = capeMesh;
  }

  // Signature Weapons & Offhands!
  let orbital: THREE.Object3D | undefined;

  if (classId === 'geometer') {
    // Round engraved brass Compass Shield on Left Arm
    const shieldGroup = new THREE.Group();
    shieldGroup.position.set(-0.11, -0.34, 0.22);
    shieldGroup.rotation.y = -0.45;
    const shieldRim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.055, 28), brassMat);
    shieldRim.rotation.x = Math.PI / 2;
    const shieldFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.33, 28),
      new THREE.MeshStandardMaterial({
        map: createCompassShieldTexture(maxAnisotropy),
        roughness: 0.28,
        metalness: 0.72,
      })
    );
    shieldFace.position.z = 0.03;
    shieldGroup.add(shieldRim, shieldFace);
    leftArm.add(shieldGroup);

    // Engraved Geometric Sword on Right Arm
    const sword = new THREE.Group();
    sword.position.set(0, -0.54, 0.12);
    sword.rotation.x = Math.PI * 0.42;
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 8), bootMat);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.06), brassMat);
    guard.position.y = 0.12;
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, 0.88, 0.022),
      stdMat(0xe2e8f0, 0.18, 0.92)
    );
    blade.position.y = 0.56;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.16, 4), stdMat(0xe2e8f0, 0.18, 0.92));
    tip.position.y = 1.08;
    tip.rotation.y = Math.PI / 4;
    sword.add(hilt, guard, blade, tip);
    rightArm.add(sword);
  } else if (classId === 'algebrist') {
    // Astrolabe Staff with spinning brass rings & glowing core
    const staff = new THREE.Group();
    staff.position.set(0.02, -0.52, 0.16);
    staff.rotation.x = 0.24;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 1.55, 10), brassMat);
    shaft.position.y = 0.35;
    staff.add(shaft);

    const headOrb = new THREE.Group();
    headOrb.position.y = 1.24;
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 8, 24), brassMat);
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.016, 8, 24), brassMat);
    r2.rotation.y = Math.PI / 2;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), glowMat);
    headOrb.add(r1, r2, core);
    staff.add(headOrb);
    rightArm.add(staff);
    orbital = headOrb;
  } else if (classId === 'calculist') {
    // Twin gleaming brass stylus-daggers
    const buildDagger = (rotZ: number) => {
      const dg = new THREE.Group();
      dg.position.set(0, -0.55, 0.14);
      dg.rotation.x = Math.PI * 0.45;
      dg.rotation.z = rotZ;
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 8), bootMat);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.04), brassMat);
      guard.position.y = 0.09;
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.56, 4), stdMat(0xf5d07a, 0.2, 0.9));
      blade.position.y = 0.38;
      dg.add(hilt, guard, blade);
      return dg;
    };
    rightArm.add(buildDagger(0));
    leftArm.add(buildDagger(0.1));
  } else {
    // Vedic Sage hovering Sacred Geometry Mandala above right palm
    const mandala = new THREE.Group();
    mandala.position.set(0.08, -0.35, 0.42);
    const outer = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.016, 8, 32), glowMat);
    const tri1 = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.014, 6, 3), brassMat);
    const tri2 = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.014, 6, 3), brassMat);
    tri2.rotation.z = Math.PI;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), glowMat);
    mandala.add(outer, tri1, tri2, gem);
    rightArm.add(mandala);
    orbital = mandala;

    // Slight serene arm raise
    rightArm.rotation.x = -0.85;
    leftArm.rotation.x = -0.45;
  }

  const { mats, emissives } = collectFlashMats(bodyPivot);

  return {
    root,
    bodyPivot,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    cape,
    orbital,
    auraRing,
    hitFlashMaterials: mats,
    baseEmissives: emissives,
  };
}

/**
 * Builds composite 3D math monsters (all 12 archetypes!) with animated parts & math symbol cores.
 */
export function buildMonster3D(archetype: MonsterArchetype): MonsterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);
  addShadowDisc(root, 0.85, 0.52);

  let core: THREE.Object3D | undefined;
  let leftAppendage: THREE.Object3D | undefined;
  let rightAppendage: THREE.Object3D | undefined;
  let orbitRing: THREE.Object3D | undefined;
  let hoverBaseY = 0;

  const whiteEye = stdMat(0xfef3c7, 0.2, 0.1, 0xfde68a, 0.9);
  const darkEye = stdMat(0x0f172a, 0.25, 0.1);
  const goldMat = stdMat(0xd4a24c, 0.24, 0.88);

  const addPlus = (parent: THREE.Object3D, z: number, color: number, s = 1) => {
    const mat = stdMat(color, 0.2, 0.4, color, 0.75);
    const g = new THREE.Group();
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.32 * s, 0.09 * s, 0.08 * s), mat);
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.09 * s, 0.32 * s, 0.08 * s), mat);
    g.add(h, v);
    g.position.set(0, 0, z);
    parent.add(g);
    return g;
  };

  const addMinus = (parent: THREE.Object3D, z: number, color: number, s = 1) => {
    const mat = stdMat(color, 0.2, 0.4, color, 0.75);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.38 * s, 0.095 * s, 0.09 * s), mat);
    bar.position.set(0, 0, z);
    parent.add(bar);
    return bar;
  };

  const addTimes = (parent: THREE.Object3D, z: number, color: number, s = 1) => {
    const mat = stdMat(color, 0.2, 0.4, color, 0.75);
    const g = new THREE.Group();
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.36 * s, 0.085 * s, 0.08 * s), mat);
    a.rotation.z = Math.PI / 4;
    const b = a.clone();
    b.rotation.z = -Math.PI / 4;
    g.add(a, b);
    g.position.set(0, 0, z);
    parent.add(g);
    return g;
  };

  const addDivide = (parent: THREE.Object3D, z: number, color: number, s = 1) => {
    const mat = stdMat(color, 0.2, 0.4, color, 0.8);
    const g = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.38 * s, 0.08 * s, 0.08 * s), mat);
    const d1 = new THREE.Mesh(new THREE.SphereGeometry(0.065 * s, 10, 10), mat);
    d1.position.y = 0.14 * s;
    const d2 = d1.clone();
    d2.position.y = -0.14 * s;
    g.add(bar, d1, d2);
    g.position.set(0, 0, z);
    parent.add(g);
    return g;
  };

  switch (archetype) {
    case 'add_slime': {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.68, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.65),
        stdMat(0x10b981, 0.18, 0.08, 0x059669, 0.15)
      );
      dome.scale.set(1.08, 1.05, 1.08);
      dome.position.y = 0.3;
      dome.castShadow = true;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.74, 0.32, 20), stdMat(0x059669, 0.22, 0.05));
      base.position.y = 0.16;
      const eL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), darkEye);
      eL.position.set(-0.22, 0.56, 0.6);
      const eR = eL.clone();
      eR.position.x = 0.22;
      bodyPivot.add(dome, base, eL, eR);
      const sym = addPlus(bodyPivot, 0.72, 0xfef08a, 0.9);
      sym.position.y = 0.34;
      core = sym;
      break;
    }

    case 'sum_sprite': {
      hoverBaseY = 0.72;
      const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), stdMat(0xf59e0b, 0.2, 0.5, 0xd97706, 0.35));
      body.scale.set(0.85, 1.25, 0.85);
      body.position.y = 0.55;
      body.castShadow = true;
      const wL = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.78, 4), stdMat(0xfde68a, 0.3, 0.35, 0xf59e0b, 0.2));
      wL.rotation.z = Math.PI * 0.42;
      wL.position.set(-0.56, 0.68, -0.05);
      const wR = wL.clone();
      wR.rotation.z = -Math.PI * 0.42;
      wR.position.x = 0.56;
      const eL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), darkEye);
      eL.position.set(-0.14, 0.62, 0.35);
      const eR = eL.clone();
      eR.position.x = 0.14;
      bodyPivot.add(body, wL, wR, eL, eR);
      leftAppendage = wL;
      rightAppendage = wR;
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.025, 8, 28), goldMat);
      halo.position.y = 0.55;
      bodyPivot.add(halo);
      orbitRing = halo;
      const sym = addPlus(bodyPivot, 0.4, 0xffffff, 0.7);
      sym.position.y = 0.42;
      break;
    }

    case 'plus_golem': {
      const stoneMat = stdMat(0x78716c, 0.88, 0.12);
      const torso = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.15, 0.78), stoneMat);
      torso.position.y = 1.05;
      torso.castShadow = true;
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.52, 0.42), stoneMat);
      legL.position.set(-0.34, 0.26, 0);
      const legR = legL.clone();
      legR.position.x = 0.34;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.54), stdMat(0x57534e, 0.85, 0.15));
      head.position.y = 1.78;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.06), whiteEye);
      visor.position.set(0, 1.78, 0.27);
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.92, 0.42), stoneMat);
      armL.position.set(-0.82, 0.96, 0.08);
      armL.castShadow = true;
      const armR = armL.clone();
      armR.position.x = 0.82;
      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.34, 4), goldMat);
      crown.position.y = 2.12;
      bodyPivot.add(torso, legL, legR, head, visor, armL, armR, crown);
      leftAppendage = armL;
      rightAppendage = armR;
      const sym = addPlus(bodyPivot, 0.42, 0xfbbf24, 1.35);
      sym.position.y = 1.06;
      core = sym;
      break;
    }

    case 'minus_imp': {
      hoverBaseY = 0.35;
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.56, 18, 16), stdMat(0xea580c, 0.42, 0.1));
      body.position.y = 0.72;
      body.castShadow = true;
      const hL = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.46, 6), stdMat(0x7c2d12, 0.55, 0.2));
      hL.position.set(-0.34, 1.24, -0.05);
      hL.rotation.z = 0.42;
      const hR = hL.clone();
      hR.position.x = 0.34;
      hR.rotation.z = -0.42;
      const eL = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), whiteEye);
      eL.position.set(-0.18, 0.82, 0.48);
      const eR = eL.clone();
      eR.position.x = 0.18;
      bodyPivot.add(body, hL, hR, eL, eR);
      const bar = addMinus(bodyPivot, 0.58, 0xfef3c7, 1.1);
      bar.position.y = 0.56;
      core = bar;
      break;
    }

    case 'remainder_wolf': {
      const furMat = stdMat(0x9a3412, 0.86, 0.05);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 1.15), furMat);
      body.position.y = 0.68;
      body.castShadow = true;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.46, 0.64), stdMat(0xc2410c, 0.8, 0.05));
      head.position.set(0, 0.96, 0.52);
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.38), furMat);
      snout.position.set(0, 0.86, 0.92);
      const earL = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 4), furMat);
      earL.position.set(-0.2, 1.32, 0.42);
      const earR = earL.clone();
      earR.position.x = 0.2;
      const eL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), whiteEye);
      eL.position.set(-0.16, 1.04, 0.84);
      const eR = eL.clone();
      eR.position.x = 0.16;
      [
        [-0.26, -0.35],
        [0.26, -0.35],
        [-0.26, 0.35],
        [0.26, 0.35],
      ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.46, 8), furMat);
        leg.position.set(lx, 0.23, lz);
        bodyPivot.add(leg);
      });
      bodyPivot.add(body, head, snout, earL, earR, eL, eR);
      const bar = addMinus(bodyPivot, 1.13, 0xfdba74, 0.85);
      bar.position.y = 0.72;
      core = bar;
      break;
    }

    case 'deficit_sentinel': {
      hoverBaseY = 0.3;
      const torso = new THREE.Mesh(
        new THREE.CylinderGeometry(0.76, 0.52, 1.55, 5),
        stdMat(0x881337, 0.38, 0.55)
      );
      torso.position.y = 1.08;
      torso.castShadow = true;
      const crest = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.045, 8, 24), goldMat);
      crest.position.y = 1.18;
      const shL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.92, 0.56), goldMat);
      shL.position.set(-0.92, 1.12, 0.12);
      const shR = shL.clone();
      shR.position.x = 0.92;
      const eL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), whiteEye);
      eL.position.set(-0.22, 1.48, 0.62);
      const eR = eL.clone();
      eR.position.x = 0.22;
      bodyPivot.add(torso, crest, shL, shR, eL, eR);
      orbitRing = crest;
      leftAppendage = shL;
      rightAppendage = shR;
      const bar = addMinus(bodyPivot, 0.7, 0xfde68a, 1.4);
      bar.position.y = 1.05;
      core = bar;
      break;
    }

    case 'factor_knight': {
      const armor = stdMat(0x1e3a8a, 0.3, 0.72);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.42, 1.25, 8), armor);
      body.position.y = 0.92;
      body.castShadow = true;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.46, 0.5), armor);
      head.position.y = 1.72;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.08), stdMat(0x60a5fa, 0.2, 0.4, 0x60a5fa, 0.9));
      visor.position.set(0, 1.74, 0.24);
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.78, 0.36), stdMat(0x3b82f6, 0.35, 0.6));
      pL.position.set(-0.68, 1.12, 0);
      const pR = pL.clone();
      pR.position.x = 0.68;
      bodyPivot.add(body, head, visor, pL, pR);
      leftAppendage = pL;
      rightAppendage = pR;
      const sym = addTimes(bodyPivot, 0.52, 0xfde68a, 1.15);
      sym.position.y = 0.96;
      core = sym;
      break;
    }

    case 'array_drake': {
      hoverBaseY = 0.55;
      const scaleMat = stdMat(0x047857, 0.4, 0.35);
      const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 1), scaleMat);
      body.scale.set(0.9, 1.28, 0.9);
      body.position.y = 0.9;
      body.castShadow = true;
      const wL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.08), stdMat(0x10b981, 0.55, 0.2));
      wL.position.set(-0.88, 1.12, -0.1);
      wL.rotation.z = 0.3;
      const wR = wL.clone();
      wR.position.x = 0.88;
      wR.rotation.z = -0.3;
      const eL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), whiteEye);
      eL.position.set(-0.2, 1.18, 0.46);
      const eR = eL.clone();
      eR.position.x = 0.2;
      bodyPivot.add(body, wL, wR, eL, eR);
      leftAppendage = wL;
      rightAppendage = wR;
      const sym = addTimes(bodyPivot, 0.54, 0xfef08a, 1.1);
      sym.position.y = 0.88;
      core = sym;
      break;
    }

    case 'product_warden': {
      hoverBaseY = 0.25;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 1.48, 6), stdMat(0x1e293b, 0.28, 0.78));
      body.position.y = 1.08;
      body.castShadow = true;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.06, 8, 24), goldMat);
      ring.position.y = 1.12;
      const eL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), whiteEye);
      eL.position.set(-0.24, 1.42, 0.74);
      const eR = eL.clone();
      eR.position.x = 0.24;
      bodyPivot.add(body, ring, eL, eR);
      orbitRing = ring;
      const sym = addTimes(bodyPivot, 0.82, 0xfbbf24, 1.5);
      sym.position.y = 1.02;
      core = sym;
      break;
    }

    case 'quotient_wraith': {
      hoverBaseY = 0.65;
      const robe = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.65, 16), stdMat(0x312e81, 0.65, 0.25, 0x4c1d95, 0.2));
      robe.position.y = 0.85;
      robe.castShadow = true;
      const eL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), stdMat(0xe9d5ff, 0.2, 0.1, 0xc084fc, 1));
      eL.position.set(-0.18, 1.15, 0.34);
      const eR = eL.clone();
      eR.position.x = 0.18;
      bodyPivot.add(robe, eL, eR);
      const sym = addDivide(bodyPivot, 0.56, 0xfde68a, 1.15);
      sym.position.y = 0.72;
      core = sym;
      break;
    }

    case 'fraction_titan': {
      hoverBaseY = 0.35;
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.54, 0.72), stdMat(0x0284c7, 0.3, 0.62));
      top.position.y = 1.52;
      top.castShadow = true;
      const bot = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.58, 0.66), stdMat(0x1e293b, 0.34, 0.72));
      bot.position.y = 0.56;
      bot.castShadow = true;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.1, 0.26), goldMat);
      bar.position.y = 1.04;
      const eL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), whiteEye);
      eL.position.set(-0.26, 1.56, 0.38);
      const eR = eL.clone();
      eR.position.x = 0.26;
      bodyPivot.add(top, bot, bar, eL, eR);
      core = bar;
      break;
    }

    case 'prime_archon':
    default: {
      hoverBaseY = 0.55;
      const poly = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.78, 0),
        stdMat(0x4c1d95, 0.22, 0.72, 0x6d28d9, 0.35)
      );
      poly.position.y = 1.12;
      poly.castShadow = true;
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.045, 10, 32), goldMat);
      ring1.position.y = 1.12;
      ring1.rotation.x = 0.4;
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.032, 8, 28), stdMat(0xc4b5fd, 0.2, 0.5, 0xa78bfa, 0.6));
      ring2.position.y = 1.12;
      ring2.rotation.y = Math.PI / 2;
      const eL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), whiteEye);
      eL.position.set(-0.24, 1.24, 0.68);
      const eR = eL.clone();
      eR.position.x = 0.24;
      bodyPivot.add(poly, ring1, ring2, eL, eR);
      orbitRing = ring1;
      leftAppendage = ring2;
      const sym = addDivide(bodyPivot, 0.84, 0xfbbf24, 1.35);
      sym.position.y = 1.0;
      core = sym;
      break;
    }
  }

  const { mats, emissives } = collectFlashMats(bodyPivot);

  return {
    root,
    bodyPivot,
    core,
    leftAppendage,
    rightAppendage,
    orbitRing,
    hoverBaseY,
    hitFlashMaterials: mats,
    baseEmissives: emissives,
  };
}
