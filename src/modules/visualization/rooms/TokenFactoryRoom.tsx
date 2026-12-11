import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { EquationDisplay } from "../../../components/technical/EquationDisplay";
import { useAppStore } from "../../state/appStore";
import { EDUCATIONAL_VOCAB } from "../../transformer/tokenizer/vocab";
import { formatVisibleToken } from "../attention/attentionArenaModel";
import { buildTokenFactoryViewModel } from "./roomAdapters";

/**
 * M01 — Token Factory: Live BPE tokenizer, exact UTF-16 character offsets,
 * replayable BPE merge steps, and 128-entry educational vocabulary browser.
 */
export function TokenFactoryRoom() {
  const sentence = useAppStore((s) => s.sentence);
  const learningLevel = useAppStore((s) => s.learningLevel);
  const preferences = useAppStore((s) => s.preferences);
  const modelConfig = useAppStore((s) => s.modelConfig);
  const tokenizerOutput = useAppStore((s) => s.tokenizerOutput);
  const computing = useAppStore((s) => s.computing);
  const computationError = useAppStore((s) => s.computationError);
  const computationRunId = useAppStore((s) => s.computationRunId);
  const selectedTokenIndex = useAppStore((s) => s.selectedTokenIndex);
  const currentStep = useAppStore((s) => s.currentStep);
  const animationStatus = useAppStore((s) => s.animationStatus);

  const runSentenceComputation = useAppStore((s) => s.runSentenceComputation);
  const setSelectedTokenIndex = useAppStore((s) => s.setSelectedTokenIndex);
  const setCurrentStep = useAppStore((s) => s.setCurrentStep);
  const setAnimationStatus = useAppStore((s) => s.setAnimationStatus);

  const [vocabFilter, setVocabFilter] = useState<"all" | "active" | "special" | "base" | "merges">(
    "active"
  );
  const [vocabQuery, setVocabQuery] = useState("");

  useEffect(() => {
    if (!tokenizerOutput && !computing && !computationError) {
      void runSentenceComputation(sentence);
    }
  }, [tokenizerOutput, computing, computationError, runSentenceComputation, sentence]);

  const vm = useMemo(() => {
    if (!tokenizerOutput) return null;
    return buildTokenFactoryViewModel(tokenizerOutput, selectedTokenIndex ?? 0);
  }, [tokenizerOutput, selectedTokenIndex]);

  const maxMergeStep = vm ? vm.mergeSteps.length : 0;
  const clampedMergeStep = Math.min(Math.max(0, currentStep), maxMergeStep);

  // Replay cached BPE merge steps with ZERO worker reruns
  useEffect(() => {
    if (animationStatus !== "playing" || !vm) return;
    const capturedRunId = computationRunId;
    const intervalMs = Math.max(400, Math.round(1300 / preferences.animationSpeed));
    const timer = window.setInterval(() => {
      const latest = useAppStore.getState();
      if (latest.computationRunId !== capturedRunId || latest.animationStatus !== "playing") {
        return;
      }
      if (latest.currentStep >= maxMergeStep) {
        latest.setAnimationStatus("completed");
      } else {
        latest.setCurrentStep(latest.currentStep + 1);
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [animationStatus, computationRunId, maxMergeStep, preferences.animationSpeed, vm]);

  const filteredVocab = useMemo(() => {
    if (!vm) return [];
    const q = vocabQuery.toLowerCase();
    return EDUCATIONAL_VOCAB.map((text, id) => ({
      id,
      text,
      kind: id <= 3 ? "special" : id < 78 ? "base" : "merges",
      active: vm.activeVocabIds.has(id),
    })).filter((entry) => {
      if (vocabFilter === "active" && !entry.active) return false;
      if (vocabFilter !== "all" && vocabFilter !== "active" && entry.kind !== vocabFilter) {
        return false;
      }
      if (q && !entry.text.toLowerCase().includes(q) && !String(entry.id).includes(q)) {
        return false;
      }
      return true;
    });
  }, [vm, vocabFilter, vocabQuery]);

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
        Running educational BPE tokenizer…
      </div>
    );
  }

  const activeMergeTokens =
    clampedMergeStep === 0
      ? vm.initialCharSymbols
      : vm.mergeSteps[clampedMergeStep - 1].tokensAfter;
  const activeMergeRule =
    clampedMergeStep > 0 ? vm.mergeSteps[clampedMergeStep - 1].rule : null;

  return (
    <div className="space-y-5">
      {/* Focal Anchor: Original Sentence Character Span Highlight + Selectable Tokens */}
      <section
        aria-label="Live tokenized output"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Live Educational BPE Tokenization
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Select any token to inspect its vocabulary ID and exact UTF-16 character span in the
              source text.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-[var(--text-muted)] tabular-nums">
            <span>
              Tokens: <strong className="text-[var(--text-primary)]">{vm.tokenCount}</strong> /{" "}
              {modelConfig.maximumSequenceLength}
            </span>
            <span aria-hidden="true">·</span>
            <span>UNK: {vm.unknownTokenCount}</span>
            <span aria-hidden="true">·</span>
            <span>{vm.tokenizerVersion}</span>
          </div>
        </div>

        {/* Source String with Active UTF-16 Offset Highlight */}
        <div className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
          <p className="text-[11px] font-medium text-[var(--text-muted)]">
            Source Text Span Highlight (UTF-16 offsets [{vm.selectedToken.startOffset},{" "}
            {vm.selectedToken.endOffset}))
          </p>
          <p className="mt-2 font-mono text-base tracking-wide text-[var(--text-secondary)]">
            <span>{vm.originalText.slice(0, vm.selectedToken.startOffset)}</span>
            <mark className="rounded bg-[var(--accent-cyan)]/25 px-0.5 text-[var(--text-primary)] underline decoration-[var(--accent-cyan)] decoration-2">
              {vm.originalText.slice(vm.selectedToken.startOffset, vm.selectedToken.endOffset)}
            </mark>
            <span>{vm.originalText.slice(vm.selectedToken.endOffset)}</span>
          </p>
        </div>

        {/* Selectable Token Cards */}
        <div className="mt-4 flex flex-wrap gap-2">
          {vm.tokens.map((tok, idx) => {
            const selected = idx === vm.selectedIndex;
            return (
              <button
                key={`${tok.id}_${idx}`}
                type="button"
                onClick={() => setSelectedTokenIndex(idx)}
                aria-pressed={selected}
                className={`flex min-w-[92px] cursor-pointer flex-col items-center rounded-lg border px-3 py-2.5 text-center transition-colors ${
                  selected
                    ? "border-[var(--accent-cyan)] bg-[var(--accent-cyan)]/14 text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                }`}
              >
                <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                  pos #{idx}
                </span>
                <span className="my-1 font-mono text-sm font-semibold text-[var(--text-primary)]">
                  {formatVisibleToken(tok.text)}
                </span>
                <span className="font-mono text-[11px] text-[var(--accent-cyan)] tabular-nums">
                  ID {tok.id} · [{tok.startOffset},{tok.endOffset})
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Interactive BPE Merge-Step Replay */}
      <section
        aria-label="BPE merge step replay"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Deterministic BPE Merge Timeline
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {clampedMergeStep === 0
                ? `Initial split into ${vm.initialCharSymbols.length} raw Unicode characters before any merges.`
                : `Merge #${clampedMergeStep} (rank ${activeMergeRule!.rank}): "${formatVisibleToken(
                    activeMergeRule!.left
                  )}" + "${formatVisibleToken(activeMergeRule!.right)}" → "${formatVisibleToken(
                    activeMergeRule!.merged
                  )}"`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (animationStatus === "playing") {
                  setAnimationStatus("paused");
                } else {
                  if (clampedMergeStep >= maxMergeStep) setCurrentStep(0);
                  setAnimationStatus("playing");
                }
              }}
              disabled={maxMergeStep === 0}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-45"
            >
              {animationStatus === "playing" ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Play Merges
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setAnimationStatus("paused");
                setCurrentStep(Math.max(0, clampedMergeStep - 1));
              }}
              disabled={clampedMergeStep === 0}
              aria-label="Previous merge step"
              className="inline-flex cursor-pointer items-center rounded-lg border border-[var(--border-subtle)] px-2 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
              {clampedMergeStep} / {maxMergeStep}
            </span>
            <button
              type="button"
              onClick={() => {
                setAnimationStatus("paused");
                setCurrentStep(Math.min(maxMergeStep, clampedMergeStep + 1));
              }}
              disabled={clampedMergeStep >= maxMergeStep}
              aria-label="Next merge step"
              className="inline-flex cursor-pointer items-center rounded-lg border border-[var(--border-subtle)] px-2 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                setAnimationStatus("idle");
                setCurrentStep(0);
              }}
              aria-label="Restart merge replay"
              className="inline-flex cursor-pointer items-center rounded-lg border border-[var(--border-subtle)] px-2 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Live Symbol Sequence at Active Merge Step */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {activeMergeTokens.map((sym, idx) => {
            const isFreshMerge =
              clampedMergeStep > 0 && vm.mergeSteps[clampedMergeStep - 1].mergedAtIndex === idx;
            return (
              <span
                key={`${sym}_${idx}`}
                className={`rounded-md border px-2.5 py-1 font-mono text-xs tabular-nums ${
                  isFreshMerge
                    ? "border-[var(--accent-green)] bg-[var(--accent-green)]/16 font-semibold text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                }`}
              >
                {formatVisibleToken(sym)}
              </span>
            );
          })}
        </div>

        {learningLevel !== "explorer" && (
          <div className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <EquationDisplay
              latex={`\\text{IDs} = [${vm.tokenIds.join(",\\; ")}] \\in \\{0, \\dots, 127\\}^{${vm.tokenCount}}`}
            />
          </div>
        )}
      </section>

      {/* 128-Entry Educational Vocabulary Inspector */}
      <section
        aria-label="Educational vocabulary inspector"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Fixed 128-Token Educational Vocabulary
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Educational BPE table (not compatible with production GPT tokenizers).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 text-xs">
              {(
                [
                  { id: "active", label: "In Sentence" },
                  { id: "special", label: "Special (0–3)" },
                  { id: "merges", label: "Merges (78–127)" },
                  { id: "all", label: "All 128" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setVocabFilter(tab.id)}
                  aria-pressed={vocabFilter === tab.id}
                  className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 font-medium transition-colors ${
                    vocabFilter === tab.id
                      ? "bg-[var(--accent-primary)] text-white"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <input
              type="search"
              value={vocabQuery}
              onChange={(e) => setVocabQuery(e.target.value)}
              placeholder="Filter token or ID…"
              aria-label="Filter vocabulary entries"
              className="w-36 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 grid max-h-56 grid-cols-3 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-5 md:grid-cols-6">
          {filteredVocab.map((entry) => (
            <div
              key={entry.id}
              className={`flex items-center justify-between rounded-md border px-2 py-1.5 font-mono text-xs tabular-nums ${
                entry.id === vm.selectedToken.id
                  ? "border-[var(--accent-cyan)] bg-[var(--accent-cyan)]/16 font-semibold text-[var(--text-primary)]"
                  : entry.active
                    ? "border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/10 text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
              }`}
            >
              <span className="truncate">{formatVisibleToken(entry.text)}</span>
              <span className="ml-1 text-[10px] text-[var(--text-muted)]">{entry.id}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
