import { ChevronDown, ChevronUp, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { labAudio } from "../../shared/audioEngine";
import { TokenInfo } from "../../shared/types";
import { formatVisibleToken } from "../attention/attentionArenaModel";
import {
  attachStudioEnvironmentAndLights,
  createGridFloorTexture,
  createLabelSprite,
  createStudioRenderer,
  detectSoftwareWebGL,
  disposeObjectHierarchy,
  scheduleAfterDraw,
} from "./threeHelpers";

export type AxisTripleId = "d0_d1_d2" | "d3_d4_d5" | "d5_d6_d7";
export type EmbeddingDisplayMode = "combined" | "token_only";

export const AXIS_TRIPLES: Record<AxisTripleId, { indices: [number, number, number]; label: string }> = {
  d0_d1_d2: { indices: [0, 1, 2], label: "d0, d1, d2" },
  d3_d4_d5: { indices: [3, 4, 5], label: "d3, d4, d5" },
  d5_d6_d7: { indices: [5, 6, 7], label: "d5, d6, d7" },
};

export interface Embedding3DNode {
  tokenIndex: number;
  token: TokenInfo;
  tokenPos3D: [number, number, number];
  combinedPos3D: [number, number, number];
}

/**
 * Pure deterministic 8D -> 3D explicit axis projection helper.
 * Scales actual 8D values uniformly so spatial distances preserve exact proportions on the chosen 3 axes.
 */
export function buildEmbedding3DNodes(
  tokens: TokenInfo[],
  tokenVectors: number[][],
  combinedVectors: number[][],
  axisTriple: AxisTripleId
): { nodes: Embedding3DNode[]; scaleFactor: number } {
  const [ix, iy, iz] = AXIS_TRIPLES[axisTriple].indices;
  let maxAbs = 0.05;
  for (let i = 0; i < tokens.length; i++) {
    const tv = tokenVectors[i] ?? [];
    const cv = combinedVectors[i] ?? [];
    maxAbs = Math.max(
      maxAbs,
      Math.abs(tv[ix] ?? 0),
      Math.abs(tv[iy] ?? 0),
      Math.abs(tv[iz] ?? 0),
      Math.abs(cv[ix] ?? 0),
      Math.abs(cv[iy] ?? 0),
      Math.abs(cv[iz] ?? 0)
    );
  }

  const scaleFactor = 2.6 / maxAbs;
  const nodes: Embedding3DNode[] = tokens.map((token, tokenIndex) => {
    const tv = tokenVectors[tokenIndex] ?? [0, 0, 0, 0, 0, 0, 0, 0];
    const cv = combinedVectors[tokenIndex] ?? [0, 0, 0, 0, 0, 0, 0, 0];
    return {
      tokenIndex,
      token,
      tokenPos3D: [
        (tv[ix] ?? 0) * scaleFactor,
        (tv[iy] ?? 0) * scaleFactor,
        (tv[iz] ?? 0) * scaleFactor,
      ],
      combinedPos3D: [
        (cv[ix] ?? 0) * scaleFactor,
        (cv[iy] ?? 0) * scaleFactor,
        (cv[iz] ?? 0) * scaleFactor,
      ],
    };
  });

  return { nodes, scaleFactor };
}

export function euclideanDistance8D(a: number[], b: number[]): number {
  let sumSq = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const diff = a[i] - b[i];
    sumSq += diff * diff;
  }
  return Math.sqrt(sumSq);
}

export interface EmbeddingUniverse3DProps {
  tokens: TokenInfo[];
  tokenVectors: number[][];
  combinedVectors: number[][];
  selectedIndex: number;
  compareIndex: number;
  pairCosineCombined: number;
  pairCosineToken: number;
  reducedMotion: boolean;
  onSelectToken: (index: number) => void;
  onFallbackTo2D: () => void;
}

// Reusable scratch math objects outside animation loop (zero GC)
const _mouse = new THREE.Vector2();
const _targetPos = new THREE.Vector3();
const _originVec = new THREE.Vector3(0, 0, 0);
const _pulsePos = new THREE.Vector3();

/**
 * Real interactive Three.js 3D Vector Space for M02 — Embedding Universe.
 * - Orbit/zoom around real 8D vectors explicitly projected onto chosen 3D axes.
 * - Raycast click-to-select tokens with composite multi-part 3D beacons.
 * - Highlight glowing 3D distance beam between Selected & Compare tokens.
 * - Smoothly animate vector positions between Token Embedding (E_token) and Combined (E_token + E_pos).
 */
export function EmbeddingUniverse3D({
  tokens,
  tokenVectors,
  combinedVectors,
  selectedIndex,
  compareIndex,
  pairCosineCombined,
  pairCosineToken,
  reducedMotion,
  onSelectToken,
  onFallbackTo2D,
}: EmbeddingUniverse3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [axisTriple, setAxisTriple] = useState<AxisTripleId>("d0_d1_d2");
  const [displayMode, setDisplayMode] = useState<EmbeddingDisplayMode>("combined");
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const stateRef = useRef({
    tokens,
    tokenVectors,
    combinedVectors,
    selectedIndex,
    compareIndex,
    axisTriple,
    displayMode,
    reducedMotion,
  });
  stateRef.current = {
    tokens,
    tokenVectors,
    combinedVectors,
    selectedIndex,
    compareIndex,
    axisTriple,
    displayMode,
    reducedMotion,
  };

  const onSelectRef = useRef(onSelectToken);
  onSelectRef.current = onSelectToken;

  const rebuildSceneRef = useRef<(() => void) | null>(null);
  const resetCameraRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    rebuildSceneRef.current?.();
  }, [tokens, tokenVectors, combinedVectors, selectedIndex, compareIndex, axisTriple, displayMode]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const { supported, isSoftwareGl } = detectSoftwareWebGL();
    if (!supported) {
      onFallbackTo2D();
      return;
    }

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 440;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(5.4, 4.1, 6.2);

    const renderer = createStudioRenderer(width, height, isSoftwareGl);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const { envTarget } = attachStudioEnvironmentAndLights(scene, renderer, 0x0b0f18, 0.03);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Grounded precision grid plane below the vector space
    const floorTex = createGridFloorTexture(maxAniso);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.88,
      metalness: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -3.1;
    floor.receiveShadow = true;
    scene.add(floor);

    // Coordinate origin hub (composite 3-part assembly)
    const originGroup = new THREE.Group();
    const originCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 1),
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.85,
        roughness: 0.22,
      })
    );
    const originRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.02, 12, 32),
      new THREE.MeshStandardMaterial({
        color: 0x42d6e8,
        emissive: 0x42d6e8,
        emissiveIntensity: 0.45,
        metalness: 0.5,
        roughness: 0.3,
      })
    );
    originRing.rotation.x = Math.PI / 2;
    originGroup.add(originCore, originRing);
    scene.add(originGroup);

    // Three explicit coordinate axes
    const axesGroup = new THREE.Group();
    const axisSpecs: { dir: THREE.Vector3; color: number }[] = [
      { dir: new THREE.Vector3(3.1, 0, 0), color: 0x7c8cff },
      { dir: new THREE.Vector3(0, 3.1, 0), color: 0x42d6e8 },
      { dir: new THREE.Vector3(0, 0, 3.1), color: 0xa78bfa },
    ];
    for (const spec of axisSpecs) {
      const neg = spec.dir.clone().negate();
      const geom = new THREE.BufferGeometry().setFromPoints([neg, spec.dir]);
      const line = new THREE.Line(
        geom,
        new THREE.LineBasicMaterial({ color: spec.color, transparent: true, opacity: 0.5 })
      );
      axesGroup.add(line);
    }
    scene.add(axesGroup);

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    // Orbit controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl && !stateRef.current.reducedMotion;
    controls.dampingFactor = 0.07;
    controls.minDistance = 3.2;
    controls.maxDistance = 14;
    controls.target.set(0, 0, 0);

    resetCameraRef.current = () => {
      camera.position.set(5.4, 4.1, 6.2);
      controls.target.set(0, 0, 0);
      controls.update();
    };

    interface NodeRuntime {
      tokenIndex: number;
      group: THREE.Group;
      rayLine: THREE.Line;
      dropLine: THREE.Line;
      currentPos: THREE.Vector3;
      targetPos: THREE.Vector3;
      hitMesh: THREE.Mesh;
    }

    let nodeRuntimes: NodeRuntime[] = [];
    let distanceLine: THREE.Line | null = null;
    let pulseOrb: THREE.Mesh | null = null;
    let axisLabelSprites: THREE.Sprite[] = [];

    const rebuildDynamicObjects = () => {
      const s = stateRef.current;
      const prevPositions = new Map<number, THREE.Vector3>();
      for (const nr of nodeRuntimes) {
        prevPositions.set(nr.tokenIndex, nr.currentPos.clone());
      }

      disposeObjectHierarchy(dynamicGroup);
      dynamicGroup.clear();
      nodeRuntimes = [];
      distanceLine = null;
      pulseOrb = null;
      axisLabelSprites = [];

      // Explicit axis labels for chosen 3D slice of 8D vectors
      const [ix, iy, iz] = AXIS_TRIPLES[s.axisTriple].indices;
      const axisLabels: [string, THREE.Vector3, string][] = [
        [`d${ix}`, new THREE.Vector3(3.35, 0, 0), "#7c8cff"],
        [`d${iy}`, new THREE.Vector3(0, 3.35, 0), "#42d6e8"],
        [`d${iz}`, new THREE.Vector3(0, 0, 3.35), "#a78bfa"],
      ];
      for (const [text, pos, color] of axisLabels) {
        const { sprite } = createLabelSprite(text, null, color, maxAniso, 0.72, 0.34);
        sprite.position.copy(pos);
        dynamicGroup.add(sprite);
        axisLabelSprites.push(sprite);
      }

      const { nodes } = buildEmbedding3DNodes(
        s.tokens,
        s.tokenVectors,
        s.combinedVectors,
        s.axisTriple
      );

      for (const node of nodes) {
        const isSelected = node.tokenIndex === s.selectedIndex;
        const isCompare = node.tokenIndex === s.compareIndex && !isSelected;
        const accentHex = isSelected ? 0x7c8cff : isCompare ? 0x42d6e8 : 0xa78bfa;
        const accentCss = isSelected ? "#7c8cff" : isCompare ? "#42d6e8" : "#a78bfa";

        const coords = s.displayMode === "combined" ? node.combinedPos3D : node.tokenPos3D;
        const targetVec = new THREE.Vector3(coords[0], coords[1], coords[2]);
        const startVec = prevPositions.get(node.tokenIndex) ?? targetVec.clone();

        // Composite 4-part beacon assembly (core + metallic equatorial ring + outer crystal shell + invisible hit sphere)
        const beaconGroup = new THREE.Group();
        beaconGroup.position.copy(startVec);

        const coreMesh = new THREE.Mesh(
          new THREE.OctahedronGeometry(isSelected ? 0.24 : 0.17, 0),
          new THREE.MeshStandardMaterial({
            color: accentHex,
            emissive: accentHex,
            emissiveIntensity: isSelected ? 0.65 : isCompare ? 0.45 : 0.25,
            roughness: 0.22,
            metalness: 0.55,
          })
        );
        coreMesh.castShadow = true;

        const collarRing = new THREE.Mesh(
          new THREE.TorusGeometry(isSelected ? 0.34 : 0.24, 0.025, 10, 28),
          new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            roughness: 0.28,
            metalness: 0.88,
          })
        );
        collarRing.rotation.x = Math.PI / 2;

        const capMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.1, 0.08, 12),
          new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            roughness: 0.65,
            metalness: 0.3,
          })
        );
        capMesh.position.y = -0.22;

        const hitMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.42, 12, 12),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitMesh.userData.tokenIndex = node.tokenIndex;

        const { sprite } = createLabelSprite(
          `#${node.tokenIndex} ${formatVisibleToken(node.token.text)}`,
          isSelected ? "Selected" : isCompare ? "Compare" : null,
          accentCss,
          maxAniso,
          1.45,
          0.5
        );
        sprite.position.set(0, 0.52, 0);

        beaconGroup.add(coreMesh, collarRing, capMesh, hitMesh, sprite);
        dynamicGroup.add(beaconGroup);

        // Origin-to-vector ray
        const rayGeom = new THREE.BufferGeometry().setFromPoints([_originVec, startVec]);
        const rayLine = new THREE.Line(
          rayGeom,
          new THREE.LineBasicMaterial({
            color: accentHex,
            transparent: true,
            opacity: isSelected ? 0.92 : isCompare ? 0.72 : 0.38,
          })
        );
        dynamicGroup.add(rayLine);

        // Vertical drop line to floor for crisp 3D spatial depth perception
        const floorPt = new THREE.Vector3(startVec.x, -3.08, startVec.z);
        const dropGeom = new THREE.BufferGeometry().setFromPoints([startVec, floorPt]);
        const dropLine = new THREE.Line(
          dropGeom,
          new THREE.LineBasicMaterial({
            color: accentHex,
            transparent: true,
            opacity: 0.22,
          })
        );
        dynamicGroup.add(dropLine);

        nodeRuntimes.push({
          tokenIndex: node.tokenIndex,
          group: beaconGroup,
          rayLine,
          dropLine,
          currentPos: startVec,
          targetPos: targetVec,
          hitMesh,
        });
      }

      // Highlight glowing distance beam between Selected & Compare tokens
      const selNode = nodeRuntimes[s.selectedIndex];
      const cmpNode = nodeRuntimes[s.compareIndex];
      if (selNode && cmpNode && s.selectedIndex !== s.compareIndex) {
        const distGeom = new THREE.BufferGeometry().setFromPoints([
          selNode.currentPos,
          cmpNode.currentPos,
        ]);
        distanceLine = new THREE.Line(
          distGeom,
          new THREE.LineBasicMaterial({
            color: 0xf4b860,
            transparent: true,
            opacity: 0.95,
          })
        );
        dynamicGroup.add(distanceLine);
      }

      // Animated signal pulse orb traveling along the selected token's vector ray
      pulseOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 12, 12),
        new THREE.MeshStandardMaterial({
          color: 0x42d6e8,
          emissive: 0x42d6e8,
          emissiveIntensity: 1.4,
          roughness: 0.15,
          metalness: 0.2,
        })
      );
      dynamicGroup.add(pulseOrb);
    };

    rebuildSceneRef.current = rebuildDynamicObjects;
    rebuildDynamicObjects();

    // Raycast click-to-select tokens
    const raycaster = new THREE.Raycaster();
    let pointerDownX = 0;
    let pointerDownY = 0;

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (dist > 6) return; // Dragged camera, not a click
      const rect = renderer.domElement.getBoundingClientRect();
      _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(_mouse, camera);
      const hitTargets = nodeRuntimes.map((n) => n.hitMesh);
      const hits = raycaster.intersectObjects(hitTargets, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.tokenIndex;
        if (typeof idx === "number") {
          labAudio.play("select");
          onSelectRef.current(idx);
        }
      }
    };

    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    renderer.domElement.addEventListener("pointerup", handlePointerUp);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      onFallbackTo2D();
    };
    renderer.domElement.addEventListener("webglcontextlost", handleContextLost);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 440;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Animation loop (smooth damping + signal pulse + software-WebGL afterDraw pacing)
    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    const clock = new THREE.Clock();

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const s = stateRef.current;

      // Smooth exponential damping between E_token and E_token + E_pos positions
      for (const nr of nodeRuntimes) {
        if (s.reducedMotion) {
          nr.currentPos.copy(nr.targetPos);
        } else {
          nr.currentPos.x = THREE.MathUtils.damp(nr.currentPos.x, nr.targetPos.x, 7, delta);
          nr.currentPos.y = THREE.MathUtils.damp(nr.currentPos.y, nr.targetPos.y, 7, delta);
          nr.currentPos.z = THREE.MathUtils.damp(nr.currentPos.z, nr.targetPos.z, 7, delta);
        }
        nr.group.position.copy(nr.currentPos);
        if (!s.reducedMotion) {
          nr.group.children[0].rotation.y = elapsed * 0.8 + nr.tokenIndex;
        }

        // Update origin ray & drop line geometry in place (zero allocations)
        const rayPosAttr = nr.rayLine.geometry.getAttribute("position") as THREE.BufferAttribute;
        rayPosAttr.setXYZ(1, nr.currentPos.x, nr.currentPos.y, nr.currentPos.z);
        rayPosAttr.needsUpdate = true;

        const dropPosAttr = nr.dropLine.geometry.getAttribute("position") as THREE.BufferAttribute;
        dropPosAttr.setXYZ(0, nr.currentPos.x, nr.currentPos.y, nr.currentPos.z);
        dropPosAttr.setXYZ(1, nr.currentPos.x, -3.08, nr.currentPos.z);
        dropPosAttr.needsUpdate = true;
      }

      // Update distance beam between selected & compare tokens
      const selNode = nodeRuntimes[s.selectedIndex];
      const cmpNode = nodeRuntimes[s.compareIndex];
      if (distanceLine && selNode && cmpNode) {
        const attr = distanceLine.geometry.getAttribute("position") as THREE.BufferAttribute;
        attr.setXYZ(0, selNode.currentPos.x, selNode.currentPos.y, selNode.currentPos.z);
        attr.setXYZ(1, cmpNode.currentPos.x, cmpNode.currentPos.y, cmpNode.currentPos.z);
        attr.needsUpdate = true;
      }

      // Signal pulse orb traveling along selected token ray
      if (pulseOrb && selNode) {
        const t = s.reducedMotion ? 0.65 : (elapsed * 0.65) % 1;
        _targetPos.copy(selNode.currentPos);
        _pulsePos.lerpVectors(_originVec, _targetPos, t);
        pulseOrb.position.copy(_pulsePos);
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
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      renderer.domElement.removeEventListener("webglcontextlost", handleContextLost);
      controls.dispose();
      disposeObjectHierarchy(scene);
      envTarget.dispose();
      floorTex.dispose();
      renderer.dispose();
    };
  }, [onFallbackTo2D]);

  const selectedVec =
    displayMode === "combined" ? combinedVectors[selectedIndex] : tokenVectors[selectedIndex];
  const compareVec =
    displayMode === "combined" ? combinedVectors[compareIndex] : tokenVectors[compareIndex];
  const dist8D =
    selectedVec && compareVec ? euclideanDistance8D(selectedVec, compareVec) : 0;
  const activeCos = displayMode === "combined" ? pairCosineCombined : pairCosineToken;

  return (
    <div className="relative h-[430px] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[#0b0f18]">
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={containerRef}
        className="h-full w-full"
        role="img"
        aria-label={`Interactive 3D vector space projecting 8D embeddings onto axes ${AXIS_TRIPLES[axisTriple].label}`}
      />

      {/* Minimal Top-Left Honest 8D->3D Projection Readout */}
      <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-[#293241] bg-[#11151d]/95 px-3 py-2 text-[11px] text-[#f4f6fa]">
        <p className="font-mono font-semibold text-[#42d6e8]">
          3D Slice ({AXIS_TRIPLES[axisTriple].label}) of 8D Space
        </p>
        <p className="mt-0.5 text-[#a0aab8] tabular-nums">
          8D Euclidean dist = <span className="font-mono text-[#f4b860]">{dist8D.toFixed(4)}</span>{" "}
          · 8D cos ={" "}
          <span className="font-mono text-[#42d6e8]">
            {activeCos >= 0 ? "+" : ""}
            {activeCos.toFixed(4)}
          </span>
        </p>
      </div>

      {/* Unified Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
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
            {/* Animate transition between E_token and E_token + E_pos */}
            <div className="inline-flex rounded-md border border-[#293241] bg-[#191f2a] p-0.5">
              <button
                type="button"
                onClick={() => {
                  labAudio.play("pulse");
                  setDisplayMode("token_only");
                }}
                aria-pressed={displayMode === "token_only"}
                className={`cursor-pointer whitespace-nowrap rounded px-2 py-1 font-mono transition-colors ${
                  displayMode === "token_only"
                    ? "bg-[#42d6e8] font-semibold text-slate-950"
                    : "text-[#a0aab8] hover:text-[#f4f6fa]"
                }`}
              >
                E_token
              </button>
              <button
                type="button"
                onClick={() => {
                  labAudio.play("pulse");
                  setDisplayMode("combined");
                }}
                aria-pressed={displayMode === "combined"}
                className={`cursor-pointer whitespace-nowrap rounded px-2 py-1 font-mono transition-colors ${
                  displayMode === "combined"
                    ? "bg-[#7c8cff] font-semibold text-white"
                    : "text-[#a0aab8] hover:text-[#f4f6fa]"
                }`}
              >
                E_token + E_pos
              </button>
            </div>

            {/* Honest 8D Axis Slice Selector */}
            <div className="inline-flex rounded-md border border-[#293241] bg-[#191f2a] p-0.5">
              {(Object.keys(AXIS_TRIPLES) as AxisTripleId[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    labAudio.play("select");
                    setAxisTriple(key);
                  }}
                  aria-pressed={axisTriple === key}
                  className={`cursor-pointer whitespace-nowrap rounded px-2 py-1 font-mono transition-colors ${
                    axisTriple === key
                      ? "bg-[#a78bfa] font-semibold text-slate-950"
                      : "text-[#a0aab8] hover:text-[#f4f6fa]"
                  }`}
                >
                  {AXIS_TRIPLES[key].label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => resetCameraRef.current?.()}
              className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-[#293241] bg-[#191f2a] px-2 py-1 text-[#a0aab8] hover:text-[#f4f6fa]"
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
