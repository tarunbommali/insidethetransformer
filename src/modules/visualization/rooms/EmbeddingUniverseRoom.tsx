import { Box, Grid } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAppStore } from "../../state/appStore";
import { EDUCATIONAL_VOCAB } from "../../transformer/tokenizer/vocab";
import { formatVisibleToken } from "../attention/attentionArenaModel";
import { TokenStripSelector, VectorBars, l2Norm } from "../shared/VectorBars";
import { EmbeddingUniverse3D } from "../spatial3d/EmbeddingUniverse3D";
import { buildEmbeddingUniverseViewModel } from "./roomAdapters";

/**
 * M02 — Embedding Universe: Real token & positional embedding lookups,
 * interactive Three.js 3D vector space (explicit 8D -> 3D projection),
 * cosine similarity matrix, and 128-row embedding matrix selector.
 */
export function EmbeddingUniverseRoom() {
  const sentence = useAppStore((s) => s.sentence);
  const preferences = useAppStore((s) => s.preferences);
  const tokenizerOutput = useAppStore((s) => s.tokenizerOutput);
  const activeForward = useAppStore((s) => s.activeForward);
  const parameterSnapshot = useAppStore((s) => s.parameterSnapshot);
  const computing = useAppStore((s) => s.computing);
  const computationError = useAppStore((s) => s.computationError);
  const selectedTokenIndex = useAppStore((s) => s.selectedTokenIndex);
  const selectedKeyIndex = useAppStore((s) => s.selectedKeyIndex);

  const runSentenceComputation = useAppStore((s) => s.runSentenceComputation);
  const fetchParameterSnapshot = useAppStore((s) => s.fetchParameterSnapshot);
  const setSelectedTokenIndex = useAppStore((s) => s.setSelectedTokenIndex);
  const setSelectedKeyIndex = useAppStore((s) => s.setSelectedKeyIndex);

  const [vocabRowId, setVocabRowId] = useState(89); // " pizza"
  const [spaceViewMode, setSpaceViewMode] = useState<"3d" | "2d">("3d");
  const [yawDeg, setYawDeg] = useState(32);
  const [pitchDeg, setPitchDeg] = useState(22);

  useEffect(() => {
    if (!tokenizerOutput && !computing && !computationError) {
      void runSentenceComputation(sentence);
    }
  }, [tokenizerOutput, computing, computationError, runSentenceComputation, sentence]);

  useEffect(() => {
    if (!parameterSnapshot) {
      void fetchParameterSnapshot();
    }
  }, [parameterSnapshot, fetchParameterSnapshot]);

  const vm = useMemo(() => {
    if (!tokenizerOutput || !activeForward) return null;
    return buildEmbeddingUniverseViewModel({
      tokenizerOutput,
      activeForward,
      parameterSnapshot,
      selectedTokenIndex: selectedTokenIndex ?? 0,
      compareTokenIndex: selectedKeyIndex,
      vocabRowId,
    });
  }, [
    tokenizerOutput,
    activeForward,
    parameterSnapshot,
    selectedTokenIndex,
    selectedKeyIndex,
    vocabRowId,
  ]);

  if (computationError) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-[var(--accent-red)]/50 bg-[var(--bg-surface)] p-6 text-sm text-[var(--accent-red)]"
      >
        {computationError}
      </div>
    );
  }

  if (!vm || !activeForward) {
    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
        Computing real embedding lookup vectors…
      </div>
    );
  }

  // Project 3D coordinates (d0, d1, d2) into SVG 2D view with user-controlled yaw/pitch rotation
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;
  const project3D = (x: number, y: number, z: number) => {
    const x1 = x * Math.cos(yaw) - z * Math.sin(yaw);
    const z1 = x * Math.sin(yaw) + z * Math.cos(yaw);
    const y2 = y * Math.cos(pitch) - z1 * Math.sin(pitch);
    const z2 = y * Math.sin(pitch) + z1 * Math.cos(pitch);
    const scale = 680;
    return {
      sx: 220 + x1 * scale,
      sy: 145 - y2 * scale,
      depth: z2,
    };
  };

  const origin = project3D(0, 0, 0);
  const axisX = project3D(0.18, 0, 0);
  const axisY = project3D(0, 0.18, 0);
  const axisZ = project3D(0, 0, 0.18);

  return (
    <div className="space-y-5">
      {/* Real Interactive 3D Vector Space (or 2D SVG Fallback) */}
      <section
        aria-label="Interactive 3D embedding space"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              3D Embedding Vector Space (Honest 8D → 3D Projection)
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Orbit and zoom real 8D vectors on explicit 3-axis slices, compare distances between
              selected tokens, and animate between raw token embeddings and position-shifted vectors.
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setSpaceViewMode("3d")}
              aria-pressed={spaceViewMode === "3d"}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors ${
                spaceViewMode === "3d"
                  ? "bg-[var(--accent-primary)] text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Box className="h-3.5 w-3.5" aria-hidden="true" />
              3D Space
            </button>
            <button
              type="button"
              onClick={() => setSpaceViewMode("2d")}
              aria-pressed={spaceViewMode === "2d"}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors ${
                spaceViewMode === "2d"
                  ? "bg-[var(--accent-primary)] text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Grid className="h-3.5 w-3.5" aria-hidden="true" />
              2D SVG
            </button>
          </div>
        </div>

        {spaceViewMode === "3d" ? (
          <EmbeddingUniverse3D
            tokens={vm.tokens}
            tokenVectors={activeForward.tokenEmbeddings}
            combinedVectors={activeForward.combinedEmbeddings}
            selectedIndex={vm.selectedIndex}
            compareIndex={vm.compareIndex}
            pairCosineCombined={vm.pairCosineCombined}
            pairCosineToken={vm.pairCosineToken}
            reducedMotion={preferences.reducedMotion}
            onSelectToken={(idx) => setSelectedTokenIndex(idx)}
            onFallbackTo2D={() => setSpaceViewMode("2d")}
          />
        ) : (
          <div>
            <svg
              viewBox="0 0 440 290"
              className="w-full max-h-[360px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
              role="img"
              aria-label="3D projection of token embedding vectors on dimensions d0, d1, and d2"
            >
              {/* Coordinate Axes */}
              <line
                x1={origin.sx}
                y1={origin.sy}
                x2={axisX.sx}
                y2={axisX.sy}
                stroke="var(--border-strong)"
                strokeDasharray="3 3"
              />
              <text
                x={axisX.sx + 4}
                y={axisX.sy}
                className="fill-[var(--text-muted)] font-mono text-[10px]"
              >
                d0
              </text>
              <line
                x1={origin.sx}
                y1={origin.sy}
                x2={axisY.sx}
                y2={axisY.sy}
                stroke="var(--border-strong)"
                strokeDasharray="3 3"
              />
              <text
                x={axisY.sx + 4}
                y={axisY.sy}
                className="fill-[var(--text-muted)] font-mono text-[10px]"
              >
                d1
              </text>
              <line
                x1={origin.sx}
                y1={origin.sy}
                x2={axisZ.sx}
                y2={axisZ.sy}
                stroke="var(--border-strong)"
                strokeDasharray="3 3"
              />
              <text
                x={axisZ.sx + 4}
                y={axisZ.sy}
                className="fill-[var(--text-muted)] font-mono text-[10px]"
              >
                d2
              </text>

              {/* Vector Rays & Points */}
              {vm.projectedPoints3D.map((pt) => {
                const p = project3D(pt.x, pt.y, pt.z);
                const isSelected = pt.tokenIndex === vm.selectedIndex;
                const isCompare = pt.tokenIndex === vm.compareIndex && !isSelected;
                const color = isSelected
                  ? "var(--accent-primary)"
                  : isCompare
                    ? "var(--accent-cyan)"
                    : "var(--accent-purple)";
                return (
                  <g
                    key={`pt_${pt.tokenIndex}`}
                    className="cursor-pointer"
                    onClick={() => setSelectedTokenIndex(pt.tokenIndex)}
                  >
                    <line
                      x1={origin.sx}
                      y1={origin.sy}
                      x2={p.sx}
                      y2={p.sy}
                      stroke={color}
                      strokeWidth={isSelected ? 2.2 : 1.2}
                      opacity={isSelected ? 0.95 : 0.55}
                    />
                    <circle
                      cx={p.sx}
                      cy={p.sy}
                      r={isSelected ? 6.5 : 4.5}
                      fill={color}
                    />
                    <text
                      x={p.sx + 8}
                      y={p.sy + 3}
                      className="fill-[var(--text-primary)] font-mono text-[11px] font-semibold"
                    >
                      #{pt.tokenIndex} {formatVisibleToken(pt.token.text)}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="mt-3 grid grid-cols-2 gap-4 text-xs">
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Yaw Rotation</span>
                  <span className="font-mono tabular-nums">{yawDeg}°</span>
                </div>
                <input
                  type="range"
                  min="-180"
                  max="180"
                  value={yawDeg}
                  onChange={(e) => setYawDeg(Number(e.target.value))}
                  className="w-full cursor-pointer accent-[var(--accent-primary)]"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Pitch Tilt</span>
                  <span className="font-mono tabular-nums">{pitchDeg}°</span>
                </div>
                <input
                  type="range"
                  min="-70"
                  max="70"
                  value={pitchDeg}
                  onChange={(e) => setPitchDeg(Number(e.target.value))}
                  className="w-full cursor-pointer accent-[var(--accent-cyan)]"
                />
              </label>
            </div>
          </div>
        )}
      </section>

      {/* Token Selector + Real Vector Lookup */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
        <TokenStripSelector
          tokens={vm.tokens}
          selectedIndex={vm.selectedIndex}
          secondaryIndex={vm.compareIndex}
          onSelect={(idx) => setSelectedTokenIndex(idx)}
          label="Active Sentence Tokens (click to inspect 8D vector)"
        />

        <div className="space-y-4 border-t border-[var(--border-subtle)] pt-4">
          <VectorBars
            label={`Token Embedding Row E_token[${vm.selectedToken.id}] · "${formatVisibleToken(
              vm.selectedToken.text
            )}"`}
            sublabel={`‖v‖₂ = ${l2Norm(vm.tokenEmbedding).toFixed(4)} · Shape [8]`}
            values={vm.tokenEmbedding}
            accent="var(--accent-cyan)"
          />
          <VectorBars
            label={`Positional Embedding Row E_pos[${vm.selectedIndex}]`}
            sublabel={`‖v‖₂ = ${l2Norm(vm.positionEmbedding).toFixed(4)} · Shape [8]`}
            values={vm.positionEmbedding}
            accent="var(--accent-purple)"
            compact
          />
          <VectorBars
            label={`Combined Representation X₀[${vm.selectedIndex}] = E_token + E_pos`}
            sublabel={`‖v‖₂ = ${l2Norm(vm.combinedEmbedding).toFixed(4)} · Shape [8]`}
            values={vm.combinedEmbedding}
            accent="var(--accent-primary)"
            compact
          />
        </div>
      </section>

      {/* Live Cosine Similarity Matrix */}
      <section
        aria-label="Token embedding cosine similarity"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Cosine Similarity Matrix (8D Numerical Vectors)
              </h3>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Because these weights are untrained (Seed 42), cosine similarity measures geometric
                alignment between two numerical vectors—not learned semantic meaning. Pair (
                <span className="font-mono text-[var(--text-primary)]">
                  {formatVisibleToken(vm.selectedToken.text)}
                </span>
                ,{" "}
                <span className="font-mono text-[var(--text-primary)]">
                  {formatVisibleToken(vm.compareToken.text)}
                </span>
                ): numerical vector cos ={" "}
                <strong className="font-mono text-[var(--accent-cyan)]">
                  {vm.pairCosineToken.toFixed(4)}
                </strong>
                , combined vector cos ={" "}
                <strong className="font-mono text-[var(--accent-purple)]">
                  {vm.pairCosineCombined.toFixed(4)}
                </strong>
                .
              </p>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-center font-mono text-xs tabular-nums">
              <thead>
                <tr className="text-[11px] text-[var(--text-muted)]">
                  <th className="p-1.5 text-left">Token</th>
                  {vm.tokens.map((t, c) => (
                    <th key={`cos_h_${c}`} className="p-1.5 font-medium">
                      {formatVisibleToken(t.text)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {vm.sentenceCosineMatrix.map((row, r) => (
                  <tr key={`cos_r_${r}`}>
                    <th className="p-1.5 text-left text-[11px] font-medium text-[var(--text-muted)]">
                      {formatVisibleToken(vm.tokens[r].text)}
                    </th>
                    {row.map((val, c) => {
                      const activePair = r === vm.selectedIndex && c === vm.compareIndex;
                      return (
                        <td key={`cos_c_${r}_${c}`} className="p-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTokenIndex(r);
                              setSelectedKeyIndex(c);
                            }}
                            className={`w-full cursor-pointer rounded-md border px-2 py-2 text-xs transition-colors ${
                              activePair
                                ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/18 font-semibold text-[var(--text-primary)]"
                                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                            }`}
                          >
                            {val >= 0 ? "+" : ""}
                            {val.toFixed(2)}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
      </section>

      {/* Embedding Matrix Row Selector (128 x 8 lookup table) */}
      <section
        aria-label="Embedding matrix row lookup"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Embedding Matrix Row Lookup (E_token ∈ ℝ¹²⁸ˣ⁸)
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Inspect any row of the model&apos;s initialized 128 × 8 token embedding matrix and
              measure its 8D cosine similarity to &ldquo;
              {formatVisibleToken(vm.selectedToken.text)}&rdquo;.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <label htmlFor="m02-vocab-row-select" className="text-[var(--text-muted)]">
              Matrix Row:
            </label>
            <select
              id="m02-vocab-row-select"
              value={vocabRowId}
              onChange={(e) => setVocabRowId(Number(e.target.value))}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)]"
            >
              {EDUCATIONAL_VOCAB.map((tok, id) => (
                <option key={id} value={id}>
                  Row {id}: &quot;{formatVisibleToken(tok)}&quot;
                </option>
              ))}
            </select>
            {vm.selectedToVocabCosine !== null && (
              <span className="font-mono text-xs text-[var(--accent-cyan)] tabular-nums">
                cos = {vm.selectedToVocabCosine >= 0 ? "+" : ""}
                {vm.selectedToVocabCosine.toFixed(4)}
              </span>
            )}
          </div>
        </div>

        {vm.vocabRowVector ? (
          <VectorBars
            label={`E_token[${vm.vocabRowId}] · "${formatVisibleToken(vm.vocabRowText)}"`}
            sublabel="Live row from worker parameter table · [8]"
            values={vm.vocabRowVector}
            accent="var(--accent-green)"
            compact
          />
        ) : (
          <p className="text-xs text-[var(--text-muted)]">Loading embedding matrix snapshot…</p>
        )}
      </section>
    </div>
  );
}
