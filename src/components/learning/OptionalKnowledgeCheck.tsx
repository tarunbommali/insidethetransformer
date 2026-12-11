import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  HelpCircle,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getChallengesForMission } from "../../modules/learning/data/challenges";
import { getMissionById, MISSIONS } from "../../modules/learning/data/missions";
import {
  ChallengeEvaluationResult,
  computeMissionMastery,
} from "../../modules/learning/engine/learningEngine";
import {
  ChallengeAttempt,
  ChallengeDefinition,
  ChallengeId,
  MissionId,
} from "../../modules/shared/types";
import { useAppStore } from "../../modules/state/appStore";

const TYPE_LABELS: Record<ChallengeDefinition["type"], string> = {
  multiple_choice: "Concept Check",
  multiple_select: "Multi-Select",
  drag_drop: "Sequence Ordering",
  prediction: "Predict the Output",
  numerical: "Live Numerical Check",
  matrix_inspection: "Matrix Inspection",
  debugging: "Debug Computation",
};

export interface OptionalKnowledgeCheckViewProps {
  missionId: MissionId;
  challenges: ChallengeDefinition[];
  attempts: ChallengeAttempt[];
  initialChallengeId?: ChallengeId | null;
  onSubmitAnswer: (
    challenge: ChallengeDefinition,
    answer: unknown,
    hintsUsed: number
  ) => Promise<{ evaluation: ChallengeEvaluationResult; xpNewlyAwarded: number } | null>;
  onClose: () => void;
  onContinueNextMission: () => void;
}

/**
 * Pure interactive Optional Knowledge Check component for any mission (M01–M10).
 * Supports all 7 question formats, progressive hints, live-engine validation,
 * immediate explanations, unlimited retakes, and zero negative XP.
 */
export function OptionalKnowledgeCheckView({
  missionId,
  challenges,
  attempts,
  initialChallengeId = null,
  onSubmitAnswer,
  onClose,
  onContinueNextMission,
}: OptionalKnowledgeCheckViewProps) {
  const mission = getMissionById(missionId);
  const missionIdx = MISSIONS.findIndex((m) => m.missionId === missionId);
  const nextMission = missionIdx < MISSIONS.length - 1 ? MISSIONS[missionIdx + 1] : null;

  const initialIdx = useMemo(() => {
    if (!initialChallengeId) return 0;
    const found = challenges.findIndex((c) => c.challengeId === initialChallengeId);
    return found >= 0 ? found : 0;
  }, [challenges, initialChallengeId]);

  const [questionIdx, setQuestionIdx] = useState(initialIdx);
  const [singleChoice, setSingleChoice] = useState<number | null>(null);
  const [multiChoice, setMultiChoice] = useState<number[]>([]);
  const [numericInput, setNumericInput] = useState("");
  const [orderList, setOrderList] = useState<string[]>(() =>
    challenges[initialIdx]?.orderItems ? [...challenges[initialIdx].orderItems] : []
  );
  const [hintsShown, setHintsShown] = useState(0);
  const [lastResult, setLastResult] = useState<{
    evaluation: ChallengeEvaluationResult;
    xpNewlyAwarded: number;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const activeChallenge = challenges[questionIdx] ?? challenges[0];
  const mastery = useMemo(
    () => computeMissionMastery(missionId, attempts),
    [missionId, attempts]
  );

  // Sync question-specific draft state when changing question
  useEffect(() => {
    setQuestionIdx(initialIdx);
  }, [initialIdx]);

  useEffect(() => {
    setSingleChoice(null);
    setMultiChoice([]);
    setNumericInput("");
    setOrderList(activeChallenge?.orderItems ? [...activeChallenge.orderItems] : []);
    setHintsShown(0);
    setLastResult(null);
  }, [activeChallenge?.challengeId]);

  if (!activeChallenge) return null;

  const solvedSet = new Set(
    attempts.filter((a) => a.missionId === missionId && a.isCorrect).map((a) => a.challengeId)
  );

  const canSubmit =
    activeChallenge.type === "numerical" || activeChallenge.type === "matrix_inspection"
      ? numericInput.trim().length > 0 && Number.isFinite(Number(numericInput.trim()))
      : activeChallenge.type === "multiple_select"
        ? multiChoice.length > 0
        : activeChallenge.type === "drag_drop"
          ? orderList.length > 0
          : singleChoice !== null;

  const handleMoveItem = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= orderList.length) return;
    const next = [...orderList];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    setOrderList(next);
  };

  const handleSubmit = async () => {
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    let answerPayload: unknown = singleChoice;
    if (activeChallenge.type === "numerical" || activeChallenge.type === "matrix_inspection") {
      answerPayload = Number(numericInput.trim());
    } else if (activeChallenge.type === "multiple_select") {
      answerPayload = multiChoice;
    } else if (activeChallenge.type === "drag_drop") {
      answerPayload = orderList;
    }

    const res = await onSubmitAnswer(activeChallenge, answerPayload, hintsShown);
    setSubmitting(false);
    if (res) {
      setLastResult(res);
    }
  };

  return (
    <section
      aria-label={`Optional Knowledge Check for ${mission.title}`}
      className="rounded-xl border border-[var(--accent-cyan)]/45 bg-[var(--bg-surface)] p-4 sm:p-6"
    >
      {/* Quiz Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <p className="font-mono text-xs text-[var(--accent-cyan)]">
            Optional Knowledge Check · {mission.missionId} {mission.title}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
            Verify Your Understanding
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Voluntary assessment—no timer, no negative XP, unlimited retries. Skip anytime without
            affecting mission completion.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right font-mono text-xs tabular-nums">
            <div className="text-[var(--text-primary)] font-semibold">
              {mastery.solvedUniqueCount} / {mastery.totalChallenges} solved
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              Status: {mastery.tier} ({mastery.masteryPercent}%)
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close optional knowledge check"
            className="cursor-pointer rounded-lg border border-[var(--border-subtle)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Question Tabs */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {challenges.map((ch, idx) => {
          const active = idx === questionIdx;
          const solved = solvedSet.has(ch.challengeId);
          return (
            <button
              key={ch.challengeId}
              type="button"
              onClick={() => setQuestionIdx(idx)}
              aria-pressed={active}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors ${
                active
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/16 font-semibold text-[var(--text-primary)]"
                  : solved
                    ? "border-[var(--accent-green)]/45 bg-[var(--accent-green)]/10 text-[var(--accent-green)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {solved && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
              Q{idx + 1} · {ch.concept}
            </button>
          );
        })}
      </div>

      {/* Active Question Body */}
      <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-mono text-xs text-[var(--accent-cyan)]">
            Question {questionIdx + 1} of {challenges.length} · {TYPE_LABELS[activeChallenge.type]}
          </span>
          <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
            +{activeChallenge.maxScore} XP on first solve
            {activeChallenge.computationCheckKey ? " · Live-engine verified" : ""}
          </span>
        </div>

        <p className="mt-2.5 text-sm font-medium leading-relaxed text-[var(--text-primary)]">
          {activeChallenge.question}
        </p>

        {/* Input Control by Challenge Type */}
        <div className="mt-4 space-y-2.5">
          {(activeChallenge.type === "multiple_choice" ||
            activeChallenge.type === "prediction" ||
            activeChallenge.type === "debugging") &&
            activeChallenge.options && (
              <div className="space-y-2" role="radiogroup" aria-label="Answer choices">
                {activeChallenge.options.map((opt, idx) => {
                  const selected = singleChoice === idx;
                  const letter = String.fromCharCode(65 + idx);
                  return (
                    <button
                      key={`${activeChallenge.challengeId}_opt_${idx}`}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setSingleChoice(idx)}
                      className={`flex w-full cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-2.5 text-left text-xs transition-colors ${
                        selected
                          ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/14 text-[var(--text-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span className="mt-0.5 font-mono font-semibold text-[var(--accent-cyan)]">
                        {letter}.
                      </span>
                      <span className="leading-relaxed">{opt}</span>
                    </button>
                  );
                })}
              </div>
            )}

          {activeChallenge.type === "multiple_select" && activeChallenge.options && (
            <div className="space-y-2">
              <p className="text-[11px] text-[var(--text-muted)]">
                Select all statements that apply:
              </p>
              {activeChallenge.options.map((opt, idx) => {
                const checked = multiChoice.includes(idx);
                return (
                  <label
                    key={`${activeChallenge.challengeId}_ms_${idx}`}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-2.5 text-xs transition-colors ${
                      checked
                        ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/14 text-[var(--text-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        setMultiChoice((prev) =>
                          prev.includes(idx) ? prev.filter((v) => v !== idx) : [...prev, idx]
                        );
                      }}
                      className="mt-0.5 accent-[var(--accent-primary)]"
                    />
                    <span className="leading-relaxed">{opt}</span>
                  </label>
                );
              })}
            </div>
          )}

          {activeChallenge.type === "drag_drop" && (
            <div className="space-y-2">
              <p className="text-[11px] text-[var(--text-muted)]">
                Use the Up/Down controls (or drag rows) to put the steps in exact execution order:
              </p>
              {orderList.map((item, idx) => (
                <div
                  key={`${activeChallenge.challengeId}_step_${item}`}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", String(idx))}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const fromIdx = Number(e.dataTransfer.getData("text/plain"));
                    if (Number.isInteger(fromIdx) && fromIdx >= 0 && fromIdx < orderList.length) {
                      const next = [...orderList];
                      const [moved] = next.splice(fromIdx, 1);
                      next.splice(idx, 0, moved);
                      setOrderList(next);
                    }
                  }}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs text-[var(--text-primary)]"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono font-semibold text-[var(--accent-cyan)] tabular-nums">
                      {idx + 1}.
                    </span>
                    <span>{item}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveItem(idx, -1)}
                      aria-label={`Move step ${idx + 1} up`}
                      className="inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded border border-[var(--border-subtle)] p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === orderList.length - 1}
                      onClick={() => handleMoveItem(idx, 1)}
                      aria-label={`Move step ${idx + 1} down`}
                      className="inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded border border-[var(--border-subtle)] p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {(activeChallenge.type === "numerical" ||
            activeChallenge.type === "matrix_inspection") && (
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="quiz-numeric-answer" className="sr-only">
                Numerical answer
              </label>
              <input
                id="quiz-numeric-answer"
                type="number"
                inputMode="decimal"
                step="any"
                value={numericInput}
                onChange={(e) => setNumericInput(e.target.value)}
                placeholder="Enter exact or rounded number…"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none sm:w-60"
              />
              {activeChallenge.numericUnit && (
                <span className="font-mono text-xs text-[var(--text-muted)]">
                  {activeChallenge.numericUnit}
                  {activeChallenge.numericTolerance
                    ? ` (±${activeChallenge.numericTolerance})`
                    : " (exact)"}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Progressive Hints */}
        {hintsShown > 0 && (
          <div className="mt-4 space-y-1.5 rounded-lg border border-[var(--accent-amber)]/35 bg-[var(--accent-amber)]/8 p-3 text-xs text-[var(--text-secondary)]">
            {activeChallenge.hints.slice(0, hintsShown).map((hint, idx) => (
              <p key={`hint_${idx}`}>
                <strong className="text-[var(--accent-amber)]">Hint {idx + 1}:</strong> {hint}
              </p>
            ))}
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!canSubmit || submitting}
              onClick={() => void handleSubmit()}
              className="cursor-pointer rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-45"
            >
              Check Answer
            </button>
            {hintsShown < activeChallenge.hints.length && (
              <button
                type="button"
                onClick={() => setHintsShown((h) => h + 1)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Show Hint ({hintsShown}/{activeChallenge.hints.length})
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {questionIdx < challenges.length - 1 ? (
              <button
                type="button"
                onClick={() => setQuestionIdx((i) => Math.min(challenges.length - 1, i + 1))}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
              >
                Next Question
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onContinueNextMission}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--accent-cyan)]/50 bg-[var(--accent-cyan)]/10 px-3.5 py-2 text-xs font-semibold text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/18"
              >
                {nextMission ? `Continue to ${nextMission.missionId}` : "Finish & Return to Lab"}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Immediate Feedback & Explanation */}
        {lastResult && (
          <div
            role="status"
            className={`mt-4 rounded-lg border p-4 text-xs leading-relaxed ${
              lastResult.evaluation.isCorrect
                ? "border-[var(--accent-green)]/45 bg-[var(--accent-green)]/10 text-[var(--text-primary)]"
                : "border-[var(--accent-amber)]/45 bg-[var(--accent-amber)]/10 text-[var(--text-primary)]"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 font-semibold">
                {lastResult.evaluation.isCorrect ? (
                  <>
                    <CheckCircle2
                      className="h-4 w-4 text-[var(--accent-green)]"
                      aria-hidden="true"
                    />
                    Correct!
                    {lastResult.xpNewlyAwarded > 0
                      ? ` (+${lastResult.xpNewlyAwarded} XP)`
                      : " (Already solved — no duplicate XP)"}
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 text-[var(--accent-amber)]" aria-hidden="true" />
                    Not quite yet — zero XP penalty. Review the explanation and retry anytime.
                  </>
                )}
              </p>
              {!lastResult.evaluation.isCorrect && (
                <button
                  type="button"
                  onClick={() => setLastResult(null)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 font-medium text-[var(--text-primary)]"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Try Again
                </button>
              )}
            </div>
            <p className="mt-2 text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)]">Reasoning: </strong>
              {lastResult.evaluation.explanation}
            </p>
            {lastResult.evaluation.validatedAgainstLiveEngine && (
              <p className="mt-1.5 font-mono text-[11px] text-[var(--accent-cyan)] tabular-nums">
                Live engine reference value: {lastResult.evaluation.expectedDisplay}
              </p>
            )}
          </div>
        )}

        {/* Review Previous Answers for Active Question */}
        {(() => {
          const priorForQuestion = attempts
            .filter((a) => a.challengeId === activeChallenge.challengeId)
            .sort((a, b) => b.attemptedAt.localeCompare(a.attemptedAt));
          if (priorForQuestion.length === 0) return null;

          const formatSubmittedAnswer = (raw: unknown): string => {
            if (Array.isArray(raw)) {
              if (activeChallenge.type === "multiple_select" && activeChallenge.options) {
                return raw
                  .map((idx) => {
                    const n = Number(idx);
                    return activeChallenge.options?.[n]
                      ? `${String.fromCharCode(65 + n)}. ${activeChallenge.options[n]}`
                      : String(idx);
                  })
                  .join(" · ");
              }
              return raw.map((item, i) => `${i + 1}. ${String(item)}`).join(" → ");
            }
            if (
              (activeChallenge.type === "multiple_choice" ||
                activeChallenge.type === "prediction" ||
                activeChallenge.type === "debugging") &&
              activeChallenge.options
            ) {
              const idx = Number(raw);
              if (Number.isInteger(idx) && activeChallenge.options[idx]) {
                return `${String.fromCharCode(65 + idx)}. ${activeChallenge.options[idx]}`;
              }
            }
            return String(raw);
          };

          return (
            <div className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-xs">
              <p className="font-mono text-[11px] font-semibold text-[var(--text-muted)]">
                Previous Answers ({priorForQuestion.length})
              </p>
              <div className="mt-2 space-y-1.5">
                {priorForQuestion.slice(0, 4).map((att, idx) => (
                  <div
                    key={att.attemptId}
                    className="flex flex-wrap items-baseline justify-between gap-2 border-t border-[var(--border-subtle)] pt-1.5 first:border-t-0 first:pt-0"
                  >
                    <span className="text-[var(--text-secondary)]">
                      <span className="font-mono text-[var(--text-muted)]">
                        #{priorForQuestion.length - idx}:{" "}
                      </span>
                      {formatSubmittedAnswer(att.answer)}
                    </span>
                    <span
                      className={`shrink-0 font-mono text-[11px] ${
                        att.isCorrect
                          ? "font-semibold text-[var(--accent-green)]"
                          : "text-[var(--accent-amber)]"
                      }`}
                    >
                      {att.isCorrect ? "Correct" : "Needs review"} · {att.score} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Footer: Return to Lab without pressure */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
        <span>
          Mastery updates voluntarily from quiz performance. Skipping never affects mission
          completion.
        </span>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
        >
          Skip / Return to {mission.shortTitle}
        </button>
      </div>
    </section>
  );
}

/**
 * Connected Optional Knowledge Check wrapper backed by useAppStore.
 */
export function OptionalKnowledgeCheck({ missionId }: { missionId: MissionId }) {
  const challengeAttempts = useAppStore((s) => s.challengeAttempts);
  const focusedChallengeId = useAppStore((s) => s.focusedChallengeId);
  const submitChallengeAttempt = useAppStore((s) => s.submitChallengeAttempt);
  const closeOptionalQuiz = useAppStore((s) => s.closeOptionalQuiz);
  const openMission = useAppStore((s) => s.openMission);

  const challenges = useMemo(() => getChallengesForMission(missionId), [missionId]);
  const missionIdx = MISSIONS.findIndex((m) => m.missionId === missionId);
  const nextMission = missionIdx < MISSIONS.length - 1 ? MISSIONS[missionIdx + 1] : null;

  return (
    <OptionalKnowledgeCheckView
      missionId={missionId}
      challenges={challenges}
      attempts={challengeAttempts}
      initialChallengeId={focusedChallengeId}
      onSubmitAnswer={(challenge, answer, hintsUsed) =>
        submitChallengeAttempt({
          missionId,
          challengeId: challenge.challengeId,
          answer,
          hintsUsed,
        })
      }
      onClose={closeOptionalQuiz}
      onContinueNextMission={() => {
        closeOptionalQuiz();
        if (nextMission) {
          void openMission(nextMission.missionId);
        }
      }}
    />
  );
}
