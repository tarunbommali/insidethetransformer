import { Lock } from "lucide-react";
import { LearningLevel } from "../../shared/types";
import { DetailedTokenizerOutput } from "../../transformer/tokenizer/bpeTokenizer";
import {
  AttentionArenaViewModel,
  AttentionStageDescriptor,
  formatVisibleToken,
  getStageExplanation,
} from "./attentionArenaModel";
import { EquationDisplay } from "../../../components/technical/EquationDisplay";

interface AttentionStageVisualsProps {
  vm: AttentionArenaViewModel;
  stage: AttentionStageDescriptor;
  learningLevel: LearningLevel;
  tokenizerOutput: DetailedTokenizerOutput;
  onSelectToken: (index: number) => void;
  onSelectKey: (index: number) => void;
}

/**
 * Reusable signed numerical vector strip with proportional bar cues and exact values.
 */
function VectorStrip({
  label,
  sublabel,
  values,
  highlightRange,
  deltas,
  accent = "var(--accent-primary)",
}: {
  label: string;
  sublabel?: string;
  values: number[];
  highlightRange?: [number, number];
  deltas?: number[];
  accent?: string;
}) {
  const maxAbs = Math.max(0.05, ...values.map((v) => Math.abs(v)));

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--text-primary)]">{label}</span>
        {sublabel && (
          <span className="font-mono text-[11px] text-[var(--text-muted)]">{sublabel}</span>
        )}
      </div>
      <div
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` }}
      >
        {values.map((val, d) => {
          const pct = Math.min(100, (Math.abs(val) / maxAbs) * 100);
          const isHighlighted =
            !highlightRange || (d >= highlightRange[0] && d < highlightRange[1]);
          const delta = deltas ? deltas[d] : 0;

          return (
            <div
              key={d}
              className={`rounded-md border px-1.5 py-2 text-center transition-colors ${
                isHighlighted
                  ? "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                  : "border-[var(--border-subtle)]/50 bg-[var(--bg-canvas)]/40 opacity-55"
              }`}
            >
              <div className="font-mono text-[10px] text-[var(--text-muted)]">d{d}</div>
              <div className="mx-auto my-1.5 flex h-8 w-3 items-end justify-center rounded-sm bg-[var(--bg-elevated)]">
                <div
                  className="w-full rounded-sm transition-transform"
                  style={{
                    height: `${Math.max(8, pct)}%`,
                    backgroundColor: val >= 0 ? accent : "var(--accent-red)",
                    opacity: isHighlighted ? 0.9 : 0.45,
                  }}
                />
              </div>
              <div className="font-mono text-[11px] font-medium text-[var(--text-primary)] tabular-nums">
                {val >= 0 ? "+" : ""}
                {val.toFixed(3)}
              </div>
              {deltas && Math.abs(delta) >= 0.0005 && (
                <div className="mt-0.5 font-mono text-[10px] text-[var(--accent-amber)] tabular-nums">
                  {delta > 0 ? "+" : ""}
                  {delta.toFixed(3)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Renders the focused interactive stage panel backed 100% by real worker tensors.
 */
export function AttentionStageVisuals({
  vm,
  stage,
  learningLevel,
  tokenizerOutput,
  onSelectToken,
  onSelectKey,
}: AttentionStageVisualsProps) {
  const explanation = getStageExplanation(stage, learningLevel, vm);
  const headStart = vm.headIndex * vm.headDimension;
  const headEnd = headStart + vm.headDimension;

  return (
    <section
      aria-label={`Stage ${stage.index + 1}: ${stage.title}`}
      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
    >
      {/* Stage Header & Contextual Explanation */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div className="max-w-3xl space-y-1.5">
          <p className="font-mono text-xs text-[var(--accent-cyan)]">
            Stage {stage.index + 1} of 8 · {stage.primaryOp}
          </p>
          <h3 className="text-lg font-semibold text-[var(--text-primary)]">{stage.title}</h3>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{explanation}</p>
        </div>

        {learningLevel !== "explorer" && (
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
            <EquationDisplay latex={stage.latex} />
          </div>
        )}
      </div>

      {/* Stage-Specific Live Visualization */}
      <div className="mt-5">
        {stage.id === "tokenize" && (
          <div className="space-y-5">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-2 pr-4 font-semibold">Pos</th>
                    <th className="py-2 pr-4 font-semibold">Subword Token</th>
                    <th className="py-2 pr-4 font-semibold">Vocab ID</th>
                    <th className="py-2 pr-4 font-semibold">UTF-16 Span</th>
                    <th className="py-2 font-semibold">Type</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]/60">
                  {vm.tokens.map((tok, idx) => {
                    const active = idx === vm.selectedTokenIndex;
                    return (
                      <tr
                        key={`${tok.id}_${idx}`}
                        onClick={() => onSelectToken(idx)}
                        className={`cursor-pointer transition-colors ${
                          active
                            ? "bg-[var(--accent-primary)]/10 text-[var(--text-primary)]"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/60"
                        }`}
                      >
                        <td className="py-2.5 pr-4 font-mono">#{idx}</td>
                        <td className="py-2.5 pr-4 font-mono font-semibold text-[var(--text-primary)]">
                          &ldquo;{formatVisibleToken(tok.text)}&rdquo;
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-[var(--accent-cyan)]">
                          {tok.id}
                        </td>
                        <td className="py-2.5 pr-4 font-mono">
                          [{tok.startOffset}, {tok.endOffset})
                        </td>
                        <td className="py-2.5">
                          {tok.isSpecialToken
                            ? "Special / UNK"
                            : tok.id >= 78
                              ? "BPE Merge"
                              : "Base Char"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {tokenizerOutput.mergeSteps.length > 0 && (
              <div className="border-t border-[var(--border-subtle)] pt-4">
                <p className="text-xs font-semibold text-[var(--text-muted)]">
                  Deterministic BPE Merge History ({tokenizerOutput.mergeSteps.length} merges ·{" "}
                  {tokenizerOutput.tokenizerVersion})
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {tokenizerOutput.mergeSteps.slice(0, 10).map((m) => (
                    <div
                      key={m.step}
                      className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--text-secondary)]"
                    >
                      <span className="text-[var(--text-muted)]">#{m.step}</span>{" "}
                      &ldquo;{formatVisibleToken(m.rule.left)}&rdquo; + &ldquo;
                      {formatVisibleToken(m.rule.right)}&rdquo; →{" "}
                      <span className="font-semibold text-[var(--text-primary)]">
                        &ldquo;{formatVisibleToken(m.rule.merged)}&rdquo;
                      </span>
                    </div>
                  ))}
                  {tokenizerOutput.mergeSteps.length > 10 && (
                    <span className="self-center text-xs text-[var(--text-muted)]">
                      +{tokenizerOutput.mergeSteps.length - 10} more merges
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {stage.id === "embeddings" && (
          <div className="space-y-5">
            <VectorStrip
              label={`Token Embedding E_token[${vm.selectedToken.id}]`}
              sublabel={`"${formatVisibleToken(vm.selectedToken.text)}" · [8]`}
              values={vm.tokenEmbedding}
              accent="var(--accent-cyan)"
            />
            <VectorStrip
              label={`Learned Position Embedding E_pos[${vm.selectedTokenIndex}]`}
              sublabel={`Position #${vm.selectedTokenIndex} · [8]`}
              values={vm.positionEmbedding}
              accent="var(--accent-purple)"
            />
            <div className="border-t border-[var(--border-subtle)] pt-4">
              <VectorStrip
                label={`Combined Input Representation X₀[${vm.selectedTokenIndex}] = E_token + E_pos`}
                sublabel="Element-wise sum · [8]"
                values={vm.combinedEmbedding}
                accent="var(--accent-primary)"
              />
            </div>
            {learningLevel !== "explorer" && (
              <div className="border-t border-[var(--border-subtle)] pt-4">
                <VectorStrip
                  label={`Pre-Attention LayerNorm LN₁(X)[${vm.selectedTokenIndex}] (Block ${vm.blockIndex})`}
                  sublabel="Normalized input to Q/K/V · [8]"
                  values={vm.normalizedInput}
                  accent="var(--accent-green)"
                />
              </div>
            )}
          </div>
        )}

        {stage.id === "qkv" && (
          <div className="space-y-5">
            <p className="text-xs text-[var(--text-muted)]">
              Highlighting active <strong className="text-[var(--text-primary)]">Head {vm.headIndex}</strong>{" "}
              slice (dimensions d{headStart}..d{headEnd - 1}) inside the full [8] projections for{" "}
              <span className="font-mono text-[var(--text-primary)]">
                &ldquo;{formatVisibleToken(vm.selectedToken.text)}&rdquo;
              </span>
              .
            </p>
            <VectorStrip
              label={`Query Vector Q[${vm.selectedTokenIndex}]`}
              sublabel={`W_Q · LN₁(X) + b_Q · Head ${vm.headIndex} slice [4] highlighted`}
              values={vm.fullQuery}
              highlightRange={[headStart, headEnd]}
              accent="var(--accent-primary)"
            />
            <VectorStrip
              label={`Key Vector K[${vm.selectedTokenIndex}]`}
              sublabel={`W_K · LN₁(X) + b_K · Head ${vm.headIndex} slice [4] highlighted`}
              values={vm.fullKey}
              highlightRange={[headStart, headEnd]}
              accent="var(--accent-cyan)"
            />
            <VectorStrip
              label={`Value Vector V[${vm.selectedTokenIndex}]`}
              sublabel={`W_V · LN₁(X) + b_V · Head ${vm.headIndex} slice [4] highlighted`}
              values={vm.fullValue}
              highlightRange={[headStart, headEnd]}
              accent="var(--accent-green)"
            />
          </div>
        )}

        {stage.id === "scores" && (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* S x S Scaled Score Matrix */}
            <div className="space-y-2.5 lg:col-span-7">
              <div className="flex items-baseline justify-between">
                <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                  Scaled Score Matrix (Q · Kᵀ / √{vm.headDimension}) · Head {vm.headIndex}
                </h4>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Click any cell to inspect dot product
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-center font-mono text-xs tabular-nums">
                  <thead>
                    <tr className="text-[11px] text-[var(--text-muted)]">
                      <th className="p-1.5 text-left">Q \ K</th>
                      {vm.tokens.map((t, col) => (
                        <th key={`sc_h_${col}`} className="p-1.5 font-medium">
                          {formatVisibleToken(t.text)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {vm.scaledScoresMatrix.map((row, r) => (
                      <tr key={`sc_r_${r}`}>
                        <th className="p-1.5 text-left text-[11px] font-medium text-[var(--text-muted)]">
                          {formatVisibleToken(vm.tokens[r].text)}
                        </th>
                        {row.map((val, c) => {
                          const isPair =
                            r === vm.selectedTokenIndex && c === vm.comparedKeyIndex;
                          const isSelectedRow = r === vm.selectedTokenIndex;
                          const isFuture = c > r;
                          return (
                            <td key={`sc_c_${r}_${c}`} className="p-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectToken(r);
                                  onSelectKey(c);
                                }}
                                className={`w-full cursor-pointer rounded-md border px-2 py-2 text-xs transition-colors ${
                                  isPair
                                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/18 font-semibold text-[var(--text-primary)]"
                                    : isSelectedRow
                                      ? "border-[var(--accent-cyan)]/50 bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                                } ${isFuture ? "opacity-65" : ""}`}
                              >
                                {val >= 0 ? "+" : ""}
                                {val.toFixed(3)}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Exact Pair Dot-Product Breakdown */}
            <div className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 lg:col-span-5">
              <div>
                <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                  Dot-Product Breakdown
                </h4>
                <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                  Q[{vm.selectedTokenIndex}] &ldquo;{formatVisibleToken(vm.selectedToken.text)}&rdquo; ·
                  K[{vm.comparedKeyIndex}] &ldquo;{formatVisibleToken(vm.comparedKeyToken.text)}&rdquo;
                </p>
              </div>

              <div className="space-y-1.5 font-mono text-xs tabular-nums">
                {vm.pairDotTerms.map((term) => (
                  <div
                    key={term.dim}
                    className="flex items-center justify-between rounded bg-[var(--bg-surface)] px-2.5 py-1.5"
                  >
                    <span className="text-[var(--text-muted)]">d{term.dim}</span>
                    <span className="text-[var(--text-secondary)]">
                      ({term.qVal.toFixed(3)}) × ({term.kVal.toFixed(3)})
                    </span>
                    <span className="font-semibold text-[var(--text-primary)]">
                      = {term.product >= 0 ? "+" : ""}
                      {term.product.toFixed(4)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1 border-t border-[var(--border-subtle)] pt-3 font-mono text-xs tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Raw Dot Product</span>
                  <span className="text-[var(--text-primary)]">
                    {vm.pairRawScore.toFixed(5)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">
                    Scaled (÷ √{vm.headDimension} = {Math.sqrt(vm.headDimension)})
                  </span>
                  <span className="font-semibold text-[var(--accent-cyan)]">
                    {vm.pairScaledScore.toFixed(5)}
                  </span>
                </div>
                {vm.pairIsMasked && (
                  <p className="pt-1 font-sans text-[11px] text-[var(--accent-amber)]">
                    Note: Because j = {vm.comparedKeyIndex} &gt; i = {vm.selectedTokenIndex}, the
                    next stage will mask this future position to −∞.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {stage.id === "mask" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
              <span>
                Row <strong className="font-mono text-[var(--text-primary)]">i = {vm.selectedTokenIndex}</strong>{" "}
                (&ldquo;{formatVisibleToken(vm.selectedToken.text)}&rdquo;):{" "}
                <strong className="text-[var(--accent-green)]">{vm.visibleCount} allowed</strong>{" "}
                (j ≤ {vm.selectedTokenIndex}),{" "}
                <strong className="text-[var(--accent-red)]">{vm.blockedCount} blocked</strong>{" "}
                (j &gt; {vm.selectedTokenIndex} set to −∞ before softmax).
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-center font-mono text-xs tabular-nums">
                <thead>
                  <tr className="text-[11px] text-[var(--text-muted)]">
                    <th className="p-1.5 text-left">Query i \ Key j</th>
                    {vm.tokens.map((t, col) => (
                      <th key={`mk_h_${col}`} className="p-1.5 font-medium">
                        #{col} {formatVisibleToken(t.text)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {vm.maskedScoresMatrix.map((row, r) => (
                    <tr key={`mk_r_${r}`}>
                      <th className="p-1.5 text-left text-[11px] font-medium text-[var(--text-muted)]">
                        #{r} {formatVisibleToken(vm.tokens[r].text)}
                      </th>
                      {row.map((val, c) => {
                        const blocked = !Number.isFinite(val);
                        const isSelectedRow = r === vm.selectedTokenIndex;
                        return (
                          <td key={`mk_c_${r}_${c}`} className="p-1">
                            <button
                              type="button"
                              onClick={() => onSelectToken(r)}
                              className={`flex w-full cursor-pointer flex-col items-center justify-center rounded-md border px-2 py-2 transition-colors ${
                                blocked
                                  ? "border-[var(--accent-red)]/35 bg-[var(--accent-red)]/10 text-[var(--accent-red)]"
                                  : isSelectedRow
                                    ? "border-[var(--accent-green)]/60 bg-[var(--accent-green)]/12 text-[var(--text-primary)]"
                                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                              }`}
                            >
                              {blocked ? (
                                <span className="inline-flex items-center gap-1 font-semibold">
                                  <Lock className="h-3 w-3" aria-hidden="true" />
                                  −∞
                                </span>
                              ) : (
                                <span>
                                  {val >= 0 ? "+" : ""}
                                  {val.toFixed(3)}
                                </span>
                              )}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {stage.id === "softmax" && (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Full S x S Attention Probability Heatmap */}
            <div className="space-y-2.5 lg:col-span-7">
              <div className="flex items-baseline justify-between">
                <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                  Softmax Attention Matrix A (Head {vm.headIndex})
                </h4>
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  Row sum = {vm.selectedWeightSum.toFixed(4)}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-center font-mono text-xs tabular-nums">
                  <thead>
                    <tr className="text-[11px] text-[var(--text-muted)]">
                      <th className="p-1.5 text-left">Q \ K</th>
                      {vm.tokens.map((t, col) => (
                        <th key={`sm_h_${col}`} className="p-1.5 font-medium">
                          {formatVisibleToken(t.text)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {vm.weightsMatrix.map((row, r) => (
                      <tr key={`sm_r_${r}`}>
                        <th className="p-1.5 text-left text-[11px] font-medium text-[var(--text-muted)]">
                          {formatVisibleToken(vm.tokens[r].text)}
                        </th>
                        {row.map((w, c) => {
                          const isFuture = c > r;
                          const isSelectedRow = r === vm.selectedTokenIndex;
                          return (
                            <td key={`sm_c_${r}_${c}`} className="p-1">
                              <button
                                type="button"
                                onClick={() => onSelectToken(r)}
                                style={
                                  !isFuture
                                    ? {
                                        backgroundColor: `color-mix(in srgb, var(--accent-cyan) ${Math.round(
                                          w * 58
                                        )}%, var(--bg-canvas))`,
                                      }
                                    : undefined
                                }
                                className={`w-full cursor-pointer rounded-md border px-2 py-2 transition-colors ${
                                  isFuture
                                    ? "border-[var(--border-subtle)]/50 bg-[var(--bg-canvas)]/40 text-[var(--text-muted)]"
                                    : isSelectedRow
                                      ? "border-[var(--accent-cyan)] font-semibold text-[var(--text-primary)]"
                                      : "border-[var(--border-subtle)] text-[var(--text-primary)]"
                                }`}
                              >
                                {isFuture ? "0.000" : w.toFixed(3)}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Selected Token Probability Bars (with Baseline comparison when Experiment is active) */}
            <div className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 lg:col-span-5">
              <div className="flex items-baseline justify-between">
                <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                  Row #{vm.selectedTokenIndex}: &ldquo;{formatVisibleToken(vm.selectedToken.text)}&rdquo;
                </h4>
                <span className="font-mono text-[11px] text-[var(--accent-green)] tabular-nums">
                  Σ = {vm.selectedWeightSum.toFixed(4)}
                </span>
              </div>

              <div className="space-y-2.5">
                {vm.tokens.map((tok, j) => {
                  const w = vm.selectedWeights[j];
                  const baseW = vm.comparison.baselineRowWeights[j] ?? w;
                  const delta = vm.comparison.weightDeltas[j] ?? 0;
                  const isFuture = j > vm.selectedTokenIndex;

                  return (
                    <div key={`bar_${j}`} className="space-y-1">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="font-mono text-[var(--text-primary)]">
                          #{j} {formatVisibleToken(tok.text)}
                        </span>
                        <span className="font-mono">
                          {isFuture ? (
                            <span className="text-[var(--accent-red)]">0.0% (masked)</span>
                          ) : (
                            <>
                              <span className="font-semibold text-[var(--accent-cyan)]">
                                {(w * 100).toFixed(2)}%
                              </span>
                              {vm.comparison.active && (
                                <span className="ml-1.5 text-[11px] text-[var(--accent-amber)]">
                                  (base {(baseW * 100).toFixed(1)}%, {delta >= 0 ? "+" : ""}
                                  {(delta * 100).toFixed(2)}%)
                                </span>
                              )}
                            </>
                          )}
                        </span>
                      </div>
                      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                        {vm.comparison.active && !isFuture && (
                          <div
                            className="absolute inset-y-0 left-0 rounded-full bg-[var(--text-muted)]/35"
                            style={{ width: `${Math.min(100, baseW * 100)}%` }}
                          />
                        )}
                        <div
                          className="relative h-full rounded-full bg-[var(--accent-cyan)] transition-all"
                          style={{ width: `${Math.min(100, w * 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {stage.id === "aggregation" && (
          <div className="space-y-5">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left font-mono text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                    <th className="py-2 pr-3 font-semibold">Source Token j</th>
                    <th className="py-2 pr-3 font-semibold">Weight A[i,j]</th>
                    <th className="py-2 pr-3 font-semibold">Value V_h[j] [4]</th>
                    <th className="py-2 font-semibold">Weighted Term A[i,j]·V_h[j]</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]/60">
                  {vm.weightedValueContributions.map((row) => (
                    <tr
                      key={`agg_${row.keyIndex}`}
                      className={row.isMasked ? "opacity-45" : "text-[var(--text-primary)]"}
                    >
                      <td className="py-2.5 pr-3">
                        #{row.keyIndex} {formatVisibleToken(row.token.text)}
                      </td>
                      <td className="py-2.5 pr-3">
                        {row.isMasked ? (
                          <span className="text-[var(--accent-red)]">0.0000 (masked)</span>
                        ) : (
                          <span className="font-semibold text-[var(--accent-cyan)]">
                            {row.weight.toFixed(4)}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-[var(--text-secondary)]">
                        [{row.valueVector.map((v) => v.toFixed(3)).join(", ")}]
                      </td>
                      <td className="py-2.5 font-semibold text-[var(--accent-green)]">
                        [{row.weightedVector.map((v) => v.toFixed(3)).join(", ")}]
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-4">
              <VectorStrip
                label={`Summed Head ${vm.headIndex} Output Vector O_${vm.headIndex}[${vm.selectedTokenIndex}]`}
                sublabel="Σ A[i,j] · V_h[j] · [4]"
                values={vm.selectedHeadOutput}
                accent="var(--accent-green)"
              />
            </div>
          </div>
        )}

        {stage.id === "output" && (
          <div className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              {vm.allHeadOutputsForSelected.map((headVec, h) => (
                <div
                  key={`head_out_${h}`}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                >
                  <VectorStrip
                    label={`Head ${h} Context Output O_${h}[${vm.selectedTokenIndex}]`}
                    sublabel="[4]"
                    values={headVec}
                    accent={h === 0 ? "var(--accent-cyan)" : "var(--accent-purple)"}
                  />
                </div>
              ))}
            </div>

            <VectorStrip
              label={`Concatenated Multi-Head Vector Concat(O₀, O₁)[${vm.selectedTokenIndex}]`}
              sublabel="[8]"
              values={vm.concatenatedOutputForSelected}
              accent="var(--accent-primary)"
            />

            <div className="border-t border-[var(--border-subtle)] pt-4">
              <VectorStrip
                label={`Final Attention Output MHA(LN₁(X))[${vm.selectedTokenIndex}] (after W_O + b_O)`}
                sublabel={
                  vm.comparison.active
                    ? `Experimental active · ‖Δ‖₂ = ${vm.comparison.outputL2Delta.toFixed(4)} (amber = delta vs baseline)`
                    : "Final attention vector passed to Residual 1 · [8]"
                }
                values={vm.finalAttentionOutputForSelected}
                deltas={vm.comparison.active ? vm.comparison.outputDeltas : undefined}
                accent="var(--accent-green)"
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
