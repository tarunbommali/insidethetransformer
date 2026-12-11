import {
  Achievement,
  AchievementDefinition,
  AssessmentStatus,
  ChallengeAttempt,
  ChallengeDefinition,
  DashboardAssessmentState,
  MasteryTier,
  MissionId,
  MissionProgress,
  RewardEventKind,
  TransformerConfig,
} from "../../shared/types";
import { DetailedForwardPassOutput } from "../../transformer/engine";
import { DetailedTokenizerOutput } from "../../transformer/tokenizer/bpeTokenizer";
import { extractHeadMatrix2D } from "../../visualization/attention/attentionArenaModel";
import { ACHIEVEMENTS } from "../data/achievements";
import { getChallengeById, getChallengesForMission } from "../data/challenges";
import { getMissionById } from "../data/missions";

export interface LiveComputationContext {
  tokenizerOutput: DetailedTokenizerOutput | null;
  activeForward: DetailedForwardPassOutput | null;
  modelConfig: TransformerConfig;
}

export interface ChallengeEvaluationResult {
  isCorrect: boolean;
  scoreAwarded: number;
  expectedValue: unknown;
  expectedDisplay: string;
  explanation: string;
  validatedAgainstLiveEngine: boolean;
}

export interface MissionMasterySummary {
  missionId: MissionId;
  totalChallenges: number;
  attemptedUniqueCount: number;
  /** Best cumulative unique questions ever solved correctly (never decreases on retakes). */
  solvedUniqueCount: number;
  /** Best cumulative mastery percentage (0..100). */
  masteryPercent: number;
  /** Count of unique mission questions whose most recent attempt was correct. */
  latestSolvedUniqueCount: number;
  /** Percentage of mission questions correct on their most recent attempt (0..100). */
  latestMasteryPercent: number;
  /** Total quiz attempt submissions recorded for this mission. */
  totalAttemptsCount: number;
  /** ISO timestamp of the most recent attempt for this mission, or null if unattempted. */
  latestAttemptAt: string | null;
  assessmentStatus: AssessmentStatus;
  tier: MasteryTier;
}

export interface LearnerLevelInfo {
  level: number;
  title: string;
  minXP: number;
  nextLevelXP: number | null;
  xpIntoLevel: number;
  xpRequiredForNext: number;
  progressPercent: number;
}

export interface WeakConceptItem {
  challenge: ChallengeDefinition;
  latestAttempt: ChallengeAttempt;
  attemptCount: number;
}

const LEVEL_TITLES: string[] = [
  "Token Initiate",
  "Embedding Explorer",
  "Attention Investigator",
  "Mask Guardian",
  "Block Engineer",
  "Transformer Architect",
  "Decoder Master",
];

/**
 * Pure deterministic XP-to-level calculation following:
 *   level = Math.floor(Math.sqrt(totalXP / 100)) + 1
 * Strictly mastery/learning-based — zero streak multipliers or daily login bonuses.
 */
export function computeLearnerLevel(totalXP: number): LearnerLevelInfo {
  const safeXP = Math.max(0, Math.floor(Number.isFinite(totalXP) ? totalXP : 0));
  const level = Math.floor(Math.sqrt(safeXP / 100)) + 1;
  const minXP = (level - 1) * (level - 1) * 100;
  const nextLevelXP = level * level * 100;
  const span = Math.max(1, nextLevelXP - minXP);
  const into = Math.max(0, safeXP - minXP);
  const title = LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];

  return {
    level,
    title,
    minXP,
    nextLevelXP,
    xpIntoLevel: into,
    xpRequiredForNext: span,
    progressPercent: Math.min(100, Math.round((into / span) * 100)),
  };
}

/**
 * Maps internal AssessmentStatus to the learner-facing 3-state assessment rubric:
 * Not Assessed | Practiced | Mastered.
 */
export function formatAssessmentStatusLabel(
  status?: AssessmentStatus
): "Not Assessed" | "Practiced" | "Mastered" {
  if (status === "mastered") return "Mastered";
  if (status === "attempted") return "Practiced";
  return "Not Assessed";
}

export interface DashboardAssessmentSummary {
  state: DashboardAssessmentState;
  detail: string;
}

/**
 * Classifies the Learning Dashboard concept-assessment state honestly across 4 states:
 * - "Not assessed": 0 optional quizzes attempted (never implies mastery or weakness).
 * - "Concepts to revisit": >= 1 attempted question missed on most recent try.
 * - "Mastered": all missions assessed and mastered (>= 80%) with 0 weak concepts.
 * - "Assessment available": >= 1 mission assessed with 0 missed concepts remaining, while other quizzes remain optional/unassessed.
 */
export function resolveDashboardAssessmentState(params: {
  assessedMissionCount: number;
  masteredMissionCount: number;
  totalMissions: number;
  weakConceptCount: number;
}): DashboardAssessmentSummary {
  const { assessedMissionCount, masteredMissionCount, totalMissions, weakConceptCount } = params;

  if (assessedMissionCount <= 0) {
    return {
      state: "Not assessed",
      detail:
        "No optional knowledge checks have been attempted yet. Unassessed concepts are neither weak nor mastered — take any optional quiz whenever you want diagnostic feedback.",
    };
  }

  if (weakConceptCount > 0) {
    return {
      state: "Concepts to revisit",
      detail: `${weakConceptCount} voluntarily attempted ${
        weakConceptCount === 1 ? "concept" : "concepts"
      } missed on the most recent try. Review the explanation or retry anytime with zero penalty.`,
    };
  }

  if (assessedMissionCount >= totalMissions && masteredMissionCount >= totalMissions) {
    return {
      state: "Mastered",
      detail: `All ${totalMissions} optional knowledge checks have reached mastery (≥80%, at least 4 of 5 correct) with no outstanding concepts to revisit.`,
    };
  }

  const remaining = Math.max(0, totalMissions - assessedMissionCount);
  return {
    state: "Assessment available",
    detail:
      remaining > 0
        ? `No missed concepts across the ${assessedMissionCount} assessed ${
            assessedMissionCount === 1 ? "mission" : "missions"
          }. ${remaining} optional ${
            remaining === 1 ? "quiz remains" : "quizzes remain"
          } unassessed and available whenever you choose.`
        : `No missed concepts remaining across all ${assessedMissionCount} assessed missions. Continue practicing any mission below 80% (4/5) to reach mastery.`,
  };
}

/**
 * Deterministic unique idempotency key for every XP and achievement reward event.
 */
export function buildRewardIdempotencyKey(kind: RewardEventKind, entityId: string): string {
  return `${kind}:${entityId}`;
}

/**
 * Reconstructs the complete set of already-awarded reward idempotency keys from persisted records.
 * Guarantees zero duplicate XP across mission completions, quiz retakes, lab repeats, and achievements.
 */
export function extractAwardedRewardKeys(params: {
  missions: MissionProgress[];
  challengeAttempts: ChallengeAttempt[];
  achievements: Achievement[];
}): Set<string> {
  const keys = new Set<string>();
  for (const m of params.missions) {
    if (m.status === "completed") {
      keys.add(buildRewardIdempotencyKey("mission", m.missionId));
    }
  }
  for (const att of params.challengeAttempts) {
    if (!att.isCorrect) continue;
    const isLab = att.attemptKind === "lab" || att.challengeId.startsWith("LAB_");
    keys.add(buildRewardIdempotencyKey(isLab ? "lab" : "quiz", att.challengeId));
  }
  for (const ach of params.achievements) {
    keys.add(buildRewardIdempotencyKey("achievement", ach.achievementId));
  }
  return keys;
}

/**
 * Derives completed interactive lab challenge mission IDs from persisted challenge_attempts.
 */
export function extractCompletedLabChallenges(attempts: ChallengeAttempt[]): MissionId[] {
  const solved = new Set<MissionId>();
  for (const att of attempts) {
    if (
      att.isCorrect &&
      (att.attemptKind === "lab" || att.challengeId.startsWith("LAB_"))
    ) {
      solved.add(att.missionId);
    }
  }
  return Array.from(solved);
}

/**
 * Resolves the live numerical answer directly from the active miniature Transformer forward pass
 * when a challenge specifies `computationCheckKey`. Never invents fake numbers.
 */
export function resolveLiveExpectedNumber(
  challenge: ChallengeDefinition,
  ctx: LiveComputationContext
): { value: number; fromLiveEngine: boolean } {
  const fallback = typeof challenge.correctAnswer === "number" ? challenge.correctAnswer : 0;
  const key = challenge.computationCheckKey;
  if (!key) {
    return { value: fallback, fromLiveEngine: false };
  }

  switch (key) {
    case "M01_TOKEN_COUNT":
      return ctx.tokenizerOutput
        ? { value: ctx.tokenizerOutput.tokenCount, fromLiveEngine: true }
        : { value: fallback, fromLiveEngine: false };

    case "M02_EMBEDDING_DIM":
      return { value: ctx.modelConfig.embeddingDimension, fromLiveEngine: true };

    case "M03_POSITION_SUM_D0":
      if (ctx.activeForward && ctx.activeForward.combinedEmbeddings.length > 0) {
        return { value: ctx.activeForward.combinedEmbeddings[0][0], fromLiveEngine: true };
      }
      return { value: fallback, fromLiveEngine: false };

    case "M04_PIZZA_WEIGHT_POS0":
      if (
        ctx.activeForward &&
        ctx.activeForward.blockDetails.length > 0 &&
        ctx.tokenizerOutput &&
        ctx.tokenizerOutput.tokenCount >= 2
      ) {
        const wMat = extractHeadMatrix2D(
          ctx.activeForward.blockDetails[0].attentionResult.attentionWeights,
          0
        );
        return { value: wMat[1][0], fromLiveEngine: true };
      }
      return { value: fallback, fromLiveEngine: false };

    case "M05_BLOCKED_FUTURE_COUNT":
      if (ctx.tokenizerOutput) {
        return {
          value: Math.max(0, ctx.tokenizerOutput.tokenCount - 2),
          fromLiveEngine: true,
        };
      }
      return { value: fallback, fromLiveEngine: false };

    case "M06_CONCAT_DIM":
      return { value: ctx.modelConfig.embeddingDimension, fromLiveEngine: true };

    case "M07_RESIDUAL1_D0":
      if (
        ctx.activeForward &&
        ctx.activeForward.blockDetails.length > 0 &&
        ctx.activeForward.blockDetails[0].attentionResidualOutput.length > 0
      ) {
        return {
          value: ctx.activeForward.blockDetails[0].attentionResidualOutput[0][0],
          fromLiveEngine: true,
        };
      }
      return { value: fallback, fromLiveEngine: false };

    case "M08_FFN_HIDDEN_DIM":
      return { value: ctx.modelConfig.feedForwardDimension, fromLiveEngine: true };

    case "M09_PROBABILITY_SUM":
      if (ctx.activeForward && ctx.activeForward.probabilities.length > 0) {
        const sum = ctx.activeForward.probabilities.reduce((acc, p) => acc + p, 0);
        return { value: sum, fromLiveEngine: true };
      }
      return { value: 1.0, fromLiveEngine: false };

    case "M10_MAX_CONTEXT_LEN":
      return { value: ctx.modelConfig.maximumSequenceLength, fromLiveEngine: true };
  }
}

/**
 * Validates any learner answer across all 7 supported challenge formats.
 * Never returns negative scores.
 */
export function evaluateChallengeAnswer(
  challenge: ChallengeDefinition,
  answer: unknown,
  liveContext: LiveComputationContext
): ChallengeEvaluationResult {
  if (challenge.type === "numerical" || challenge.type === "matrix_inspection") {
    const { value: expectedNum, fromLiveEngine } = resolveLiveExpectedNumber(
      challenge,
      liveContext
    );
    const tol = challenge.numericTolerance ?? 0.01;
    const parsed = typeof answer === "number" ? answer : Number(String(answer ?? "").trim());
    const isCorrect = Number.isFinite(parsed) && Math.abs(parsed - expectedNum) <= tol;
    const formatted = Number.isInteger(expectedNum)
      ? String(expectedNum)
      : expectedNum.toFixed(4);
    return {
      isCorrect,
      scoreAwarded: isCorrect ? challenge.maxScore : 0,
      expectedValue: expectedNum,
      expectedDisplay: challenge.numericUnit
        ? `${formatted} ${challenge.numericUnit}`
        : formatted,
      explanation: challenge.explanation,
      validatedAgainstLiveEngine: fromLiveEngine,
    };
  }

  if (challenge.type === "multiple_select") {
    const expectedArr = Array.isArray(challenge.correctAnswer)
      ? [...(challenge.correctAnswer as number[])].sort((a, b) => a - b)
      : [];
    const userArr = Array.isArray(answer)
      ? Array.from(new Set(answer.map(Number).filter(Number.isFinite))).sort((a, b) => a - b)
      : [];
    const isCorrect =
      expectedArr.length === userArr.length &&
      expectedArr.every((val, idx) => val === userArr[idx]);
    const labels = expectedArr
      .map((idx) => challenge.options?.[idx] ?? `Option ${idx + 1}`)
      .join(" | ");
    return {
      isCorrect,
      scoreAwarded: isCorrect ? challenge.maxScore : 0,
      expectedValue: expectedArr,
      expectedDisplay: labels,
      explanation: challenge.explanation,
      validatedAgainstLiveEngine: false,
    };
  }

  if (challenge.type === "drag_drop") {
    const expectedSeq = Array.isArray(challenge.correctAnswer)
      ? (challenge.correctAnswer as string[])
      : [];
    const userSeq = Array.isArray(answer) ? answer.map(String) : [];
    const isCorrect =
      expectedSeq.length === userSeq.length &&
      expectedSeq.every((step, idx) => step === userSeq[idx]);
    return {
      isCorrect,
      scoreAwarded: isCorrect ? challenge.maxScore : 0,
      expectedValue: expectedSeq,
      expectedDisplay: expectedSeq.map((s, i) => `${i + 1}. ${s}`).join(" → "),
      explanation: challenge.explanation,
      validatedAgainstLiveEngine: false,
    };
  }

  // multiple_choice, prediction, debugging (single index)
  const expectedIdx = Number(challenge.correctAnswer);
  const userIdx = Number(answer);
  const isCorrect = Number.isInteger(userIdx) && userIdx === expectedIdx;
  const expectedDisplay = challenge.options?.[expectedIdx] ?? String(expectedIdx);
  return {
    isCorrect,
    scoreAwarded: isCorrect ? challenge.maxScore : 0,
    expectedValue: expectedIdx,
    expectedDisplay,
    explanation: challenge.explanation,
    validatedAgainstLiveEngine: false,
  };
}

/**
 * Computes optional knowledge mastery strictly from voluntary assessment attempts.
 * Unattempted quizzes produce assessmentStatus="not_attempted" and tier="Not Assessed"
 * — never treated as poor understanding or failed assessment.
 */
export function computeMissionMastery(
  missionId: MissionId,
  attempts: ChallengeAttempt[]
): MissionMasterySummary {
  const missionChallenges = getChallengesForMission(missionId);
  const totalChallenges = missionChallenges.length;
  const validIds = new Set(missionChallenges.map((c) => c.challengeId));
  const missionAttempts = attempts.filter(
    (a) => a.missionId === missionId && validIds.has(a.challengeId)
  );

  if (missionAttempts.length === 0) {
    return {
      missionId,
      totalChallenges,
      attemptedUniqueCount: 0,
      solvedUniqueCount: 0,
      masteryPercent: 0,
      latestSolvedUniqueCount: 0,
      latestMasteryPercent: 0,
      totalAttemptsCount: 0,
      latestAttemptAt: null,
      assessmentStatus: "not_attempted",
      tier: "Not Assessed",
    };
  }

  const attemptedSet = new Set<string>();
  const solvedSet = new Set<string>();
  const latestByChallenge = new Map<string, ChallengeAttempt>();
  let latestAttemptAt: string | null = null;

  for (const att of missionAttempts) {
    attemptedSet.add(att.challengeId);
    if (att.isCorrect) {
      solvedSet.add(att.challengeId);
    }
    const existingLatest = latestByChallenge.get(att.challengeId);
    if (!existingLatest || att.attemptedAt.localeCompare(existingLatest.attemptedAt) >= 0) {
      latestByChallenge.set(att.challengeId, att);
    }
    if (!latestAttemptAt || att.attemptedAt.localeCompare(latestAttemptAt) > 0) {
      latestAttemptAt = att.attemptedAt;
    }
  }

  let latestSolvedUniqueCount = 0;
  for (const latest of latestByChallenge.values()) {
    if (latest.isCorrect) {
      latestSolvedUniqueCount += 1;
    }
  }

  const masteryPercent =
    totalChallenges > 0 ? Math.round((solvedSet.size / totalChallenges) * 100) : 0;
  const latestMasteryPercent =
    totalChallenges > 0 ? Math.round((latestSolvedUniqueCount / totalChallenges) * 100) : 0;

  const assessmentStatus: AssessmentStatus =
    masteryPercent >= 80 ? "mastered" : "attempted";

  const tier: MasteryTier =
    masteryPercent >= 80
      ? "Mastered"
      : masteryPercent >= 50
        ? "Practiced"
        : "Discovered";

  return {
    missionId,
    totalChallenges,
    attemptedUniqueCount: attemptedSet.size,
    solvedUniqueCount: solvedSet.size,
    masteryPercent,
    latestSolvedUniqueCount,
    latestMasteryPercent,
    totalAttemptsCount: missionAttempts.length,
    latestAttemptAt,
    assessmentStatus,
    tier,
  };
}

/**
 * Returns only voluntarily attempted challenges whose most recent attempt was incorrect
 * and that have not yet been solved — never flags unattempted quizzes as weak concepts.
 */
export function extractWeakConcepts(attempts: ChallengeAttempt[]): WeakConceptItem[] {
  const byChallenge = new Map<string, ChallengeAttempt[]>();
  for (const att of attempts) {
    const list = byChallenge.get(att.challengeId) ?? [];
    list.push(att);
    byChallenge.set(att.challengeId, list);
  }

  const weak: WeakConceptItem[] = [];
  for (const [challengeId, list] of byChallenge.entries()) {
    const sorted = [...list].sort((a, b) => a.attemptedAt.localeCompare(b.attemptedAt));
    const latest = sorted[sorted.length - 1];
    if (!latest.isCorrect) {
      const def = getChallengeById(challengeId);
      if (def) {
        weak.push({
          challenge: def,
          latestAttempt: latest,
          attemptCount: sorted.length,
        });
      }
    }
  }

  return weak.sort((a, b) => a.challenge.missionId.localeCompare(b.challenge.missionId));
}

/**
 * Evaluates prerequisite fulfillment for a mission.
 * Mission unlocking depends ONLY on completing prerequisite missions — NEVER on optional quizzes.
 */
export function checkMissionPrerequisites(
  missionId: MissionId,
  missions: MissionProgress[]
): { unlocked: boolean; missingPrerequisites: MissionId[] } {
  const def = getMissionById(missionId);
  const completedIds = new Set(
    missions.filter((m) => m.status === "completed").map((m) => m.missionId)
  );
  const missing = def.prerequisites.filter((pre) => !completedIds.has(pre));
  return {
    unlocked: missing.length === 0,
    missingPrerequisites: missing,
  };
}

/**
 * Determines which of the 9 achievements (A01–A09) should newly unlock based on mission
 * completion / mastery without ever returning an already-unlocked achievement.
 */
export function evaluateNewAchievements(
  missions: MissionProgress[],
  existingAchievements: Achievement[]
): AchievementDefinition[] {
  const alreadyUnlocked = new Set(existingAchievements.map((a) => a.achievementId));
  const completedMissions = new Set(
    missions.filter((m) => m.status === "completed").map((m) => m.missionId)
  );

  const newlyUnlocked: AchievementDefinition[] = [];
  for (const def of ACHIEVEMENTS) {
    if (alreadyUnlocked.has(def.achievementId)) continue;
    if (def.missionId && completedMissions.has(def.missionId)) {
      newlyUnlocked.push(def);
    }
  }
  return newlyUnlocked;
}
