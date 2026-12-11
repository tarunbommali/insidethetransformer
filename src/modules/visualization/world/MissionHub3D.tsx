import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MISSIONS } from "../../learning/data/missions";
import { MissionAccent, MissionId, MissionProgress } from "../../shared/types";

interface MissionHub3DProps {
  missionsProgress: MissionProgress[];
  selectedMissionId: MissionId;
  reducedMotion: boolean;
  onSelectMission: (missionId: MissionId) => void;
  onFallbackTo2D: () => void;
}

const ACCENT_HEX: Record<MissionAccent, number> = {
  cyan: 0x42d6e8,
  purple: 0xa78bfa,
  amber: 0xf4b860,
  green: 0x48d597,
  primary: 0x7c8cff,
  red: 0xf16c78,
};

export type ChamberVisualState =
  | "locked"
  | "available"
  | "in_progress"
  | "completed"
  | "mastered";

export function resolveChamberVisualState(prog?: MissionProgress): ChamberVisualState {
  if (!prog || prog.status === "locked") return "locked";
  if (prog.assessmentStatus === "mastered") return "mastered";
  if (prog.status === "completed") return "completed";
  if (prog.status === "in_progress") return "in_progress";
  return "available";
}

const CHAMBER_STATE_LABELS: Record<ChamberVisualState, string> = {
  locked: "Locked",
  available: "Available",
  in_progress: "In Progress",
  completed: "Completed",
  mastered: "Mastered",
};

function detectSoftwareWebGL(): { supported: boolean; isSoftwareGl: boolean } {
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

function createFloorGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#0b0e15";
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = "rgba(124, 140, 255, 0.14)";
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

  ctx.strokeStyle = "rgba(66, 214, 232, 0.25)";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(16, 16);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

function createChamberLabelTexture(
  missionId: string,
  shortTitle: string,
  accentHex: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "rgba(17, 21, 29, 0.92)";
  ctx.fillRect(4, 4, 248, 88);

  const hexStr = `#${accentHex.toString(16).padStart(6, "0")}`;
  ctx.strokeStyle = hexStr;
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, 244, 84);

  ctx.fillStyle = hexStr;
  ctx.font = "600 22px JetBrains Mono, monospace";
  ctx.textAlign = "center";
  ctx.fillText(missionId, 128, 38);

  ctx.fillStyle = "#F4F6FA";
  ctx.font = "600 24px Plus Jakarta Sans, sans-serif";
  ctx.fillText(shortTitle, 128, 72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// Reusable scratch math objects outside render loop (zero GC)
const _mouse = new THREE.Vector2();
const _targetFocus = new THREE.Vector3();
const _pulsePos = new THREE.Vector3();

export function MissionHub3D({
  missionsProgress,
  selectedMissionId,
  reducedMotion,
  onSelectMission,
  onFallbackTo2D,
}: MissionHub3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hoveredId, setHoveredId] = useState<MissionId | null>(null);

  const onSelectRef = useRef(onSelectMission);
  onSelectRef.current = onSelectMission;

  const selectedRef = useRef(selectedMissionId);
  selectedRef.current = selectedMissionId;

  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const progressMapRef = useRef(new Map<MissionId, MissionProgress>());
  progressMapRef.current = new Map(missionsProgress.map((p) => [p.missionId, p]));

  const requestRenderRef = useRef<(() => void) | null>(null);
  const focusMissionRef = useRef<((id: MissionId) => void) | null>(null);

  useEffect(() => {
    focusMissionRef.current?.(selectedMissionId);
    requestRenderRef.current?.();
  }, [selectedMissionId, missionsProgress]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const { supported, isSoftwareGl } = detectSoftwareWebGL();
    if (!supported) {
      onFallbackTo2D();
      return;
    }

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 540;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090b10);
    scene.fog = new THREE.FogExp2(0x090b10, 0.022);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 150);
    camera.position.set(0, 12.5, 22);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: "high-performance",
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Studio environment map via RoomEnvironment on all devices
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Balanced warm/cool studio lighting rig (1 shadow caster)
    const hemiLight = new THREE.HemisphereLight(0xbcd4ff, 0x161b29, 0.75);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.45);
    keyLight.position.set(14, 24, 16);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -22;
    keyLight.shadow.camera.right = 22;
    keyLight.shadow.camera.top = 22;
    keyLight.shadow.camera.bottom = -22;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x42d6e8, 0.55);
    rimLight.position.set(-16, 10, -14);
    scene.add(rimLight);

    // Ground plane with crisp procedural laboratory grid
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const floorTex = createFloorGridTexture(maxAniso);
    const floorGeo = new THREE.PlaneGeometry(90, 90);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.78,
      metalness: 0.15,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Shared geometries & materials for composite laboratory chambers
    const plinthGeo = new THREE.CylinderGeometry(1.15, 1.32, 0.34, 8);
    const ringGeo = new THREE.TorusGeometry(1.02, 0.06, 12, 32);
    const completionAuraGeo = new THREE.TorusGeometry(1.42, 0.045, 10, 36);
    const masteryHaloGeo = new THREE.TorusGeometry(0.98, 0.055, 12, 36);
    const glassGeo = new THREE.CylinderGeometry(0.84, 0.92, 1.35, 16, 1, true);
    const crownGeo = new THREE.CylinderGeometry(0.92, 0.86, 0.16, 8);
    const coreGeo = new THREE.OctahedronGeometry(0.42, 0);
    const proxyGeo = new THREE.BoxGeometry(2.6, 2.8, 2.6);
    const labelGeo = new THREE.PlaneGeometry(2.1, 0.78);
    const pulseOrbGeo = new THREE.SphereGeometry(0.15, 12, 12);

    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x1a2130,
      roughness: 0.65,
      metalness: 0.35,
    });
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0x263147,
      roughness: 0.3,
      metalness: 0.82,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x8ea4cc,
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    const pulseOrbMat = new THREE.MeshStandardMaterial({
      color: 0x42d6e8,
      emissive: 0x42d6e8,
      emissiveIntensity: 1.45,
      roughness: 0.15,
      metalness: 0.2,
    });

    // Arrange 10 mission chambers along a graceful serpentine Transformer corridor
    const chamberPositions = new Map<MissionId, THREE.Vector3>();
    const curvePoints: THREE.Vector3[] = [];
    const proxyMeshes: THREE.Mesh[] = [];
    const chamberCores = new Map<
      MissionId,
      {
        core: THREE.Mesh;
        ring: THREE.Mesh;
        completionAura: THREE.Mesh;
        masteryHalo: THREE.Mesh;
        ringMat: THREE.MeshStandardMaterial;
        coreMat: THREE.MeshStandardMaterial;
        auraMat: THREE.MeshStandardMaterial;
        masteryMat: THREE.MeshStandardMaterial;
      }
    >();
    const disposableTextures: THREE.Texture[] = [floorTex];
    const disposableMaterials: THREE.Material[] = [
      floorMat,
      plinthMat,
      crownMat,
      glassMat,
      proxyMat,
      pulseOrbMat,
    ];
    const disposableGeometries: THREE.BufferGeometry[] = [
      floorGeo,
      plinthGeo,
      ringGeo,
      completionAuraGeo,
      masteryHaloGeo,
      glassGeo,
      crownGeo,
      coreGeo,
      proxyGeo,
      labelGeo,
      pulseOrbGeo,
    ];

    MISSIONS.forEach((mission, idx) => {
      const col = idx % 5;
      const row = Math.floor(idx / 5);
      // Serpentine ordering so M05 flows cleanly into M06
      const xIndex = row === 0 ? col : 4 - col;
      const x = (xIndex - 2) * 4.8;
      const z = row === 0 ? -3.4 : 3.4;
      const pos = new THREE.Vector3(x, 0, z);
      chamberPositions.set(mission.missionId, pos);
      curvePoints.push(new THREE.Vector3(x, 0.18, z));

      const accentHex = ACCENT_HEX[mission.accent];
      const group = new THREE.Group();
      group.position.copy(pos);

      // Part 1: Grounded octagonal plinth base (bottom flush at y=0)
      const plinth = new THREE.Mesh(plinthGeo, plinthMat);
      plinth.position.y = 0.17;
      plinth.castShadow = !isSoftwareGl;
      plinth.receiveShadow = true;
      group.add(plinth);

      // Part 2: Illuminated status ring
      const ringMat = new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.75,
      });
      disposableMaterials.push(ringMat);
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.38;
      group.add(ring);

      // Part 3: Transparent scientific containment cylinder
      const glass = new THREE.Mesh(glassGeo, glassMat);
      glass.position.y = 1.08;
      glass.renderOrder = 2;
      group.add(glass);

      // Part 4: Metallic crown cap
      const crown = new THREE.Mesh(crownGeo, crownMat);
      crown.position.y = 1.82;
      crown.castShadow = !isSoftwareGl;
      group.add(crown);

      // Part 5: Suspended neural core crystal
      const coreMat = new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 0.35,
        roughness: 0.2,
        metalness: 0.6,
      });
      disposableMaterials.push(coreMat);
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.y = 1.1;
      core.castShadow = !isSoftwareGl;
      group.add(core);

      // Crisp procedural plate label mounted cleanly above crown
      const labelTex = createChamberLabelTexture(
        mission.missionId,
        mission.shortTitle,
        accentHex,
        maxAniso
      );
      disposableTextures.push(labelTex);
      const labelMat = new THREE.MeshBasicMaterial({
        map: labelTex,
        transparent: true,
        side: THREE.DoubleSide,
      });
      disposableMaterials.push(labelMat);
      const labelMesh = new THREE.Mesh(labelGeo, labelMat);
      labelMesh.position.set(0, 2.48, 0);
      group.add(labelMesh);

      // Invisible raycast proxy box on layer 1
      const proxy = new THREE.Mesh(proxyGeo, proxyMat);
      proxy.position.set(x, 1.35, z);
      proxy.layers.set(1);
      proxy.userData.missionId = mission.missionId;
      scene.add(proxy);
      proxyMeshes.push(proxy);

      // Part 6: Ground status aura ring (cyan when In Progress, emerald when Completed/Mastered)
      const auraMat = new THREE.MeshStandardMaterial({
        color: 0x48d597,
        emissive: 0x48d597,
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.5,
        transparent: true,
        opacity: 0.85,
      });
      disposableMaterials.push(auraMat);
      const completionAura = new THREE.Mesh(completionAuraGeo, auraMat);
      completionAura.rotation.x = Math.PI / 2;
      completionAura.position.y = 0.06;
      completionAura.visible = false;
      group.add(completionAura);

      // Part 7: Gold Mastery Crown Halo (visible when optional knowledge assessment reaches Mastered)
      const masteryMat = new THREE.MeshStandardMaterial({
        color: 0xf4b860,
        emissive: 0xf4b860,
        emissiveIntensity: 1.15,
        roughness: 0.18,
        metalness: 0.85,
        transparent: true,
        opacity: 0.95,
      });
      disposableMaterials.push(masteryMat);
      const masteryHalo = new THREE.Mesh(masteryHaloGeo, masteryMat);
      masteryHalo.rotation.x = Math.PI / 2;
      masteryHalo.position.y = 2.02;
      masteryHalo.visible = false;
      group.add(masteryHalo);

      chamberCores.set(mission.missionId, {
        core,
        ring,
        completionAura,
        masteryHalo,
        ringMat,
        coreMat,
        auraMat,
        masteryMat,
      });
      scene.add(group);
    });

    // Architectural data conduit connecting M01 -> M10
    const pathCurve = new THREE.CatmullRomCurve3(curvePoints, false, "catmullrom", 0.2);
    const tubeGeo = new THREE.TubeGeometry(pathCurve, 96, 0.08, 8, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0x42d6e8,
      emissive: 0x224c66,
      emissiveIntensity: 0.6,
      roughness: 0.35,
      metalness: 0.65,
    });
    disposableGeometries.push(tubeGeo);
    disposableMaterials.push(tubeMat);
    const conduit = new THREE.Mesh(tubeGeo, tubeMat);
    scene.add(conduit);

    // Traveling signal pulse orbs flowing along the M01 -> M10 Transformer pipeline
    const PULSE_COUNT = 6;
    const pulseOrbs: THREE.Mesh[] = [];
    for (let i = 0; i < PULSE_COUNT; i++) {
      const orb = new THREE.Mesh(pulseOrbGeo, pulseOrbMat);
      pathCurve.getPointAt(i / PULSE_COUNT, _pulsePos);
      orb.position.set(_pulsePos.x, _pulsePos.y + 0.14, _pulsePos.z);
      scene.add(orb);
      pulseOrbs.push(orb);
    }

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl && !reducedMotionRef.current;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2.2;
    controls.minPolarAngle = 0.28;
    controls.minDistance = 8;
    controls.maxDistance = 36;
    controls.target.set(0, 0.8, 0);

    // Pre-warm shaders on GPU devices
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 5-state visual updater: Locked, Available, In Progress, Completed, Mastered
    const syncChamberAppearance = (activeHovered: MissionId | null) => {
      const selected = selectedRef.current;
      chamberCores.forEach(
        ({ core, completionAura, masteryHalo, ringMat, coreMat, auraMat }, missionId) => {
          const prog = progressMapRef.current.get(missionId);
          const visualState = resolveChamberVisualState(prog);
          const isLocked = visualState === "locked";
          const isInProgress = visualState === "in_progress";
          const isDone = prog?.status === "completed";
          const isMastered = visualState === "mastered";
          const isSelected = missionId === selected;
          const isHovered = missionId === activeHovered;

          const targetScale = isSelected
            ? 1.24
            : isHovered
              ? 1.14
              : isMastered
                ? 1.12
                : isDone
                  ? 1.08
                  : isInProgress
                    ? 1.05
                    : 1.0;
          core.scale.setScalar(targetScale);

          ringMat.emissiveIntensity = isSelected
            ? 1.28
            : isHovered
              ? 0.95
              : isMastered
                ? 1.0
                : isDone
                  ? 0.82
                  : isInProgress
                    ? 0.72
                    : isLocked
                      ? 0.12
                      : 0.48;
          coreMat.emissiveIntensity = isSelected
            ? 0.95
            : isHovered
              ? 0.68
              : isMastered
                ? 0.78
                : isDone
                  ? 0.62
                  : isInProgress
                    ? 0.52
                    : isLocked
                      ? 0.08
                      : 0.35;

          // Ground aura shows cyan ring for In Progress and emerald ring for Completed
          if (isDone) {
            auraMat.color.setHex(0x48d597);
            auraMat.emissive.setHex(0x48d597);
            auraMat.emissiveIntensity = 0.92;
            completionAura.visible = true;
          } else if (isInProgress) {
            auraMat.color.setHex(0x42d6e8);
            auraMat.emissive.setHex(0x42d6e8);
            auraMat.emissiveIntensity = 0.75;
            completionAura.visible = true;
          } else {
            completionAura.visible = false;
          }

          // Elevated gold halo clearly distinguishes Mastered chambers
          masteryHalo.visible = isMastered;
        }
      );
    };

    // On-demand render scheduler with software-WebGL fence pacing & smooth signal pulses
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let transitioning = false;
    let activeHovered: MissionId | null = null;
    let elapsed = 0;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync !== "function") {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const delta = Math.min(clock.getDelta(), 0.05);
        elapsed += delta;

        if (!reducedMotionRef.current && !isSoftwareGl) {
          for (let i = 0; i < pulseOrbs.length; i++) {
            const u = (elapsed * 0.075 + i / pulseOrbs.length) % 1;
            pathCurve.getPointAt(u, _pulsePos);
            pulseOrbs[i].position.set(_pulsePos.x, _pulsePos.y + 0.14, _pulsePos.z);
          }
          chamberCores.forEach(({ core }) => {
            core.rotation.y += delta * 0.45;
          });
          renderDirty = true;
        }

        if (transitioning) {
          if (reducedMotionRef.current || isSoftwareGl) {
            controls.target.copy(_targetFocus);
            transitioning = false;
          } else {
            controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetFocus.x, 5, delta);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetFocus.y, 5, delta);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetFocus.z, 5, delta);
            if (controls.target.distanceTo(_targetFocus) < 0.03) {
              controls.target.copy(_targetFocus);
              transitioning = false;
            } else {
              renderDirty = true;
            }
          }
        }

        syncChamberAppearance(activeHovered);
        controls.enableDamping = !isSoftwareGl && !reducedMotionRef.current;
        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;
    focusMissionRef.current = (id: MissionId) => {
      const p = chamberPositions.get(id);
      if (p) {
        _targetFocus.set(p.x, 0.9, p.z);
        transitioning = true;
      }
    };

    controls.addEventListener("start", () => {
      transitioning = false;
    });
    controls.addEventListener("change", () => {
      requestRender();
    });

    // Raycasting on layer 1 (throttled hover + click selection)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    let lastHoverTime = 0;

    const getHitMission = (event: PointerEvent): MissionId | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      _mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_mouse, camera);
      const hits = raycaster.intersectObjects(proxyMeshes, false);
      if (hits.length > 0) {
        return hits[0].object.userData.missionId as MissionId;
      }
      return null;
    };

    const handlePointerMove = (event: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 45) return;
      lastHoverTime = now;
      const hit = getHitMission(event);
      if (hit !== activeHovered) {
        activeHovered = hit;
        setHoveredId(hit);
        renderer.domElement.style.cursor = hit ? "pointer" : "grab";
        requestRender();
      }
    };

    let pointerDownX = 0;
    let pointerDownY = 0;

    const handlePointerDown = (event: PointerEvent) => {
      pointerDownX = event.clientX;
      pointerDownY = event.clientY;
    };

    const handlePointerUp = (event: PointerEvent) => {
      const dist = Math.hypot(event.clientX - pointerDownX, event.clientY - pointerDownY);
      if (dist > 6) return; // drag orbit, not click
      const hit = getHitMission(event);
      if (hit) {
        onSelectRef.current(hit);
      }
    };

    renderer.domElement.addEventListener("pointermove", handlePointerMove);
    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    renderer.domElement.addEventListener("pointerup", handlePointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    // Initial render
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      controls.dispose();
      envTarget.dispose();
      disposableGeometries.forEach((g) => g.dispose());
      disposableMaterials.forEach((m) => m.dispose());
      disposableTextures.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      requestRenderRef.current = null;
      focusMissionRef.current = null;
    };
  }, [onFallbackTo2D]);

  const hoveredMission = hoveredId
    ? MISSIONS.find((m) => m.missionId === hoveredId)
    : null;
  const hoveredState = hoveredId
    ? resolveChamberVisualState(missionsProgress.find((p) => p.missionId === hoveredId))
    : null;

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[#090b10]">
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label="Interactive 3D Transformer Laboratory"
      />
      {hoveredMission && hoveredState && (
        <div className="pointer-events-none absolute top-4 left-4 rounded-lg border border-[#293241] bg-[#11151d]/95 px-3.5 py-2 text-xs text-[#f4f6fa]">
          <span className="font-mono text-[#42d6e8]">{hoveredMission.missionId}</span>
          <span className="mx-1.5 text-[#6f7a8a]" aria-hidden="true">
            ·
          </span>
          <span className="font-medium">{hoveredMission.title}</span>
          <span className="mx-1.5 text-[#6f7a8a]" aria-hidden="true">
            ·
          </span>
          <span
            className={`font-mono ${
              hoveredState === "mastered"
                ? "text-[#f4b860]"
                : hoveredState === "completed"
                  ? "text-[#48d597]"
                  : hoveredState === "in_progress"
                    ? "text-[#42d6e8]"
                    : "text-[#9aa5b5]"
            }`}
          >
            {CHAMBER_STATE_LABELS[hoveredState]}
          </span>
        </div>
      )}
    </div>
  );
}
