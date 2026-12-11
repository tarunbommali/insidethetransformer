import { Lock } from "lucide-react";
import { useEffect, useMemo } from "react";
import { EquationDisplay } from "../../../components/technical/EquationDisplay";
import { LearningLevel } from "../../shared/types";
import { useAppStore } from "../../state/appStore";
import { formatVisibleToken } from "../attention/attentionArenaModel";
import { TokenStripSelector, VectorBars } from "../shared/VectorBars";
import { MultiHeadControl3D } from "../spatial3d/MultiHeadControl3D";
import { buildMultiHeadViewModel, MultiHeadViewModel } from "./roomAdapters";

export interface MultiHeadViewProps {
  vm: MultiHeadViewModel;
  learningLevel: LearningLevel;
  reducedMotion?: boolean;
  onSelectToken: (index: number) => void;
  onSelectBlock: (blockIndex: number) => void;
}

/**
 * Pure presentational view for M06 — Multi-Head Control Room.
 * Compares Head 0 (d0..d3) and Head 1 (d4..d7) in a 3D dual-chamber space and exact 2D matrices,
 * then shows concatenation & W_O projection.
 */
export function MultiHeadView({
  vm,
  learningLevel,
  reducedMotion = false,
  onSelectToken,
  onSelectBlock,
}: MultiHeadViewProps) {
  const [head0, head1] = vm.heads;
  const tokLabel = formatVisibleToken(vm.selectedToken.text);

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <section
        aria-label="Multi-head controls"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Parallel Multi-Head Attention (H = 2, d_h = 4)
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Each head computes independent numerical attention patterns over its own 4D subspace
              (from separate untrained projections) before concatenation to 8D and mixing via W_O.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
              Head L1 weight divergence:{" "}
              <strong className="text-[var(--accent-cyan)]">
                {vm.headWeightL1Divergence.toFixed(4)}
              </strong>
            </span>
            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 text-xs">
              {[0, 1].map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => onSelectBlock(b)}
                  aria-pressed={vm.blockIndex === b}
                  className={`cursor-pointer rounded-md px-2.5 py-1 font-mono font-medium transition-colors ${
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
        </div>

        <div className="mt-4">
          <TokenStripSelector
            tokens={vm.tokens}
            selectedIndex={vm.selectedIndex}
            onSelect={onSelectToken}
            label="Select Query Token for Dual-Head Comparison"
          />
        </div>
      </section>

      {/* Interactive 3D Parallel Multi-Head Chambers & Concat -> W_O Stream */}
      <section
        aria-label="3D parallel multi-head attention chambers"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3"
      >
        <div>
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            3D Dual-Head Parallel Chambers &amp; Concatenation Stream
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Head 0 (left) and Head 1 (right) compute causal attention simultaneously before
            converging into Concat [8] and W_O projection. Click any token pylon to update both
            heads.
          </p>
        </div>
        <MultiHeadControl3D
          vm={vm}
          reducedMotion={reducedMotion}
          onSelectToken={onSelectToken}
        />
      </section>

      {/* Side-by-Side Head 0 vs Head 1 Panels */}
      <div className="grid gap-5 lg:grid-cols-2">
        {[
          {
            head: head0,
            title: "Head 0",
            dims: "d0–d3",
            accent: "var(--accent-primary)",
          },
          {
            head: head1,
            title: "Head 1",
            dims: "d4–d7",
            accent: "var(--accent-cyan)",
          },
        ].map(({ head, title, dims, accent }) => {
          const topTok = formatVisibleToken(head.tokens[head.strongestAttendedIndex].text);
          return (
            <section
              key={title}
              aria-label={`${title} attention details`}
              className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
            >
              <div className="flex items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    {title}{" "}
                    <span className="font-mono text-xs font-normal text-[var(--text-muted)]">
                      ({dims}, shape [{head.sequenceLength}, 4])
                    </span>
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    Top focus for &ldquo;{tokLabel}&rdquo;:{" "}
                    <span className="font-mono font-semibold text-[var(--text-primary)]">
                      &ldquo;{topTok}&rdquo; ({(head.strongestAttendedWeight * 100).toFixed(1)}%)
                    </span>
                  </p>
                </div>
                <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                  Σ = {head.selectedWeightSum.toFixed(4)}
                </span>
              </div>

              {/* Dual Head S x S Attention Weight Heatmap */}
              <div>
                <p className="mb-2 text-xs font-semibold text-[var(--text-muted)]">
                  {title} Causal Attention Matrix [{head.sequenceLength}×{head.sequenceLength}]
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse font-mono text-[11px] tabular-nums">
                    <thead>
                      <tr>
                        <th className="px-1.5 py-1 text-left text-[10px] text-[var(--text-muted)]">
                          Q\K
                        </th>
                        {head.tokens.map((t, j) => (
                          <th
                            key={`h${head.headIndex}_c${j}`}
                            className="px-1.5 py-1 text-center text-[10px] text-[var(--text-muted)]"
                          >
                            {formatVisibleToken(t.text)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {head.tokens.map((rowTok, r) => {
                        const activeRow = r === head.selectedTokenIndex;
                        return (
                          <tr
                            key={`h${head.headIndex}_r${r}`}
                            onClick={() => onSelectToken(r)}
                            className={`cursor-pointer ${
                              activeRow ? "ring-1 ring-[var(--accent-primary)]/60" : ""
                            }`}
                          >
                            <td className="px-1.5 py-1 font-medium text-[var(--text-secondary)]">
                              {formatVisibleToken(rowTok.text)}
                            </td>
                            {head.tokens.map((_, c) => {
                              const blocked = c > r;
                              const w = head.weightsMatrix[r][c];
                              return (
                                <td
                                  key={`h${head.headIndex}_${r}_${c}`}
                                  className="px-1 py-1 text-center"
                                  style={
                                    blocked
                                      ? undefined
                                      : {
                                          backgroundColor: `color-mix(in srgb, ${accent} ${Math.round(
                                            w * 42
                                          )}%, transparent)`,
                                        }
                                  }
                                >
                                  {blocked ? (
                                    <span className="inline-flex items-center text-[var(--accent-red)]/80">
                                      <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                                    </span>
                                  ) : (
                                    <span className="text-[var(--text-primary)]">
                                      {w.toFixed(2)}
                                    </span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Independent Head Q, K, V, and Output Vectors [4] */}
              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
                {learningLevel !== "explorer" && (
                  <>
                    <VectorBars
                      label={`Q^(${head.headIndex})[#${vm.selectedIndex}]`}
                      sublabel="[4]"
                      values={head.selectedHeadQuery}
                      accent={accent}
                      compact
                    />
                    <VectorBars
                      label={`K^(${head.headIndex})[#${vm.selectedIndex}]`}
                      sublabel="[4]"
                      values={head.selectedHeadKey}
                      accent="var(--accent-cyan)"
                      compact
                    />
                    <VectorBars
                      label={`V^(${head.headIndex})[#${vm.selectedIndex}]`}
                      sublabel="[4]"
                      values={head.selectedHeadValue}
                      accent="var(--accent-green)"
                      compact
                    />
                  </>
                )}
                <VectorBars
                  label={`Head ${head.headIndex} Output O^(${head.headIndex})[#${vm.selectedIndex}]`}
                  sublabel="Weighted V sum [4]"
                  values={head.selectedHeadOutput}
                  accent={accent}
                />
              </div>
            </section>
          );
        })}
      </div>

      {/* Concatenation [4] + [4] -> [8] & Output Projection W_O */}
      <section
        aria-label="Head concatenation and output projection"
        className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div>
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Head Concatenation &amp; Output Projection (W_O)
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Concatenation stacks Head 0 (d0–d3) and Head 1 (d4–d7) side-by-side into an 8D vector.
            Multiplying by W_O [8×8] + b_O then mixes insights across both heads into the final
            attention output for &ldquo;{tokLabel}&rdquo;.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            <VectorBars
              label={`Concat(O^(0), O^(1))[#${vm.selectedIndex}]`}
              sublabel="d0–d3 = Head 0 · d4–d7 = Head 1 · [8]"
              values={vm.concatenatedOutput}
              accent="var(--accent-cyan)"
            />
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            <VectorBars
              label={`Projected Attention Output MHA[#${vm.selectedIndex}]`}
              sublabel="Concat · W_O + b_O · [8]"
              values={vm.finalProjectedOutput}
              accent="var(--accent-primary)"
            />
          </div>
        </div>

        {learningLevel !== "explorer" && (
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <EquationDisplay
              latex={
                "\\text{MHA}(X) = \\text{Concat}\\!\\left(O^{(0)},\\; O^{(1)}\\right) W_O + b_O \\in \\mathbb{R}^{S \\times 8}"
              }
              displayMode
            />
          </div>
        )}
      </section>
    </div>
  );
}

/**
 * Connected M06 — Multi-Head Control Room workspace.
 */
export function MultiHeadRoom() {
  const sentence = useAppStore((s) => s.sentence);
  const learningLevel = useAppStore((s) => s.learningLevel);
  const preferences = useAppStore((s) => s.preferences);
  const tokenizerOutput = useAppStore((s) => s.tokenizerOutput);
  const baselineForward = useAppStore((s) => s.baselineForward);
  const activeForward = useAppStore((s) => s.activeForward);
  const computing = useAppStore((s) => s.computing);
  const computationError = useAppStore((s) => s.computationError);
  const selectedTokenIndex = useAppStore((s) => s.selectedTokenIndex);
  const selectedBlockIndex = useAppStore((s) => s.selectedBlockIndex);
  const experimentOverrides = useAppStore((s) => s.experimentOverrides);

  const runSentenceComputation = useAppStore((s) => s.runSentenceComputation);
  const setSelectedTokenIndex = useAppStore((s) => s.setSelectedTokenIndex);
  const setSelectedBlockIndex = useAppStore((s) => s.setSelectedBlockIndex);

  useEffect(() => {
    if (!activeForward && !computing && !computationError) {
      void runSentenceComputation(sentence);
    }
  }, [activeForward, computing, computationError, runSentenceComputation, sentence]);

  const vm = useMemo(() => {
    if (!tokenizerOutput || !activeForward) return null;
    return buildMultiHeadViewModel({
      tokenizerOutput,
      activeForward,
      baselineForward,
      blockIndex: selectedBlockIndex,
      selectedTokenIndex: selectedTokenIndex ?? 0,
      experimentEnabled: experimentOverrides.enabled,
    });
  }, [
    tokenizerOutput,
    activeForward,
    baselineForward,
    selectedBlockIndex,
    selectedTokenIndex,
    experimentOverrides.enabled,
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
        Computing multi-head attention tensors…
      </div>
    );
  }

  return (
    <MultiHeadView
      vm={vm}
      learningLevel={learningLevel}
      reducedMotion={preferences.reducedMotion}
      onSelectToken={setSelectedTokenIndex}
      onSelectBlock={setSelectedBlockIndex}
    />
  );
}
