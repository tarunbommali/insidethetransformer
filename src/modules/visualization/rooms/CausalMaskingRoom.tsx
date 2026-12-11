import { Lock, Unlock } from "lucide-react";
import { useEffect, useMemo } from "react";
import { EquationDisplay } from "../../../components/technical/EquationDisplay";
import { LearningLevel } from "../../shared/types";
import { useAppStore } from "../../state/appStore";
import {
  AttentionArenaViewModel,
  buildAttentionArenaViewModel,
  formatVisibleToken,
} from "../attention/attentionArenaModel";
import { TokenStripSelector } from "../shared/VectorBars";

export interface CausalMaskingViewProps {
  vm: AttentionArenaViewModel;
  learningLevel: LearningLevel;
  onSelectToken: (index: number) => void;
  onSelectBlock: (blockIndex: number) => void;
  onSelectHead: (headIndex: number) => void;
}

/**
 * Pure presentational view for M05 — Causal Masking Chamber.
 * Directly reuses Attention Arena's live scaled scores, lower-triangular mask, and softmax weights.
 */
export function CausalMaskingView({
  vm,
  learningLevel,
  onSelectToken,
  onSelectBlock,
  onSelectHead,
}: CausalMaskingViewProps) {
  const S = vm.sequenceLength;

  return (
    <div className="space-y-5">
      {/* Header & Block / Head / Query Controls */}
      <section
        aria-label="Causal masking controls"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Lower-Triangular Causal Mask Matrix
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Reuses live Attention Arena scaled scores and softmax outputs. Future positions (j &gt;
              i) receive −∞ before softmax so their attention probability becomes exactly 0.0000.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 text-xs">
              {[0, 1].map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => onSelectHead(h)}
                  aria-pressed={vm.headIndex === h}
                  className={`cursor-pointer rounded-md px-2.5 py-1 font-mono font-medium transition-colors ${
                    vm.headIndex === h
                      ? "bg-[var(--accent-cyan)] text-slate-950"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  Head {h}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4">
          <TokenStripSelector
            tokens={vm.tokens}
            selectedIndex={vm.selectedTokenIndex}
            onSelect={onSelectToken}
            label="Select Query Position (i)"
          />
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
            <p className="text-[11px] text-[var(--text-muted)]">Query Position</p>
            <p className="mt-0.5 font-mono text-sm font-semibold text-[var(--text-primary)] tabular-nums">
              i = {vm.selectedTokenIndex} (&ldquo;{formatVisibleToken(vm.selectedToken.text)}&rdquo;)
            </p>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
            <p className="text-[11px] text-[var(--text-muted)]">Allowed Positions (j ≤ i)</p>
            <p className="mt-0.5 flex items-center gap-1.5 font-mono text-sm font-semibold text-[var(--accent-green)] tabular-nums">
              <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
              {vm.visibleCount} visible (mask = 0)
            </p>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
            <p className="text-[11px] text-[var(--text-muted)]">Blocked Future Positions (j &gt; i)</p>
            <p className="mt-0.5 flex items-center gap-1.5 font-mono text-sm font-semibold text-[var(--accent-red)] tabular-nums">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              {vm.blockedCount} blocked (mask = −∞)
            </p>
          </div>
        </div>
      </section>

      {/* Interactive S x S Lower-Triangular Mask Matrix */}
      <section
        aria-label="S by S causal mask matrix"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Causal Visibility Matrix M ∈ &#123;0, −∞&#125;^({S}×{S})
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Click any query row to inspect how masking gates that token&apos;s attention scores.
            </p>
          </div>
          <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
            Lower triangle = Allowed (0) · Upper triangle = Blocked (−∞)
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse font-mono text-xs tabular-nums">
            <thead>
              <tr>
                <th className="border-b border-[var(--border-subtle)] px-2 py-2 text-left text-[11px] text-[var(--text-muted)]">
                  Query i \ Key j
                </th>
                {vm.tokens.map((tok, j) => (
                  <th
                    key={`col_${j}`}
                    className="border-b border-[var(--border-subtle)] px-2 py-2 text-center text-[11px] text-[var(--text-secondary)]"
                  >
                    #{j} {formatVisibleToken(tok.text)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {vm.tokens.map((rowTok, r) => {
                const isActiveRow = r === vm.selectedTokenIndex;
                return (
                  <tr
                    key={`row_${r}`}
                    onClick={() => onSelectToken(r)}
                    className={`cursor-pointer transition-colors ${
                      isActiveRow
                        ? "bg-[var(--accent-primary)]/12"
                        : "hover:bg-[var(--bg-elevated)]/50"
                    }`}
                  >
                    <th
                      scope="row"
                      className={`border-b border-[var(--border-subtle)] px-2 py-2 text-left whitespace-nowrap ${
                        isActiveRow
                          ? "font-semibold text-[var(--text-primary)]"
                          : "font-normal text-[var(--text-secondary)]"
                      }`}
                    >
                      #{r} {formatVisibleToken(rowTok.text)}
                    </th>
                    {vm.tokens.map((_, c) => {
                      const blocked = c > r;
                      const prob = vm.weightsMatrix[r][c];
                      return (
                        <td
                          key={`cell_${r}_${c}`}
                          className={`border-b border-[var(--border-subtle)] px-2 py-2 text-center ${
                            blocked
                              ? "bg-[var(--accent-red)]/10 text-[var(--accent-red)]"
                              : isActiveRow
                                ? "bg-[var(--accent-green)]/12 text-[var(--text-primary)]"
                                : "text-[var(--text-secondary)]"
                          }`}
                        >
                          {blocked ? (
                            <span className="inline-flex items-center justify-center gap-1">
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              −∞
                            </span>
                          ) : (
                            <span>0 · {(prob * 100).toFixed(1)}%</span>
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
      </section>

      {/* Selected Row Pipeline: Scaled Score -> Mask -> Masked Score -> Softmax Weight */}
      <section
        aria-label="Selected query masking pipeline"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Row #{vm.selectedTokenIndex} Score → Mask → Softmax Breakdown
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Compare pre-mask scaled scores against masked scores and post-softmax probabilities
              (Block {vm.blockIndex}, Head {vm.headIndex}).
            </p>
          </div>
          <span className="font-mono text-xs text-[var(--accent-cyan)] tabular-nums">
            Row probability sum = {vm.selectedWeightSum.toFixed(6)}
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse font-mono text-xs tabular-nums">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                <th className="px-2 py-2 text-left">Key Token (j)</th>
                <th className="px-2 py-2 text-right">Scaled Score S[i,j]</th>
                <th className="px-2 py-2 text-center">Causal Mask M[i,j]</th>
                <th className="px-2 py-2 text-right">Masked Score S̃[i,j]</th>
                <th className="px-2 py-2 text-right">Softmax Weight A[i,j]</th>
                <th className="px-2 py-2 text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              {vm.tokens.map((tok, j) => {
                const blocked = j > vm.selectedTokenIndex;
                const scaled = vm.selectedScaledScores[j];
                const masked = vm.selectedMaskedScores[j];
                const weight = vm.selectedWeights[j];
                return (
                  <tr
                    key={`detail_${j}`}
                    className={`border-b border-[var(--border-subtle)]/70 ${
                      blocked ? "bg-[var(--accent-red)]/6" : ""
                    }`}
                  >
                    <td className="px-2 py-2 font-semibold text-[var(--text-primary)]">
                      #{j} {formatVisibleToken(tok.text)}
                    </td>
                    <td className="px-2 py-2 text-right text-[var(--text-secondary)]">
                      {scaled >= 0 ? "+" : ""}
                      {scaled.toFixed(4)}
                    </td>
                    <td
                      className={`px-2 py-2 text-center font-semibold ${
                        blocked ? "text-[var(--accent-red)]" : "text-[var(--accent-green)]"
                      }`}
                    >
                      {blocked ? "−∞" : "+0"}
                    </td>
                    <td
                      className={`px-2 py-2 text-right ${
                        blocked ? "text-[var(--accent-red)]" : "text-[var(--text-primary)]"
                      }`}
                    >
                      {Number.isFinite(masked)
                        ? `${masked >= 0 ? "+" : ""}${masked.toFixed(4)}`
                        : "−∞"}
                    </td>
                    <td className="px-2 py-2 text-right font-semibold text-[var(--text-primary)]">
                      {weight.toFixed(4)} ({(weight * 100).toFixed(1)}%)
                    </td>
                    <td className="px-2 py-2">
                      {blocked ? (
                        <span className="inline-flex items-center gap-1 text-[var(--accent-red)]">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          Blocked (future)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[var(--accent-green)]">
                          <Unlock className="h-3 w-3" aria-hidden="true" />
                          Allowed
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {learningLevel !== "explorer" && (
          <div className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <EquationDisplay
              latex={
                "\\tilde{S}_{i,j} = \\frac{Q_i \\cdot K_j}{\\sqrt{4}} + M_{i,j}, \\quad M_{i,j} = \\begin{cases} 0 & j \\le i \\\\ -\\infty & j > i \\end{cases}, \\quad \\exp(-\\infty) = 0"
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
 * Connected M05 — Causal Masking Chamber workspace.
 */
export function CausalMaskingRoom() {
  const sentence = useAppStore((s) => s.sentence);
  const learningLevel = useAppStore((s) => s.learningLevel);
  const tokenizerOutput = useAppStore((s) => s.tokenizerOutput);
  const baselineForward = useAppStore((s) => s.baselineForward);
  const activeForward = useAppStore((s) => s.activeForward);
  const computing = useAppStore((s) => s.computing);
  const computationError = useAppStore((s) => s.computationError);
  const selectedTokenIndex = useAppStore((s) => s.selectedTokenIndex);
  const selectedBlockIndex = useAppStore((s) => s.selectedBlockIndex);
  const selectedHeadIndex = useAppStore((s) => s.selectedHeadIndex);
  const selectedKeyIndex = useAppStore((s) => s.selectedKeyIndex);
  const experimentOverrides = useAppStore((s) => s.experimentOverrides);

  const runSentenceComputation = useAppStore((s) => s.runSentenceComputation);
  const setSelectedTokenIndex = useAppStore((s) => s.setSelectedTokenIndex);
  const setSelectedBlockIndex = useAppStore((s) => s.setSelectedBlockIndex);
  const setSelectedHeadIndex = useAppStore((s) => s.setSelectedHeadIndex);

  useEffect(() => {
    if (!activeForward && !computing && !computationError) {
      void runSentenceComputation(sentence);
    }
  }, [activeForward, computing, computationError, runSentenceComputation, sentence]);

  const vm = useMemo(() => {
    if (!tokenizerOutput || !activeForward) return null;
    return buildAttentionArenaViewModel({
      tokenizerOutput,
      activeForward,
      baselineForward,
      blockIndex: selectedBlockIndex,
      headIndex: selectedHeadIndex,
      selectedTokenIndex: selectedTokenIndex ?? 0,
      comparedKeyIndex: selectedKeyIndex,
      experimentEnabled: experimentOverrides.enabled,
    });
  }, [
    tokenizerOutput,
    activeForward,
    baselineForward,
    selectedBlockIndex,
    selectedHeadIndex,
    selectedTokenIndex,
    selectedKeyIndex,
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
        Computing causal mask tensors…
      </div>
    );
  }

  return (
    <CausalMaskingView
      vm={vm}
      learningLevel={learningLevel}
      onSelectToken={setSelectedTokenIndex}
      onSelectBlock={setSelectedBlockIndex}
      onSelectHead={setSelectedHeadIndex}
    />
  );
}
