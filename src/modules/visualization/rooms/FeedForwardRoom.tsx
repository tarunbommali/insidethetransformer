import { useEffect, useMemo, useState } from "react";
import { EquationDisplay } from "../../../components/technical/EquationDisplay";
import { LearningLevel } from "../../shared/types";
import { useAppStore } from "../../state/appStore";
import { formatVisibleToken } from "../attention/attentionArenaModel";
import { l2Norm, TokenStripSelector, VectorBars } from "../shared/VectorBars";
import {
  buildFeedForwardRoomViewModel,
  FeedForwardRoomViewModel,
} from "./roomAdapters";

function exactGeluTanh(x: number): number {
  const c = Math.sqrt(2 / Math.PI);
  return 0.5 * x * (1 + Math.tanh(c * (x + 0.044715 * x * x * x)));
}

export interface FeedForwardViewProps {
  vm: FeedForwardRoomViewModel;
  learningLevel: LearningLevel;
  onSelectToken: (index: number) => void;
  onSelectBlock: (blockIndex: number) => void;
  onSelectNeuron: (neuronIndex: number) => void;
}

/**
 * Pure presentational view for M08 — Feed-Forward Processing Room.
 * Shows 8D -> 32D expansion, GELU tanh activation curve, real W1/b1/W2/b2 parameter inspection, and 32D -> 8D compression.
 */
export function FeedForwardView({
  vm,
  learningLevel,
  onSelectToken,
  onSelectBlock,
  onSelectNeuron,
}: FeedForwardViewProps) {
  const tokLabel = formatVisibleToken(vm.selectedToken.text);
  const maxHiddenAbs = Math.max(
    0.05,
    ...vm.hiddenPreGelu32D.map((v) => Math.abs(v)),
    ...vm.hiddenPostGelu32D.map((v) => Math.abs(v))
  );

  // Build transparent SVG GELU curve over x ∈ [-2.5, 2.5]
  const geluCurvePoints = useMemo(() => {
    const pts: string[] = [];
    for (let step = 0; step <= 50; step++) {
      const x = -2.5 + (step / 50) * 5.0;
      const y = exactGeluTanh(x);
      const sx = 24 + ((x + 2.5) / 5.0) * 232;
      const sy = 128 - ((y + 0.5) / 3.0) * 108;
      pts.push(`${sx.toFixed(1)},${sy.toFixed(1)}`);
    }
    return pts.join(" ");
  }, []);

  const clampedX = Math.max(-2.5, Math.min(2.5, vm.selectedNeuron.preActivation));
  const clampedY = Math.max(-0.5, Math.min(2.5, vm.selectedNeuron.postGelu));
  const dotX = 24 + ((clampedX + 2.5) / 5.0) * 232;
  const dotY = 128 - ((clampedY + 0.5) / 3.0) * 108;
  const zeroX = 24 + (2.5 / 5.0) * 232;
  const zeroY = 128 - (0.5 / 3.0) * 108;

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <section
        aria-label="Feed-forward network controls"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Position-Wise Feed-Forward Network (8D → 32D → GELU → 8D)
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Applies the same two-layer MLP independently to every token vector with zero cross-token
              interaction. Untrained deterministic weights (Seed 42).
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 text-xs">
            {[0, 1].map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => onSelectBlock(b)}
                aria-pressed={vm.blockIndex === b}
                className={`cursor-pointer rounded-md px-3 py-1 font-mono font-medium transition-colors ${
                  vm.blockIndex === b
                    ? "bg-[var(--accent-primary)] text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Block {b}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <TokenStripSelector
            tokens={vm.tokens}
            selectedIndex={vm.selectedIndex}
            onSelect={onSelectToken}
            label="Select Token Entering FFN (from LN2)"
          />
        </div>
      </section>

      {/* 8D Input vs 8D Output Comparison */}
      <section
        aria-label="FFN 8D input and output vectors"
        className="grid gap-4 lg:grid-cols-2"
      >
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <VectorBars
            label={`FFN Input x = LN2(X₁)[#${vm.selectedIndex}] ("${tokLabel}")`}
            sublabel={`[8] · ‖x‖₂ = ${l2Norm(vm.input8D).toFixed(4)}`}
            values={vm.input8D}
            accent="var(--accent-cyan)"
          />
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <VectorBars
            label={`FFN Output y = GELU(xW₁+b₁)W₂+b₂`}
            sublabel={`[8] · ‖y‖₂ = ${l2Norm(vm.output8D).toFixed(4)}`}
            values={vm.output8D}
            accent="var(--accent-green)"
          />
        </div>
      </section>

      {/* Interactive 32-Neuron Expansion Grid (Pre-GELU vs Post-GELU) */}
      <section
        aria-label="32-neuron hidden layer expansion"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              32-Neuron Hidden Expansion: Pre-GELU vs. Post-GELU
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Click any neuron (n0–n31) to inspect its exact W₁ column, bias b₁, GELU non-linearity,
              and W₂ output weights.
            </p>
          </div>
          <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
            <span className="text-[var(--accent-green)]">
              Positive: {vm.positiveNeuronCount}
            </span>
            <span className="text-[var(--text-muted)]">·</span>
            <span className="text-[var(--accent-amber)]">
              Suppressed (&lt; 0): {vm.suppressedNeuronCount}
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-1.5 sm:grid-cols-8">
          {vm.hiddenPreGelu32D.map((preVal, n) => {
            const postVal = vm.hiddenPostGelu32D[n];
            const selected = n === vm.selectedNeuronIndex;
            const prePct = Math.min(100, (Math.abs(preVal) / maxHiddenAbs) * 100);
            const postPct = Math.min(100, (Math.abs(postVal) / maxHiddenAbs) * 100);
            return (
              <button
                key={`n_${n}`}
                type="button"
                onClick={() => onSelectNeuron(n)}
                aria-pressed={selected}
                className={`cursor-pointer rounded-lg border px-1.5 py-2 text-center transition-colors ${
                  selected
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/16"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]"
                }`}
              >
                <div className="font-mono text-[10px] text-[var(--text-muted)]">n{n}</div>
                <div className="mx-auto my-1.5 flex h-8 items-end justify-center gap-1">
                  <div
                    title={`Pre-GELU: ${preVal.toFixed(4)}`}
                    className="w-2 rounded-sm"
                    style={{
                      height: `${Math.max(10, prePct)}%`,
                      backgroundColor:
                        preVal >= 0 ? "var(--accent-cyan)" : "var(--accent-red)",
                      opacity: 0.55,
                    }}
                  />
                  <div
                    title={`Post-GELU: ${postVal.toFixed(4)}`}
                    className="w-2 rounded-sm"
                    style={{
                      height: `${Math.max(10, postPct)}%`,
                      backgroundColor:
                        postVal >= 0 ? "var(--accent-green)" : "var(--accent-amber)",
                    }}
                  />
                </div>
                <div className="font-mono text-[10px] font-medium text-[var(--text-primary)] tabular-nums">
                  {postVal >= 0 ? "+" : ""}
                  {postVal.toFixed(2)}
                </div>
              </button>
            );
          })}
        </div>
        <p className="mt-2 font-mono text-[11px] text-[var(--text-muted)]">
          Left bar = Pre-GELU (h = xW₁ + b₁) · Right bar = Post-GELU (GELU(h))
        </p>
      </section>

      {/* Selected Neuron GELU Curve + Real W1 / b1 / W2 / b2 Parameter Inspection */}
      <section
        aria-label="Selected neuron GELU and parameter inspector"
        className="grid gap-5 lg:grid-cols-[290px_1fr]"
      >
        {/* Inline SVG GELU Tanh Curve */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            GELU Activation · Neuron n{vm.selectedNeuron.neuronIndex}
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Smooth tanh approximation gently dampens negative values instead of hard-zeroing them.
          </p>

          <svg
            viewBox="0 0 280 150"
            role="img"
            aria-label={`GELU curve showing neuron ${vm.selectedNeuron.neuronIndex}`}
            className="mt-3 h-40 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
          >
            {/* Axes */}
            <line
              x1={24}
              y1={zeroY}
              x2={256}
              y2={zeroY}
              stroke="var(--border-strong)"
              strokeDasharray="3 3"
            />
            <line
              x1={zeroX}
              y1={16}
              x2={zeroX}
              y2={132}
              stroke="var(--border-strong)"
              strokeDasharray="3 3"
            />
            {/* GELU polyline */}
            <polyline
              fill="none"
              stroke="var(--accent-cyan)"
              strokeWidth={2}
              points={geluCurvePoints}
            />
            {/* Active Neuron Dot */}
            <circle
              cx={dotX}
              cy={dotY}
              r={5}
              fill="var(--accent-amber)"
              stroke="var(--bg-canvas)"
              strokeWidth={1.5}
            />
            <text x={28} y={24} fill="var(--text-muted)" fontSize={9} fontFamily="monospace">
              GELU(h)
            </text>
            <text x={232} y={zeroY - 4} fill="var(--text-muted)" fontSize={9} fontFamily="monospace">
              h
            </text>
          </svg>

          <dl className="mt-3 grid grid-cols-2 gap-y-1.5 font-mono text-xs tabular-nums">
            <dt className="text-[var(--text-muted)]">Pre-GELU h[n]</dt>
            <dd className="text-right text-[var(--text-primary)]">
              {vm.selectedNeuron.preActivation >= 0 ? "+" : ""}
              {vm.selectedNeuron.preActivation.toFixed(5)}
            </dd>
            <dt className="text-[var(--text-muted)]">Post-GELU g[n]</dt>
            <dd className="text-right font-semibold text-[var(--accent-green)]">
              {vm.selectedNeuron.postGelu >= 0 ? "+" : ""}
              {vm.selectedNeuron.postGelu.toFixed(5)}
            </dd>
            <dt className="text-[var(--text-muted)]">Bias b₁[n]</dt>
            <dd className="text-right text-[var(--text-secondary)]">
              {vm.selectedNeuron.b1Scalar !== null
                ? vm.selectedNeuron.b1Scalar.toFixed(5)
                : "—"}
            </dd>
            <dt className="text-[var(--text-muted)]">Shift (g − h)</dt>
            <dd className="text-right text-[var(--accent-amber)]">
              {vm.selectedNeuron.geluAttenuation >= 0 ? "+" : ""}
              {vm.selectedNeuron.geluAttenuation.toFixed(5)}
            </dd>
          </dl>
        </div>

        {/* Real Weight & Bias Slices for Selected Neuron */}
        <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Real Weight &amp; Bias Matrices (Block {vm.blockIndex}, Neuron n
              {vm.selectedNeuron.neuronIndex})
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Direct slices of W₁ [8×32], b₁ [32], W₂ [32×8], and b₂ [8] from the active miniature
              Transformer parameters.
            </p>
          </div>

          {vm.selectedNeuron.w1Column && vm.selectedNeuron.w2Row ? (
            <div className="space-y-4">
              <VectorBars
                label={`Expansion Weights W₁[:, n${vm.selectedNeuron.neuronIndex}]`}
                sublabel="8D → neuron dot product [8]"
                values={vm.selectedNeuron.w1Column}
                accent="var(--accent-primary)"
                compact
              />
              <VectorBars
                label={`Compression Weights W₂[n${vm.selectedNeuron.neuronIndex}, :]`}
                sublabel="neuron → 8D output projection [8]"
                values={vm.selectedNeuron.w2Row}
                accent="var(--accent-cyan)"
                compact
              />
              {vm.outputBias8D && learningLevel !== "explorer" && (
                <VectorBars
                  label="Output Bias Vector b₂"
                  sublabel="[8]"
                  values={vm.outputBias8D}
                  accent="var(--accent-amber)"
                  compact
                />
              )}
            </div>
          ) : (
            <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs text-[var(--text-muted)]">
              Loading FFN parameter matrices from worker…
            </p>
          )}

          {learningLevel !== "explorer" && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
              <EquationDisplay
                latex={
                  "\\text{FFN}(x) = \\text{GELU}(x W_1 + b_1) W_2 + b_2, \\quad W_1 \\in \\mathbb{R}^{8 \\times 32},\\; W_2 \\in \\mathbb{R}^{32 \\times 8}"
                }
                displayMode
              />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

/**
 * Connected M08 — Feed-Forward Processing Room workspace.
 */
export function FeedForwardRoom() {
  const sentence = useAppStore((s) => s.sentence);
  const learningLevel = useAppStore((s) => s.learningLevel);
  const tokenizerOutput = useAppStore((s) => s.tokenizerOutput);
  const activeForward = useAppStore((s) => s.activeForward);
  const parameterSnapshot = useAppStore((s) => s.parameterSnapshot);
  const computing = useAppStore((s) => s.computing);
  const computationError = useAppStore((s) => s.computationError);
  const selectedTokenIndex = useAppStore((s) => s.selectedTokenIndex);
  const selectedBlockIndex = useAppStore((s) => s.selectedBlockIndex);

  const runSentenceComputation = useAppStore((s) => s.runSentenceComputation);
  const fetchParameterSnapshot = useAppStore((s) => s.fetchParameterSnapshot);
  const setSelectedTokenIndex = useAppStore((s) => s.setSelectedTokenIndex);
  const setSelectedBlockIndex = useAppStore((s) => s.setSelectedBlockIndex);

  const [selectedNeuronIndex, setSelectedNeuronIndex] = useState(0);

  useEffect(() => {
    if (!activeForward && !computing && !computationError) {
      void runSentenceComputation(sentence);
    }
  }, [activeForward, computing, computationError, runSentenceComputation, sentence]);

  useEffect(() => {
    if (!parameterSnapshot) {
      void fetchParameterSnapshot();
    }
  }, [parameterSnapshot, fetchParameterSnapshot]);

  const vm = useMemo(() => {
    if (!tokenizerOutput || !activeForward) return null;
    return buildFeedForwardRoomViewModel({
      tokenizerOutput,
      activeForward,
      parameterSnapshot,
      blockIndex: selectedBlockIndex,
      selectedTokenIndex: selectedTokenIndex ?? 0,
      selectedNeuronIndex,
    });
  }, [
    tokenizerOutput,
    activeForward,
    parameterSnapshot,
    selectedBlockIndex,
    selectedTokenIndex,
    selectedNeuronIndex,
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

  if (!vm) {
    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
        Computing Feed-Forward network activations…
      </div>
    );
  }

  return (
    <FeedForwardView
      vm={vm}
      learningLevel={learningLevel}
      onSelectToken={setSelectedTokenIndex}
      onSelectBlock={setSelectedBlockIndex}
      onSelectNeuron={setSelectedNeuronIndex}
    />
  );
}
