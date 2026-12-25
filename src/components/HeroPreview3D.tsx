import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { CharacterClassId, CharacterGender } from '../game/types';
import { buildHero3D, type HeroRig } from '../game/three/models';
import {
  createAfterDrawScheduler,
  createArenaFloorTexture,
  createStudioRenderer,
  disposeHierarchy,
} from '../game/three/stage';
import { RotateCw, Swords } from 'lucide-react';

interface HeroPreview3DProps {
  classId: CharacterClassId;
  gender: CharacterGender;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export function HeroPreview3D({ classId, gender }: HeroPreview3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [contextLost, setContextLost] = useState(false);

  const heroRef = useRef<HeroRig | null>(null);
  const heroContainerRef = useRef<THREE.Group | null>(null);
  const yawRef = useRef(0.32);
  const dragRef = useRef({ active: false, lastX: 0 });
  const attackTimerRef = useRef(-1);
  const maxAnisoRef = useRef(4);
  const particlesRef = useRef<BurstParticle[]>([]);
  const sceneRef = useRef<THREE.Scene | null>(null);

  // Trigger a flashy preview attack animation on demand
  const handlePreviewAttack = () => {
    attackTimerRef.current = 0;
    const scene = sceneRef.current;
    if (!scene) return;
    const color =
      classId === 'algebrist'
        ? 0x60a5fa
        : classId === 'calculist'
          ? 0x34d399
          : 0xfbbf24;
    const pGeo = new THREE.OctahedronGeometry(0.06, 0);
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(pGeo, mat);
      mesh.position.set(0.25, 1.15, 0.75);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 3.4,
        (Math.random() - 0.15) * 2.8,
        1.2 + Math.random() * 2.6
      );
      scene.add(mesh);
      particlesRef.current.push({ mesh, vel, life: 0, maxLife: 0.55 + Math.random() * 0.25 });
    }
  };

  // Mount Three.js studio scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111524);
    scene.fog = new THREE.FogExp2(0x111524, 0.09);
    sceneRef.current = scene;

    const w = Math.max(240, container.clientWidth || 380);
    const h = Math.max(220, container.clientHeight || 280);
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 40);
    camera.position.set(0, 1.75, 4.6);
    camera.lookAt(0, 0.95, 0);

    const { renderer, isSoftwareGl, pmremCleanup } = createStudioRenderer(container, scene);
    maxAnisoRef.current = renderer.capabilities.getMaxAnisotropy();

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    // 3-point warm/cool studio lighting
    const hemi = new THREE.HemisphereLight(0xbcd3ff, 0x262030, 0.95);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe8c2, 2.2);
    key.position.set(3.2, 5.4, 4.2);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x60a5fa, 0.95);
    rim.position.set(-3.5, 3.0, -3.2);
    scene.add(rim);

    // Carved brass pedestal
    const pedGeo = new THREE.CylinderGeometry(1.18, 1.32, 0.22, 40);
    const pedTopTex = createArenaFloorTexture('#1F263B', '#D4A24C', 'π', maxAnisoRef.current);
    const pedMats = [
      new THREE.MeshStandardMaterial({ color: 0x2b334c, roughness: 0.45, metalness: 0.55 }),
      new THREE.MeshStandardMaterial({ map: pedTopTex, roughness: 0.52, metalness: 0.3 }),
      new THREE.MeshStandardMaterial({ color: 0x151a2a, roughness: 0.7, metalness: 0.2 }),
    ];
    const pedestal = new THREE.Mesh(pedGeo, pedMats);
    pedestal.position.y = -0.11;
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    const heroContainer = new THREE.Group();
    scene.add(heroContainer);
    heroContainerRef.current = heroContainer;

    const initialHero = buildHero3D(classId, gender, maxAnisoRef.current);
    heroContainer.add(initialHero.root);
    heroRef.current = initialHero;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const scheduler = createAfterDrawScheduler(renderer, isSoftwareGl);
    let lastTime = performance.now();
    let elapsed = 0;

    const onResize = () => {
      if (!container) return;
      const rw = Math.max(200, container.clientWidth);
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

      if (!dragRef.current.active && attackTimerRef.current < 0) {
        yawRef.current += dt * 0.42;
      }

      const hero = heroRef.current;
      if (hero) {
        hero.root.rotation.y = yawRef.current;
        if (hero.orbital) {
          hero.orbital.rotation.z += dt * 1.4;
          hero.orbital.rotation.y += dt * 0.9;
        }
        if (hero.cape) {
          hero.cape.rotation.x = 0.14 + Math.sin(elapsed * 2.2) * 0.05;
        }

        if (attackTimerRef.current >= 0) {
          attackTimerRef.current += dt;
          const t = attackTimerRef.current;
          if (t < 0.22) {
            // Anticipation windup
            const p = t / 0.22;
            hero.bodyPivot.position.z = -0.22 * p;
            hero.rightArm.rotation.x = -0.6 - 1.5 * p;
            hero.bodyPivot.rotation.y = -0.35 * p;
          } else if (t < 0.42) {
            // Explosive strike swing
            const p = (t - 0.22) / 0.2;
            hero.bodyPivot.position.z = -0.22 + 0.85 * p;
            hero.bodyPivot.position.y = Math.sin(p * Math.PI) * 0.26;
            hero.rightArm.rotation.x = -2.1 + 3.2 * p;
            hero.bodyPivot.rotation.y = -0.35 + 0.72 * p;
          } else if (t < 0.78) {
            // Smooth settle back
            const p = (t - 0.42) / 0.36;
            hero.bodyPivot.position.z = THREE.MathUtils.lerp(0.63, 0, p);
            hero.bodyPivot.position.y = 0;
            hero.rightArm.rotation.x = THREE.MathUtils.lerp(1.1, classId === 'vedic_sage' ? -0.85 : 0, p);
            hero.bodyPivot.rotation.y = THREE.MathUtils.lerp(0.37, 0, p);
          } else {
            attackTimerRef.current = -1;
            hero.bodyPivot.position.set(0, 0, 0);
            hero.bodyPivot.rotation.set(0, 0, 0);
            hero.rightArm.rotation.x = classId === 'vedic_sage' ? -0.85 : 0;
          }
        } else {
          // Calm idle breathing
          hero.bodyPivot.position.y = Math.sin(elapsed * 2.4) * 0.032;
          hero.head.rotation.y = Math.sin(elapsed * 1.1) * 0.08;
        }
      }

      // Update burst particles
      const alive: BurstParticle[] = [];
      for (const p of particlesRef.current) {
        p.life += dt;
        if (p.life >= p.maxLife) {
          scene.remove(p.mesh);
          (p.mesh.material as THREE.Material).dispose();
        } else {
          p.mesh.position.addScaledVector(p.vel, dt);
          p.vel.y -= 5.2 * dt;
          const fade = 1 - p.life / p.maxLife;
          (p.mesh.material as THREE.MeshBasicMaterial).opacity = fade;
          p.mesh.scale.setScalar(0.5 + fade * 0.8);
          alive.push(p);
        }
      }
      particlesRef.current = alive;

      renderer.render(scene, camera);
      scheduler.schedule(tick);
    };

    scheduler.schedule(tick);

    return () => {
      scheduler.cancel();
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      particlesRef.current.forEach((p) => {
        scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
      });
      particlesRef.current = [];
      disposeHierarchy(scene);
      pmremCleanup();
      renderer.dispose();
    };
  }, []);

  // Swap 3D hero model instantaneously when classId or gender changes
  useEffect(() => {
    const holder = heroContainerRef.current;
    if (!holder) return;
    if (heroRef.current) {
      holder.remove(heroRef.current.root);
      disposeHierarchy(heroRef.current.root);
    }
    const nextHero = buildHero3D(classId, gender, maxAnisoRef.current);
    nextHero.root.rotation.y = yawRef.current;
    holder.add(nextHero.root);
    heroRef.current = nextHero;
    attackTimerRef.current = -1;
  }, [classId, gender]);

  return (
    <div className="relative w-full h-56 sm:h-64 rounded-xl overflow-hidden bg-[#111524] ring-1 ring-[#D4A24C]/30 select-none">
      <div
        ref={mountRef}
        onPointerDown={(e) => {
          dragRef.current = { active: true, lastX: e.clientX };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.lastX;
          dragRef.current.lastX = e.clientX;
          yawRef.current += dx * 0.012;
        }}
        onPointerUp={() => {
          dragRef.current.active = false;
        }}
        onPointerLeave={() => {
          dragRef.current.active = false;
        }}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#111524] text-xs text-[#9BA3B5]">
          3D preview paused — WebGL context lost
        </div>
      )}

      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between pointer-events-none">
        <span className="inline-flex items-center gap-1 text-[11px] text-[#B6BDD0] bg-[#0E1220]/85 px-2.5 py-1 rounded">
          <RotateCw className="w-3 h-3 text-[#D4A24C]" />
          Drag to spin
        </span>
        <button
          type="button"
          onClick={handlePreviewAttack}
          className="pointer-events-auto inline-flex items-center gap-1.5 text-[11px] font-semibold bg-[#D4A24C] hover:bg-[#E2B25C] text-[#14110A] px-3 py-1 rounded cursor-pointer transition-colors"
        >
          <Swords className="w-3 h-3" />
          Preview Attack
        </button>
      </div>
    </div>
  );
}
