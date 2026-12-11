import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { EquationDisplay } from "../../../components/technical/EquationDisplay";
import {
  AnimationStatus,
  GenerationOutput,
  LearningLevel,
  TokenInfo,
} from "../../shared/types";
import { useAppStore } from "../../state/appStore";
import { EDUCATIONAL_VOCAB } from "../../transformer/tokenizer/vocab";
import { formatVisibleToken } from "../attention/attentionArenaModel";
import { buildGenerationStepSummary } from "./roomAdapters";

export interface GenerationSimulatorViewProps {
  promptTokens: TokenInfo[];
  maxContextLength: number;
  generationOutput: GenerationOutput | null;
  generating: boolean;
  generationError: string | null;
  learningLevel: LearningLevel;
  maxNewTokens: number;
  strategy: "greedy" | "sampling";
  temperature: number;
  seed: number;
  activeStepIndex: number;
  animationStatus: AnimationStatus;
  onChangeMaxNewTokens: (value: number) => void;
  onChangeStrategy: (strategy: "greedy" | "sampling") => void;
  onChangeTemperature: (temperature: number) => void;
  onChangeSeed: (seed: number) => void;
  onRunGeneration: () => void;
  onSelectStep: (stepIndex: number) => void;
  onTogglePlay: () => void;
  onRestart: () => void;
}

/**
 * Pure presentational view for M10 — Generation Simulator.
 * Drives real repeated full forward passes (explicitly no KV cache) and replays the generated token timeline.
 */
export function GenerationSimulatorView({
  promptTokens,
  maxContextLength,
  generationOutput,
  generating,
  generationError,
  learningLevel,
  maxNewTokens,
  strategy,
  temperature,
  seed,
  activeStepIndex,
  animationStatus,
  onChangeMaxNewTokens,
  onChangeStrategy,
  onChangeTemperature,
  onChangeSeed,
  onRunGeneration,
  onSelectStep,
  onTogglePlay,
  onRestart,
}: GenerationSimulatorViewProps) {
  const totalSteps = generationOutput?.steps.length ?? 0;
  const clampedStep =
    totalSteps > 0 ? Math.min(Math.max(0, activeStepIndex), totalSteps - 1) : 0;

  const stepSummary = useMemo(() => {
    if (!generationOutput || totalSteps === 0) return null;
    return buildGenerationStepSummary(generationOutput, clampedStep);
  }, [generationOutput, totalSteps, clampedStep]);

  const currentSequenceLength = stepSummary
    ? stepSummary.inputSequenceTokens.length + 1
    : promptTokens.length;
  const contextPct = Math.min(100, (currentSequenceLength / maxContextLength) * 100);

  const finishLabel =
    generationOutput?.finishReason === "eos"
      ? "Stopped early: EOS token (ID 3) generated"
      : generationOutput?.finishReason === "context_limit"
        ? `Stopped: Maximum context window (${maxContextLength} tokens) reached`
        : generationOutput?.finishReason === "max_tokens"
          ? `Completed: Generated requested ${generationOutput.steps.length} new token(s)`
          : null;

  return (
    <div className="space-y-5">
      {/* Generation Controls & No-KV-Cache Clarification */}
      <section
        aria-label="Autoregressive generation controls"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Autoregressive Token-by-Token Generation Loop
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Appends each predicted token back into the input sequence and runs a{" "}
              <strong>complete full forward pass per step (no KV cache)</strong> until EOS, max
              tokens, or the {maxContextLength}-token context limit. Untrained weights (Seed 42).
            </p>
          </div>
          <button
            type="button"
            onClick={onRunGeneration}
            disabled={generating || promptTokens.length === 0}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-55"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {generating ? "Running Full Passes…" : "Generate Sequence"}
          </button>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-4">
          {/* Max New Tokens */}
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="m10-max-tokens"
                className="text-xs font-semibold text-[var(--text-muted)]"
              >
                Max New Tokens
              </label>
              <span className="font-mono text-xs font-semibold text-[var(--accent-cyan)] tabular-nums">
                {maxNewTokens} (1–12)
              </span>
            </div>
            <input
              id="m10-max-tokens"
              type="range"
              min={1}
              max={12}
              step={1}
              value={maxNewTokens}
              onChange={(e) => onChangeMaxNewTokens(Number(e.target.value))}
              className="w-full cursor-pointer accent-[var(--accent-primary)]"
            />
          </div>

          {/* Strategy */}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[var(--text-muted)]">Strategy</span>
            <div className="inline-flex w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 text-xs">
              {(
                [
                  { id: "greedy", label: "Greedy" },
                  { id: "sampling", label: "Sampling" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeStrategy(opt.id)}
                  aria-pressed={strategy === opt.id}
                  className={`flex-1 cursor-pointer rounded-md px-2 py-1.5 font-medium transition-colors ${
                    strategy === opt.id
                      ? "bg-[var(--accent-primary)] text-white"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Temperature */}
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="m10-temperature"
                className="text-xs font-semibold text-[var(--text-muted)]"
              >
                Temperature (T)
              </label>
              <span className="font-mono text-xs font-semibold text-[var(--accent-cyan)] tabular-nums">
                {temperature.toFixed(2)} (0.20–2.00)
              </span>
            </div>
            <input
              id="m10-temperature"
              type="range"
              min={0.2}
              max={2.0}
              step={0.05}
              value={temperature}
              onChange={(e) => onChangeTemperature(Number(e.target.value))}
              className="w-full cursor-pointer accent-[var(--accent-primary)]"
            />
          </div>

          {/* Seed */}
          <div className="space-y-1.5">
            <label htmlFor="m10-seed" className="text-xs font-semibold text-[var(--text-muted)]">
              Sampling Seed
            </label>
            <input
              id="m10-seed"
              type="number"
              min={1}
              max={9999}
              value={seed}
              disabled={strategy === "greedy"}
              onChange={(e) =>
                onChangeSeed(Math.max(1, Math.min(9999, Math.round(Number(e.target.value) || 1))))
              }
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)] disabled:opacity-45"
            />
          </div>
        </div>

        {generationError && (
          <p role="alert" className="mt-3 text-xs text-[var(--accent-red)]">
            {generationError}
          </p>
        )}
      </section>

      {/* Growing Sequence & Context Limit Meter */}
      <section
        aria-label="Growing token sequence"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Evolving Sequence{" "}
              {stepSummary ? `(After Generation Step #${stepSummary.stepNumber})` : "(Initial Prompt)"}
            </h3>
            {finishLabel && (
              <p className="mt-0.5 font-mono text-xs text-[var(--accent-cyan)]">{finishLabel}</p>
            )}
          </div>
          <div className="w-48 space-y-1">
            <div className="flex justify-between font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
              <span>Context Window</span>
              <span>
                {currentSequenceLength} / {maxContextLength}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-canvas)]">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${contextPct}%`,
                  backgroundColor:
                    currentSequenceLength >= maxContextLength
                      ? "var(--accent-amber)"
                      : "var(--accent-primary)",
                }}
              />
            </div>
          </div>
        </div>

        {/* Prompt + Generated Token Stream */}
        <div className="mt-4 flex flex-wrap gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
          {stepSummary ? (
            <>
              {stepSummary.inputSequenceTokens.map((tok, idx) => {
                const isPrompt = idx < promptTokens.length;
                return (
                  <span
                    key={`seq_${idx}_${tok.id}`}
                    className={`rounded-md border px-2.5 py-1.5 font-mono text-xs tabular-nums ${
                      isPrompt
                        ? "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                        : "border-[var(--accent-cyan)]/50 bg-[var(--accent-cyan)]/10 text-[var(--text-primary)]"
                    }`}
                  >
                    <span className="mr-1 text-[10px] text-[var(--text-muted)]">#{idx}</span>
                    {formatVisibleToken(tok.text)}
                  </span>
                );
              })}
              <span className="rounded-md border border-[var(--accent-green)] bg-[var(--accent-green)]/18 px-2.5 py-1.5 font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                <span className="mr-1 text-[10px] text-[var(--accent-green)]">
                  +NEW #{stepSummary.inputSequenceTokens.length}
                </span>
                {formatVisibleToken(stepSummary.selectedTokenText)} (
                {(stepSummary.selectedProbability * 100).toFixed(1)}%)
              </span>
            </>
          ) : (
            promptTokens.map((tok, idx) => (
              <span
                key={`prompt_${idx}_${tok.id}`}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-secondary)] tabular-nums"
              >
                <span className="mr-1 text-[10px] text-[var(--text-muted)]">#{idx}</span>
                {formatVisibleToken(tok.text)}
              </span>
            ))
          )}
        </div>

        {generationOutput && (
          <p className="mt-3 font-mono text-xs text-[var(--text-secondary)]">
            Full Output Text:{" "}
            <strong className="text-[var(--text-primary)]">
              &ldquo;
              {generationOutput.finalSequence
                .map((id) => EDUCATIONAL_VOCAB[id] ?? `<ID:${id}>`)
                .join("")}
              &rdquo;
            </strong>
          </p>
        )}
      </section>

      {/* Step-by-Step Replay Timeline & Per-Step Top Candidates */}
      {generationOutput && totalSteps > 0 && stepSummary && (
        <section
          aria-label="Generation step timeline"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Generation Timeline Replay ({totalSteps} Full Forward Pass
                {totalSteps === 1 ? "" : "es"})
              </h3>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Step #{stepSummary.stepNumber} fed {stepSummary.inputSequenceTokens.length} tokens
                through all 2 Transformer blocks and selected &ldquo;
                {formatVisibleToken(stepSummary.selectedTokenText)}&rdquo; (ID{" "}
                {stepSummary.selectedTokenId}).
              </p>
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
                    {animationStatus === "paused" ? "Resume" : "Play Steps"}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onSelectStep(Math.max(0, clampedStep - 1))}
                disabled={clampedStep === 0}
                aria-label="Previous generation step"
                className="inline-flex cursor-pointer items-center rounded-lg border border-[var(--border-subtle)] px-2 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                Step {clampedStep + 1} / {totalSteps}
              </span>
              <button
                type="button"
                onClick={() => onSelectStep(Math.min(totalSteps - 1, clampedStep + 1))}
                disabled={clampedStep >= totalSteps - 1}
                aria-label="Next generation step"
                className="inline-flex cursor-pointer items-center rounded-lg border border-[var(--border-subtle)] px-2 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onRestart}
                aria-label="Restart generation replay"
                className="inline-flex cursor-pointer items-center rounded-lg border border-[var(--border-subtle)] px-2 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Clickable Step Selector Strip */}
          <div className="mt-4 flex flex-wrap gap-1.5">
            {generationOutput.steps.map((st, idx) => {
              const active = idx === clampedStep;
              return (
                <button
                  key={`gstep_${st.step}`}
                  type="button"
                  onClick={() => onSelectStep(idx)}
                  aria-pressed={active}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1.5 font-mono text-xs transition-colors tabular-nums ${
                    active
                      ? "border-[var(--accent-green)] bg-[var(--accent-green)]/16 font-semibold text-[var(--text-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  #{st.step} → {formatVisibleToken(st.selectedToken)}
                </button>
              );
            })}
          </div>

          {/* Top-6 Candidate Probabilities for Active Step */}
          <div className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            <p className="mb-2.5 text-xs font-semibold text-[var(--text-muted)]">
              Step #{stepSummary.stepNumber} Top-6 Next-Token Candidates (Input S ={" "}
              {stepSummary.inputSequenceTokens.length})
            </p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {stepSummary.topCandidates.map((cand) => {
                const chosen = cand.tokenId === stepSummary.selectedTokenId;
                return (
                  <div
                    key={`g_cand_${cand.tokenId}`}
                    className={`flex items-center justify-between rounded-md border px-2.5 py-2 font-mono text-xs tabular-nums ${
                      chosen
                        ? "border-[var(--accent-green)] bg-[var(--accent-green)]/12 text-[var(--text-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                    }`}
                  >
                    <span className="truncate font-semibold">
                      &ldquo;{formatVisibleToken(cand.token)}&rdquo;{" "}
                      <span className="font-normal text-[var(--text-muted)]">
                        (ID {cand.tokenId})
                      </span>
                    </span>
                    <span className="ml-2 shrink-0 text-[var(--accent-cyan)]">
                      {(cand.probability * 100).toFixed(2)}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {learningLevel !== "explorer" && (
            <div className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
              <EquationDisplay
                latex={
                  "t_{S+k} \\sim P(\\cdot \\mid t_0, t_1, \\dots, t_{S+k-1}), \\quad S + k \\le 16"
                }
                displayMode
              />
            </div>
          )}
        </section>
      )}
    </div>
  );
}

/**
 * Connected M10 — Generation Simulator workspace.
 */
export function GenerationSimulatorRoom() {
  const sentence = useAppStore((s) => s.sentence);
  const learningLevel = useAppStore((s) => s.learningLevel);
  const preferences = useAppStore((s) => s.preferences);
  const modelConfig = useAppStore((s) => s.modelConfig);
  const tokenizerOutput = useAppStore((s) => s.tokenizerOutput);
  const generationOutput = useAppStore((s) => s.generationOutput);
  const generating = useAppStore((s) => s.generating);
  const generationError = useAppStore((s) => s.generationError);
  const computing = useAppStore((s) => s.computing);
  const computationError = useAppStore((s) => s.computationError);
  const computationRunId = useAppStore((s) => s.computationRunId);
  const currentStep = useAppStore((s) => s.currentStep);
  const animationStatus = useAppStore((s) => s.animationStatus);

  const runSentenceComputation = useAppStore((s) => s.runSentenceComputation);
  const runGeneration = useAppStore((s) => s.runGeneration);
  const setCurrentStep = useAppStore((s) => s.setCurrentStep);
  const setAnimationStatus = useAppStore((s) => s.setAnimationStatus);

  const [maxNewTokens, setMaxNewTokens] = useState(5);
  const [strategy, setStrategy] = useState<"greedy" | "sampling">("greedy");
  const [temperature, setTemperature] = useState(1.0);
  const [seed, setSeed] = useState(42);

  useEffect(() => {
    if (!tokenizerOutput && !computing && !computationError) {
      void runSentenceComputation(sentence);
    }
  }, [tokenizerOutput, computing, computationError, runSentenceComputation, sentence]);

  // Trigger an initial real autoregressive generation automatically once tokens exist
  useEffect(() => {
    if (tokenizerOutput && !generationOutput && !generating && !generationError) {
      void runGeneration({ maxNewTokens, strategy, temperature, seed });
    }
  }, [
    tokenizerOutput,
    generationOutput,
    generating,
    generationError,
    runGeneration,
    maxNewTokens,
    strategy,
    temperature,
    seed,
  ]);

  const totalSteps = generationOutput?.steps.length ?? 0;
  const clampedStep =
    totalSteps > 0 ? Math.min(Math.max(0, currentStep), totalSteps - 1) : 0;

  // Replay cached generation steps with ZERO model reruns
  useEffect(() => {
    if (animationStatus !== "playing" || totalSteps === 0) return;
    const capturedRunId = computationRunId;
    const intervalMs = Math.max(450, Math.round(1350 / preferences.animationSpeed));
    const timer = window.setInterval(() => {
      const latest = useAppStore.getState();
      if (latest.computationRunId !== capturedRunId || latest.animationStatus !== "playing") {
        return;
      }
      if (latest.currentStep >= totalSteps - 1) {
        latest.setAnimationStatus("completed");
      } else {
        latest.setCurrentStep(latest.currentStep + 1);
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [animationStatus, computationRunId, totalSteps, preferences.animationSpeed]);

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

  return (
    <GenerationSimulatorView
      promptTokens={tokenizerOutput?.tokens ?? []}
      maxContextLength={modelConfig.maximumSequenceLength}
      generationOutput={generationOutput}
      generating={generating}
      generationError={generationError}
      learningLevel={learningLevel}
      maxNewTokens={maxNewTokens}
      strategy={strategy}
      temperature={temperature}
      seed={seed}
      activeStepIndex={clampedStep}
      animationStatus={animationStatus}
      onChangeMaxNewTokens={setMaxNewTokens}
      onChangeStrategy={setStrategy}
      onChangeTemperature={setTemperature}
      onChangeSeed={setSeed}
      onRunGeneration={() => {
        setAnimationStatus("idle");
        setCurrentStep(0);
        void runGeneration({ maxNewTokens, strategy, temperature, seed });
      }}
      onSelectStep={(idx) => {
        setAnimationStatus("paused");
        setCurrentStep(idx);
      }}
      onTogglePlay={() => {
        if (animationStatus === "playing") {
          setAnimationStatus("paused");
        } else {
          if (clampedStep >= totalSteps - 1) setCurrentStep(0);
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
