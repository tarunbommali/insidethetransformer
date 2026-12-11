import {
  Activity,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  FlaskConical,
  Gamepad2,
  Lightbulb,
  Lock,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { labAudio } from "../../modules/shared/audioEngine";
import { MissionId } from "../../modules/shared/types";
import { useAppStore } from "../../modules/state/appStore";
import { formatVisibleToken } from "../../modules/visualization/attention/attentionArenaModel";
import {
  buildM06HeadMatchPuzzle,
  buildScrambledTokenIndices,
  compareTemperatureEntropies,
  evaluateM04AttentionTarget,
  getInteractiveLabChallenge,
  getM05MaskLeakCell,
  getTopCandidatesFromForward,
  validateInteractiveLabChallenge,
} from "../../modules/learning/engine/interactiveChallengeEngine";

import { DetailedForwardPassOutput } from "../../modules/transformer/engine";
import { DetailedTokenizerOutput } from "../../modules/transformer/tokenizer/bpeTokenizer";

export interface InteractiveMissionChallengeProps {
  missionId: MissionId;
  onClose?: () => void;
  /** Optional explicit tensors for deterministic SSR/unit tests; browser uses live store */
  fallbackTokenizerOutput?: DetailedTokenizerOutput;
  fallbackBaselineForward?: DetailedForwardPassOutput;
  fallbackActiveForward?: DetailedForwardPassOutput;
}

/**
 * Optional Hands-On Trace-Validated Interactive Lab Challenge for each of the 10 Transformer Missions (M01–M10).
 * Every validator inspects real OperationTrace entries & live tensors from the miniature Transformer Worker,
 * never penalizes errors, and never blocks mission completion or progression.
 */
export function InteractiveMissionChallenge({
  missionId,
  onClose,
  fallbackTokenizerOutput,
  fallbackBaselineForward,
  fallbackActiveForward,
}: InteractiveMissionChallengeProps) {
  const storeTokenizerOutput = useAppStore((s) => s.tokenizerOutput);
  const storeBaselineForward = useAppStore((s) => s.baselineForward);
  const storeActiveForward = useAppStore((s) => s.activeForward);
  const tokenizerOutput = storeTokenizerOutput ?? fallbackTokenizerOutput ?? null;
  const baselineForward = storeBaselineForward ?? fallbackBaselineForward ?? null;
  const activeForward = storeActiveForward ?? fallbackActiveForward ?? null;
  const experimentOverrides = useAppStore((s) => s.experimentOverrides);
  const selectedTokenIndex = useAppStore((s) => s.selectedTokenIndex) ?? 1;
  const selectedBlockIndex = useAppStore((s) => s.selectedBlockIndex);
  const selectedHeadIndex = useAppStore((s) => s.selectedHeadIndex);
  const generationOutput = useAppStore((s) => s.generationOutput);
  const modelConfig = useAppStore((s) => s.modelConfig);
  const completedInteractiveChallenges = useAppStore((s) => s.completedInteractiveChallenges);

  const completeInteractiveChallenge = useAppStore((s) => s.completeInteractiveChallenge);
  const updateExperiment = useAppStore((s) => s.updateExperiment);
  const resetExperimentToBaseline = useAppStore((s) => s.resetExperimentToBaseline);
  const setSelectedTokenIndex = useAppStore((s) => s.setSelectedTokenIndex);
  const setSentence = useAppStore((s) => s.setSentence);

  const challengeDef = getInteractiveLabChallenge(missionId);
  const alreadySolved = completedInteractiveChallenges.includes(missionId);

  const [statusMessage, setStatusMessage] = useState<{
    kind: "success" | "hint";
    text: string;
  } | null>(null);
  const [hintIndex, setHintIndex] = useState<number>(-1);

  // Mission-specific local interactive state
  const tokenCount = tokenizerOutput?.tokens.length ?? 0;
  const [m01Order, setM01Order] = useState<number[]>(() => buildScrambledTokenIndices(tokenCount));
  const [m02PickA, setM02PickA] = useState<number>(0);
  const [m02PickB, setM02PickB] = useState<number>(1);
  const [m03Swapped, setM03Swapped] = useState(false);
  const [m05RepairedCell, setM05RepairedCell] = useState<{ row: number; col: number } | null>(null);
  const [m06SelectedHead, setM06SelectedHead] = useState<0 | 1 | null>(null);
  const [m07Skip1, setM07Skip1] = useState<string>("");
  const [m07Skip2, setM07Skip2] = useState<string>("");
  const [m08SelectedFix, setM08SelectedFix] = useState<string>("");
  const [m09Pick, setM09Pick] = useState<"A" | "B" | null>(null);
  const [m10PickId, setM10PickId] = useState<number | null>(null);

  useEffect(() => {
    setM01Order(buildScrambledTokenIndices(tokenCount));
    setStatusMessage(null);
    setHintIndex(-1);
    setM05RepairedCell(null);
    setM06SelectedHead(null);
    setM09Pick(null);
    setM10PickId(null);
  }, [missionId, tokenCount, tokenizerOutput?.originalText]);

  // Live Trace Validation Snapshot (recomputed strictly from actual OperationTrace & tensors)
  const liveValidation = useMemo(() => {
    if (!tokenizerOutput || !baselineForward || !activeForward) return null;
    return validateInteractiveLabChallenge(missionId, {
      tokenizerOutput,
      baselineForward,
      activeForward,
      experimentOverrides,
      selectedTokenIndex,
      blockIndex: selectedBlockIndex,
      headIndex: selectedHeadIndex,
      generationOutput,
      maxContextLength: modelConfig.maximumSequenceLength,
      learnerInput: {
        m01Order,
        m02Pair: [m02PickA, m02PickB],
        m03Swapped,
        m05RepairedCell,
        m06SelectedHead,
        m07Skip1,
        m07Skip2,
        m08SelectedFix,
        m09Pick,
        m10PickId,
      },
    });
  }, [
    missionId,
    tokenizerOutput,
    baselineForward,
    activeForward,
    experimentOverrides,
    selectedTokenIndex,
    selectedBlockIndex,
    selectedHeadIndex,
    generationOutput,
    modelConfig.maximumSequenceLength,
    m01Order,
    m02PickA,
    m02PickB,
    m03Swapped,
    m05RepairedCell,
    m06SelectedHead,
    m07Skip1,
    m07Skip2,
    m08SelectedFix,
    m09Pick,
    m10PickId,
  ]);

  // M04 Live Attention Sandbox Target
  const m04Target = useMemo(() => {
    if (missionId !== "M04" || !baselineForward || !activeForward) return null;
    return evaluateM04AttentionTarget({
      baselineForward,
      activeForward,
      experimentOverrides,
      selectedTokenIndex,
      blockIndex: selectedBlockIndex,
      headIndex: selectedHeadIndex,
      targetThreshold: 0.6,
    });
  }, [
    missionId,
    baselineForward,
    activeForward,
    experimentOverrides,
    selectedTokenIndex,
    selectedBlockIndex,
    selectedHeadIndex,
  ]);

  // Auto-celebrate M04 once the learner hits >= 60% in isolated experiment mode
  useEffect(() => {
    if (missionId === "M04" && m04Target?.achieved && !alreadySolved) {
      void completeInteractiveChallenge("M04", challengeDef.xpReward).then((res) => {
        setStatusMessage({
          kind: "success",
          text: `Target reached (${(m04Target.activeWeight * 100).toFixed(1)}% ≥ 60.0%) while baseline remained untouched at ${(m04Target.baselineWeight * 100).toFixed(1)}%!${
            res.xpAwarded > 0 ? ` +${res.xpAwarded} XP earned.` : ""
          }`,
        });
      });
    }
  }, [missionId, m04Target, alreadySolved, completeInteractiveChallenge, challengeDef.xpReward]);

  const m06Puzzle = useMemo(() => {
    if (missionId !== "M06" || !activeForward) return null;
    return buildM06HeadMatchPuzzle(activeForward, selectedBlockIndex, selectedTokenIndex);
  }, [missionId, activeForward, selectedBlockIndex, selectedTokenIndex]);

  const topCandidates = useMemo(() => {
    if ((missionId !== "M09" && missionId !== "M10") || !activeForward) return [];
    return getTopCandidatesFromForward(activeForward, 4);
  }, [missionId, activeForward]);

  const m09TempStats = useMemo(() => {
    if (missionId !== "M09" || !activeForward) return [];
    return compareTemperatureEntropies(activeForward.logits, [0.5, 1.0, 1.5]);
  }, [missionId, activeForward]);

  const markSolved = async (detail: string) => {
    const res = await completeInteractiveChallenge(missionId, challengeDef.xpReward);
    setStatusMessage({
      kind: "success",
      text: `${detail}${res.xpAwarded > 0 ? ` (+${res.xpAwarded} XP)` : " (Challenge verified)"}`,
    });
  };

  const nudge = (detail: string) => {
    labAudio.play("soft_nudge");
    setStatusMessage({ kind: "hint", text: detail });
  };

  const handleCheckCurrentTrace = () => {
    if (!liveValidation) return;
    if (liveValidation.passed) {
      void markSolved(liveValidation.feedback);
    } else {
      nudge(liveValidation.feedback);
    }
  };

  if (!tokenizerOutput || !activeForward) {
    return null;
  }

  const tokens = tokenizerOutput.tokens;
  const m05Leak = getM05MaskLeakCell(tokens.length);
  const m05Repaired = Boolean(
    m05RepairedCell && m05RepairedCell.row === m05Leak.row && m05RepairedCell.col === m05Leak.col
  );

  return (
    <section
      aria-label={`Interactive lab challenge for ${missionId}`}
      className="rounded-xl border border-[var(--accent-primary)]/45 bg-[var(--bg-surface)] p-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[var(--accent-primary)]">
              <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
              Interactive Lab Challenge · {challengeDef.challengeId}
            </span>
            <span aria-hidden="true" className="text-[var(--text-muted)]">
              ·
            </span>
            <span className="font-mono text-[var(--accent-cyan)]">Optional</span>
            <span aria-hidden="true" className="text-[var(--text-muted)]">
              ·
            </span>
            <span className="font-mono text-[var(--text-muted)]">+{challengeDef.xpReward} XP</span>
            {alreadySolved && (
              <>
                <span aria-hidden="true" className="text-[var(--text-muted)]">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 font-mono font-semibold text-[var(--accent-green)]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Completed
                </span>
              </>
            )}
          </div>
          <h3 className="mt-1 text-base font-semibold text-[var(--text-primary)]">
            {challengeDef.title}
          </h3>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            {challengeDef.objective}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCheckCurrentTrace}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--accent-cyan)]/45 bg-[var(--accent-cyan)]/10 px-3 py-1.5 text-xs font-semibold text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/20"
          >
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            Check Current Trace
          </button>
          <button
            type="button"
            onClick={() =>
              setHintIndex((prev) =>
                prev < challengeDef.hints.length - 1 ? prev + 1 : 0
              )
            }
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Lightbulb className="h-3.5 w-3.5 text-[var(--accent-amber)]" aria-hidden="true" />
            Hint
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Hide Challenge
            </button>
          )}
        </div>
      </div>

      {/* Progressive Hint Strip (Zero Penalty) */}
      {hintIndex >= 0 && challengeDef.hints[hintIndex] && (
        <div className="mt-3 flex items-start justify-between gap-3 rounded-lg border border-[var(--accent-amber)]/35 bg-[var(--accent-amber)]/8 px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
          <div>
            <span className="font-mono font-semibold text-[var(--accent-amber)]">
              Hint {hintIndex + 1}/{challengeDef.hints.length}:{" "}
            </span>
            {challengeDef.hints[hintIndex]}
          </div>
          <button
            type="button"
            onClick={() => setHintIndex(-1)}
            className="shrink-0 cursor-pointer text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Live Trace Validation Metrics Strip */}
      {liveValidation && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {liveValidation.metrics.map((m) => (
            <div
              key={m.label}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2"
            >
              <p className="font-mono text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                {m.label}
              </p>
              <p
                className={`mt-0.5 truncate font-mono text-xs font-semibold tabular-nums ${
                  m.status === "pass"
                    ? "text-[var(--accent-green)]"
                    : m.status === "info"
                      ? "text-[var(--accent-cyan)]"
                      : "text-[var(--text-primary)]"
                }`}
                title={m.value}
              >
                {m.value}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Mission-Specific Interactive Mechanics */}
      <div className="mt-4">
        {/* M01 — Reconstruct Live Token Sequence */}
        {missionId === "M01" && (
          <div className="space-y-3">
            <p className="text-xs text-[var(--text-muted)]">
              Target sentence:{" "}
              <span className="font-mono text-[var(--text-primary)]">
                &ldquo;{tokenizerOutput.originalText}&rdquo;
              </span>
            </p>
            <div className="space-y-1.5">
              {m01Order.map((origIdx, pos) => {
                const tok = tokens[origIdx];
                if (!tok) return null;
                return (
                  <div
                    key={`${origIdx}_${pos}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                  >
                    <span className="font-mono text-[var(--text-primary)]">
                      Slot {pos}: &ldquo;{formatVisibleToken(tok.text)}&rdquo; (ID {tok.id})
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={pos === 0}
                        onClick={() => {
                          labAudio.play("select");
                          const next = [...m01Order];
                          [next[pos - 1], next[pos]] = [next[pos], next[pos - 1]];
                          setM01Order(next);
                        }}
                        aria-label={`Move token ${formatVisibleToken(tok.text)} up`}
                        className="cursor-pointer rounded border border-[var(--border-subtle)] p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={pos === m01Order.length - 1}
                        onClick={() => {
                          labAudio.play("select");
                          const next = [...m01Order];
                          [next[pos], next[pos + 1]] = [next[pos + 1], next[pos]];
                          setM01Order(next);
                        }}
                        aria-label={`Move token ${formatVisibleToken(tok.text)} down`}
                        className="cursor-pointer rounded border border-[var(--border-subtle)] p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              onClick={handleCheckCurrentTrace}
              className="cursor-pointer rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              Verify Token Sequence
            </button>
          </div>
        )}

        {/* M02 — Closest 8D Numerical Vector Pair */}
        {missionId === "M02" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-2">
                <span className="text-[var(--text-muted)]">Token A:</span>
                <select
                  value={m02PickA}
                  onChange={(e) => setM02PickA(Number(e.target.value))}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                >
                  {tokens.map((t, i) => (
                    <option key={`a_${i}`} value={i}>
                      #{i} &quot;{formatVisibleToken(t.text)}&quot;
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2">
                <span className="text-[var(--text-muted)]">Token B:</span>
                <select
                  value={m02PickB}
                  onChange={(e) => setM02PickB(Number(e.target.value))}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-[var(--text-primary)]"
                >
                  {tokens.map((t, i) => (
                    <option key={`b_${i}`} value={i}>
                      #{i} &quot;{formatVisibleToken(t.text)}&quot;
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() => {
                  if (m02PickA === m02PickB) {
                    nudge("Choose two distinct token positions (i ≠ j) to compare.");
                    return;
                  }
                  handleCheckCurrentTrace();
                }}
                className="cursor-pointer rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
              >
                Check Pair Alignment
              </button>
            </div>
          </div>
        )}

        {/* M03 — Positional Sensitivity Experiment */}
        {missionId === "M03" && (
          <div className="space-y-3 text-xs">
            <p className="text-[var(--text-secondary)]">
              Step 1: Swap the first two words to run a real forward pass with identical token IDs
              in new positions. Step 2: Confirm what stayed identical vs. what changed.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const words = tokenizerOutput.originalText.trim().split(/\s+/);
                  if (words.length >= 2) {
                    const swapped = [words[1], words[0], ...words.slice(2)].join(" ");
                    setSentence(swapped);
                  }
                  setM03Swapped(true);
                  labAudio.play("pulse");
                }}
                className="cursor-pointer rounded-lg border border-[var(--accent-cyan)]/50 bg-[var(--accent-cyan)]/10 px-3.5 py-2 font-semibold text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/20"
              >
                1. Swap First Two Words Live
              </button>

              <button
                type="button"
                onClick={handleCheckCurrentTrace}
                className="cursor-pointer rounded-lg bg-[var(--accent-primary)] px-4 py-2 font-semibold text-white hover:opacity-90"
              >
                2. Confirm: E_token Invariant, X₀ Shifted
              </button>
            </div>
          </div>
        )}

        {/* M04 — Featured Attention Arena >= 60% Experimental Target */}
        {missionId === "M04" && m04Target && (
          <div className="grid gap-4 md:grid-cols-12">
            <div className="flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 md:col-span-5">
              <div>
                <p className="font-mono text-[11px] text-[var(--text-muted)]">
                  Target Probability (Isolated Experiment)
                </p>
                <p className="mt-1 font-mono text-3xl font-semibold text-[var(--accent-cyan)] tabular-nums">
                  {Math.round(m04Target.targetThreshold * 100)}%
                </p>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                  Query{" "}
                  <strong className="font-mono text-[var(--text-primary)]">
                    #{m04Target.queryIndex} &ldquo;
                    {formatVisibleToken(tokens[m04Target.queryIndex].text)}&rdquo;
                  </strong>{" "}
                  → Target Key{" "}
                  <strong className="font-mono text-[var(--accent-cyan)]">
                    #{m04Target.targetKeyIndex} &ldquo;
                    {formatVisibleToken(tokens[m04Target.targetKeyIndex].text)}&rdquo;
                  </strong>
                </p>
              </div>

              <div className="mt-4 space-y-1.5">
                <div className="flex justify-between font-mono text-xs tabular-nums">
                  <span className="text-[var(--text-muted)]">
                    Baseline: {(m04Target.baselineWeight * 100).toFixed(1)}%
                  </span>
                  <span
                    className={
                      m04Target.achieved
                        ? "font-semibold text-[var(--accent-green)]"
                        : "font-semibold text-[var(--text-primary)]"
                    }
                  >
                    Active: {(m04Target.activeWeight * 100).toFixed(1)}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                  <div
                    className={`h-full transition-all ${
                      m04Target.achieved ? "bg-[var(--accent-green)]" : "bg-[var(--accent-primary)]"
                    }`}
                    style={{ width: `${Math.min(100, Math.round(m04Target.activeWeight * 100))}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs md:col-span-7">
              <div className="space-y-1.5 text-[var(--text-secondary)]">
                <p className="font-semibold text-[var(--text-primary)]">Your experimental task</p>
                <p>
                  1. Focus query token #{m04Target.queryIndex} (&ldquo;
                  {formatVisibleToken(tokens[m04Target.queryIndex].text)}&rdquo;) and enable
                  Experiment Mode.
                </p>
                <p>
                  2. Adjust Query/Key scale or Query bias shift in the Experiment sandbox below to
                  push attention on &ldquo;
                  {formatVisibleToken(tokens[m04Target.targetKeyIndex].text)}&rdquo; to ≥ 60% while
                  baseline weights stay completely isolated.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {selectedTokenIndex !== m04Target.queryIndex && (
                  <button
                    type="button"
                    onClick={() => setSelectedTokenIndex(m04Target.queryIndex)}
                    className="cursor-pointer rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                  >
                    Focus Query #{m04Target.queryIndex}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    labAudio.play("pulse");
                    void updateExperiment({
                      enabled: true,
                      queryScale: 0.25,
                      keyScale: 3.0,
                      queryBiasShift: 1.5,
                    });
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--accent-amber)]/50 bg-[var(--accent-amber)]/12 px-3 py-1.5 font-semibold text-[var(--accent-amber)] hover:bg-[var(--accent-amber)]/20"
                >
                  <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                  Try Experimental Preset
                </button>
              </div>
            </div>
          </div>
        )}

        {/* M05 — Repair Causal Mask Leak */}
        {missionId === "M05" && (
          <div className="space-y-3">
            <p className="text-xs text-[var(--text-secondary)]">
              Spot the single upper-triangle cell (<span className="font-mono">j &gt; i</span>) that
              is illegally leaking future-token information and click it to seal it to{" "}
              <span className="font-mono">−∞</span>:
            </p>
            <div className="overflow-x-auto">
              <table className="w-full max-w-md border-collapse font-mono text-xs tabular-nums">
                <thead>
                  <tr className="text-[11px] text-[var(--text-muted)]">
                    <th className="p-1.5 text-left">Q \ K</th>
                    {tokens.slice(0, 5).map((t, j) => (
                      <th key={`m5_h_${j}`} className="p-1.5 text-center">
                        {formatVisibleToken(t.text)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tokens.slice(0, 5).map((rowTok, r) => (
                    <tr key={`m5_r_${r}`}>
                      <td className="p-1.5 text-[var(--text-muted)]">
                        {formatVisibleToken(rowTok.text)}
                      </td>
                      {tokens.slice(0, 5).map((_, c) => {
                        const isLeak = r === m05Leak.row && c === m05Leak.col && !m05Repaired;
                        const isFuture = c > r;
                        return (
                          <td key={`m5_${r}_${c}`} className="p-1 text-center">
                            <button
                              type="button"
                              onClick={() => {
                                if (r === m05Leak.row && c === m05Leak.col) {
                                  setM05RepairedCell({ row: r, col: c });
                                  void markSolved(
                                    `Leak sealed at (row ${r}, col ${c})! All upper-triangle future positions (j > i) in the live CAUSAL_MASK trace are −∞ with 0.0000 softmax weight.`
                                  );
                                } else if (isFuture) {
                                  nudge(
                                    "That future cell is already sealed (−∞). Look for the leaked numeric weight!"
                                  );
                                } else {
                                  nudge(
                                    "Cells with j ≤ i are allowed past/self positions. Inspect the upper-right future triangle (j > i)."
                                  );
                                }
                              }}
                              className={`w-full cursor-pointer rounded border px-2 py-1.5 text-[11px] transition-colors ${
                                isLeak
                                  ? "border-[var(--accent-red)] bg-[var(--accent-red)]/18 font-semibold text-[var(--accent-red)]"
                                  : isFuture
                                    ? "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)]"
                                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                              }`}
                            >
                              {isLeak ? (
                                <span className="inline-flex items-center gap-1">
                                  <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                                  0.41
                                </span>
                              ) : isFuture ? (
                                <span className="inline-flex items-center justify-center">
                                  <Lock className="h-3 w-3" aria-hidden="true" />
                                </span>
                              ) : (
                                "OK"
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

        {/* M06 — Match Live Output to Correct Head OR Measure Live Head Ablation */}
        {missionId === "M06" && m06Puzzle && (
          <div className="space-y-3 text-xs">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono">
              <p className="text-[11px] text-[var(--text-muted)]">
                Unlabeled 4D Attention Output O^(?)[#{Math.min(selectedTokenIndex, tokens.length - 1)}]:
              </p>
              <p className="mt-1 text-sm text-[var(--accent-cyan)] tabular-nums">
                [{m06Puzzle.vector4D.map((v) => v.toFixed(4)).join(", ")}]
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {([0, 1] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => {
                    setM06SelectedHead(h);
                    if (h === m06Puzzle.correctHeadIndex) {
                      void markSolved(
                        `Exact match! Head ${h} (${h === 0 ? "d0–d3" : "d4–d7"}) produced that live 4D weighted-value output before HEAD_CONCATENATION & OUTPUT_PROJECTION.`
                      );
                    } else {
                      nudge(
                        `Compare the 4 numbers above with Head 0 Output and Head 1 Output bars in Block ${selectedBlockIndex}.`
                      );
                    }
                  }}
                  aria-pressed={m06SelectedHead === h}
                  className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 font-mono font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                >
                  Produced by Head {h} ({h === 0 ? "d0–d3" : "d4–d7"})
                </button>
              ))}
            </div>

            {/* Live Head Ablation Experiment Controls */}
            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                Isolated Head Ablation (W_O zeroing):
              </span>
              {([0, 1] as const).map((h) => (
                <button
                  key={`ablate_${h}`}
                  type="button"
                  onClick={() => {
                    labAudio.play("pulse");
                    void updateExperiment({
                      enabled: true,
                      blockIndex: selectedBlockIndex,
                      ablatedHead: h,
                    });
                  }}
                  className={`cursor-pointer rounded-lg border px-3 py-1.5 font-mono text-[11px] font-semibold ${
                    experimentOverrides.enabled && experimentOverrides.ablatedHead === h
                      ? "border-[var(--accent-amber)] bg-[var(--accent-amber)]/15 text-[var(--accent-amber)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  Ablate Head {h}
                </button>
              ))}
              {experimentOverrides.enabled && experimentOverrides.ablatedHead !== null && (
                <button
                  type="button"
                  onClick={() => void resetExperimentToBaseline()}
                  className="cursor-pointer rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Restore Both Heads
                </button>
              )}
            </div>
          </div>
        )}

        {/* M07 — Reconstruct Residual Connections */}
        {missionId === "M07" && (
          <div className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="font-mono text-[var(--text-muted)]">
                  Residual Highway 1 adds to MHA(LN1(X)):
                </span>
                <select
                  value={m07Skip1}
                  onChange={(e) => setM07Skip1(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[var(--text-primary)]"
                >
                  <option value="">Select skip source…</option>
                  <option value="X">Original Block Input X</option>
                  <option value="LN1">Normalized LN1(X)</option>
                  <option value="FFN">FFN Output</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-mono text-[var(--text-muted)]">
                  Residual Highway 2 adds to FFN(LN2(X₁)):
                </span>
                <select
                  value={m07Skip2}
                  onChange={(e) => setM07Skip2(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[var(--text-primary)]"
                >
                  <option value="">Select skip source…</option>
                  <option value="X1">Post-Attention Residual State X₁</option>
                  <option value="LN2">Normalized LN2(X₁)</option>
                  <option value="Q">Query Matrix Q</option>
                </select>
              </label>
            </div>
            <button
              type="button"
              onClick={handleCheckCurrentTrace}
              className="cursor-pointer rounded-lg bg-[var(--accent-primary)] px-4 py-2 font-semibold text-white hover:opacity-90"
            >
              Verify Residual Wiring
            </button>
          </div>
        )}

        {/* M08 — Identify Incorrect Tensor Dimensions & Inspect Smooth GELU */}
        {missionId === "M08" && (
          <div className="space-y-3 text-xs">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono text-[var(--text-secondary)]">
              <p>Step 1: X [S, 8] · W₁ [8, 32] + b₁ → H [S, 32] ✓</p>
              <p>Step 2: GELU(H) → G [S, 32] (smoothly attenuates negative values) ✓</p>
              <p className="font-semibold text-[var(--accent-red)]">
                Step 3 (Bug): G [S, 32] · W₂ [8, 8] + b₂ → Dimension Mismatch!
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { id: "32x8", label: "Fix W₂ to [32, 8] so [S, 32] · [32, 8] = [S, 8]" },
                { id: "8x32", label: "Fix W₂ to [8, 32]" },
                { id: "32x32", label: "Fix W₂ to [32, 32]" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setM08SelectedFix(opt.id);
                    if (opt.id === "32x8") {
                      void markSolved(
                        "Bug fixed! Inner dimensions match (32 = 32), matching the live FFN_PROJECTION trace to return to width D = 8."
                      );
                    } else {
                      nudge(
                        "Remember matrix multiplication: [S, 32] × [rows, cols] requires rows = 32 and cols = 8 to return to embedding width 8."
                      );
                    }
                  }}
                  aria-pressed={m08SelectedFix === opt.id}
                  className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* M09 — Distinguish Logits from Probabilities + Temperature Entropy Comparison */}
        {missionId === "M09" && topCandidates.length > 0 && (
          <div className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono">
                <p className="font-semibold text-[var(--text-primary)]">Vector A (Top 4 tokens)</p>
                <p className="mt-1 text-[var(--text-secondary)] tabular-nums">
                  [{topCandidates.map((c) => c.logit.toFixed(3)).join(", ")}]
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono">
                <p className="font-semibold text-[var(--text-primary)]">Vector B (Top 4 tokens)</p>
                <p className="mt-1 text-[var(--text-secondary)] tabular-nums">
                  [{topCandidates.map((c) => `${(c.probability * 100).toFixed(2)}%`).join(", ")}]
                </p>
              </div>
            </div>

            {/* Live Temperature Entropy Comparison */}
            {m09TempStats.length > 0 && (
              <div className="grid gap-2 sm:grid-cols-3">
                {m09TempStats.map((t) => (
                  <div
                    key={t.temperature}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono"
                  >
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Temperature T = {t.temperature.toFixed(1)}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-[var(--accent-cyan)] tabular-nums">
                      H = {t.entropyBits.toFixed(2)} bits · Top {(t.topProbability * 100).toFixed(2)}%
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {(["A", "B"] as const).map((choice) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => {
                    setM09Pick(choice);
                    if (choice === "B") {
                      void markSolved(
                        "Correct! Vector B contains normalized softmax probabilities (all in [0, 1], summing to 1.0000 across all 128 vocabulary tokens), whereas Vector A holds raw unbounded logits."
                      );
                    } else {
                      nudge(
                        "Vector A contains unbounded raw logits (which can be negative or > 1). Softmax probabilities are always in [0, 1] and sum to 1."
                      );
                    }
                  }}
                  aria-pressed={m09Pick === choice}
                  className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                >
                  Vector {choice} is Probabilities
                </button>
              ))}
            </div>
          </div>
        )}

        {/* M10 — Predict Next Greedy Generation Step */}
        {missionId === "M10" && topCandidates.length > 0 && (
          <div className="space-y-3 text-xs">
            <p className="text-[var(--text-secondary)]">
              Which of these top live candidates will greedy decoding (argmax) append next? (You
              can also run the autoregressive generation loop above and click Check Current Trace.)
            </p>
            <div className="flex flex-wrap gap-2">
              {topCandidates.map((cand) => (
                <button
                  key={cand.tokenId}
                  type="button"
                  onClick={() => {
                    setM10PickId(cand.tokenId);
                    if (cand.tokenId === activeForward.predictedTokenId) {
                      void markSolved(
                        `Exact greedy prediction! Token "${formatVisibleToken(
                          cand.text
                        )}" (ID ${cand.tokenId}) has the highest probability (${(
                          cand.probability * 100
                        ).toFixed(2)}%) under this educational model.`
                      );
                    } else {
                      nudge(
                        `Token "${formatVisibleToken(cand.text)}" has ${(
                          cand.probability * 100
                        ).toFixed(2)}% probability—greedy decoding always selects the single highest-probability candidate.`
                      );
                    }
                  }}
                  aria-pressed={m10PickId === cand.tokenId}
                  className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 font-mono text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                >
                  &ldquo;{formatVisibleToken(cand.text)}&rdquo; (ID {cand.tokenId})
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Feedback Banner (Zero Punitive Framing) */}
      {statusMessage && (
        <div
          role="status"
          className={`mt-4 flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs ${
            statusMessage.kind === "success"
              ? "border-[var(--accent-green)]/45 bg-[var(--accent-green)]/10 text-[var(--text-primary)]"
              : "border-[var(--accent-amber)]/45 bg-[var(--accent-amber)]/10 text-[var(--text-primary)]"
          }`}
        >
          <span>{statusMessage.text}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Clear
          </button>
        </div>
      )}

      {challengeDef.disclaimer && (
        <p className="mt-3 text-[11px] text-[var(--text-muted)]">{challengeDef.disclaimer}</p>
      )}
    </section>
  );
}
