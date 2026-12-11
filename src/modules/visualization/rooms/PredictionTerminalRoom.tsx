import { useEffect, useMemo, useState } from "react";
import { EquationDisplay } from "../../../components/technical/EquationDisplay";
import { LearningLevel } from "../../shared/types";
import { useAppStore } from "../../state/appStore";
import { formatVisibleToken } from "../attention/attentionArenaModel";
import { l2Norm, VectorBars } from "../shared/VectorBars";
import {
  buildPredictionTerminalViewModel,
  PredictionTerminalViewModel,
} from "./roomAdapters";

export interface PredictionTerminalViewProps {
  vm: PredictionTerminalViewModel;
  learningLevel: LearningLevel;
  onChangeStrategy: (strategy: "greedy" | "sampling") => void;
  onChangeTemperature: (temperature: number) => void;
  onChangeSeed: (seed: number) => void;
}

/**
 * Pure presentational view for M09 — Prediction Terminal.
 * Shows Final LayerNorm on last sequence position, Vocabulary Projection [8 -> 128],
 * explicit Raw Logits vs Softmax Probabilities contrast, top-10 candidate tokens,
 * and interactive Greedy vs Temperature Sampling controls.
 */
export function PredictionTerminalView({
  vm,
  learningLevel,
  onChangeStrategy,
  onChangeTemperature,
  onChangeSeed,
}: PredictionTerminalViewProps) {
  const lastTokLabel = formatVisibleToken(vm.lastToken.text);
  const chosenLabel = formatVisibleToken(vm.selectedTokenText);
  const maxAbsLogit = Math.max(
    0.05,
    ...vm.topCandidates.map((c) => Math.abs(c.logit))
  );
  const maxProb = Math.max(0.01, ...vm.topCandidates.map((c) => c.probability));

  return (
    <div className="space-y-5">
      {/* Focal Output Banner + Interactive Decoding Controls */}
      <section
        aria-label="Next-token prediction controls"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Next-Token Prediction Terminal (Position #{vm.lastTokenIndex}: &ldquo;{lastTokLabel}
              &rdquo;)
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Only the final sequence position&apos;s normalized state projects across the 128-token
              vocabulary. Because weights are untrained (Seed 42), outputs show genuine decoding
              math rather than natural-language fluency.
            </p>
          </div>
          <div className="rounded-lg border border-[var(--accent-green)]/40 bg-[var(--accent-green)]/10 px-3.5 py-2 text-right font-mono tabular-nums">
            <p className="text-[10px] text-[var(--text-muted)]">
              {vm.strategy === "greedy"
                ? "Highest-scoring token under the educational model"
                : `Sampled token under the educational model · seed ${vm.seed}`}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
              &ldquo;{chosenLabel}&rdquo;{" "}
              <span className="text-xs text-[var(--accent-green)]">
                (ID {vm.selectedTokenId} · {(vm.selectedProbability * 100).toFixed(2)}%)
              </span>
            </p>
          </div>
        </div>

        {/* Decoding Strategy, Temperature, and Seed Controls */}
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              Decoding Strategy
            </span>
            <div className="inline-flex w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 text-xs">
              {(
                [
                  { id: "greedy", label: "Greedy (argmax)" },
                  { id: "sampling", label: "Temperature Sample" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeStrategy(opt.id)}
                  aria-pressed={vm.strategy === opt.id}
                  className={`flex-1 cursor-pointer rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                    vm.strategy === opt.id
                      ? "bg-[var(--accent-primary)] text-white"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="m09-temperature-slider"
                className="text-xs font-semibold text-[var(--text-muted)]"
              >
                Softmax Temperature (T)
              </label>
              <span className="font-mono text-xs font-semibold text-[var(--accent-cyan)] tabular-nums">
                T = {vm.temperature.toFixed(2)} (0.10–2.50)
              </span>
            </div>
            <input
              id="m09-temperature-slider"
              type="range"
              min={0.1}
              max={2.5}
              step={0.05}
              value={vm.temperature}
              onChange={(e) => onChangeTemperature(Number(e.target.value))}
              className="w-full cursor-pointer accent-[var(--accent-primary)]"
            />
            <p className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
              Lower T sharpens distribution · Higher T flattens · Entropy ={" "}
              {vm.entropyBits.toFixed(2)} bits
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="m09-seed-input"
                className="text-xs font-semibold text-[var(--text-muted)]"
              >
                Deterministic Sampling Seed
              </label>
              <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                {vm.strategy === "greedy" ? "Unused in greedy" : "Mulberry32"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="m09-seed-input"
                type="number"
                min={1}
                max={9999}
                value={vm.seed}
                disabled={vm.strategy === "greedy"}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(9999, Math.round(Number(e.target.value) || 1)));
                  onChangeSeed(val);
                }}
                className="w-24 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)] disabled:opacity-45"
              />
              <button
                type="button"
                disabled={vm.strategy === "greedy"}
                onClick={() => onChangeSeed((vm.seed % 999) + 1)}
                className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-45"
              >
                Next Seed
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Final LayerNorm State Extraction (h_last) */}
      <section
        aria-label="Final LayerNorm hidden state"
        className="grid gap-4 lg:grid-cols-2"
      >
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <VectorBars
            label={`Last Block Output H[#${vm.lastTokenIndex}]`}
            sublabel={`[8] · ‖H‖₂ = ${l2Norm(vm.finalBlockLastRow).toFixed(4)}`}
            values={vm.finalBlockLastRow}
            accent="var(--accent-cyan)"
          />
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <VectorBars
            label={`Final LayerNorm State h_last = FinalLN(H)[#${vm.lastTokenIndex}]`}
            sublabel={`[8] → W_vocab [8×128] · ‖h‖₂ = ${l2Norm(vm.finalLayerNormLastRow).toFixed(4)}`}
            values={vm.finalLayerNormLastRow}
            accent="var(--accent-primary)"
          />
        </div>
      </section>

      {/* Explicit Raw Logits vs Softmax Probabilities Panel + Top-10 Table */}
      <section
        aria-label="Raw logits versus softmax probabilities"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Top-10 Vocabulary Candidates: Raw Logits vs. Softmax Probabilities
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Logits (z ∈ ℝ) are unbounded raw scores that can be negative or positive. Softmax
              divides by temperature T and normalizes all 128 logits into probabilities summing to
              1.000000.
            </p>
          </div>
          <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
            <span className="text-[var(--text-muted)]">
              Vocab Size: <strong className="text-[var(--text-primary)]">{vm.logits.length}</strong>
            </span>
            <span className="text-[var(--text-muted)]">·</span>
            <span className="text-[var(--accent-green)]">
              Σ P(v) = {vm.probabilitySum.toFixed(6)}
            </span>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse font-mono text-xs tabular-nums">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                <th className="px-2 py-2 text-left">Rank</th>
                <th className="px-2 py-2 text-left">Candidate Token</th>
                <th className="px-2 py-2 text-right">Vocab ID</th>
                <th className="px-2 py-2 text-right">Raw Logit z[v] (ℝ)</th>
                <th className="px-2 py-2 text-left">Scaled Logit z/T</th>
                <th className="px-2 py-2 text-left">Softmax P(v) [0, 1]</th>
                <th className="px-2 py-2 text-right">Probability %</th>
              </tr>
            </thead>
            <tbody>
              {vm.topCandidates.map((cand, rank) => {
                const isSelected = cand.tokenId === vm.selectedTokenId;
                const logitBarPct = Math.min(100, (Math.abs(cand.logit) / maxAbsLogit) * 100);
                const probBarPct = Math.min(100, (cand.probability / maxProb) * 100);
                return (
                  <tr
                    key={`cand_${cand.tokenId}`}
                    className={`border-b border-[var(--border-subtle)]/70 ${
                      isSelected ? "bg-[var(--accent-green)]/12" : ""
                    }`}
                  >
                    <td className="px-2 py-2 text-[var(--text-muted)]">#{rank + 1}</td>
                    <td className="px-2 py-2 font-semibold text-[var(--text-primary)]">
                      &ldquo;{formatVisibleToken(cand.token)}&rdquo;
                      {isSelected && (
                        <span className="ml-2 text-[10px] font-semibold text-[var(--accent-green)]">
                          ← Selected
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2 text-right text-[var(--text-secondary)]">
                      {cand.tokenId}
                    </td>
                    <td className="px-2 py-2 text-right text-[var(--accent-amber)]">
                      {cand.logit >= 0 ? "+" : ""}
                      {cand.logit.toFixed(4)}
                    </td>
                    <td className="px-2 py-2">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-20 overflow-hidden rounded-sm bg-[var(--bg-canvas)]">
                          <div
                            className="h-full rounded-sm"
                            style={{
                              width: `${Math.max(4, logitBarPct)}%`,
                              backgroundColor:
                                cand.logit >= 0 ? "var(--accent-amber)" : "var(--accent-red)",
                            }}
                          />
                        </div>
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          {(cand.logit / vm.temperature).toFixed(3)}
                        </span>
                      </div>
                    </td>
                    <td className="px-2 py-2">
                      <div className="h-2.5 w-28 overflow-hidden rounded-sm bg-[var(--bg-canvas)]">
                        <div
                          className="h-full rounded-sm bg-[var(--accent-cyan)]"
                          style={{ width: `${Math.max(3, probBarPct)}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-2 py-2 text-right font-semibold text-[var(--text-primary)]">
                      {(cand.probability * 100).toFixed(2)}%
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
              latex={`z = h_{\\text{last}} W_{\\text{vocab}} + b_{\\text{vocab}} \\in \\mathbb{R}^{128}, \\quad P(v) = \\frac{\\exp(z_v / ${vm.temperature.toFixed(
                2
              )})}{\\sum_{k=0}^{127} \\exp(z_k / ${vm.temperature.toFixed(2)})}`}
              displayMode
            />
          </div>
        )}
      </section>
    </div>
  );
}

/**
 * Connected M09 — Prediction Terminal workspace.
 */
export function PredictionTerminalRoom() {
  const sentence = useAppStore((s) => s.sentence);
  const learningLevel = useAppStore((s) => s.learningLevel);
  const tokenizerOutput = useAppStore((s) => s.tokenizerOutput);
  const activeForward = useAppStore((s) => s.activeForward);
  const computing = useAppStore((s) => s.computing);
  const computationError = useAppStore((s) => s.computationError);
  const runSentenceComputation = useAppStore((s) => s.runSentenceComputation);

  const [strategy, setStrategy] = useState<"greedy" | "sampling">("greedy");
  const [temperature, setTemperature] = useState(1.0);
  const [seed, setSeed] = useState(42);

  useEffect(() => {
    if (!activeForward && !computing && !computationError) {
      void runSentenceComputation(sentence);
    }
  }, [activeForward, computing, computationError, runSentenceComputation, sentence]);

  const vm = useMemo(() => {
    if (!tokenizerOutput || !activeForward) return null;
    return buildPredictionTerminalViewModel({
      tokenizerOutput,
      activeForward,
      temperature,
      strategy,
      seed,
      topK: 10,
    });
  }, [tokenizerOutput, activeForward, temperature, strategy, seed]);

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
        Computing final LayerNorm &amp; vocabulary logits…
      </div>
    );
  }

  return (
    <PredictionTerminalView
      vm={vm}
      learningLevel={learningLevel}
      onChangeStrategy={setStrategy}
      onChangeTemperature={setTemperature}
      onChangeSeed={setSeed}
    />
  );
}
