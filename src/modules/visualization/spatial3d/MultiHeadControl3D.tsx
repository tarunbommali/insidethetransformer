import { ChevronDown, ChevronUp, Play, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { labAudio } from "../../shared/audioEngine";
import { formatVisibleToken } from "../attention/attentionArenaModel";
import { MultiHeadViewModel } from "../rooms/roomAdapters";
import {
  attachStudioEnvironmentAndLights,
  createGridFloorTexture,
  createLabelSprite,
  createStudioRenderer,
  detectSoftwareWebGL,
  disposeObjectHierarchy,
  scheduleAfterDraw,
} from "./threeHelpers";

/**
 * Pure spatial layout math for M06 — Multi-Head Control Room 3D.
 * Places Head 0 (left chamber) and Head 1 (right chamber) in parallel, converging to Concat [8] -> W_O.
 */
export function computeMultiHeadChamberPositions(sequenceLength: number): {
  head0Tokens: [number, number, number][];
  head1Tokens: [number, number, number][];
  concatNode: [number, number, number];
  woNode: [number, number, number];
} {
  const head0Tokens: [number, number, number][] = [];
  const head1Tokens: [number, number, number][] = [];
  const count = Math.max(1, sequenceLength);
  const spread = Math.min(2.6, 0.72 * Math.max(1, count - 1));

  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1) - 0.5;
    const z = t * spread;
    head0Tokens.push([-2.8, 0.75, z]);
    head1Tokens.push([2.8, 0.75, z]);
  }

  return {
    head0Tokens,
    head1Tokens,
    concatNode: [0, 0.85, 2.5],
    woNode: [0, 0.85, 4.15],
  };
}

export interface MultiHeadControl3DProps {
  vm: MultiHeadViewModel;
  reducedMotion: boolean;
  onSelectToken: (index: number) => void;
}

const _mouse = new THREE.Vector2();
const _curvePoint = new THREE.Vector3();

/**
 * Interactive 3D Parallel Multi-Head Attention Environment (M06).
 * - Two spatially separate chambers: Head 0 (d0–d3) on Left, Head 1 (d4–d7) on Right.
 * - Live causal attention arcs sized by exact softmax probabilities (0 arcs for masked future tokens).
 * - Animated signal pulses along both heads simultaneously + interactive Concat -> W_O merge stream.
 */
export function MultiHeadControl3D({
  vm,
  reducedMotion,
  onSelectToken,
}: MultiHeadControl3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [concatAnimating, setConcatAnimating] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const stateRef = useRef({ vm, reducedMotion, concatAnimating });
  stateRef.current = { vm, reducedMotion, concatAnimating };

  const onSelectRef = useRef(onSelectToken);
  onSelectRef.current = onSelectToken;

  const rebuildRef = useRef<(() => void) | null>(null);
  const resetCamRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    rebuildRef.current?.();
  }, [vm]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const { supported, isSoftwareGl } = detectSoftwareWebGL();
    if (!supported) {
      setWebglUnavailable(true);
      return;
    }

    const width = container.clientWidth || 760;
    const height = container.clientHeight || 400;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 5.6, 8.6);

    const renderer = createStudioRenderer(width, height, isSoftwareGl);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const { envTarget } = attachStudioEnvironmentAndLights(scene, renderer, 0x0b0f18, 0.024);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Precision grid floor
    const floorTex = createGridFloorTexture(maxAniso);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 26),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.88,
        metalness: 0.12,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Two grounded spatial platforms for Head 0 (left) and Head 1 (right)
    const buildPlatform = (x: number, accentHex: number, title: string, sub: string, css: string) => {
      const grp = new THREE.Group();
      grp.position.set(x, 0, 0);

      const base = new THREE.Mesh(
        new THREE.BoxGeometry(2.7, 0.16, 3.9),
        new THREE.MeshStandardMaterial({
          color: 0x161d2b,
          roughness: 0.65,
          metalness: 0.4,
        })
      );
      base.position.y = 0.08;
      base.receiveShadow = true;

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(2.78, 0.04, 3.98),
        new THREE.MeshStandardMaterial({
          color: accentHex,
          emissive: accentHex,
          emissiveIntensity: 0.45,
          roughness: 0.25,
          metalness: 0.7,
        })
      );
      trim.position.y = 0.17;

      const { sprite } = createLabelSprite(title, sub, css, maxAniso, 2.2, 0.72);
      sprite.position.set(0, 2.25, -1.55);

      grp.add(base, trim, sprite);
      scene.add(grp);
    };

    buildPlatform(-2.8, 0x7c8cff, "Head 0 Chamber", "d0–d3 · [S, 4]", "#7c8cff");
    buildPlatform(2.8, 0x42d6e8, "Head 1 Chamber", "d4–d7 · [S, 4]", "#42d6e8");

    // Central Concat [8] & W_O Projection assemblies
    const buildMergeStation = (
      z: number,
      accentHex: number,
      title: string,
      sub: string,
      css: string
    ) => {
      const grp = new THREE.Group();
      grp.position.set(0, 0, z);

      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.82, 0.24, 24),
        new THREE.MeshStandardMaterial({ color: 0x182030, roughness: 0.55, metalness: 0.5 })
      );
      pedestal.position.y = 0.12;

      const prism = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.42, 0),
        new THREE.MeshStandardMaterial({
          color: accentHex,
          emissive: accentHex,
          emissiveIntensity: 0.5,
          roughness: 0.2,
          metalness: 0.65,
        })
      );
      prism.position.y = 0.85;

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.03, 12, 32),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.9 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.85;

      const { sprite } = createLabelSprite(title, sub, css, maxAniso, 1.9, 0.62);
      sprite.position.set(0, 1.8, 0);

      grp.add(pedestal, prism, ring, sprite);
      scene.add(grp);
      return prism;
    };

    const concatPrism = buildMergeStation(2.5, 0xa78bfa, "Concat [8]", "Head 0 ∥ Head 1", "#a78bfa");
    const woPrism = buildMergeStation(4.15, 0x48d597, "W_O Projection", "MHA Output [8]", "#48d597");

    // Static convergence conduits: Head 0 -> Concat, Head 1 -> Concat, Concat -> W_O
    const h0ToConcatCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.8, 0.85, 1.7),
      new THREE.Vector3(-1.55, 1.05, 2.2),
      new THREE.Vector3(0, 0.85, 2.5),
    ]);
    const h1ToConcatCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.8, 0.85, 1.7),
      new THREE.Vector3(1.55, 1.05, 2.2),
      new THREE.Vector3(0, 0.85, 2.5),
    ]);
    const concatToWoCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.85, 2.5),
      new THREE.Vector3(0, 1.0, 3.32),
      new THREE.Vector3(0, 0.85, 4.15),
    ]);

    const addConduit = (curve: THREE.CatmullRomCurve3, color: number) => {
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 24, 0.045, 8, false),
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.35,
          roughness: 0.3,
          metalness: 0.6,
        })
      );
      scene.add(tube);
    };
    addConduit(h0ToConcatCurve, 0x7c8cff);
    addConduit(h1ToConcatCurve, 0x42d6e8);
    addConduit(concatToWoCurve, 0x48d597);

    // Concatenation packet orbs
    const makePacketOrb = (color: number) =>
      new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 14, 14),
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 1.4,
          roughness: 0.15,
        })
      );
    const h0Packet = makePacketOrb(0x7c8cff);
    const h1Packet = makePacketOrb(0x42d6e8);
    const woPacket = makePacketOrb(0x48d597);
    scene.add(h0Packet, h1Packet, woPacket);

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl && !stateRef.current.reducedMotion;
    controls.dampingFactor = 0.07;
    controls.minDistance = 4.5;
    controls.maxDistance = 16;
    controls.target.set(0, 0.8, 1.0);

    resetCamRef.current = () => {
      camera.position.set(0, 5.6, 8.6);
      controls.target.set(0, 0.8, 1.0);
      controls.update();
    };

    interface PulseTrack {
      curve: THREE.QuadraticBezierCurve3;
      orb: THREE.Mesh;
      speed: number;
      phase: number;
    }

    let clickableMeshes: THREE.Mesh[] = [];
    let pulseTracks: PulseTrack[] = [];

    const rebuildDynamic = () => {
      const { vm: cur } = stateRef.current;
      disposeObjectHierarchy(dynamicGroup);
      dynamicGroup.clear();
      clickableMeshes = [];
      pulseTracks = [];

      const layout = computeMultiHeadChamberPositions(cur.tokens.length);

      const renderHeadChamber = (headIdx: 0 | 1) => {
        const head = cur.heads[headIdx];
        const positions = headIdx === 0 ? layout.head0Tokens : layout.head1Tokens;
        const accentHex = headIdx === 0 ? 0x7c8cff : 0x42d6e8;
        const accentCss = headIdx === 0 ? "#7c8cff" : "#42d6e8";

        // Token pillars inside this head's chamber
        for (let i = 0; i < cur.tokens.length; i++) {
          const [px, py, pz] = positions[i];
          const isSelected = i === cur.selectedIndex;
          const isMaskedFuture = i > cur.selectedIndex;

          const nodeGroup = new THREE.Group();
          nodeGroup.position.set(px, 0, pz);

          const pillar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.16, 0.2, 0.42, 16),
            new THREE.MeshStandardMaterial({
              color: isSelected ? accentHex : 0x222c3d,
              roughness: 0.45,
              metalness: 0.55,
            })
          );
          pillar.position.y = 0.38;

          const headSphere = new THREE.Mesh(
            new THREE.SphereGeometry(isSelected ? 0.2 : 0.14, 16, 16),
            new THREE.MeshStandardMaterial({
              color: isMaskedFuture ? 0x475569 : accentHex,
              emissive: isMaskedFuture ? 0x000000 : accentHex,
              emissiveIntensity: isSelected ? 0.75 : 0.28,
              roughness: 0.22,
              metalness: 0.5,
            })
          );
          headSphere.position.y = py;

          const hit = new THREE.Mesh(
            new THREE.SphereGeometry(0.36, 10, 10),
            new THREE.MeshBasicMaterial({ visible: false })
          );
          hit.position.y = py;
          hit.userData.tokenIndex = i;
          clickableMeshes.push(hit);

          const { sprite } = createLabelSprite(
            formatVisibleToken(cur.tokens[i].text),
            isMaskedFuture
              ? "Masked"
              : `${(head.weightsMatrix[cur.selectedIndex][i] * 100).toFixed(0)}%`,
            isSelected ? "#f4b860" : accentCss,
            maxAniso,
            1.15,
            0.42
          );
          sprite.position.set(headIdx === 0 ? -0.78 : 0.78, py + 0.16, 0);

          nodeGroup.add(pillar, headSphere, hit, sprite);
          dynamicGroup.add(nodeGroup);
        }

        // Real causal attention arcs for the selected query token (only j <= selectedIndex)
        const qPos = positions[cur.selectedIndex];
        const qVec = new THREE.Vector3(qPos[0], qPos[1], qPos[2]);
        for (let j = 0; j <= cur.selectedIndex; j++) {
          const weight = head.weightsMatrix[cur.selectedIndex][j];
          if (weight < 0.01) continue;
          const kPos = positions[j];
          const kVec = new THREE.Vector3(kPos[0], kPos[1], kPos[2]);
          const mid = kVec.clone().lerp(qVec, 0.5);
          mid.y += 0.55 + weight * 1.15;
          if (j === cur.selectedIndex) {
            mid.x += headIdx === 0 ? 0.45 : -0.45;
          }

          const curve = new THREE.QuadraticBezierCurve3(kVec, mid, qVec);
          const radius = 0.018 + weight * 0.055;
          const arcMesh = new THREE.Mesh(
            new THREE.TubeGeometry(curve, 22, radius, 8, false),
            new THREE.MeshStandardMaterial({
              color: accentHex,
              emissive: accentHex,
              emissiveIntensity: 0.3 + weight * 0.8,
              transparent: true,
              opacity: 0.45 + weight * 0.5,
              roughness: 0.25,
            })
          );
          dynamicGroup.add(arcMesh);

          const orb = makePacketOrb(0xf4b860);
          orb.scale.setScalar(0.55 + weight * 0.45);
          dynamicGroup.add(orb);
          pulseTracks.push({
            curve,
            orb,
            speed: 0.45 + weight * 0.65,
            phase: j * 0.27 + headIdx * 0.5,
          });
        }
      };

      renderHeadChamber(0);
      renderHeadChamber(1);
    };

    rebuildRef.current = rebuildDynamic;
    rebuildDynamic();

    // Click raycasting on token nodes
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
        const idx = hits[0].object.userData.tokenIndex;
        if (typeof idx === "number") {
          labAudio.play("select");
          onSelectRef.current(idx);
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
      const w = container.clientWidth || 760;
      const h = container.clientHeight || 400;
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

      // Attention head signal pulses
      for (const track of pulseTracks) {
        const u = s.reducedMotion ? 0.55 : (elapsed * track.speed + track.phase) % 1;
        track.curve.getPoint(u, _curvePoint);
        track.orb.position.copy(_curvePoint);
      }

      // Parallel Concatenation -> W_O packet stream
      const concatPhase = s.reducedMotion || !s.concatAnimating ? 0.5 : (elapsed * 0.55) % 1;
      h0ToConcatCurve.getPoint(concatPhase, _curvePoint);
      h0Packet.position.copy(_curvePoint);
      h1ToConcatCurve.getPoint(concatPhase, _curvePoint);
      h1Packet.position.copy(_curvePoint);

      const woPhase = s.reducedMotion || !s.concatAnimating ? 0.5 : (elapsed * 0.55 + 0.5) % 1;
      concatToWoCurve.getPoint(woPhase, _curvePoint);
      woPacket.position.copy(_curvePoint);

      if (!s.reducedMotion) {
        concatPrism.rotation.y = elapsed * 0.65;
        woPrism.rotation.y = -elapsed * 0.65;
      }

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
        3D WebGL viewport unavailable in this browser context. All exact 2D multi-head attention
        matrices, Head 0 / Head 1 outputs, and W_O projections remain fully interactive below.
      </div>
    );
  }

  return (
    <div className="relative h-[400px] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[#0b0f18]">
      <div
        ref={containerRef}
        className="h-full w-full"
        role="img"
        aria-label="3D Parallel Multi-Head Attention Control Room comparing Head 0 and Head 1 flowing into Concat and W_O"
      />

      <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-[#293241] bg-[#11151d]/95 px-3 py-2 text-[11px] text-[#f4f6fa]">
        <p className="font-mono font-semibold text-[#42d6e8]">
          Parallel 3D Attention Heads (Block {vm.blockIndex})
        </p>
        <p className="mt-0.5 text-[#a0aab8]">
          Arc thickness = exact softmax weight · Click any token node to shift query focus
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
                labAudio.play("pulse");
                setConcatAnimating((v) => !v);
              }}
              aria-pressed={concatAnimating}
              className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 font-medium transition-colors ${
                concatAnimating
                  ? "bg-[#a78bfa] font-semibold text-slate-950"
                  : "border border-[#293241] bg-[#191f2a] text-[#a0aab8] hover:text-[#f4f6fa]"
              }`}
            >
              <Play className="h-3 w-3" aria-hidden="true" />
              {concatAnimating ? "Concatenation Stream: On" : "Animate Concatenation"}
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
