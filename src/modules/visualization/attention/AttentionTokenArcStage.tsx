import { Lock } from "lucide-react";
import {
  AttentionArenaViewModel,
  AttentionStageId,
  formatVisibleToken,
} from "./attentionArenaModel";

interface AttentionTokenArcStageProps {
  vm: AttentionArenaViewModel;
  activeStage: AttentionStageId;
  onSelectToken: (index: number) => void;
  onSelectKey: (index: number) => void;
}

/**
 * Interactive Token Sequence & SVG Attention Arcs (Focal Anchor of Attention Arena).
 * Every arc stroke, weight label, and causal lock is driven directly from live worker tensors.
 */
export function AttentionTokenArcStage({
  vm,
  activeStage,
  onSelectToken,
  onSelectKey,
}: AttentionTokenArcStageProps) {
  const S = vm.sequenceLength;
  const showWeights =
    activeStage === "softmax" ||
    activeStage === "aggregation" ||
    activeStage === "output";
  const showMask =
    activeStage === "mask" ||
    activeStage === "softmax" ||
    activeStage === "aggregation" ||
    activeStage === "output";
  const showScores = activeStage === "scores";

  // Normalized SVG coordinate space (1000 x 150) with evenly spaced token anchor x-positions
  const svgWidth = 1000;
  const svgHeight = 148;
  const getTokenX = (idx: number) => ((idx + 0.5) / S) * svgWidth;
  const queryX = getTokenX(vm.selectedTokenIndex);

  return (
    <section
      aria-label="Interactive token sequence and attention connections"
      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Token Sequence &amp; Causal Attention Flow
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Click any token to inspect its representations and attention weights.
            Selected query:{" "}
            <span className="font-mono font-semibold text-[var(--accent-primary)]">
              &ldquo;{formatVisibleToken(vm.selectedToken.text)}&rdquo;
            </span>{" "}
            (pos #{vm.selectedTokenIndex}, ID {vm.selectedToken.id})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)] tabular-nums">
          <span>
            Block {vm.blockIndex} · Head {vm.headIndex}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {vm.visibleCount} visible / {vm.blockedCount} masked
          </span>
          {vm.comparison.active && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[var(--accent-amber)]">
                Experimental active (max Δw {(vm.comparison.maxWeightDelta * 100).toFixed(2)}%)
              </span>
            </>
          )}
        </div>
      </div>

      {/* SVG Attention Arc Canvas */}
      <div className="mt-4 overflow-x-auto">
        <div className="min-w-[540px]">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="h-[132px] w-full select-none overflow-visible"
            role="img"
            aria-label={`Attention connections from token ${vm.selectedToken.text} to sequence tokens`}
          >
            {/* Baseline horizontal track */}
            <line
              x1={getTokenX(0)}
              y1={svgHeight - 10}
              x2={getTokenX(S - 1)}
              y2={svgHeight - 10}
              stroke="var(--border-subtle)"
              strokeWidth="1"
            />

            {vm.tokens.map((tok, j) => {
              const keyX = getTokenX(j);
              const isFuture = j > vm.selectedTokenIndex;
              const weight = vm.selectedWeights[j];
              const scaledScore = vm.selectedScaledScores[j];
              const isSelf = j === vm.selectedTokenIndex;
              const isStrongest = j === vm.strongestAttendedIndex && !isFuture;

              // In earlier stages (tokenize/embeddings/qkv), draw subtle structural guide lines only
              if (
                activeStage === "tokenize" ||
                activeStage === "embeddings" ||
                activeStage === "qkv"
              ) {
                return (
                  <circle
                    key={`node_${j}`}
                    cx={keyX}
                    cy={svgHeight - 10}
                    r={isSelf ? 6 : 3.5}
                    fill={isSelf ? "var(--accent-primary)" : "var(--border-strong)"}
                  />
                );
              }

              // Future tokens: dashed muted indicator in mask/scores, blocked lock icon
              if (isFuture && showMask) {
                const midX = (queryX + keyX) / 2;
                const arcHeight = Math.min(96, 36 + Math.abs(j - vm.selectedTokenIndex) * 16);
                const cpY = svgHeight - 10 - arcHeight;
                return (
                  <g key={`blocked_${j}`} opacity={0.45}>
                    <path
                      d={`M ${queryX} ${svgHeight - 10} Q ${midX} ${cpY} ${keyX} ${svgHeight - 10}`}
                      fill="none"
                      stroke="var(--accent-red)"
                      strokeWidth="1.25"
                      strokeDasharray="4 4"
                    />
                    <text
                      x={midX}
                      y={cpY + 14}
                      textAnchor="middle"
                      className="fill-[var(--accent-red)] font-mono text-[11px] font-medium"
                    >
                      −∞
                    </text>
                  </g>
                );
              }

              // Self-loop arc for j === i
              if (isSelf) {
                const loopH = 68;
                const strokeW = showWeights ? Math.max(1.8, 1.5 + weight * 8) : 2.2;
                const strokeOp = showWeights ? Math.max(0.35, 0.25 + weight * 0.85) : 0.75;
                return (
                  <g key={`self_${j}`}>
                    <path
                      d={`M ${queryX - 10} ${svgHeight - 10} C ${queryX - 38} ${svgHeight - 10 - loopH}, ${queryX + 38} ${svgHeight - 10 - loopH}, ${queryX + 10} ${svgHeight - 10}`}
                      fill="none"
                      stroke={isStrongest ? "var(--accent-cyan)" : "var(--accent-primary)"}
                      strokeWidth={strokeW}
                      opacity={strokeOp}
                    />
                    <text
                      x={queryX}
                      y={svgHeight - 10 - loopH + 8}
                      textAnchor="middle"
                      className="fill-[var(--text-primary)] font-mono text-[11px] font-semibold"
                    >
                      {showWeights
                        ? `${(weight * 100).toFixed(1)}%`
                        : showScores
                          ? scaledScore.toFixed(2)
                          : "0 (open)"}
                    </text>
                  </g>
                );
              }

              // Visible arc (j < i, or j > i during pre-mask Scores stage)
              const midX = (queryX + keyX) / 2;
              const dist = Math.abs(j - vm.selectedTokenIndex);
              const arcH = Math.min(118, 42 + dist * 20);
              const cpY = svgHeight - 10 - arcH;
              const strokeW = showWeights
                ? Math.max(1.5, 1.2 + weight * 8.5)
                : j === vm.comparedKeyIndex
                  ? 3
                  : 1.75;
              const strokeOp = showWeights
                ? Math.max(0.28, 0.2 + weight * 0.9)
                : isFuture
                  ? 0.45
                  : 0.78;
              const strokeColor =
                isStrongest && showWeights
                  ? "var(--accent-cyan)"
                  : isFuture
                    ? "var(--accent-amber)"
                    : "var(--accent-primary)";

              return (
                <g
                  key={`arc_${j}`}
                  className="cursor-pointer"
                  onClick={() => onSelectKey(j)}
                >
                  <path
                    d={`M ${queryX} ${svgHeight - 10} Q ${midX} ${cpY} ${keyX} ${svgHeight - 10}`}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={strokeW}
                    opacity={strokeOp}
                  />
                  <text
                    x={midX}
                    y={cpY + 14}
                    textAnchor="middle"
                    className="fill-[var(--text-primary)] font-mono text-[11px] font-semibold"
                  >
                    {showWeights
                      ? `${(weight * 100).toFixed(1)}%`
                      : showScores
                        ? scaledScore.toFixed(2)
                        : "0"}
                  </text>
                </g>
              );
            })}

            {/* Anchor dots */}
            {vm.tokens.map((tok, j) => {
              const cx = getTokenX(j);
              const isQuery = j === vm.selectedTokenIndex;
              const isFuture = j > vm.selectedTokenIndex;
              return (
                <circle
                  key={`dot_${j}`}
                  cx={cx}
                  cy={svgHeight - 10}
                  r={isQuery ? 6 : 4}
                  fill={
                    isQuery
                      ? "var(--accent-primary)"
                      : isFuture && showMask
                        ? "var(--border-subtle)"
                        : "var(--accent-cyan)"
                  }
                />
              );
            })}
          </svg>

          {/* Selectable Token Cards Grid aligned directly under SVG anchors */}
          <div
            className="mt-2 grid gap-2"
            style={{ gridTemplateColumns: `repeat(${S}, minmax(0, 1fr))` }}
          >
            {vm.tokens.map((tok, idx) => {
              const isSelected = idx === vm.selectedTokenIndex;
              const isFuture = idx > vm.selectedTokenIndex;
              const weight = vm.selectedWeights[idx];
              const delta = vm.comparison.weightDeltas[idx] ?? 0;

              return (
                <button
                  key={`${tok.id}_${idx}`}
                  type="button"
                  onClick={() => onSelectToken(idx)}
                  aria-pressed={isSelected}
                  data-testid={`token-btn-${idx}`}
                  className={`flex min-h-[76px] cursor-pointer flex-col items-center justify-between rounded-lg border px-2 py-2.5 text-center transition-colors ${
                    isSelected
                      ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--text-primary)]"
                      : isFuture && showMask
                        ? "border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 text-[var(--text-muted)] hover:border-[var(--border-strong)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                    #{idx} · ID {tok.id}
                  </span>
                  <span className="my-1 max-w-full truncate font-mono text-sm font-semibold">
                    {formatVisibleToken(tok.text)}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
                    {isFuture && showMask ? (
                      <span className="inline-flex items-center gap-1 text-[var(--accent-red)]">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Blocked
                      </span>
                    ) : showWeights ? (
                      <span className="text-[var(--accent-cyan)]">
                        {(weight * 100).toFixed(1)}%
                        {vm.comparison.active && Math.abs(delta) >= 0.0005 && (
                          <span className="ml-1 text-[10px] text-[var(--accent-amber)]">
                            ({delta > 0 ? "+" : ""}
                            {(delta * 100).toFixed(1)})
                          </span>
                        )}
                      </span>
                    ) : showScores ? (
                      <span className="text-[var(--text-secondary)]">
                        s={vm.selectedScaledScores[idx].toFixed(2)}
                      </span>
                    ) : (
                      <span className="text-[var(--text-muted)]">
                        {isSelected ? "Selected" : "Inspect"}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
