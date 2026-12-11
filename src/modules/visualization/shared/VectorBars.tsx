import { TokenInfo } from "../../shared/types";
import { formatVisibleToken } from "../attention/attentionArenaModel";

/**
 * Reusable signed numerical vector strip with proportional magnitude bars and tabular numbers.
 * Shared across M02, M03, M06, M07, M08, and M09 chambers.
 */
export function VectorBars({
  label,
  sublabel,
  values,
  highlightRange,
  deltas,
  accent = "var(--accent-primary)",
  compact = false,
}: {
  label: string;
  sublabel?: string;
  values: number[];
  highlightRange?: [number, number];
  deltas?: number[];
  accent?: string;
  compact?: boolean;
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
        style={{
          gridTemplateColumns: `repeat(${Math.min(values.length, 8)}, minmax(0, 1fr))`,
        }}
      >
        {values.map((val, d) => {
          const pct = Math.min(100, (Math.abs(val) / maxAbs) * 100);
          const isHighlighted =
            !highlightRange || (d >= highlightRange[0] && d < highlightRange[1]);
          const delta = deltas ? deltas[d] : 0;

          return (
            <div
              key={d}
              className={`rounded-md border px-1.5 text-center transition-colors ${
                compact ? "py-1.5" : "py-2"
              } ${
                isHighlighted
                  ? "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                  : "border-[var(--border-subtle)]/50 bg-[var(--bg-canvas)]/40 opacity-55"
              }`}
            >
              <div className="font-mono text-[10px] text-[var(--text-muted)]">d{d}</div>
              <div
                className={`mx-auto my-1 flex w-3 items-end justify-center rounded-sm bg-[var(--bg-elevated)] ${
                  compact ? "h-6" : "h-8"
                }`}
              >
                <div
                  className="w-full rounded-sm"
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
 * Reusable interactive token selector strip showing position, visible text, and vocab ID.
 */
export function TokenStripSelector({
  tokens,
  selectedIndex,
  onSelect,
  label = "Select Token to Inspect",
  secondaryIndex,
}: {
  tokens: TokenInfo[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  label?: string;
  secondaryIndex?: number | null;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--text-muted)]">{label}</span>
        <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
          S = {tokens.length} token{tokens.length === 1 ? "" : "s"}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {tokens.map((tok, idx) => {
          const selected = idx === selectedIndex;
          const secondary = secondaryIndex === idx && !selected;
          return (
            <button
              key={`${tok.id}_${idx}`}
              type="button"
              onClick={() => onSelect(idx)}
              aria-pressed={selected}
              className={`flex min-w-[78px] cursor-pointer flex-col items-center rounded-lg border px-3 py-2 text-center transition-colors ${
                selected
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/14 text-[var(--text-primary)]"
                  : secondary
                    ? "border-[var(--accent-cyan)] bg-[var(--accent-cyan)]/12 text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                #{idx} · ID {tok.id}
              </span>
              <span className="mt-0.5 font-mono text-sm font-semibold text-[var(--text-primary)]">
                {formatVisibleToken(tok.text)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Computes L2 norm of a vector for honest numerical summaries.
 */
export function l2Norm(vec: number[]): number {
  return Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0));
}

/**
 * Computes L2 distance between two equal-length vectors.
 */
export function l2Distance(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}
