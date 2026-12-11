import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";
import { useEffect, useMemo } from "react";
import { EquationDisplay } from "../../../components/technical/EquationDisplay";
import { AnimationStatus, LearningLevel } from "../../shared/types";
import { useAppStore } from "../../state/appStore";
import { formatVisibleToken } from "../attention/attentionArenaModel";
import { l2Norm, TokenStripSelector, VectorBars } from "../shared/VectorBars";
import { TransformerBlock3D } from "../spatial3d/TransformerBlock3D";
import {
  buildTransformerBlockLabViewModel,
  TransformerBlockLabViewModel,
} from "./roomAdapters";

interface BlockStageSpec {
  id: string;
  shortLabel: string;
  title: string;
  formula: string;
  summary: string;
}

const BLOCK_STAGES: BlockStageSpec[] = [
  {
    id: "input",
    shortLabel: "1. Input X",
    title: "Block Input Representation",
    formula: "X \\in \\mathbb{R}^{S \\times 8}",
    summary:
      "Block 0 receives combined token + position embeddings; Block 1 receives Block 0's final residual output.",
  },
  {
    id: "ln1",
    shortLabel: "2. LN1(X)",
    title: "Pre-Attention Layer Normalization",
    formula: "\\text{LN}_1(X)_i = \\gamma_1 \\odot \\frac{X_i - \\mu_i}{\\sqrt{\\sigma_i^2 + \\varepsilon}} + \\beta_1",
    summary:
      "Pre-LayerNorm normalizes the token vector before attention using population variance (ε = 1e-5) so activations stay well-scaled.",
  },
  {
    id: "attn",
    shortLabel: "3. Causal MHA",
    title: "Multi-Head Causal Self-Attention Output",
    formula: "A = \\text{MHA}(\\text{LN}_1(X)) \\in \\mathbb{R}^{S \\times 8}",
    summary:
      "Tokens exchange information with earlier positions across 2 independent causal heads and project through W_O.",
  },
  {
    id: "res1",
    shortLabel: "4. Residual 1",
    title: "First Residual Skip Addition",
    formula: "X_1 = X + \\text{MHA}(\\text{LN}_1(X))",
    summary:
      "Adding the original block input X back to the attention update preserves identity information and gives gradients an unobstructed highway.",
  },
  {
    id: "ln2",
    shortLabel: "5. LN2(X₁)",
    title: "Pre-FFN Layer Normalization",
    formula: "\\text{LN}_2(X_1)_i = \\gamma_2 \\odot \\frac{X_{1,i} - \\mu_i}{\\sqrt{\\sigma_i^2 + \\varepsilon}} + \\beta_2",
    summary:
      "A second independent LayerNorm stabilizes the post-attention residual state before entering the 32-neuron Feed-Forward network.",
  },
  {
    id: "ffn",
    shortLabel: "6. FFN",
    title: "Position-Wise Feed-Forward Output",
    formula: "F = \\text{FFN}(\\text{LN}_2(X_1)) \\in \\mathbb{R}^{S \\times 8}",
    summary:
      "Each token independently expands 8D → 32D through GELU and compresses 32D → 8D with no cross-token mixing.",
  },
  {
    id: "res2",
    shortLabel: "7. Residual 2",
    title: "Second Residual Skip & Block Output",
    formula: "X_2 = X_1 + \\text{FFN}(\\text{LN}_2(X_1))",
    summary:
      "The FFN update is added onto X₁, yielding the final Transformer Block output sent to the next block or Final LayerNorm.",
  },
];

export interface TransformerBlockViewProps {
  vm: TransformerBlockLabViewModel;
  learningLevel: LearningLevel;
  activeStageIndex: number;
  animationStatus: AnimationStatus;
  reducedMotion?: boolean;
  onSelectToken: (index: number) => void;
  onSelectBlock: (blockIndex: number) => void;
  onSelectStage: (stageIndex: number) => void;
  onTogglePlay: () => void;
  onRestart: () => void;
}

/**
 * Pure presentational view for M07 — Transformer Block Laboratory.
 */
export function TransformerBlockView({
  vm,
  learningLevel,
  activeStageIndex,
  animationStatus,
  reducedMotion = false,
  onSelectToken,
  onSelectBlock,
  onSelectStage,
  onTogglePlay,
  onRestart,
}: TransformerBlockViewProps) {
  const stageIdx = Math.min(Math.max(0, activeStageIndex), BLOCK_STAGES.length - 1);
  const stage = BLOCK_STAGES[stageIdx];
  const tokLabel = formatVisibleToken(vm.selectedToken.text);

  const stageVectors: { label: string; values: number[]; accent: string; meta?: string }[] = [
    {
      label: `Block ${vm.blockIndex} Input X[#${vm.selectedIndex}]`,
      values: vm.blockInput,
      accent: "var(--accent-cyan)",
      meta: `‖X‖₂ = ${l2Norm(vm.blockInput).toFixed(4)}`,
    },
    {
      label: `Pre-LN1 Output LN1(X)[#${vm.selectedIndex}]`,
      values: vm.ln1Output,
      accent: "var(--accent-primary)",
      meta: `μ = ${vm.ln1Mean.toFixed(4)} · σ² = ${vm.ln1Variance.toFixed(5)}`,
    },
    {
      label: `Causal MHA Output[#${vm.selectedIndex}]`,
      values: vm.attentionOutput,
      accent: "var(--accent-primary)",
      meta: `‖MHA‖₂ = ${l2Norm(vm.attentionOutput).toFixed(4)}`,
    },
    {
      label: `Residual 1: X₁ = X + MHA[#${vm.selectedIndex}]`,
      values: vm.residual1Output,
      accent: "var(--accent-green)",
      meta: `‖X₁‖₂ = ${l2Norm(vm.residual1Output).toFixed(4)}`,
    },
    {
      label: `Pre-LN2 Output LN2(X₁)[#${vm.selectedIndex}]`,
      values: vm.ln2Output,
      accent: "var(--accent-primary)",
      meta: `μ = ${vm.ln2Mean.toFixed(4)} · σ² = ${vm.ln2Variance.toFixed(5)}`,
    },
    {
      label: `Feed-Forward Output FFN[#${vm.selectedIndex}]`,
      values: vm.ffnOutput,
      accent: "var(--accent-amber)",
      meta: `‖FFN‖₂ = ${l2Norm(vm.ffnOutput).toFixed(4)}`,
    },
    {
      label: `Residual 2 (Block Output X₂)[#${vm.selectedIndex}]`,
      values: vm.residual2Output,
      accent: "var(--accent-green)",
      meta: `‖X₂‖₂ = ${l2Norm(vm.residual2Output).toFixed(4)}`,
    },
  ];

  const activeVector = stageVectors[stageIdx];

  return (
    <div className="space-y-5">
      {/* Header & Block / Token Controls */}
      <section
        aria-label="Transformer block controls"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Pre-LayerNorm Transformer Block (Block {vm.blockIndex} of 2)
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Pre-LayerNorm applies LayerNorm <em>before</em> Attention and <em>before</em> the
              Feed-Forward network, keeping the residual stream clean from input to output.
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
            label="Select Token Flowing Through Block"
          />
        </div>
      </section>

      {/* Interactive 3D Pre-LayerNorm Pipeline with Elevated Residual Skip Highways */}
      <section
        aria-label="3D transformer block pipeline"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3"
      >
        <div>
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            3D Transformer Block &amp; Elevated Residual Skip Highways
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Orbit the 7-stage Pre-LayerNorm block and click any station to inspect its exact 8D
            vector below. The elevated green arches show how residual skip paths bypass Attention
            and FFN to preserve identity signals.
          </p>
        </div>
        <TransformerBlock3D
          vm={vm}
          activeStageIndex={stageIdx}
          reducedMotion={reducedMotion}
          onSelectStage={onSelectStage}
        />
      </section>

      {/* Interactive 7-Stage Pre-LN Pipeline Stepper */}
      <section
        aria-label="Pre-LayerNorm block pipeline"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <p className="font-mono text-[11px] text-[var(--accent-cyan)]">
              Stage {stageIdx + 1} / {BLOCK_STAGES.length} · Token &ldquo;{tokLabel}&rdquo;
            </p>
            <h3 className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
              {stage.title}
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{stage.summary}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
            >
              {animationStatus === "playing" ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Play Block
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onSelectStage(Math.max(0, stageIdx - 1))}
              disabled={stageIdx === 0}
              aria-label="Previous block stage"
              className="inline-flex cursor-pointer items-center rounded-lg border border-[var(--border-subtle)] px-2 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onSelectStage(Math.min(BLOCK_STAGES.length - 1, stageIdx + 1))}
              disabled={stageIdx === BLOCK_STAGES.length - 1}
              aria-label="Next block stage"
              className="inline-flex cursor-pointer items-center rounded-lg border border-[var(--border-subtle)] px-2 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onRestart}
              aria-label="Restart block playback"
              className="inline-flex cursor-pointer items-center rounded-lg border border-[var(--border-subtle)] px-2 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Clickable 7-Stage Pipeline Nodes */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
          {BLOCK_STAGES.map((st, idx) => {
            const active = idx === stageIdx;
            const visited = idx < stageIdx;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectStage(idx)}
                aria-pressed={active}
                className={`cursor-pointer rounded-lg border px-2 py-2 text-left font-mono text-[11px] transition-colors ${
                  active
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/16 font-semibold text-[var(--text-primary)]"
                    : visited
                      ? "border-[var(--accent-green)]/40 bg-[var(--accent-green)]/8 text-[var(--text-secondary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {st.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Active Stage Vector Visual */}
        <div className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
          <VectorBars
            label={activeVector.label}
            sublabel={activeVector.meta}
            values={activeVector.values}
            accent={activeVector.accent}
          />
        </div>

        {/* Residual Addition Breakdown when inspecting Residual 1 or Residual 2 */}
        {(stageIdx === 3 || stageIdx === 6) && (
          <div className="mt-4 overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <p className="mb-2 font-mono text-[11px] font-semibold text-[var(--accent-green)]">
              {stageIdx === 3
                ? "Residual 1 Element-Wise Sum: X₁ = X + MHA(LN1(X))"
                : "Residual 2 Element-Wise Sum: X₂ = X₁ + FFN(LN2(X₁))"}
            </p>
            <table className="w-full border-collapse font-mono text-[11px] tabular-nums">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="px-2 py-1 text-left">Dim</th>
                  <th className="px-2 py-1 text-right">{stageIdx === 3 ? "Input X" : "Residual X₁"}</th>
                  <th className="px-2 py-1 text-right">{stageIdx === 3 ? "+ MHA" : "+ FFN"}</th>
                  <th className="px-2 py-1 text-right">{stageIdx === 3 ? "= X₁" : "= X₂"}</th>
                </tr>
              </thead>
              <tbody>
                {vm.blockInput.map((_, d) => {
                  const baseVal = stageIdx === 3 ? vm.blockInput[d] : vm.residual1Output[d];
                  const addVal = stageIdx === 3 ? vm.attentionOutput[d] : vm.ffnOutput[d];
                  const resVal = stageIdx === 3 ? vm.residual1Output[d] : vm.residual2Output[d];
                  return (
                    <tr key={`res_d${d}`} className="border-b border-[var(--border-subtle)]/50">
                      <td className="px-2 py-1 text-[var(--text-muted)]">d{d}</td>
                      <td className="px-2 py-1 text-right text-[var(--text-secondary)]">
                        {baseVal >= 0 ? "+" : ""}
                        {baseVal.toFixed(4)}
                      </td>
                      <td className="px-2 py-1 text-right text-[var(--accent-cyan)]">
                        {addVal >= 0 ? "+" : ""}
                        {addVal.toFixed(4)}
                      </td>
                      <td className="px-2 py-1 text-right font-semibold text-[var(--text-primary)]">
                        {resVal >= 0 ? "+" : ""}
                        {resVal.toFixed(4)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {learningLevel !== "explorer" && (
          <div className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <EquationDisplay latex={stage.formula} displayMode />
          </div>
        )}
      </section>

      {/* Complete Block Input vs Output Comparison */}
      <section
        aria-label="Block input versus output comparison"
        className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Block {vm.blockIndex} Input vs. Output Comparison
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Exact transformation applied to token &ldquo;{tokLabel}&rdquo; across both Pre-LN
              sub-layers (LN1 → Attention → Res1 → LN2 → FFN → Res2).
            </p>
          </div>
          <span className="font-mono text-xs text-[var(--accent-amber)] tabular-nums">
            Total Shift ‖X₂ − X‖₂ = {vm.inputToOutputL2.toFixed(4)}
          </span>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            <VectorBars
              label={`Block ${vm.blockIndex} Input X[#${vm.selectedIndex}]`}
              sublabel={`LN1 μ=${vm.ln1Mean.toFixed(3)}, σ²=${vm.ln1Variance.toFixed(4)}`}
              values={vm.blockInput}
              accent="var(--accent-cyan)"
            />
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            <VectorBars
              label={`Block ${vm.blockIndex} Output X₂[#${vm.selectedIndex}]`}
              sublabel="Amber row = exact (X₂ − X) delta"
              values={vm.residual2Output}
              deltas={vm.inputToOutputDelta}
              accent="var(--accent-green)"
            />
          </div>
        </div>
      </section>
    </div>
  );
}

/**
 * Connected M07 — Transformer Block Laboratory workspace.
 */
export function TransformerBlockRoom() {
  const sentence = useAppStore((s) => s.sentence);
  const learningLevel = useAppStore((s) => s.learningLevel);
  const preferences = useAppStore((s) => s.preferences);
  const tokenizerOutput = useAppStore((s) => s.tokenizerOutput);
  const activeForward = useAppStore((s) => s.activeForward);
  const computing = useAppStore((s) => s.computing);
  const computationError = useAppStore((s) => s.computationError);
  const computationRunId = useAppStore((s) => s.computationRunId);
  const selectedTokenIndex = useAppStore((s) => s.selectedTokenIndex);
  const selectedBlockIndex = useAppStore((s) => s.selectedBlockIndex);
  const currentStep = useAppStore((s) => s.currentStep);
  const animationStatus = useAppStore((s) => s.animationStatus);

  const runSentenceComputation = useAppStore((s) => s.runSentenceComputation);
  const setSelectedTokenIndex = useAppStore((s) => s.setSelectedTokenIndex);
  const setSelectedBlockIndex = useAppStore((s) => s.setSelectedBlockIndex);
  const setCurrentStep = useAppStore((s) => s.setCurrentStep);
  const setAnimationStatus = useAppStore((s) => s.setAnimationStatus);

  useEffect(() => {
    if (!activeForward && !computing && !computationError) {
      void runSentenceComputation(sentence);
    }
  }, [activeForward, computing, computationError, runSentenceComputation, sentence]);

  const vm = useMemo(() => {
    if (!tokenizerOutput || !activeForward) return null;
    return buildTransformerBlockLabViewModel({
      tokenizerOutput,
      activeForward,
      blockIndex: selectedBlockIndex,
      selectedTokenIndex: selectedTokenIndex ?? 0,
    });
  }, [tokenizerOutput, activeForward, selectedBlockIndex, selectedTokenIndex]);

  const clampedStage = Math.min(Math.max(0, currentStep), BLOCK_STAGES.length - 1);

  // Replay cached 7-stage block pipeline with ZERO model reruns
  useEffect(() => {
    if (animationStatus !== "playing" || !vm) return;
    const capturedRunId = computationRunId;
    const intervalMs = Math.max(450, Math.round(1400 / preferences.animationSpeed));
    const timer = window.setInterval(() => {
      const latest = useAppStore.getState();
      if (latest.computationRunId !== capturedRunId || latest.animationStatus !== "playing") {
        return;
      }
      if (latest.currentStep >= BLOCK_STAGES.length - 1) {
        latest.setAnimationStatus("completed");
      } else {
        latest.setCurrentStep(latest.currentStep + 1);
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [animationStatus, computationRunId, preferences.animationSpeed, vm]);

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
        Computing Transformer block stages…
      </div>
    );
  }

  return (
    <TransformerBlockView
      vm={vm}
      learningLevel={learningLevel}
      activeStageIndex={clampedStage}
      animationStatus={animationStatus}
      reducedMotion={preferences.reducedMotion}
      onSelectToken={setSelectedTokenIndex}
      onSelectBlock={setSelectedBlockIndex}
      onSelectStage={(idx) => {
        setAnimationStatus("paused");
        setCurrentStep(idx);
      }}
      onTogglePlay={() => {
        if (animationStatus === "playing") {
          setAnimationStatus("paused");
        } else {
          if (clampedStage >= BLOCK_STAGES.length - 1) setCurrentStep(0);
          setAnimationStatus("playing");
        }
      }}
      onRestart={() => {
        setAnimationStatus("idle");
        setCurrentStep(0);
      }}
    />
  );
}
