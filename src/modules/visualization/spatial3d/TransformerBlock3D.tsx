import { ChevronDown, ChevronUp, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { labAudio } from "../../shared/audioEngine";
import { formatVisibleToken } from "../attention/attentionArenaModel";
import { TransformerBlockLabViewModel } from "../rooms/roomAdapters";
import {
  attachStudioEnvironmentAndLights,
  createGridFloorTexture,
  createLabelSprite,
  createStudioRenderer,
  detectSoftwareWebGL,
  disposeObjectHierarchy,
  scheduleAfterDraw,
} from "./threeHelpers";

export interface Block3DStageCoord {
  stageIndex: number;
  label: string;
  sublabel: string;
  position: [number, number, number];
  accentHex: number;
  accentCss: string;
}

/**
 * Pure 3D coordinates for the 7 Pre-LayerNorm Transformer Block stages along the X pipeline
 * with elevated Residual Skip Highways arching over Attention (0 -> 3) and FFN (3 -> 6).
 */
export function getTransformerBlock3DLayout(): {
  stages: Block3DStageCoord[];
  residual1ControlPoints: [number, number, number][];
  residual2ControlPoints: [number, number, number][];
} {
  const stages: Block3DStageCoord[] = [
    {
      stageIndex: 0,
      label: "Input X",
      sublabel: "[S, 8]",
      position: [-6.0, 0.9, 0],
      accentHex: 0x42d6e8,
      accentCss: "#42d6e8",
    },
    {
      stageIndex: 1,
      label: "LN1",
      sublabel: "Pre-Norm",
      position: [-4.0, 0.9, 0.85],
      accentHex: 0x7c8cff,
      accentCss: "#7c8cff",
    },
    {
      stageIndex: 2,
      label: "Causal MHA",
      sublabel: "2 Heads",
      position: [-2.0, 0.9, 1.1],
      accentHex: 0x7c8cff,
      accentCss: "#7c8cff",
    },
    {
      stageIndex: 3,
      label: "Add ⊕ Res 1",
      sublabel: "X + MHA",
      position: [0.0, 0.9, 0],
      accentHex: 0x48d597,
      accentCss: "#48d597",
    },
    {
      stageIndex: 4,
      label: "LN2",
      sublabel: "Pre-Norm",
      position: [2.0, 0.9, 0.85],
      accentHex: 0xa78bfa,
      accentCss: "#a78bfa",
    },
    {
      stageIndex: 5,
      label: "FFN",
      sublabel: "8→32→8",
      position: [4.0, 0.9, 1.1],
      accentHex: 0xf4b860,
      accentCss: "#f4b860",
    },
    {
      stageIndex: 6,
      label: "Add ⊕ Res 2",
      sublabel: "X₁ + FFN",
      position: [6.0, 0.9, 0],
      accentHex: 0x48d597,
      accentCss: "#48d597",
    },
  ];

  return {
    stages,
    // Residual skip highways arch cleanly above & behind (Y = 2.45, Z = -1.2) so skip connections are unmistakably spatial
    residual1ControlPoints: [
      [-6.0, 0.9, 0],
      [-4.2, 2.35, -1.25],
      [-1.8, 2.35, -1.25],
      [0.0, 0.9, 0],
    ],
    residual2ControlPoints: [
      [0.0, 0.9, 0],
      [1.8, 2.35, -1.25],
      [4.2, 2.35, -1.25],
      [6.0, 0.9, 0],
    ],
  };
}

export interface TransformerBlock3DProps {
  vm: TransformerBlockLabViewModel;
  activeStageIndex: number;
  reducedMotion: boolean;
  onSelectStage: (stageIndex: number) => void;
}

const _mouse = new THREE.Vector2();
const _pt = new THREE.Vector3();

/**
 * Interactive Three.js 3D Pre-LayerNorm Transformer Block Pipeline (M07).
 * - Shows separate Attention & FFN processing lanes plus elevated 3D Residual Skip Highways.
 * - Click any 3D stage node to inspect its exact 8D vector below.
 * - Live signal pulses stream along both the main sub-layer path AND residual skip highways.
 */
export function TransformerBlock3D({
  vm,
  activeStageIndex,
  reducedMotion,
  onSelectStage,
}: TransformerBlock3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [highlightResiduals, setHighlightResiduals] = useState(true);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const stateRef = useRef({ activeStageIndex, reducedMotion, highlightResiduals });
  stateRef.current = { activeStageIndex, reducedMotion, highlightResiduals };

  const onSelectStageRef = useRef(onSelectStage);
  onSelectStageRef.current = onSelectStage;

  const resetCamRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const { supported, isSoftwareGl } = detectSoftwareWebGL();
    if (!supported) {
      setWebglUnavailable(true);
      return;
    }

    const width = container.clientWidth || 780;
    const height = container.clientHeight || 390;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0.2, 5.2, 10.6);

    const renderer = createStudioRenderer(width, height, isSoftwareGl);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const { envTarget } = attachStudioEnvironmentAndLights(scene, renderer, 0x0b0f18, 0.02);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const floorTex = createGridFloorTexture(maxAniso);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 22),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.88,
        metalness: 0.12,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const layout = getTransformerBlock3DLayout();

    // Main processing path curve through all 7 stages
    const mainCurve = new THREE.CatmullRomCurve3(
      layout.stages.map((st) => new THREE.Vector3(...st.position))
    );
    const mainTube = new THREE.Mesh(
      new THREE.TubeGeometry(mainCurve, 64, 0.055, 8, false),
      new THREE.MeshStandardMaterial({
        color: 0x7c8cff,
        emissive: 0x7c8cff,
        emissiveIntensity: 0.35,
        roughness: 0.3,
        metalness: 0.6,
      })
    );
    scene.add(mainTube);

    // Elevated 3D Residual Skip Highways (X -> Add 1 and X1 -> Add 2)
    const res1Curve = new THREE.CatmullRomCurve3(
      layout.residual1ControlPoints.map((p) => new THREE.Vector3(...p))
    );
    const res2Curve = new THREE.CatmullRomCurve3(
      layout.residual2ControlPoints.map((p) => new THREE.Vector3(...p))
    );

    const resMat1 = new THREE.MeshStandardMaterial({
      color: 0x48d597,
      emissive: 0x48d597,
      emissiveIntensity: 0.65,
      roughness: 0.22,
      metalness: 0.55,
    });
    const resMat2 = resMat1.clone();
    const resTube1 = new THREE.Mesh(new THREE.TubeGeometry(res1Curve, 40, 0.072, 10, false), resMat1);
    const resTube2 = new THREE.Mesh(new THREE.TubeGeometry(res2Curve, 40, 0.072, 10, false), resMat2);
    scene.add(resTube1, resTube2);

    // Floating Residual Skip Highway labels
    const res1Lbl = createLabelSprite("Residual Skip 1", "+X Identity Highway", "#48d597", maxAniso, 2.0, 0.58);
    res1Lbl.sprite.position.set(-3.0, 2.95, -1.25);
    const res2Lbl = createLabelSprite("Residual Skip 2", "+X₁ Identity Highway", "#48d597", maxAniso, 2.0, 0.58);
    res2Lbl.sprite.position.set(3.0, 2.95, -1.25);
    scene.add(res1Lbl.sprite, res2Lbl.sprite);

    // Build 7 composite 3D stage stations (distinct geometry per operation type)
    const clickableMeshes: THREE.Mesh[] = [];
    const stageCoreMeshes: THREE.Mesh[] = [];
    const stageHaloRings: THREE.Mesh[] = [];

    for (const st of layout.stages) {
      const grp = new THREE.Group();
      grp.position.set(st.position[0], 0, st.position[2]);

      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.66, 0.22, 20),
        new THREE.MeshStandardMaterial({ color: 0x161d2b, roughness: 0.6, metalness: 0.45 })
      );
      pedestal.position.y = 0.11;
      pedestal.receiveShadow = true;

      let coreGeom: THREE.BufferGeometry;
      if (st.stageIndex === 2) {
        // Multi-Head Attention Core: faceted icosahedron
        coreGeom = new THREE.IcosahedronGeometry(0.46, 0);
      } else if (st.stageIndex === 5) {
        // FFN 8->32->8 Expansion Core: wider crystalline prism
        coreGeom = new THREE.BoxGeometry(0.92, 0.72, 0.72);
      } else if (st.stageIndex === 3 || st.stageIndex === 6) {
        // Residual Summation Junction ⊕: torus knot / sphere core
        coreGeom = new THREE.SphereGeometry(0.36, 18, 18);
      } else {
        // Input / LayerNorm Gate
        coreGeom = new THREE.OctahedronGeometry(0.34, 0);
      }

      const coreMat = new THREE.MeshStandardMaterial({
        color: st.accentHex,
        emissive: st.accentHex,
        emissiveIntensity: 0.32,
        roughness: 0.22,
        metalness: 0.6,
      });
      const core = new THREE.Mesh(coreGeom, coreMat);
      core.position.y = st.position[1];
      core.castShadow = true;
      stageCoreMeshes.push(core);

      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.56, 0.032, 10, 32),
        new THREE.MeshStandardMaterial({
          color: 0xf4b860,
          emissive: 0xf4b860,
          emissiveIntensity: 0.85,
          roughness: 0.2,
          metalness: 0.8,
        })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.26;
      halo.visible = st.stageIndex === activeStageIndex;
      stageHaloRings.push(halo);

      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(0.68, 10, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.y = st.position[1];
      hit.userData.stageIndex = st.stageIndex;
      clickableMeshes.push(hit);

      const { sprite } = createLabelSprite(st.label, st.sublabel, st.accentCss, maxAniso, 1.55, 0.54);
      sprite.position.set(0, 1.75, 0);

      grp.add(pedestal, core, halo, hit, sprite);
      scene.add(grp);
    }

    // Traveling Signal Pulses: 2 on main pipeline + 2 on elevated residual skip highways
    const makePulse = (color: number, radius = 0.12) =>
      new THREE.Mesh(
        new THREE.SphereGeometry(radius, 14, 14),
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 1.5,
          roughness: 0.1,
        })
      );

    const mainPulseA = makePulse(0x7c8cff, 0.13);
    const mainPulseB = makePulse(0xf4b860, 0.11);
    const resPulse1 = makePulse(0x48d597, 0.125);
    const resPulse2 = makePulse(0x48d597, 0.125);
    scene.add(mainPulseA, mainPulseB, resPulse1, resPulse2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl && !stateRef.current.reducedMotion;
    controls.dampingFactor = 0.07;
    controls.minDistance = 5.5;
    controls.maxDistance = 19;
    controls.target.set(0, 1.1, 0);

    resetCamRef.current = () => {
      camera.position.set(0.2, 5.2, 10.6);
      controls.target.set(0, 1.1, 0);
      controls.update();
    };

    const raycaster = new THREE.Raycaster();
    let downX = 0;
    let downY = 0;
    const onDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_mouse, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.stageIndex;
        if (typeof idx === "number") {
          labAudio.play("select");
          onSelectStageRef.current(idx);
        }
      }
    };
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointerup", onUp);

    const onLost = (e: Event) => {
      e.preventDefault();
      setWebglUnavailable(true);
    };
    renderer.domElement.addEventListener("webglcontextlost", onLost);

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth || 780;
      const h = container.clientHeight || 390;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    const clock = new THREE.Clock();

    const tick = () => {
      if (disposed) return;
      const elapsed = clock.getElapsedTime();
      const s = stateRef.current;

      // Sync active stage highlight ring & emissive glow
      for (let i = 0; i < stageCoreMeshes.length; i++) {
        const active = i === s.activeStageIndex;
        stageHaloRings[i].visible = active;
        const mat = stageCoreMeshes[i].material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = active ? 0.95 : i < s.activeStageIndex ? 0.48 : 0.22;
        if (!s.reducedMotion) {
          stageCoreMeshes[i].rotation.y = elapsed * (active ? 1.1 : 0.35) + i * 0.4;
        }
      }

      // Residual highway prominence toggle
      resMat1.emissiveIntensity = s.highlightResiduals ? 0.85 : 0.15;
      resMat2.emissiveIntensity = s.highlightResiduals ? 0.85 : 0.15;

      // Animated signal pulses along main path and residual skip highways
      const uMainA = s.reducedMotion ? s.activeStageIndex / 6 : (elapsed * 0.24) % 1;
      const uMainB = s.reducedMotion ? Math.min(1, s.activeStageIndex / 6 + 0.08) : (elapsed * 0.24 + 0.5) % 1;
      mainCurve.getPoint(uMainA, _pt);
      mainPulseA.position.copy(_pt);
      mainCurve.getPoint(uMainB, _pt);
      mainPulseB.position.copy(_pt);

      const uRes = s.reducedMotion ? 0.5 : (elapsed * 0.42) % 1;
      res1Curve.getPoint(uRes, _pt);
      resPulse1.position.copy(_pt);
      res2Curve.getPoint((uRes + 0.35) % 1, _pt);
      resPulse2.position.copy(_pt);

      controls.enableDamping = !isSoftwareGl && !s.reducedMotion;
      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        scheduleAfterDraw(
          renderer,
          tick,
          (id) => {
            timerId = id;
          },
          () => disposed
        );
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointerup", onUp);
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      controls.dispose();
      disposeObjectHierarchy(scene);
      envTarget.dispose();
      floorTex.dispose();
      renderer.dispose();
    };
  }, []);

  if (webglUnavailable) {
    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 text-xs text-[var(--text-secondary)]">
        3D pipeline viewport unavailable in this browser context. All 7 Pre-LayerNorm stages and
        exact element-wise residual tables remain interactive below.
      </div>
    );
  }

  return (
    <div className="relative h-[390px] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[#0b0f18]">
      <div
        ref={containerRef}
        className="h-full w-full"
        role="img"
        aria-label="3D Pre-LayerNorm Transformer Block Pipeline with elevated Residual Skip Highways"
      />

      <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-[#293241] bg-[#11151d]/95 px-3 py-2 text-[11px] text-[#f4f6fa]">
        <p className="font-mono font-semibold text-[#48d597]">
          3D Block {vm.blockIndex} Pipeline · Token &ldquo;{formatVisibleToken(vm.selectedToken.text)}&rdquo;
        </p>
        <p className="mt-0.5 text-[#a0aab8]">
          Green arches = Residual Skip Highways · Click any 3D stage to inspect its exact 8D vector
        </p>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-3 flex flex-col items-center px-3">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="pointer-events-auto mb-1 inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#293241] bg-[#11151d] px-2.5 py-0.5 text-[11px] font-medium text-[#a0aab8] hover:text-[#f4f6fa]"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3 w-3" aria-hidden="true" />
              Controls
            </>
          ) : (
            <>
              <ChevronDown className="h-3 w-3" aria-hidden="true" />
              Hide Controls
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-[#293241] bg-[#11151d] px-3 py-2 text-[11px] text-[#f4f6fa]">
            <button
              type="button"
              onClick={() => {
                labAudio.play("select");
                setHighlightResiduals((v) => !v);
              }}
              aria-pressed={highlightResiduals}
              className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 font-medium transition-colors ${
                highlightResiduals
                  ? "bg-[#48d597] font-semibold text-slate-950"
                  : "border border-[#293241] bg-[#191f2a] text-[#a0aab8] hover:text-[#f4f6fa]"
              }`}
            >
              {highlightResiduals ? "Residual Highways: Highlighted" : "Highlight Residual Skips"}
            </button>

            <button
              type="button"
              onClick={() => resetCamRef.current?.()}
              className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-[#293241] bg-[#191f2a] px-2.5 py-1 text-[#a0aab8] hover:text-[#f4f6fa]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reset View
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
