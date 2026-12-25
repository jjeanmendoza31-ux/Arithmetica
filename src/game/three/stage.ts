import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface StudioRendererBundle {
  renderer: THREE.WebGLRenderer;
  isSoftwareGl: boolean;
  pmremCleanup: () => void;
}

export function createStudioRenderer(
  container: HTMLElement,
  scene: THREE.Scene
): StudioRendererBundle {
  const isSoftwareGl = detectSoftwareWebGL();
  const width = Math.max(240, container.clientWidth || 640);
  const height = Math.max(180, container.clientHeight || 360);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(width, height, false);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  pmremGenerator.dispose();

  return {
    renderer,
    isSoftwareGl,
    pmremCleanup: () => {
      envTarget.dispose();
      scene.environment = null;
    },
  };
}

export function createAfterDrawScheduler(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
) {
  let frameId = 0;
  let stopped = false;

  const schedule = (cb: () => void) => {
    if (stopped) return;
    if (!isSoftwareGl) {
      frameId = window.requestAnimationFrame(cb);
      return;
    }
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (stopped) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    } else {
      frameId = window.setTimeout(cb, 80);
    }
  };

  const cancel = () => {
    stopped = true;
    window.cancelAnimationFrame(frameId);
    window.clearTimeout(frameId);
  };

  return { schedule, cancel };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(6, 8, 16, 0.58)');
    grad.addColorStop(0.55, 'rgba(6, 8, 16, 0.25)');
    grad.addColorStop(1, 'rgba(6, 8, 16, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createArenaFloorTexture(
  baseHex: string,
  ringHex: string,
  symbol: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    // Soft radial stone variation
    const rg = ctx.createRadialGradient(cx, cy, 24, cx, cy, 250);
    rg.addColorStop(0, 'rgba(255,244,214,0.12)');
    rg.addColorStop(0.7, 'rgba(0,0,0,0)');
    rg.addColorStop(1, 'rgba(0,0,0,0.38)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, size, size);

    // Subtle inlaid geometric tile spokes
    ctx.strokeStyle = 'rgba(255,240,200,0.12)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 62, cy + Math.sin(a) * 62);
      ctx.lineTo(cx + Math.cos(a) * 238, cy + Math.sin(a) * 238);
      ctx.stroke();
    }

    // Concentric brass astrolabe rings
    const rings = [232, 198, 128, 70];
    rings.forEach((r, idx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = ringHex;
      ctx.lineWidth = idx === 0 ? 7 : idx === 1 ? 3 : 2.5;
      ctx.globalAlpha = idx === 0 ? 0.85 : 0.45;
      ctx.stroke();
    });
    ctx.globalAlpha = 1;

    // Tick marks around outer ring
    ctx.strokeStyle = ringHex;
    ctx.lineWidth = 2;
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const r1 = i % 3 === 0 ? 202 : 212;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * 224, cy + Math.sin(a) * 224);
      ctx.stroke();
    }

    // Central math emblem
    ctx.fillStyle = ringHex;
    ctx.globalAlpha = 0.28;
    ctx.font = 'bold 92px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(symbol, cx, cy + 4);
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

export function createCompassShieldTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    ctx.fillStyle = '#9D742D';
    ctx.fillRect(0, 0, size, size);
    const rg = ctx.createRadialGradient(cx, cy, 8, cx, cy, 128);
    rg.addColorStop(0, '#F5D589');
    rg.addColorStop(0.55, '#C4903A');
    rg.addColorStop(1, '#5D4014');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(cx, cy, 126, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FFF3C4';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 98, 0, Math.PI * 2);
    ctx.stroke();

    // Compass star
    ctx.fillStyle = '#FFF8DC';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const len = i % 2 === 0 ? 86 : 48;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a - 0.14) * 14, cy + Math.sin(a - 0.14) * 14);
      ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      ctx.lineTo(cx + Math.cos(a + 0.14) * 14, cy + Math.sin(a + 0.14) * 14);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

export function disposeHierarchy(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        m.dispose();
      });
    }
  });
}
