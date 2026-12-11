import {
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAppStore } from "../../state/appStore";
import {
  ATTENTION_ARENA_STAGES,
  buildAttentionArenaViewModel,
} from "./attentionArenaModel";
import { AttentionStageVisuals } from "./AttentionStageVisuals";
import { AttentionTokenArcStage } from "./AttentionTokenArcStage";
import { ExperimentControlDeck } from "./ExperimentControlDeck";

const SPEED_OPTIONS: (0.5 | 1 | 1.5 | 2)[] = [0.5, 1, 1.5, 2];

/**
 * Live Attention Arena Workspace (Phase 2 Vertical Slice).
 * Connects Web Worker computation outputs, interactive token/head/layer controls,
 * trace-driven animation playback, and isolated Experiment Mode without duplicating Transformer math.
 */
export function AttentionArenaWorkspace() {
  const sentence = useAppStore((s) => s.sentence);
  const learningLevel = useAppStore((s) => s.learningLevel);
  const preferences = useAppStore((s) => s.preferences);
  const modelConfig = useAppStore((s) => s.modelConfig);
  const computing = useAppStore((s) => s.computing);
  const computationError = useAppStore((s) => s.computationError);
  const computationRunId = useAppStore((s) => s.computationRunId);
  const tokenizerOutput = useAppStore((s) => s.tokenizerOutput);
  const baselineForward = useAppStore((s) => s.baselineForward);
  const activeForward = useAppStore((s) => s.activeForward);
  const experimentOverrides = useAppStore((s) => s.experimentOverrides);
  const selectedTokenIndex = useAppStore((s) => s.selectedTokenIndex);
  const selectedBlockIndex = useAppStore((s) => s.selectedBlockIndex);
  const selectedHeadIndex = useAppStore((s) => s.selectedHeadIndex);
  const selectedKeyIndex = useAppStore((s) => s.selectedKeyIndex);
  const animationStatus = useAppStore((s) => s.animationStatus);
  const currentStep = useAppStore((s) => s.currentStep);

  const runSentenceComputation = useAppStore((s) => s.runSentenceComputation);
  const updateExperiment = useAppStore((s) => s.updateExperiment);
  const resetExperimentToBaseline = useAppStore((s) => s.resetExperimentToBaseline);
  const inspectTraceOperation = useAppStore((s) => s.inspectTraceOperation);
  const setSelectedTokenIndex = useAppStore((s) => s.setSelectedTokenIndex);
  const setSelectedBlockIndex = useAppStore((s) => s.setSelectedBlockIndex);
  const setSelectedHeadIndex = useAppStore((s) => s.setSelectedHeadIndex);
  const setSelectedKeyIndex = useAppStore((s) => s.setSelectedKeyIndex);
  const setAnimationStatus = useAppStore((s) => s.setAnimationStatus);
  const setCurrentStep = useAppStore((s) => s.setCurrentStep);
  const updatePreferences = useAppStore((s) => s.updatePreferences);

  const [experimentDrawerOpen, setExperimentDrawerOpen] = useState(false);

  // Trigger initial computation if workspace opens before forward pass has run
  useEffect(() => {
    if (!tokenizerOutput && !computing && !computationError) {
      void runSentenceComputation(sentence);
    }
  }, [tokenizerOutput, computing, computationError, runSentenceComputation, sentence]);

  const stageIndex = Math.min(
    Math.max(0, currentStep),
    ATTENTION_ARENA_STAGES.length - 1
  );
  const activeStage = ATTENTION_ARENA_STAGES[stageIndex];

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

  // Sync live OperationInspection for the active stage when Architect inspector or stage changes
  useEffect(() => {
    if (!vm) return;
    const opId = vm.stageOperationIds[activeStage.id];
    if (opId) {
      void inspectTraceOperation(opId);
    }
  }, [vm, activeStage.id, inspectTraceOperation]);

  // Trace-driven animation playback timer (replays existing results with ZERO model reruns;
  // automatically stops and ignores stale ticks whenever computationRunId changes)
  useEffect(() => {
    if (animationStatus !== "playing") return;
    const capturedRunId = computationRunId;
    const baseMs = preferences.reducedMotion ? 2200 : 1700;
    const intervalMs = Math.max(450, Math.round(baseMs / preferences.animationSpeed));

    const timer = window.setInterval(() => {
      const latest = useAppStore.getState();
      // Reject stale playback if a newer sentence/experiment run started
      if (latest.computationRunId !== capturedRunId || latest.animationStatus !== "playing") {
        return;
      }
      if (latest.currentStep >= ATTENTION_ARENA_STAGES.length - 1) {
        latest.setAnimationStatus("completed");
      } else {
        latest.setCurrentStep(latest.currentStep + 1);
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [
    animationStatus,
    computationRunId,
    preferences.animationSpeed,
    preferences.reducedMotion,
  ]);

  const handlePlayPause = () => {
    if (animationStatus === "playing") {
      setAnimationStatus("paused");
    } else {
      if (stageIndex >= ATTENTION_ARENA_STAGES.length - 1) {
        setCurrentStep(0);
      }
      setAnimationStatus("playing");
    }
  };

  const handleRestart = () => {
    setCurrentStep(0);
    setAnimationStatus("idle");
  };

  if (computationError) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-[var(--accent-red)]/50 bg-[var(--bg-surface)] p-6 text-sm text-[var(--accent-red)]"
      >
        <p className="font-semibold">Computation Error</p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">{computationError}</p>
      </div>
    );
  }

  if (!vm || !tokenizerOutput) {
    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
        Computing real forward pass in background worker…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Compact Layer / Head / Experiment Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Block Selector */}
          <div
            role="group"
            aria-label="Transformer block selector"
            className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5"
          >
            {Array.from({ length: modelConfig.numberOfLayers }, (_, b) => (
              <button
                key={`block_${b}`}
                type="button"
                onClick={() => setSelectedBlockIndex(b)}
                aria-pressed={selectedBlockIndex === b}
                className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  selectedBlockIndex === b
                    ? "bg-[var(--accent-primary)] text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Block {b}
              </button>
            ))}
          </div>

          {/* Attention Head Selector */}
          <div
            role="group"
            aria-label="Attention head selector"
            className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5"
          >
            {Array.from({ length: modelConfig.numberOfHeads }, (_, h) => (
              <button
                key={`head_${h}`}
                type="button"
                onClick={() => setSelectedHeadIndex(h)}
                aria-pressed={selectedHeadIndex === h}
                className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  selectedHeadIndex === h
                    ? "bg-[var(--accent-cyan)] text-[#090b10] font-semibold"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Head {h} (d{h * 4}–d{h * 4 + 3})
              </button>
            ))}
          </div>

          <span className="text-xs text-[var(--text-muted)] tabular-nums">
            Untrained deterministic weights · Seed {modelConfig.seed}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setExperimentDrawerOpen((v) => !v)}
          aria-expanded={experimentDrawerOpen}
          className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
            experimentOverrides.enabled || experimentDrawerOpen
              ? "border-[var(--accent-amber)] bg-[var(--accent-amber)]/12 text-[var(--accent-amber)]"
              : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
          }`}
        >
          <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
          Experiment Mode{experimentOverrides.enabled ? " (Active)" : ""}
        </button>
      </div>

      {/* Collapsible Isolated Experiment Mode Deck */}
      {experimentDrawerOpen && (
        <ExperimentControlDeck
          overrides={experimentOverrides}
          vm={vm}
          computing={computing}
          onUpdate={(patch) => void updateExperiment(patch)}
          onReset={() => void resetExperimentToBaseline()}
        />
      )}

      {/* Focal Anchor: Interactive Token Sequence & SVG Attention Arcs */}
      <AttentionTokenArcStage
        vm={vm}
        activeStage={activeStage.id}
        onSelectToken={(idx) => setSelectedTokenIndex(idx)}
        onSelectKey={(idx) => setSelectedKeyIndex(idx)}
      />

      {/* 8-Stage Trace Playback & Stepper Bar */}
      <section
        aria-label="Computation stage playback"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Play / Pause / Step / Restart Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePlayPause}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            >
              {animationStatus === "playing" ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  {animationStatus === "paused" ? "Resume" : "Play"}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setAnimationStatus("paused");
                setCurrentStep(Math.max(0, stageIndex - 1));
              }}
              disabled={stageIndex === 0}
              aria-label="Previous computation stage"
              className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] px-2.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back
            </button>

            <button
              type="button"
              onClick={() => {
                setAnimationStatus("paused");
                setCurrentStep(Math.min(ATTENTION_ARENA_STAGES.length - 1, stageIndex + 1));
              }}
              disabled={stageIndex >= ATTENTION_ARENA_STAGES.length - 1}
              aria-label="Next computation stage"
              className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] px-2.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Step
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] px-2.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restart
            </button>
          </div>

          {/* Playback Speed Selector */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[var(--text-muted)]">Speed</span>
            <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
              {SPEED_OPTIONS.map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => updatePreferences({ animationSpeed: spd })}
                  aria-pressed={preferences.animationSpeed === spd}
                  className={`cursor-pointer whitespace-nowrap rounded px-2 py-1 font-mono text-[11px] transition-colors ${
                    preferences.animationSpeed === spd
                      ? "bg-[var(--bg-elevated)] font-semibold text-[var(--text-primary)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {spd}×
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 8 Interactive Stage Tabs */}
        <div
          role="tablist"
          aria-label="Attention computation stages"
          className="mt-3 flex items-center gap-1.5 overflow-x-auto border-t border-[var(--border-subtle)] pt-3"
        >
          {ATTENTION_ARENA_STAGES.map((stage) => {
            const active = stage.index === stageIndex;
            const passed = stage.index < stageIndex;
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setAnimationStatus("paused");
                  setCurrentStep(stage.index);
                }}
                className={`shrink-0 cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[var(--accent-primary)] text-white"
                    : passed
                      ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/80"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/60 hover:text-[var(--text-primary)]"
                }`}
              >
                {stage.shortLabel}
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Stage Live Mathematical Visualization */}
      <AttentionStageVisuals
        vm={vm}
        stage={activeStage}
        learningLevel={learningLevel}
        tokenizerOutput={tokenizerOutput}
        onSelectToken={(idx) => setSelectedTokenIndex(idx)}
        onSelectKey={(idx) => setSelectedKeyIndex(idx)}
      />
    </div>
  );
}
