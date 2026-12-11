import {
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  FlaskConical,
  Play,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { ACHIEVEMENTS } from "../modules/learning/data/achievements";
import { getChallengeById } from "../modules/learning/data/challenges";
import { getMissionById, MISSIONS } from "../modules/learning/data/missions";
import {
  computeLearnerLevel,
  computeMissionMastery,
  extractWeakConcepts,
  formatAssessmentStatusLabel,
} from "../modules/learning/engine/learningEngine";
import { AssessmentStatus, MissionStatus } from "../modules/shared/types";
import { useAppStore } from "../modules/state/appStore";

function formatAssessmentBadge(
  assessmentStatus: AssessmentStatus,
  mastery: number
): { label: string; className: string } {
  const statusLabel = formatAssessmentStatusLabel(assessmentStatus);
  if (assessmentStatus === "not_attempted") {
    return {
      label: `${statusLabel} (Optional)`,
      className: "text-[var(--text-muted)]",
    };
  }
  if (assessmentStatus === "mastered") {
    return {
      label: `${statusLabel} · ${mastery}%`,
      className: "font-semibold text-[var(--accent-green)]",
    };
  }
  return {
    label: `${statusLabel} · ${mastery}%`,
    className: "text-[var(--accent-cyan)]",
  };
}

function formatExplorationStatus(status: MissionStatus): string {
  switch (status) {
    case "completed":
      return "Completed";
    case "in_progress":
      return "In Progress";
    case "available":
      return "Available";
    case "locked":
      return "Locked";
  }
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ProgressScreen() {
  const profile = useAppStore((s) => s.profile);
  const missions = useAppStore((s) => s.missions);
  const achievements = useAppStore((s) => s.achievements);
  const challengeAttempts = useAppStore((s) => s.challengeAttempts);
  const completedInteractiveChallenges = useAppStore((s) => s.completedInteractiveChallenges);
  const activeSessions = useAppStore((s) => s.activeSessions);
  const savedExperiments = useAppStore((s) => s.savedExperiments);
  const experimentOverrides = useAppStore((s) => s.experimentOverrides);
  const storagePersistent = useAppStore((s) => s.storagePersistent);

  const openMission = useAppStore((s) => s.openMission);
  const openOptionalQuiz = useAppStore((s) => s.openOptionalQuiz);
  const resumeActiveSession = useAppStore((s) => s.resumeActiveSession);
  const loadSavedExperiment = useAppStore((s) => s.loadSavedExperiment);
  const resetExperimentToBaseline = useAppStore((s) => s.resetExperimentToBaseline);
  const deleteExperiment = useAppStore((s) => s.deleteExperiment);

  const [experimentNotice, setExperimentNotice] = useState<string | null>(null);

  const progressMap = new Map(missions.map((m) => [m.missionId, m]));
  const unlockedMap = new Map(achievements.map((a) => [a.achievementId, a]));
  const solvedLabsSet = new Set(completedInteractiveChallenges);

  const totalXP = profile?.totalXP ?? 0;
  const levelInfo = computeLearnerLevel(totalXP);
  const completedCount = missions.filter((m) => m.status === "completed").length;
  const completionPct = Math.round((completedCount / MISSIONS.length) * 100);

  // Separate assessed mastery from unattempted optional quizzes
  const missionMasterySummaries = MISSIONS.map((m) => ({
    mission: m,
    progress: progressMap.get(m.missionId),
    summary: computeMissionMastery(m.missionId, challengeAttempts),
  }));

  const assessedSummaries = missionMasterySummaries.filter(
    (entry) => entry.summary.assessmentStatus !== "not_attempted"
  );
  const averageAssessedMastery =
    assessedSummaries.length > 0
      ? Math.round(
          assessedSummaries.reduce((sum, entry) => sum + entry.summary.masteryPercent, 0) /
            assessedSummaries.length
        )
      : null;

  // Weak concepts strictly from voluntarily attempted missed questions
  const weakConcepts = extractWeakConcepts(challengeAttempts);

  // Unfinished sessions eligible for resumption (most recently updated first)
  const resumableSessions = [...activeSessions]
    .filter((s) => s.status !== "completed")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const handleLoadExperiment = async (experimentId: string, name: string) => {
    const ok = await loadSavedExperiment(experimentId);
    if (!ok) {
      setExperimentNotice(`Could not load "${name}".`);
    }
  };

  return (
    <main className="mx-auto max-w-[1200px] px-6 pb-24 pt-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Learning Dashboard
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Learn at your own pace. Mission completion and optional knowledge checks are tracked
            independently.
          </p>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            Local Learner ID:{" "}
            <span className="font-mono text-[var(--text-secondary)]">
              {profile?.learnerId ?? "initializing"}
            </span>
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            Storage: {storagePersistent ? "IndexedDB (local)" : "Session memory only"}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-right">
          <p className="font-mono text-xs text-[var(--accent-cyan)]">
            Level {levelInfo.level} · {levelInfo.title}
          </p>
          <p className="mt-0.5 font-mono text-sm font-semibold text-[var(--text-primary)] tabular-nums">
            {totalXP} XP
            {levelInfo.nextLevelXP !== null && (
              <span className="ml-1.5 text-xs font-normal text-[var(--text-muted)]">
                / {levelInfo.nextLevelXP} XP
              </span>
            )}
          </p>
          <div className="mt-2 h-1.5 w-44 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
            <div
              className="h-full bg-[var(--accent-primary)] transition-all"
              style={{ width: `${levelInfo.progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Summary KPI Row */}
      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs text-[var(--text-muted)]">Missions Completed</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            {completedCount} / {MISSIONS.length}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {completionPct}% explored · No quiz required
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs text-[var(--text-muted)]">Learner Level &amp; XP</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            Lv. {levelInfo.level}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {levelInfo.title} · {totalXP} XP
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs text-[var(--text-muted)]">Optional Quiz Mastery</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            {averageAssessedMastery !== null ? `${averageAssessedMastery}%` : "Not Assessed"}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {assessedSummaries.length} assessed · {MISSIONS.length - assessedSummaries.length} not
            attempted
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs text-[var(--text-muted)]">Achievements</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            {achievements.length} / {ACHIEVEMENTS.length}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Milestone rewards across all 10 chambers
          </p>
        </div>
      </section>

      {/* Resume Unfinished Learning Sessions */}
      {resumableSessions.length > 0 && (
        <section className="mt-8" aria-label="Resume learning sessions">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">Resume Learning</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {resumableSessions.slice(0, 4).map((session) => {
              const missionDef = getMissionById(session.missionId);
              return (
                <div
                  key={session.sessionId}
                  className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs text-[var(--accent-cyan)]">
                      {session.missionId} · {missionDef.title}
                    </p>
                    <p className="mt-1 truncate font-mono text-xs text-[var(--text-primary)]">
                      &ldquo;{session.inputText}&rdquo;
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      Seed {session.modelSeed} · Step {session.currentStep + 1} ·{" "}
                      {formatTimestamp(session.updatedAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void resumeActiveSession(session.sessionId)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    Resume
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Ten-Mission Completion vs Optional Knowledge Check Table */}
      <section className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            Mission Completion &amp; Optional Knowledge Checks
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Skipping a quiz never blocks progression or counts as weak mastery.
          </p>
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                <th className="px-4 py-3 font-medium">Mission</th>
                <th className="px-4 py-3 font-medium">Exploration Status</th>
                <th className="px-4 py-3 font-medium">Lab Challenge</th>
                <th className="px-4 py-3 font-medium">Optional Knowledge Check</th>
                <th className="px-4 py-3 font-medium">Best Quiz</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {missionMasterySummaries.map(({ mission, progress, summary }) => {
                const status = progress?.status ?? "locked";
                const labDone = solvedLabsSet.has(mission.missionId);
                const assessmentBadge = formatAssessmentBadge(
                  summary.assessmentStatus,
                  summary.masteryPercent
                );
                return (
                  <tr key={mission.missionId}>
                    <td className="px-4 py-3.5">
                      <span className="mr-2 font-mono text-xs text-[var(--accent-cyan)]">
                        {mission.missionId}
                      </span>
                      <span className="font-medium text-[var(--text-primary)]">
                        {mission.title}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 ${
                          status === "completed"
                            ? "font-semibold text-[var(--accent-green)]"
                            : "text-[var(--text-secondary)]"
                        }`}
                      >
                        {status === "completed" && (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {formatExplorationStatus(status)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs">
                      {labDone ? (
                        <span className="font-semibold text-[var(--accent-green)]">Verified</span>
                      ) : (
                        <span className="text-[var(--text-muted)]">Optional</span>
                      )}
                    </td>
                    <td className={`px-4 py-3.5 font-mono text-xs ${assessmentBadge.className}`}>
                      {assessmentBadge.label}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                      {summary.assessmentStatus === "not_attempted"
                        ? "—"
                        : `${summary.solvedUniqueCount} / ${summary.totalChallenges}`}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => void openOptionalQuiz(mission.missionId)}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--accent-cyan)] hover:underline"
                        >
                          <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          {summary.assessmentStatus === "not_attempted" ? "Quiz" : "Retake"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void openMission(mission.missionId)}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                        >
                          Explore
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Weak Concepts & Review Mistakes (Strictly Voluntary Attempted Wrong Answers) */}
      <section className="mt-10" aria-label="Weak concepts and review mistakes">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            Weak Concepts &amp; Review Mistakes ({weakConcepts.length})
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Tracks only voluntarily attempted questions that missed on their most recent try.
          </p>
        </div>

        {weakConcepts.length === 0 ? (
          <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-sm text-[var(--text-secondary)]">
            No missed concepts to review right now. Unattempted optional quizzes are never flagged
            as weak concepts.
          </div>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {weakConcepts.map((item) => (
              <div
                key={item.challenge.challengeId}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--accent-amber)]/35 bg-[var(--bg-surface)] p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-[var(--accent-amber)]">
                      {item.challenge.missionId} · {item.challenge.concept}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {item.attemptCount} {item.attemptCount === 1 ? "attempt" : "attempts"}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
                    {item.challenge.question}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {item.challenge.explanation}
                  </p>
                </div>

                <div className="flex items-center justify-end border-t border-[var(--border-subtle)] pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      void openOptionalQuiz(item.challenge.missionId, item.challenge.challengeId)
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--accent-cyan)]/50 bg-[var(--accent-cyan)]/10 px-3 py-1.5 text-xs font-semibold text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/20"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Retry Question
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Achievements & Saved Experiments / Challenge History */}
      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        {/* Achievements */}
        <section>
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            Achievements ({achievements.length}/{ACHIEVEMENTS.length})
          </h2>
          <div className="mt-4 space-y-2.5">
            {ACHIEVEMENTS.map((ach) => {
              const unlockedRec = unlockedMap.get(ach.achievementId);
              const unlocked = Boolean(unlockedRec);
              return (
                <div
                  key={ach.achievementId}
                  className={`flex items-start justify-between gap-4 rounded-xl border p-4 ${
                    unlocked
                      ? "border-[var(--accent-green)]/40 bg-[var(--bg-surface)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                  }`}
                >
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                      {unlocked && (
                        <Award
                          className="h-4 w-4 shrink-0 text-[var(--accent-amber)]"
                          aria-hidden="true"
                        />
                      )}
                      <span className="font-mono text-xs text-[var(--text-muted)]">
                        {ach.achievementId}
                      </span>
                      {ach.title}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {ach.description}
                    </p>
                    {unlockedRec && (
                      <p className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                        Unlocked {formatTimestamp(unlockedRec.unlockedAt)}
                      </p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 font-mono text-xs ${
                      unlocked ? "font-semibold text-[var(--accent-green)]" : "text-[var(--text-muted)]"
                    }`}
                  >
                    {unlocked ? `Unlocked (+${ach.xpAwarded} XP)` : `+${ach.xpAwarded} XP`}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Saved Experiments & Challenge History */}
        <section className="space-y-8">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                Saved Experiments ({savedExperiments.length})
              </h2>
              {experimentOverrides.enabled && (
                <button
                  type="button"
                  onClick={() => void resetExperimentToBaseline()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--accent-amber)]/45 bg-[var(--accent-amber)]/10 px-2.5 py-1 text-xs font-medium text-[var(--accent-amber)] hover:bg-[var(--accent-amber)]/18"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset Active Lab to Baseline
                </button>
              )}
            </div>

            {experimentNotice && (
              <p className="mt-2 text-xs text-[var(--accent-amber)]">{experimentNotice}</p>
            )}

            {savedExperiments.length === 0 ? (
              <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-secondary)]">
                No experiments saved yet. Open any laboratory chamber and click Save Experiment to
                store your sentence, model seed, and isolated experimental overrides locally.
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {savedExperiments.map((exp) => {
                  const hasExperimentalOverrides = Boolean(exp.parameterOverrides?.enabled);
                  const savedSentence =
                    exp.inputData &&
                    typeof exp.inputData === "object" &&
                    typeof (exp.inputData as { sentence?: unknown }).sentence === "string"
                      ? (exp.inputData as { sentence: string }).sentence
                      : null;
                  return (
                    <div
                      key={exp.experimentId}
                      className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                            {exp.experimentName}
                          </p>
                          {hasExperimentalOverrides && (
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--accent-amber)]">
                              <FlaskConical className="h-3 w-3" aria-hidden="true" />
                              Experiment vs. Baseline
                            </span>
                          )}
                        </div>
                        <p className="mt-1 font-mono text-xs text-[var(--text-muted)]">
                          {exp.missionId} · seed {exp.modelConfig.seed} · D=
                          {exp.modelConfig.embeddingDimension}
                          {savedSentence ? ` · "${savedSentence}"` : ""}
                        </p>
                        {hasExperimentalOverrides && exp.parameterOverrides && (
                          <p className="mt-1 font-mono text-[11px] text-[var(--accent-amber)]">
                            Overrides vs Baseline: Q×{String(exp.parameterOverrides.queryScale ?? 1)}{" "}
                            · K×{String(exp.parameterOverrides.keyScale ?? 1)} · Bias{" "}
                            {String(exp.parameterOverrides.queryBiasShift ?? 0)}
                            {exp.parameterOverrides.ablatedHead !== null &&
                            exp.parameterOverrides.ablatedHead !== undefined
                              ? ` · Ablated Head ${String(exp.parameterOverrides.ablatedHead)}`
                              : ""}
                          </p>
                        )}
                        {exp.description && (
                          <p className="mt-1 text-xs text-[var(--text-secondary)]">
                            {exp.description}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void handleLoadExperiment(exp.experimentId, exp.experimentName)
                          }
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/12 px-2.5 py-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/20"
                        >
                          <Play className="h-3 w-3" aria-hidden="true" />
                          Load &amp; Run
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteExperiment(exp.experimentId)}
                          aria-label={`Delete experiment ${exp.experimentName}`}
                          className="cursor-pointer rounded-md p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-red)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Challenge History */}
          <div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Challenge History ({challengeAttempts.length})
            </h2>
            {challengeAttempts.length === 0 ? (
              <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-secondary)]">
                No optional knowledge check or interactive lab challenge attempts yet. Open any
                mission&apos;s Lab Challenge or Quiz (Optional) panel whenever you&apos;d like.
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                {challengeAttempts
                  .slice(-8)
                  .reverse()
                  .map((attempt) => {
                    const isLab =
                      attempt.attemptKind === "lab" || attempt.challengeId.startsWith("LAB_");
                    const def = isLab ? null : getChallengeById(attempt.challengeId);
                    return (
                      <div
                        key={attempt.attemptId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-[var(--text-primary)]">
                            {attempt.missionId} · {attempt.challengeId}
                          </span>
                          <span className="ml-2 text-[var(--text-muted)]">
                            {isLab ? "Interactive Lab Trace" : def?.concept ?? "Optional Quiz"}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className={
                              attempt.isCorrect
                                ? "font-semibold text-[var(--accent-green)]"
                                : "text-[var(--accent-amber)]"
                            }
                          >
                            {attempt.isCorrect ? (isLab ? "Verified" : "Correct") : "Needs review"} ·{" "}
                            {attempt.score} pts
                          </span>
                          {!attempt.isCorrect && !isLab && (
                            <button
                              type="button"
                              onClick={() =>
                                void openOptionalQuiz(attempt.missionId, attempt.challengeId)
                              }
                              className="cursor-pointer font-medium text-[var(--accent-cyan)] hover:underline"
                            >
                              Retry
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
