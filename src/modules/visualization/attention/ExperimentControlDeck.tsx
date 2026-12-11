import { FlaskConical, RotateCcw } from "lucide-react";
import { AttentionExperimentOverrides } from "../../shared/types";
import { AttentionArenaViewModel, formatVisibleToken } from "./attentionArenaModel";

interface ExperimentControlDeckProps {
  overrides: AttentionExperimentOverrides;
  vm: AttentionArenaViewModel;
  computing: boolean;
  onUpdate: (patch: Partial<AttentionExperimentOverrides>) => void;
  onReset: () => void;
}

/**
 * Isolated Experiment Mode workbench for Attention Arena.
 * Modifies only the engine's cloned experimental parameters; baseline parameters stay untouched.
 */
export function ExperimentControlDeck({
  overrides,
  vm,
  computing,
  onUpdate,
  onReset,
}: ExperimentControlDeckProps) {
  const isModified =
    overrides.enabled &&
    (overrides.queryScale !== 1 ||
      overrides.keyScale !== 1 ||
      overrides.valueScale !== 1 ||
      overrides.queryBiasShift !== 0 ||
      overrides.ablatedHead !== null);

  return (
    <section
      aria-label="Experiment Mode parameter controls"
      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div className="flex items-start gap-2.5">
          <FlaskConical
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-amber)]"
            aria-hidden="true"
          />
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Experiment Mode · Block {overrides.blockIndex} Isolated Weights
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Adjust attention weights on an isolated copy to observe live numerical shifts
              against the untouched baseline model.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onReset}
          disabled={computing || !overrides.enabled}
          className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset to Baseline
        </button>
      </div>

      {/* Controlled Parameter Sliders */}
      <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block space-y-1.5">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-medium text-[var(--text-primary)]">Query Scale (W_Q)</span>
            <span className="font-mono text-[var(--accent-primary)] tabular-nums">
              {overrides.queryScale.toFixed(2)}×
            </span>
          </div>
          <input
            type="range"
            min="0.25"
            max="3.00"
            step="0.05"
            value={overrides.queryScale}
            onChange={(e) => onUpdate({ queryScale: parseFloat(e.target.value) })}
            className="w-full cursor-pointer accent-[var(--accent-primary)]"
          />
          <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)]">
            <span>0.25×</span>
            <span>1.00×</span>
            <span>3.00×</span>
          </div>
        </label>

        <label className="block space-y-1.5">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-medium text-[var(--text-primary)]">Key Scale (W_K)</span>
            <span className="font-mono text-[var(--accent-cyan)] tabular-nums">
              {overrides.keyScale.toFixed(2)}×
            </span>
          </div>
          <input
            type="range"
            min="0.25"
            max="3.00"
            step="0.05"
            value={overrides.keyScale}
            onChange={(e) => onUpdate({ keyScale: parseFloat(e.target.value) })}
            className="w-full cursor-pointer accent-[var(--accent-cyan)]"
          />
          <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)]">
            <span>0.25×</span>
            <span>1.00×</span>
            <span>3.00×</span>
          </div>
        </label>

        <label className="block space-y-1.5">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-medium text-[var(--text-primary)]">Value Scale (W_V)</span>
            <span className="font-mono text-[var(--accent-green)] tabular-nums">
              {overrides.valueScale.toFixed(2)}×
            </span>
          </div>
          <input
            type="range"
            min="0.25"
            max="3.00"
            step="0.05"
            value={overrides.valueScale}
            onChange={(e) => onUpdate({ valueScale: parseFloat(e.target.value) })}
            className="w-full cursor-pointer accent-[var(--accent-green)]"
          />
          <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)]">
            <span>0.25×</span>
            <span>1.00×</span>
            <span>3.00×</span>
          </div>
        </label>

        <label className="block space-y-1.5">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-medium text-[var(--text-primary)]">Query Bias (b_Q)</span>
            <span className="font-mono text-[var(--accent-amber)] tabular-nums">
              {overrides.queryBiasShift >= 0 ? "+" : ""}
              {overrides.queryBiasShift.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min="-1.50"
            max="1.50"
            step="0.10"
            value={overrides.queryBiasShift}
            onChange={(e) => onUpdate({ queryBiasShift: parseFloat(e.target.value) })}
            className="w-full cursor-pointer accent-[var(--accent-amber)]"
          />
          <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)]">
            <span>−1.50</span>
            <span>0.00</span>
            <span>+1.50</span>
          </div>
        </label>
      </div>

      {/* Head Ablation + Live Baseline Comparison Strip */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[var(--text-muted)]">Head Ablation:</span>
          <div
            role="group"
            aria-label="Head ablation selector"
            className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5"
          >
            {[
              { label: "Both Active", value: null },
              { label: "Ablate Head 0", value: 0 },
              { label: "Ablate Head 1", value: 1 },
            ].map((opt) => {
              const active = overrides.ablatedHead === opt.value;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => onUpdate({ ablatedHead: opt.value })}
                  aria-pressed={active}
                  className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[var(--accent-primary)] text-white"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Quantitative Baseline vs Experimental Comparison */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs tabular-nums">
          <span className="text-[var(--text-muted)]">
            Token &ldquo;{formatVisibleToken(vm.selectedToken.text)}&rdquo; vs Baseline:
          </span>
          <span className="font-mono">
            max |ΔA| ={" "}
            <strong
              className={
                isModified ? "text-[var(--accent-amber)]" : "text-[var(--text-primary)]"
              }
            >
              {(vm.comparison.maxWeightDelta * 100).toFixed(2)}%
            </strong>
          </span>
          <span className="font-mono">
            ‖ΔOutput‖₂ ={" "}
            <strong
              className={
                isModified ? "text-[var(--accent-amber)]" : "text-[var(--text-primary)]"
              }
            >
              {vm.comparison.outputL2Delta.toFixed(4)}
            </strong>
          </span>
          <span className="text-[11px] text-[var(--text-muted)]">
            {isModified ? "Isolated copy modified · Baseline untouched" : "Matches Baseline"}
          </span>
        </div>
      </div>
    </section>
  );
}
