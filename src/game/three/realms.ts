import * as THREE from 'three';
import type { MapId } from '../types';
import { createArenaFloorTexture } from './stage';

export interface RealmBuildResult {
  tick: (elapsed: number, dt: number) => void;
  groundObject: THREE.Object3D; // Raycast target for click-to-walk on map
  bgHex: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  keyColor: number;
  keyIntensity: number;
  keyPos: [number, number, number];
  rimColor: number;
  rimIntensity: number;
}

function makeMeadowGrassTexture(maxAnisotropy: number, repeatX = 12, repeatY = 10): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#4B7B3C';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 240; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 10 + Math.random() * 28;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(130,185,82,0.22)' : i % 3 === 1 ? 'rgba(46,90,40,0.25)' : 'rgba(168,209,104,0.16)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 160; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      ctx.fillStyle = i % 4 === 0 ? '#FEF08A' : i % 4 === 1 ? '#FFFFFF' : i % 4 === 2 ? '#FBCFE8' : '#D9F99D';
      ctx.beginPath();
      ctx.arc(x, y, 1.5 + Math.random() * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

function makeCanyonSandTexture(maxAnisotropy: number, repeatX = 10, repeatY = 8): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#9D5234';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 8) {
      const wave = Math.sin(y * 0.08) * 0.5 + 0.5;
      ctx.fillStyle = wave > 0.5 ? 'rgba(218,136,86,0.2)' : 'rgba(84,35,20,0.22)';
      ctx.fillRect(0, y, size, 4 + Math.random() * 5);
    }
    ctx.strokeStyle = 'rgba(58,22,12,0.28)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 42; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 44, y + (Math.random() - 0.5) * 28);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

function makeCitadelLatticeTexture(maxAnisotropy: number, repeatX = 12, repeatY = 9): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cell = 64;
    for (let gx = 0; gx < 8; gx++) {
      for (let gy = 0; gy < 8; gy++) {
        ctx.fillStyle = (gx + gy) % 2 === 0 ? '#183C41' : '#112D32';
        ctx.fillRect(gx * cell, gy * cell, cell, cell);
        ctx.strokeStyle = 'rgba(212,162,76,0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(gx * cell + 2, gy * cell + 2, cell - 4, cell - 4);
        ctx.fillStyle = 'rgba(245,208,122,0.45)';
        ctx.beginPath();
        ctx.arc(gx * cell + 8, gy * cell + 8, 2.2, 0, Math.PI * 2);
        ctx.arc(gx * cell + cell - 8, gy * cell + cell - 8, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

function makeAbyssStoneTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    ctx.fillStyle = '#242B52';
    ctx.fillRect(0, 0, size, size);
    const rg = ctx.createRadialGradient(cx, cy, 20, cx, cy, 250);
    rg.addColorStop(0, 'rgba(139,92,246,0.22)');
    rg.addColorStop(1, 'rgba(14,18,38,0.45)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(234,199,117,0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 224, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 176, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(196,181,253,0.32)';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 60, cy + Math.sin(a) * 60);
      ctx.lineTo(cx + Math.cos(a) * 220, cy + Math.sin(a) * 220);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

function addStarfield(scene: THREE.Scene, count: number, radius: number, colorHex: number): THREE.Points {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = radius * (0.4 + Math.random() * 0.6);
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.85;
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = Math.abs(r * Math.cos(phi)) - 8;
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: colorHex,
    size: 0.28,
    transparent: true,
    opacity: 0.85,
  });
  const pts = new THREE.Points(geo, mat);
  scene.add(pts);
  return pts;
}

function buildFloatingIsland(
  x: number,
  z: number,
  radius: number,
  depth: number,
  topMat: THREE.Material,
  rockMat: THREE.Material,
  goldMat: THREE.Material,
  isSoftwareGl: boolean
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.96, 0.42, 32), topMat);
  top.position.y = -0.21;
  top.receiveShadow = true;
  g.add(top);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.98, 0.08, 8, 42), goldMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.02;
  g.add(rim);
  const under = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.94, depth, 10), rockMat);
  under.rotation.x = Math.PI;
  under.position.y = -0.42 - depth / 2;
  under.castShadow = !isSoftwareGl;
  g.add(under);
  return g;
}

function buildGear(radius: number, thickness: number, teeth: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, thickness, 24), mat);
  body.rotation.x = Math.PI / 2;
  g.add(body);
  const toothGeo = new THREE.BoxGeometry(radius * 0.24, radius * 0.28, thickness * 0.95);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const t = new THREE.Mesh(toothGeo, mat);
    t.position.set(Math.cos(a) * (radius + radius * 0.06), Math.sin(a) * (radius + radius * 0.06), 0);
    t.rotation.z = a;
    g.add(t);
  }
  const hub = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.45, radius * 0.1, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0x0f2529, roughness: 0.5, metalness: 0.5 })
  );
  hub.position.z = thickness * 0.48;
  g.add(hub);
  return g;
}

/**
 * Builds one of four expansive, MMORPG-scale handcrafted 3D realms (~76 x 56 playable units)
 * designed so many online players can explore comfortably without crowding.
 */
export function buildWorldRealm3D(
  mapId: MapId,
  scene: THREE.Scene,
  isSoftwareGl: boolean,
  maxAniso: number
): RealmBuildResult {
  const animators: Array<(elapsed: number, dt: number) => void> = [];

  // Huge unified raycast floor for click-to-walk across the entire realm
  const walkPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 140),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  walkPlane.rotation.x = -Math.PI / 2;
  walkPlane.position.y = 0;
  scene.add(walkPlane);

  if (mapId === 'addition_meadow') {
    const grassTex = makeMeadowGrassTexture(maxAniso, 14, 11);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(190, 150),
      new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92, metalness: 0.02 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Wide rolling horizon hills strictly outside the playable meadow (|x| > 40, |z| > 30)
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x3f6e33, roughness: 0.94 });
    const hillCount = 18;
    for (let i = 0; i < hillCount; i++) {
      const a = (i / hillCount) * Math.PI * 2;
      const distX = 58 + (i % 3) * 7;
      const distZ = 44 + (i % 3) * 6;
      const hr = 10 + (i % 3) * 2.5;
      const hh = 4.2 + (i % 3) * 1.9;
      const hill = new THREE.Mesh(
        new THREE.SphereGeometry(hr, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        hillMat
      );
      hill.scale.set(1.2, hh / hr, 0.9);
      hill.position.set(Math.cos(a) * distX, -0.15, Math.sin(a) * distZ);
      scene.add(hill);
    }

    // Winding crystal meadow brook framing the western edge cleanly outside monster clearings
    const brookMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.16,
      roughness: 0.12,
      metalness: 0.2,
    });
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-42, 0.02, -30),
      new THREE.Vector3(-37, 0.02, -14),
      new THREE.Vector3(-35, 0.02, 0),
      new THREE.Vector3(-38, 0.02, 14),
      new THREE.Vector3(-42, 0.02, 30),
    ]);
    const brook = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 2.0, 6, false), brookMat);
    brook.scale.set(1, 0.03, 1);
    brook.position.y = 0.01;
    scene.add(brook);

    // Radiating limestone stepping-stone roads reaching the far meadow hunting grounds
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0xdfd6c0,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const trailAngles = [0, 0.72, 1.57, 2.42, 3.14, 3.86, 4.71, 5.56];
    trailAngles.forEach((a) => {
      for (let step = 0; step < 12; step++) {
        const dist = 5.4 + step * 2.35;
        const wob = Math.sin(step * 0.9 + a) * 0.8;
        const st = new THREE.Mesh(
          new THREE.CylinderGeometry(0.95 - step * 0.025, 1.05, 0.04, 8),
          stoneMat
        );
        st.position.set(
          Math.cos(a) * dist + Math.sin(a) * wob,
          0.0,
          Math.sin(a) * dist * 0.74 + Math.cos(a) * wob
        );
        st.receiveShadow = true;
        scene.add(st);
      }
    });

    // Grand central Sundial Plaza inlaid with '+' (flush with ground so feet never clip)
    const plazaTex = createArenaFloorTexture('#E4DEC9', '#C9963B', '+', maxAniso);
    const plazaTopMat = new THREE.MeshStandardMaterial({
      map: plazaTex,
      roughness: 0.68,
      metalness: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(4.8, 5.1, 0.06, 48),
      [
        new THREE.MeshStandardMaterial({ color: 0xa79f89, roughness: 0.82 }),
        plazaTopMat,
        new THREE.MeshStandardMaterial({ color: 0x77705e, roughness: 0.9 }),
      ]
    );
    plaza.position.y = -0.01;
    plaza.receiveShadow = true;
    scene.add(plaza);

    const archMat = new THREE.MeshStandardMaterial({ color: 0xd5ccb4, roughness: 0.8 });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.3, 10, 28, Math.PI), archMat);
    arch.position.set(0, 0.25, -4.8);
    scene.add(arch);

    // Rich olive & cypress groves spread across the vast meadow
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4b32, roughness: 0.92 });
    const leafDark = new THREE.MeshStandardMaterial({ color: 0x2d6a36, roughness: 0.82 });
    const leafLight = new THREE.MeshStandardMaterial({ color: 0x5ca144, roughness: 0.78 });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });

    const treeSpots: Array<[number, number, boolean]> = [
      // Perimeter groves framing the meadow outside hunting clearings
      [-37, -23, true], [-24, -27, false], [-10, -28, true], [8, -27, true], [24, -26, false], [37, -21, true],
      [40, -4, false], [38, 12, true], [28, 26, false], [10, 28, true], [-10, 28, false], [-30, 25, true], [-39, 8, false],
      [-36, -12, true], [36, -11, true], [-34, 15, false], [34, 16, true],
    ];
    treeSpots.forEach(([tx, tz, cypress], i) => {
      const tg = new THREE.Group();
      tg.position.set(tx, 0, tz);
      tg.scale.setScalar(1.0 + (i % 4) * 0.22);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.4, 8), trunkMat);
      trunk.position.y = 0.7;
      trunk.castShadow = !isSoftwareGl;
      tg.add(trunk);
      if (cypress) {
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.85, 3.2, 10), leafDark);
        c1.position.y = 2.4;
        c1.castShadow = !isSoftwareGl;
        tg.add(c1);
      } else {
        const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), leafDark);
        b1.position.set(0, 2.0, 0);
        b1.castShadow = !isSoftwareGl;
        const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.78, 0), leafLight);
        b2.position.set(0.55, 2.35, 0.3);
        const b3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), leafLight);
        b3.position.set(-0.55, 2.1, -0.25);
        tg.add(b1, b2, b3);
      }
      scene.add(tg);
    });

    // Warm stone lantern bollards along the plaza & crossroads
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      const lx = Math.cos(a) * 5.6;
      const lz = Math.sin(a) * 5.6;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.85, 6), archMat);
      post.position.set(lx, 0.42, lz);
      const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), lanternMat);
      lamp.position.set(lx, 0.98, lz);
      scene.add(post, lamp);
    }

    const pollen = addStarfield(scene, 240, 44, 0xfef08a);
    animators.push((elapsed) => {
      pollen.position.y = Math.sin(elapsed * 0.6) * 0.45;
      pollen.rotation.y += 0.0004;
    });

    return {
      tick: (e, dt) => animators.forEach((f) => f(e, dt)),
      groundObject: walkPlane,
      bgHex: 0x9ec9b8,
      fogDensity: 0.0085,
      hemiSky: 0xe6f7ff,
      hemiGround: 0x3b5930,
      hemiIntensity: 1.05,
      keyColor: 0xfff1cc,
      keyIntensity: 2.15,
      keyPos: [16, 26, 18],
      rimColor: 0xd9f99d,
      rimIntensity: 0.55,
    };
  }

  if (mapId === 'subtraction_canyon') {
    const sandTex = makeCanyonSandTexture(maxAniso, 12, 10);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(190, 150),
      new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.94 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Sweeping dark gorge chasm cutting horizontally across the huge canyon
    const ravine = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 5.2),
      new THREE.MeshStandardMaterial({
        color: 0x260d07,
        roughness: 0.95,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    ravine.rotation.x = -Math.PI / 2;
    ravine.position.set(0, 0.015, 0);
    scene.add(ravine);

    // Five giant carved Minus-bar sandstone bridges spanning the gorge (flush top)
    const bridgeMat = new THREE.MeshStandardMaterial({ color: 0xc27b4e, roughness: 0.8 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x7c341d, roughness: 0.85 });
    [-26, -13, 0, 13, 26].forEach((bx) => {
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 6.8), bridgeMat);
      bridge.position.set(bx, -0.04, 0);
      bridge.receiveShadow = true;
      const rL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.46, 6.6), railMat);
      rL.position.set(bx - 1.8, 0.23, 0);
      const rR = rL.clone();
      rR.position.x = bx + 1.8;
      scene.add(bridge, rL, rR);
    });

    // Central carved Erosion Altar inlaid with '−' (flush with floor)
    const altarTex = createArenaFloorTexture('#7A3D26', '#F4B46A', '−', maxAniso);
    const altarTopMat = new THREE.MeshStandardMaterial({
      map: altarTex,
      roughness: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const altar = new THREE.Mesh(
      new THREE.CylinderGeometry(4.4, 4.9, 0.08, 36),
      [
        new THREE.MeshStandardMaterial({ color: 0x5c2614, roughness: 0.88 }),
        altarTopMat,
        new THREE.MeshStandardMaterial({ color: 0x361409, roughness: 0.92 }),
      ]
    );
    altar.position.set(0, -0.01, 0);
    altar.receiveShadow = true;
    scene.add(altar);

    // Towering multi-tiered red-rock mesas strictly outside playable bounds (|x| > 44, |z| > 31)
    const mesaDark = new THREE.MeshStandardMaterial({ color: 0x5e2817, roughness: 0.9 });
    const mesaMid = new THREE.MeshStandardMaterial({ color: 0x8f4329, roughness: 0.88 });
    const mesaTop = new THREE.MeshStandardMaterial({ color: 0xc07246, roughness: 0.84 });

    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const distX = 52 + (i % 3) * 6;
      const distZ = 39 + (i % 3) * 5;
      const mr = 4.8 + (i % 3) * 1.4;
      const mh = 6.5 + (i % 3) * 3.0;
      const mg = new THREE.Group();
      mg.position.set(Math.cos(a) * distX, 0, Math.sin(a) * distZ);
      const t1 = new THREE.Mesh(new THREE.CylinderGeometry(mr * 0.84, mr, mh * 0.45, 7), mesaDark);
      t1.position.y = mh * 0.22;
      const t2 = new THREE.Mesh(new THREE.CylinderGeometry(mr * 0.68, mr * 0.82, mh * 0.35, 7), mesaMid);
      t2.position.y = mh * 0.6;
      const t3 = new THREE.Mesh(new THREE.CylinderGeometry(mr * 0.56, mr * 0.64, mh * 0.24, 7), mesaTop);
      t3.position.y = mh * 0.88;
      mg.add(t1, t2, t3);
      scene.add(mg);
    }

    // Two natural canyon rock arches framing the far perimeter corners
    const arch1 = new THREE.Mesh(new THREE.TorusGeometry(6.5, 1.15, 10, 26, Math.PI), mesaMid);
    arch1.position.set(-28, 0.1, -26);
    const arch2 = new THREE.Mesh(new THREE.TorusGeometry(6.5, 1.15, 10, 26, Math.PI), mesaMid);
    arch2.position.set(28, 0.1, 26);
    arch2.rotation.y = 0.5;
    scene.add(arch1, arch2);

    // Floating cracked minus monolith shards drifting over the whole canyon chasm
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xc2410c,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.25,
    });
    const shards: THREE.Mesh[] = [];
    for (let i = 0; i < 14; i++) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.28, 0.34), shardMat);
      sh.position.set(-32 + i * 5, 1.6 + (i % 3) * 0.55, i % 2 === 0 ? -1.8 : 1.8);
      scene.add(sh);
      shards.push(sh);
    }

    // Scattered desert cacti across the wide terrain
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x3b6e3c, roughness: 0.88 });
    [
      [-28, -14], [-18, -11], [-8, -16], [10, -14], [24, -12], [32, -16],
      [-30, 13], [-16, 16], [8, 13], [22, 17], [31, 14],
    ].forEach(([cx, cz]) => {
      const cg = new THREE.Group();
      cg.position.set(cx, 0, cz);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 2.0, 8), cactusMat);
      stem.position.y = 1.0;
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.78, 8), cactusMat);
      arm.position.set(0.38, 1.2, 0);
      arm.rotation.z = -0.65;
      cg.add(stem, arm);
      scene.add(cg);
    });

    const dust = addStarfield(scene, 260, 44, 0xfdba74);
    animators.push((elapsed) => {
      shards.forEach((sh, i) => {
        sh.position.y = 1.55 + (i % 3) * 0.45 + Math.sin(elapsed * 1.9 + i) * 0.28;
      });
      dust.position.x = Math.sin(elapsed * 0.28) * 1.4;
    });

    return {
      tick: (e, dt) => animators.forEach((f) => f(e, dt)),
      groundObject: walkPlane,
      bgHex: 0x542617,
      fogDensity: 0.01,
      hemiSky: 0xffb380,
      hemiGround: 0x3d190f,
      hemiIntensity: 0.9,
      keyColor: 0xffcf9e,
      keyIntensity: 2.3,
      keyPos: [-18, 18, 16],
      rimColor: 0xf97316,
      rimIntensity: 0.75,
    };
  }

  if (mapId === 'multiplication_citadel') {
    const tileTex = makeCitadelLatticeTexture(maxAniso, 16, 12);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(190, 150),
      new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.56, metalness: 0.22 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a24c, roughness: 0.24, metalness: 0.88 });
    const slateMat = new THREE.MeshStandardMaterial({ color: 0x203f45, roughness: 0.62, metalness: 0.32 });
    const blueGlow = new THREE.MeshStandardMaterial({
      color: 0x60a5fa,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    });

    // Colossal diagonal brass '×' boulevards spanning the entire Citadel (flush with floor)
    const crossA = new THREE.Mesh(new THREE.BoxGeometry(78, 0.04, 3.2), brassMat);
    crossA.rotation.y = 0.62;
    crossA.position.y = -0.005;
    const crossB = new THREE.Mesh(new THREE.BoxGeometry(78, 0.04, 3.2), brassMat);
    crossB.rotation.y = -0.62;
    crossB.position.y = -0.003;
    scene.add(crossA, crossB);

    // Outer perimeter rampart road square
    [
      [0, -25.5, 72, 2.2],
      [0, 25.5, 72, 2.2],
      [-36, 0, 2.2, 52],
      [36, 0, 2.2, 52],
    ].forEach(([rx, rz, rw, rd]) => {
      const r = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.05, rd), slateMat);
      r.position.set(rx, -0.005, rz);
      scene.add(r);
    });

    // Central Clockwork Multiplication Forge plaza (flush)
    const forgeRim = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.16, 12, 48), brassMat);
    forgeRim.rotation.x = Math.PI / 2;
    forgeRim.position.y = 0.02;
    scene.add(forgeRim);

    const plazaTex = createArenaFloorTexture('#183B40', '#F5D07A', '×', maxAniso);
    const centerDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(4.6, 4.85, 0.05, 48),
      new THREE.MeshStandardMaterial({
        map: plazaTex,
        roughness: 0.48,
        metalness: 0.32,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    centerDisc.position.y = -0.005;
    centerDisc.receiveShadow = true;
    scene.add(centerDisc);

    // Giant rotating clockwork gears towering on north bastion
    const wallGears: THREE.Group[] = [];
    [
      [-18, 4.4, -29, 3.6, 14],
      [-11.8, 2.8, -29, 2.2, 10],
      [0, 5.4, -30, 4.5, 16],
      [11.8, 2.8, -29, 2.2, 10],
      [18, 4.4, -29, 3.6, 14],
    ].forEach(([gx, gy, gz, gr, teeth]) => {
      const gear = buildGear(gr, 0.48, teeth, brassMat);
      gear.position.set(gx, gy, gz);
      scene.add(gear);
      wallGears.push(gear);
    });

    // Watchtowers ringing only the outer rampart walls so the courtyard stays 100% open
    const beacons: THREE.Mesh[] = [];
    [
      [-36, -25.5], [36, -25.5], [-36, 25.5], [36, 25.5],
      [0, -25.5], [0, 25.5], [-36, 0], [36, 0],
      [-18, -25.5], [18, -25.5], [-18, 25.5], [18, 25.5],
    ].forEach(([tx, tz]) => {
      const tower = new THREE.Group();
      tower.position.set(tx, 0, tz);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.68, 4.6, 8), slateMat);
      base.position.y = 2.3;
      base.castShadow = !isSoftwareGl;
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.45, 0.46, 8), brassMat);
      collar.position.y = 4.7;
      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), blueGlow);
      beacon.position.y = 5.9;
      tower.add(base, collar, beacon);
      scene.add(tower);
      beacons.push(beacon);
    });

    animators.push((elapsed, dt) => {
      wallGears.forEach((gear, i) => {
        gear.rotation.z += dt * (i % 2 === 0 ? 0.28 : -0.44);
      });
      beacons.forEach((b, i) => {
        b.rotation.y += dt * 1.6;
        b.position.y = 5.9 + Math.sin(elapsed * 2.4 + i) * 0.24;
      });
    });

    return {
      tick: (e, dt) => animators.forEach((f) => f(e, dt)),
      groundObject: walkPlane,
      bgHex: 0x0f2428,
      fogDensity: 0.0095,
      hemiSky: 0x9de6f0,
      hemiGround: 0x0d2124,
      hemiIntensity: 0.92,
      keyColor: 0xffe4b8,
      keyIntensity: 2.05,
      keyPos: [14, 24, 16],
      rimColor: 0x60a5fa,
      rimIntensity: 0.95,
    };
  }

  // Division Abyss — Massive Starlit Floating Archipelago (1 central + 4 huge outer islands + 2 elite north/south platforms!)
  const starfield = addStarfield(scene, 560, 72, 0xe9d5ff);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a24c, roughness: 0.22, metalness: 0.9 });
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.55, metalness: 0.12 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.88, metalness: 0.15 });
  const islandTex = makeAbyssStoneTexture(maxAniso);
  const islandTopMat = new THREE.MeshStandardMaterial({ map: islandTex, roughness: 0.52, metalness: 0.24 });

  // World scale mapping for reference: WORLD_W=76, WORLD_D=56 -> 20% = -22.8, 80% = +22.8, 24% = -14.5, 76% = +14.5
  const islandSpecs: Array<[number, number, number, number]> = [
    [0, 0, 11.4, 8.8],         // Central Observatory Island
    [-21, -13.5, 10.6, 7.8],   // NW Island
    [21, -13.5, 10.6, 7.8],    // NE Island
    [-21, 13.5, 10.6, 7.8],    // SW Island
    [21, 13.5, 10.6, 7.8],     // SE Island
    [0, -17.5, 8.4, 6.4],      // North Elite Sanctuary
    [0, 17.5, 8.4, 6.4],       // South Elite Sanctuary
  ];
  islandSpecs.forEach(([ix, iz, ir, id]) => {
    scene.add(buildFloatingIsland(ix, iz, ir, id, islandTopMat, rockMat, goldMat, isSoftwareGl));
  });

  // Glowing golden fraction-bar bridges connecting every island smoothly (flush top, twin side rails)
  const bridgeGlow = new THREE.MeshStandardMaterial({
    color: 0x312e81,
    emissive: 0x4c1d95,
    emissiveIntensity: 0.35,
    roughness: 0.38,
    metalness: 0.35,
  });
  const addBridge = (x1: number, z1: number, x2: number, z2: number, width = 2.8) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const angle = -Math.atan2(z2 - z1, x2 - x1);
    const g = new THREE.Group();
    g.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    g.rotation.y = angle;
    const br = new THREE.Mesh(new THREE.BoxGeometry(len, 0.2, width), bridgeGlow);
    br.position.y = -0.1;
    br.receiveShadow = true;
    const railL = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 0.16), goldMat);
    railL.position.set(0, 0.07, -width / 2 + 0.08);
    const railR = railL.clone();
    railR.position.z = width / 2 - 0.08;
    g.add(br, railL, railR);
    scene.add(g);
  };
  addBridge(0, 0, -21, -13.5);
  addBridge(0, 0, 21, -13.5);
  addBridge(0, 0, -21, 13.5);
  addBridge(0, 0, 21, 13.5);
  addBridge(0, 0, 0, -17.5, 3.0);
  addBridge(0, 0, 0, 17.5, 3.0);

  // Towering Central Celestial Dividing Orrery
  const orrery = new THREE.Group();
  orrery.position.set(0, 3.4, -3.5);
  const violetCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.65, 0),
    new THREE.MeshStandardMaterial({
      color: 0xc4b5fd,
      emissive: 0x8b5cf6,
      emissiveIntensity: 1.2,
      roughness: 0.15,
    })
  );
  const oRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.07, 8, 42), goldMat);
  const oRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.05, 8, 36), goldMat);
  oRing2.rotation.y = Math.PI / 2;
  orrery.add(violetCore, oRing1, oRing2);
  scene.add(orrery);

  // Marble pillars crowning all outer island rims
  [
    [-25, -18], [25, -18], [-25, 18], [25, 18],
    [-4.5, -21], [4.5, -21], [-4.5, 21], [4.5, 21],
  ].forEach(([px, pz]) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 4.4, 10), marbleMat);
    col.position.set(px, 2.2, pz);
    const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), goldMat);
    cap.position.set(px, 4.9, pz);
    scene.add(col, cap);
  });

  const debris: THREE.Mesh[] = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const r = 36 + (i % 4) * 5;
    const d = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65 + (i % 3) * 0.35, 0), rockMat);
    d.position.set(Math.cos(a) * r, -2.5 + (i % 5) * 1.8, Math.sin(a) * r * 0.72);
    scene.add(d);
    debris.push(d);
  }

  animators.push((elapsed, dt) => {
    starfield.rotation.y += dt * 0.01;
    oRing1.rotation.z += dt * 0.55;
    oRing2.rotation.x += dt * 0.72;
    orrery.position.y = 3.4 + Math.sin(elapsed * 1.5) * 0.25;
    debris.forEach((d, i) => {
      d.position.y += Math.sin(elapsed * 0.9 + i) * 0.005;
      d.rotation.x += dt * 0.16;
      d.rotation.y += dt * 0.11;
    });
  });

  return {
    tick: (e, dt) => animators.forEach((f) => f(e, dt)),
    groundObject: walkPlane,
    bgHex: 0x070a1c,
    fogDensity: 0.0072,
    hemiSky: 0xa78bfa,
    hemiGround: 0x090d24,
    hemiIntensity: 0.85,
    keyColor: 0xe9d5ff,
    keyIntensity: 2.0,
    keyPos: [10, 22, 14],
    rimColor: 0xfbbf24,
    rimIntensity: 0.85,
  };
}

/**
 * Builds distinct atmospheric 3D battle arena backdrops matching each realm name
 * for CombatStage3D.
 */
export function buildCombatRealm3D(
  mapId: MapId,
  scene: THREE.Scene,
  isSoftwareGl: boolean,
  maxAniso: number
): Omit<RealmBuildResult, 'groundObject'> {
  const animators: Array<(elapsed: number, dt: number) => void> = [];

  if (mapId === 'addition_meadow') {
    const grass = new THREE.Mesh(
      new THREE.CircleGeometry(34, 48),
      new THREE.MeshStandardMaterial({ map: makeMeadowGrassTexture(maxAniso, 6, 6), roughness: 0.92 })
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.14;
    grass.receiveShadow = true;
    scene.add(grass);

    const plazaTex = createArenaFloorTexture('#E4DEC9', '#C9963B', '+', maxAniso);
    const courtyard = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 5.85, 0.16, 48),
      [
        new THREE.MeshStandardMaterial({ color: 0xa79f89, roughness: 0.8 }),
        new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.65 }),
        new THREE.MeshStandardMaterial({ color: 0x6f6856, roughness: 0.9 }),
      ]
    );
    courtyard.position.y = -0.08;
    courtyard.receiveShadow = true;
    scene.add(courtyard);

    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(4.2, 0.45, 10, 28, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xd5ccb4, roughness: 0.82 })
    );
    arch.position.set(0, 0, -5.2);
    scene.add(arch);

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4b32, roughness: 0.92 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.82 });
    [-6.5, -4.8, 4.8, 6.5].forEach((tx, i) => {
      const tg = new THREE.Group();
      tg.position.set(tx, 0, -4.2 - (i % 2) * 1.4);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 1.5, 8), trunkMat);
      trunk.position.y = 0.75;
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 0), leafMat);
      crown.position.y = 2.4;
      crown.castShadow = !isSoftwareGl;
      tg.add(trunk, crown);
      scene.add(tg);
    });

    const motes = addStarfield(scene, 70, 14, 0xfef08a);
    animators.push((elapsed) => {
      motes.position.y = Math.sin(elapsed * 0.8) * 0.28;
    });

    return {
      tick: (e, dt) => animators.forEach((f) => f(e, dt)),
      bgHex: 0x92c4b4,
      fogDensity: 0.036,
      hemiSky: 0xe6f7ff,
      hemiGround: 0x3b5930,
      hemiIntensity: 1.05,
      keyColor: 0xfff2cc,
      keyIntensity: 2.2,
      keyPos: [6, 9, 6],
      rimColor: 0xd9f99d,
      rimIntensity: 0.65,
    };
  }

  if (mapId === 'subtraction_canyon') {
    const sand = new THREE.Mesh(
      new THREE.CircleGeometry(34, 48),
      new THREE.MeshStandardMaterial({ map: makeCanyonSandTexture(maxAniso, 6, 6), roughness: 0.94 })
    );
    sand.rotation.x = -Math.PI / 2;
    sand.position.y = -0.14;
    sand.receiveShadow = true;
    scene.add(sand);

    const floorTex = createArenaFloorTexture('#7A3D26', '#F4B46A', '−', maxAniso);
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 5.85, 0.16, 48),
      [
        new THREE.MeshStandardMaterial({ color: 0x5c2614, roughness: 0.88 }),
        new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.7 }),
        new THREE.MeshStandardMaterial({ color: 0x361409, roughness: 0.9 }),
      ]
    );
    ring.position.y = -0.08;
    ring.receiveShadow = true;
    scene.add(ring);

    const mesaMat = new THREE.MeshStandardMaterial({ color: 0x7c341d, roughness: 0.9 });
    const mesaTop = new THREE.MeshStandardMaterial({ color: 0xb6683f, roughness: 0.86 });
    const rockArch = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.95, 10, 26, Math.PI), mesaMat);
    rockArch.position.set(0, -0.2, -5.8);
    scene.add(rockArch);
    [-6.2, 6.2].forEach((mx) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.4, 4.4, 7), mesaMat);
      m.position.set(mx, 2.1, -5.2);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.7, 7), mesaTop);
      cap.position.set(mx, 4.5, -5.2);
      scene.add(m, cap);
    });

    const embers = addStarfield(scene, 75, 14, 0xfdba74);
    animators.push((elapsed) => {
      embers.position.x = Math.sin(elapsed * 0.4) * 0.6;
    });

    return {
      tick: (e, dt) => animators.forEach((f) => f(e, dt)),
      bgHex: 0x4b2114,
      fogDensity: 0.044,
      hemiSky: 0xffb380,
      hemiGround: 0x35140b,
      hemiIntensity: 0.88,
      keyColor: 0xffcf9e,
      keyIntensity: 2.35,
      keyPos: [-7, 7.5, 6],
      rimColor: 0xf97316,
      rimIntensity: 0.9,
    };
  }

  if (mapId === 'multiplication_citadel') {
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(34, 48),
      new THREE.MeshStandardMaterial({ map: makeCitadelLatticeTexture(maxAniso, 6, 6), roughness: 0.56, metalness: 0.25 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.14;
    floor.receiveShadow = true;
    scene.add(floor);

    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a24c, roughness: 0.24, metalness: 0.88 });
    const discTex = createArenaFloorTexture('#183B40', '#F5D07A', '×', maxAniso);
    const courtyard = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 5.85, 0.16, 48),
      [
        brassMat,
        new THREE.MeshStandardMaterial({ map: discTex, roughness: 0.45, metalness: 0.3 }),
        new THREE.MeshStandardMaterial({ color: 0x0d2124, roughness: 0.9 }),
      ]
    );
    courtyard.position.y = -0.08;
    courtyard.receiveShadow = true;
    scene.add(courtyard);

    const g1 = buildGear(2.8, 0.36, 14, brassMat);
    g1.position.set(0, 2.7, -5.8);
    const g2 = buildGear(1.8, 0.32, 10, brassMat);
    g2.position.set(-3.9, 1.8, -5.4);
    const g3 = buildGear(1.8, 0.32, 10, brassMat);
    g3.position.set(3.9, 1.8, -5.4);
    scene.add(g1, g2, g3);

    animators.push((_e, dt) => {
      g1.rotation.z += dt * 0.32;
      g2.rotation.z -= dt * 0.48;
      g3.rotation.z -= dt * 0.48;
    });

    return {
      tick: (e, dt) => animators.forEach((f) => f(e, dt)),
      bgHex: 0x0f2428,
      fogDensity: 0.042,
      hemiSky: 0x9de6f0,
      hemiGround: 0x0d2124,
      hemiIntensity: 0.92,
      keyColor: 0xffe4b8,
      keyIntensity: 2.15,
      keyPos: [6, 8.5, 6],
      rimColor: 0x60a5fa,
      rimIntensity: 0.95,
    };
  }

  // Division Abyss Combat Arena
  const stars = addStarfield(scene, 240, 24, 0xe9d5ff);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a24c, roughness: 0.22, metalness: 0.88 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.88 });
  const islandTex = makeAbyssStoneTexture(maxAniso);

  const arena = buildFloatingIsland(
    0,
    0,
    5.8,
    5.5,
    new THREE.MeshStandardMaterial({ map: islandTex, roughness: 0.5, metalness: 0.24 }),
    rockMat,
    goldMat,
    isSoftwareGl
  );
  scene.add(arena);

  const orrery = new THREE.Group();
  orrery.position.set(0, 3.1, -5.2);
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.07, 8, 42), goldMat);
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.05, 8, 36), new THREE.MeshStandardMaterial({ color: 0xc4b5fd, emissive: 0x8b5cf6, emissiveIntensity: 0.7, roughness: 0.2 }));
  r2.rotation.y = Math.PI / 2;
  orrery.add(r1, r2);
  scene.add(orrery);

  animators.push((elapsed, dt) => {
    stars.rotation.y += dt * 0.02;
    r1.rotation.z += dt * 0.42;
    r2.rotation.x += dt * 0.6;
    orrery.position.y = 3.1 + Math.sin(elapsed * 1.4) * 0.2;
  });

  return {
    tick: (e, dt) => animators.forEach((f) => f(e, dt)),
    bgHex: 0x070a1c,
    fogDensity: 0.032,
    hemiSky: 0xa78bfa,
    hemiGround: 0x090d24,
    hemiIntensity: 0.88,
    keyColor: 0xe9d5ff,
    keyIntensity: 2.1,
    keyPos: [5, 8.2, 5.8],
    rimColor: 0xfbbf24,
    rimIntensity: 0.9,
  };
}
