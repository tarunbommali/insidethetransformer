import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/**
 * Shared Three.js Studio Rendering & Procedural Asset Utilities for M02, M06, M07.
 * Follows all studio PBR, software-WebGL pacing, and zero-404 procedural directives.
 */

export interface WebGLProbe {
  supported: boolean;
  isSoftwareGl: boolean;
}

export function detectSoftwareWebGL(): WebGLProbe {
  if (typeof document === "undefined") {
    return { supported: false, isSoftwareGl: true };
  }
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) return { supported: false, isSoftwareGl: true };
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: true };
  }
}

export function createStudioRenderer(
  width: number,
  height: number,
  isSoftwareGl: boolean
): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  return renderer;
}

export function attachStudioEnvironmentAndLights(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  bgColorHex = 0x0b0f18,
  fogDensity = 0.032
): { envTexture: THREE.Texture; envTarget: THREE.WebGLRenderTarget } {
  scene.background = new THREE.Color(bgColorHex);
  scene.fog = new THREE.FogExp2(bgColorHex, fogDensity);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
  roomEnv.dispose();
  scene.environment = envTarget.texture;
  pmremGenerator.dispose();

  // Warm key directional light + cool sky/ground HemisphereLight + crisp rim backlight
  const hemi = new THREE.HemisphereLight(0xa5c4ff, 0x101726, 0.85);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.55);
  keyLight.position.set(8, 12, 9);
  if (renderer.shadowMap.enabled) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -10;
    keyLight.shadow.camera.right = 10;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -10;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x42d6e8, 0.7);
  rimLight.position.set(-9, 6, -10);
  scene.add(rimLight);

  return { envTexture: envTarget.texture, envTarget };
}

/**
 * Software-WebGL fenceSync pacing so CPU draw commands finish before scheduling the next frame.
 */
export function scheduleAfterDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  registerTimer: (id: number) => void,
  isDisposed?: () => boolean
): void {
  const gl = renderer.getContext();
  if (typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext) {
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (isDisposed?.()) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        registerTimer(window.setTimeout(poll, 5));
      } else {
        if (sync) gl.deleteSync(sync);
        if (!isDisposed?.()) {
          registerTimer(window.setTimeout(cb, 80));
        }
      }
    };
    registerTimer(window.setTimeout(poll, 5));
  } else {
    registerTimer(window.setTimeout(cb, 85));
  }
}

export function createGridFloorTexture(
  maxAnisotropy: number,
  lineColor = "rgba(124, 140, 255, 0.14)",
  accentColor = "rgba(66, 214, 232, 0.24)"
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#0b0f18";
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 2;
  const step = 64;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createLabelSprite(
  title: string,
  subtitle: string | null,
  accentCss: string,
  maxAnisotropy: number,
  scaleX = 1.85,
  scaleY = 0.62
): { sprite: THREE.Sprite; texture: THREE.CanvasTexture; material: THREE.SpriteMaterial } {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 108;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "rgba(14, 19, 29, 0.92)";
  ctx.fillRect(4, 4, 312, 100);

  ctx.strokeStyle = accentCss;
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, 308, 96);

  ctx.fillStyle = "#F4F6FA";
  ctx.font = "600 28px Plus Jakarta Sans, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(title, 160, subtitle ? 46 : 64);

  if (subtitle) {
    ctx.fillStyle = accentCss;
    ctx.font = "600 21px JetBrains Mono, monospace";
    ctx.fillText(subtitle, 160, 82);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(scaleX, scaleY, 1);

  return { sprite, texture, material };
}

export function disposeObjectHierarchy(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        for (const mat of mesh.material) {
          const m = mat as THREE.MeshStandardMaterial;
          if (m.map) m.map.dispose();
          mat.dispose();
        }
      } else {
        const m = mesh.material as THREE.MeshStandardMaterial;
        if (m.map) m.map.dispose();
        mesh.material.dispose();
      }
    }
  });
}
