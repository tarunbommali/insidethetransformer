import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MissionCompletionPanel } from "../components/learning/MissionCompletionPanel";
import { OptionalKnowledgeCheckView } from "../components/learning/OptionalKnowledgeCheck";
import { ACHIEVEMENTS } from "../modules/learning/data/achievements";
import { CHALLENGES, getChallengesForMission } from "../modules/learning/data/challenges";
import { DEFAULT_SENTENCE, getMissionById, MISSIONS } from "../modules/learning/data/missions";
import {
  computeLearnerLevel,
  computeMissionMastery,
  evaluateChallengeAnswer,
  extractWeakConcepts,
  resolveLiveExpectedNumber,
} from "../modules/learning/engine/learningEngine";
import {
  ChallengeAttempt,
  ChallengeDefinition,
  ChallengeType,
  DEFAULT_TRANSFORMER_CONFIG,
  MissionId,
} from "../modules/shared/types";
import { useAppStore } from "../modules/state/appStore";
import { MiniatureTransformerEngine } from "../modules/transformer/engine";
import { tokenizeText } from "../modules/transformer/tokenizer/bpeTokenizer";
import { LaboratoryScreen } from "../screens/LaboratoryScreen";
import { MissionHubScreen } from "../screens/MissionHubScreen";
import { ProgressScreen } from "../screens/ProgressScreen";

// ============================================================================
// 1. Challenge Bank Integrity & All 7 Required Question Formats
// ============================================================================

test("Phase 4: all 10 missions have 5 optional challenges covering all 7 question formats", () => {
  assert.equal(CHALLENGES.length, 50, "Expected 50 challenges (5 per mission x 10 missions)");

  const seenIds = new Set<string>();
  const seenTypes = new Set<ChallengeType>();

  for (const mission of MISSIONS) {
    const missionChallenges = getChallengesForMission(mission.missionId);
    assert.equal(
      missionChallenges.length,
      5,
      `Mission ${mission.missionId} must have exactly 5 optional challenges`
    );
    assert.equal(mission.totalChallenges, 5);

    const missionQuizXP = missionChallenges.reduce((sum, ch) => sum + ch.maxScore, 0);
    assert.equal(missionQuizXP, 100, `Mission ${mission.missionId} quiz XP must equal 100 (5 x 20)`);

    for (const ch of missionChallenges) {
      assert.ok(!seenIds.has(ch.challengeId), `Duplicate challengeId: ${ch.challengeId}`);
      seenIds.add(ch.challengeId);
      seenTypes.add(ch.type);
      assert.ok(ch.question.length > 10, `Question too short on ${ch.challengeId}`);
      assert.ok(ch.explanation.length > 20, `Explanation too short on ${ch.challengeId}`);
      assert.ok(ch.hints.length >= 1, `Expected at least 1 progressive hint on ${ch.challengeId}`);
      assert.equal(ch.maxScore, 20, `Expected equal-weight 20 XP on ${ch.challengeId}`);
    }
  }

  const requiredTypes: ChallengeType[] = [
    "multiple_choice",
    "multiple_select",
    "drag_drop",
    "prediction",
    "numerical",
    "matrix_inspection",
    "debugging",
  ];
  for (const t of requiredTypes) {
    assert.ok(seenTypes.has(t), `Missing required challenge format: ${t}`);
  }
});

// ============================================================================
// 2. Live Computation-Verified Evaluation
// ============================================================================

test("Phase 4: computation-backed challenges validate dynamically against live Transformer outputs", async () => {
  const engine = new MiniatureTransformerEngine();
  const initRes = await engine.initialize(DEFAULT_TRANSFORMER_CONFIG);
  assert.equal(initRes.success, true);

  const tokRes = tokenizeText(DEFAULT_SENTENCE, DEFAULT_TRANSFORMER_CONFIG.maximumSequenceLength);
  assert.equal(tokRes.success, true);
  if (!tokRes.success) return;
  const tokenizerOutput = tokRes.data;

  const fwdRes = await engine.forward(tokenizerOutput.tokenIds, true);
  assert.equal(fwdRes.success, true);
  if (!fwdRes.success) return;
  const activeForward = fwdRes.data;

  const liveCtx = {
    tokenizerOutput,
    activeForward,
    modelConfig: DEFAULT_TRANSFORMER_CONFIG,
  };

  const liveBackedChallenges = CHALLENGES.filter((c) => Boolean(c.computationCheckKey));
  assert.equal(
    liveBackedChallenges.length,
    10,
    "Expected 10 live computation-backed challenges (one per mission)"
  );

  for (const ch of liveBackedChallenges) {
    const resolved = resolveLiveExpectedNumber(ch, liveCtx);
    assert.equal(
      resolved.fromLiveEngine,
      true,
      `Challenge ${ch.challengeId} (${ch.computationCheckKey}) must resolve from live engine`
    );
    assert.ok(Number.isFinite(resolved.value), `Non-finite live value for ${ch.challengeId}`);

    const passEval = evaluateChallengeAnswer(ch, resolved.value, liveCtx);
    assert.equal(passEval.isCorrect, true, `Expected live answer to pass for ${ch.challengeId}`);
    assert.equal(passEval.validatedAgainstLiveEngine, true);
    assert.equal(passEval.scoreAwarded, ch.maxScore);

    const wrongEval = evaluateChallengeAnswer(ch, resolved.value + 999, liveCtx);
    assert.equal(wrongEval.isCorrect, false);
    assert.equal(wrongEval.scoreAwarded, 0, "Wrong answer must award 0 XP (never negative)");
  }

  // Verify dynamic sentence change updates M01_TOKEN_COUNT dynamically
  const m01CountChallenge = CHALLENGES.find((c) => c.challengeId === "M01_Q2");
  assert.ok(m01CountChallenge);
  const customTokRes = tokenizeText(
    "The cat sat on the mat.",
    DEFAULT_TRANSFORMER_CONFIG.maximumSequenceLength
  );
  assert.equal(customTokRes.success, true);
  if (!customTokRes.success) return;
  const customFwdRes = await engine.forward(customTokRes.data.tokenIds, true);
  assert.equal(customFwdRes.success, true);
  if (!customFwdRes.success) return;

  const customCtx = {
    tokenizerOutput: customTokRes.data,
    activeForward: customFwdRes.data,
    modelConfig: DEFAULT_TRANSFORMER_CONFIG,
  };
  const customEval = evaluateChallengeAnswer(
    m01CountChallenge,
    customTokRes.data.tokenIds.length,
    customCtx
  );
  assert.equal(customEval.isCorrect, true);
  assert.equal(customEval.expectedValue, customTokRes.data.tokenIds.length);
});

// ============================================================================
// 3. Pure Mastery Tiers & Learner Level Calculations (Zero Streaks)
// ============================================================================

test("Phase 4: mastery distinguishes unattempted quizzes from attempted and mastered states", () => {
  const unattempted = computeMissionMastery("M04", []);
  assert.equal(unattempted.assessmentStatus, "not_attempted");
  assert.equal(unattempted.tier, "Not Assessed");
  assert.equal(unattempted.masteryPercent, 0);

  const mkAttempt = (id: string, isCorrect: boolean, idx: number): ChallengeAttempt => ({
    attemptId: `att_${idx}`,
    missionId: "M04",
    challengeId: id,
    attemptKind: "quiz",
    answer: 0,
    isCorrect,
    score: isCorrect ? 20 : 0,
    hintsUsed: 0,
    timeTakenMs: 1000,
    attemptedAt: `2026-12-11T01:0${idx}:00.000Z`,
  });

  // 1 wrong attempt only -> attempted (Discovered, 0%), flagged in weak concepts
  const oneWrong = [mkAttempt("M04_Q1", false, 1)];
  const summaryWrong = computeMissionMastery("M04", oneWrong);
  assert.equal(summaryWrong.assessmentStatus, "attempted");
  assert.equal(summaryWrong.tier, "Discovered");
  assert.equal(summaryWrong.masteryPercent, 0);
  assert.equal(extractWeakConcepts(oneWrong).length, 1);

  // Retry M04_Q1 correctly -> 20% Discovered, weak concepts cleared
  const retriedCorrect = [...oneWrong, mkAttempt("M04_Q1", true, 2)];
  const summaryOne = computeMissionMastery("M04", retriedCorrect);
  assert.equal(summaryOne.assessmentStatus, "attempted");
  assert.equal(summaryOne.masteryPercent, 20);
  assert.equal(summaryOne.tier, "Discovered");
  assert.equal(extractWeakConcepts(retriedCorrect).length, 0);

  // 3/5 unique solved -> 60% Practiced (strictly below 80% mastery threshold)
  const threeSolved = [
    ...retriedCorrect,
    mkAttempt("M04_Q2", true, 3),
    mkAttempt("M04_Q3", true, 4),
  ];
  const summaryThree = computeMissionMastery("M04", threeSolved);
  assert.equal(summaryThree.assessmentStatus, "attempted");
  assert.equal(summaryThree.masteryPercent, 60);
  assert.equal(summaryThree.tier, "Practiced");

  // 4/5 unique solved -> exact 80% Mastered boundary!
  const fourSolved = [...threeSolved, mkAttempt("M04_Q4", true, 5)];
  const summaryFour = computeMissionMastery("M04", fourSolved);
  assert.equal(summaryFour.assessmentStatus, "mastered");
  assert.equal(summaryFour.masteryPercent, 80);
  assert.equal(summaryFour.tier, "Mastered");

  // 5/5 unique solved -> 100% Mastered
  const allSolved = [...fourSolved, mkAttempt("M04_Q5", true, 6)];
  const summaryAll = computeMissionMastery("M04", allSolved);
  assert.equal(summaryAll.assessmentStatus, "mastered");
  assert.equal(summaryAll.masteryPercent, 100);
  assert.equal(summaryAll.tier, "Mastered");

  // Learner level scales monotonically via level = floor(sqrt(totalXP / 100)) + 1
  assert.equal(computeLearnerLevel(0).level, 1);
  assert.equal(computeLearnerLevel(99).level, 1);
  assert.equal(computeLearnerLevel(100).level, 2);
  assert.equal(computeLearnerLevel(150).level, 2);
  assert.equal(computeLearnerLevel(400).level, 3);
  assert.equal(computeLearnerLevel(900).level, 4);
  assert.equal(computeLearnerLevel(1650).level, 5);
  assert.equal(computeLearnerLevel(1650).nextLevelXP, 2500);
});

// ============================================================================
// 4. Optional Quiz Independence: 100% Completion With Zero Quizzes
// ============================================================================

test("Phase 4: completing M01–M10 with 0 quizzes achieves 10/10 completion, unlocks all 9 achievements, and flags 0 weak concepts", async () => {
  await useAppStore.getState().bootstrap();
  await useAppStore.getState().resetAllProgress();

  // Zero XP for simply opening the app
  assert.equal(useAppStore.getState().profile?.totalXP, 0);
  assert.equal(useAppStore.getState().achievements.length, 0);
  assert.equal(
    useAppStore.getState().missions.find((m) => m.missionId === "M01")?.status,
    "available"
  );
  assert.equal(
    useAppStore.getState().missions.find((m) => m.missionId === "M02")?.status,
    "locked"
  );

  // Complete all 10 missions sequentially WITHOUT taking a single quiz
  const missionOrder: MissionId[] = [
    "M01",
    "M02",
    "M03",
    "M04",
    "M05",
    "M06",
    "M07",
    "M08",
    "M09",
    "M10",
  ];

  for (let i = 0; i < missionOrder.length; i++) {
    const id = missionOrder[i];
    const result = await useAppStore.getState().completeMission(id);
    assert.equal(result.alreadyCompleted, false);
    assert.ok(result.xpAwarded > 0, `Expected XP award on first completion of ${id}`);
    // Completing a mission must NEVER auto-open the optional quiz
    assert.equal(useAppStore.getState().activeQuizMissionId, null);

    if (i < missionOrder.length - 1) {
      const nextId = missionOrder[i + 1];
      const nextProgress = useAppStore.getState().missions.find((m) => m.missionId === nextId);
      assert.equal(
        nextProgress?.status,
        "available",
        `Completing ${id} must unlock ${nextId} without requiring any quiz`
      );
    }
  }

  const state = useAppStore.getState();
  const completedMissions = state.missions.filter((m) => m.status === "completed");
  assert.equal(completedMissions.length, 10, "All 10 missions must be completed");
  assert.equal(state.achievements.length, ACHIEVEMENTS.length, "All 9 achievements unlocked");

  // Expected XP = sum of all 10 mission rewards + sum of all 9 achievement rewards
  const expectedMissionXP = MISSIONS.reduce((sum, m) => sum + m.xpReward, 0);
  const expectedAchievementXP = ACHIEVEMENTS.reduce((sum, a) => sum + a.xpAwarded, 0);
  assert.equal(state.profile?.totalXP, expectedMissionXP + expectedAchievementXP);

  // Every mission's optional quiz remains neutrally "not_attempted" and weak concepts = 0
  for (const mp of state.missions) {
    assert.equal(mp.assessmentStatus, "not_attempted");
  }
  assert.equal(extractWeakConcepts(state.challengeAttempts).length, 0);

  // Duplicate completion prevention: re-completing M01 awards 0 XP and 0 duplicate achievements
  const xpBeforeRepeat = state.profile?.totalXP ?? 0;
  const repeatResult = await useAppStore.getState().completeMission("M01");
  assert.equal(repeatResult.alreadyCompleted, true);
  assert.equal(repeatResult.xpAwarded, 0);
  assert.equal(repeatResult.unlockedAchievements.length, 0);
  assert.equal(useAppStore.getState().profile?.totalXP, xpBeforeRepeat);
  assert.equal(useAppStore.getState().achievements.length, ACHIEVEMENTS.length);
});

// ============================================================================
// 5. Challenge Submission, Zero Negative XP, Duplicate Solve Prevention & Retry
// ============================================================================

test("Phase 4: optional quiz attempts enforce zero negative XP, prevent duplicate XP, and clear weak concepts on retry", async () => {
  await useAppStore.getState().resetAllProgress();
  await useAppStore.getState().openMission("M01");

  const m01Challenges = getChallengesForMission("M01");
  const q1: ChallengeDefinition = m01Challenges[0]; // multiple_choice, correctAnswer = 0

  const xpStart = useAppStore.getState().profile?.totalXP ?? 0;
  assert.equal(xpStart, 0);

  // Wrong answer -> 0 XP (never negative), added to weak concepts
  const wrongRes = await useAppStore.getState().submitChallengeAttempt({
    missionId: "M01",
    challengeId: q1.challengeId,
    answer: 3,
    hintsUsed: 1,
  });
  assert.ok(wrongRes);
  assert.equal(wrongRes.evaluation.isCorrect, false);
  assert.equal(wrongRes.xpNewlyAwarded, 0);
  assert.equal(useAppStore.getState().profile?.totalXP, 0);
  assert.equal(extractWeakConcepts(useAppStore.getState().challengeAttempts).length, 1);

  // Retry correctly -> awards q1.maxScore once, removes from weak concepts
  const rightRes = await useAppStore.getState().submitChallengeAttempt({
    missionId: "M01",
    challengeId: q1.challengeId,
    answer: q1.correctAnswer,
    hintsUsed: 0,
  });
  assert.ok(rightRes);
  assert.equal(rightRes.evaluation.isCorrect, true);
  assert.equal(rightRes.xpNewlyAwarded, q1.maxScore);
  assert.equal(useAppStore.getState().profile?.totalXP, q1.maxScore);
  assert.equal(extractWeakConcepts(useAppStore.getState().challengeAttempts).length, 0);

  // Re-solving same challenge again -> 0 duplicate XP!
  const duplicateSolveRes = await useAppStore.getState().submitChallengeAttempt({
    missionId: "M01",
    challengeId: q1.challengeId,
    answer: q1.correctAnswer,
  });
  assert.ok(duplicateSolveRes);
  assert.equal(duplicateSolveRes.evaluation.isCorrect, true);
  assert.equal(duplicateSolveRes.xpNewlyAwarded, 0, "Retaking solved challenge must award 0 extra XP");
  assert.equal(useAppStore.getState().profile?.totalXP, q1.maxScore);

  // Mission progress mastery updated to 20% (1/5), assessmentStatus = "attempted", exploration status NOT forced to completed
  const m01Prog = useAppStore.getState().missions.find((m) => m.missionId === "M01");
  assert.ok(m01Prog);
  assert.equal(m01Prog.mastery, 20);
  assert.equal(m01Prog.assessmentStatus, "attempted");
  assert.notEqual(m01Prog.status, "completed");
});

// ============================================================================
// 6. Saved Experiments Persistence, Reload & Baseline Isolation
// ============================================================================

test("Phase 4: saving, resetting, loading, and deleting experiments preserves baseline isolation", async () => {
  await useAppStore.getState().resetAllProgress();
  await useAppStore.getState().openMission("M04");
  useAppStore.getState().setSentence("The cat sat.");
  await useAppStore.getState().runSentenceComputation("The cat sat.");

  // Apply isolated queryScale override
  await useAppStore.getState().updateExperiment({ enabled: true, queryScale: 1.85 });
  const beforeSaveState = useAppStore.getState();
  assert.equal(beforeSaveState.experimentOverrides.enabled, true);
  assert.equal(beforeSaveState.experimentOverrides.queryScale, 1.85);

  const savedOk = await useAppStore
    .getState()
    .saveExperimentSnapshot("Scaled Q Experiment", "Testing 1.85x query scale");
  assert.equal(savedOk, true, "Experiment must save cleanly");
  const savedExp = useAppStore.getState().savedExperiments[0];
  assert.ok(savedExp, "Saved experiment must appear in store");

  // Reset to baseline and navigate away to M01 with a different sentence
  await useAppStore.getState().resetExperimentToBaseline();
  assert.equal(useAppStore.getState().experimentOverrides.enabled, false);
  await useAppStore.getState().openMission("M01");
  await useAppStore.getState().runSentenceComputation(DEFAULT_SENTENCE);

  // Load saved experiment back
  const loaded = await useAppStore.getState().loadSavedExperiment(savedExp.experimentId);
  assert.equal(loaded, true);

  const afterLoad = useAppStore.getState();
  assert.equal(afterLoad.route, "lab");
  assert.equal(afterLoad.currentMissionId, "M04");
  assert.equal(afterLoad.sentence, "The cat sat.");
  assert.equal(afterLoad.experimentOverrides.enabled, true);
  assert.equal(afterLoad.experimentOverrides.queryScale, 1.85);
  assert.ok(afterLoad.baselineForward && afterLoad.activeForward);

  // Baseline and active experimental outputs must remain numerically isolated
  const baseWeights = afterLoad.baselineForward.blockDetails[0].attentionResult.attentionWeights.data;
  const expWeights = afterLoad.activeForward.blockDetails[0].attentionResult.attentionWeights.data;
  let maxDiff = 0;
  for (let i = 0; i < baseWeights.length; i++) {
    maxDiff = Math.max(maxDiff, Math.abs(baseWeights[i] - expWeights[i]));
  }
  assert.ok(
    maxDiff > 1e-4,
    `Loaded experiment should diverge from untouched baseline (maxDiff=${maxDiff})`
  );

  // Delete experiment
  await useAppStore.getState().deleteExperiment(savedExp.experimentId);
  assert.equal(
    useAppStore.getState().savedExperiments.some((e) => e.experimentId === savedExp.experimentId),
    false
  );
});

// ============================================================================
// 7. Session Recovery & Full Progress Reset
// ============================================================================

test("Phase 4: active session recovery restores exact mission, sentence, and seed; reset wipes all state cleanly", async () => {
  await useAppStore.getState().resetAllProgress();
  await useAppStore.getState().openMission("M03");
  await useAppStore.getState().runSentenceComputation("The dog chased the cat.");

  const m03Session = useAppStore
    .getState()
    .activeSessions.find((s) => s.missionId === "M03" && s.status !== "completed");
  assert.ok(m03Session, "Expected an active non-completed session for M03");
  assert.equal(m03Session.inputText, "The dog chased the cat.");

  // Move to M09 with a different sentence
  await useAppStore.getState().openMission("M09");
  await useAppStore.getState().runSentenceComputation(DEFAULT_SENTENCE);
  assert.equal(useAppStore.getState().currentMissionId, "M09");

  // Resume the M03 session
  const resumed = await useAppStore.getState().resumeActiveSession(m03Session.sessionId);
  assert.equal(resumed, true);
  assert.equal(useAppStore.getState().route, "lab");
  assert.equal(useAppStore.getState().currentMissionId, "M03");
  assert.equal(useAppStore.getState().sentence, "The dog chased the cat.");
  assert.equal(useAppStore.getState().tokenizerOutput?.originalText, "The dog chased the cat.");

  // Full reset clears everything cleanly
  await useAppStore.getState().resetAllProgress();
  const resetState = useAppStore.getState();
  assert.equal(resetState.profile?.totalXP, 0);
  assert.equal(resetState.achievements.length, 0);
  assert.equal(resetState.challengeAttempts.length, 0);
  assert.equal(resetState.savedExperiments.length, 0);
  assert.equal(resetState.activeSessions.length, 0);
  assert.equal(resetState.experimentOverrides.enabled, false);
  assert.equal(resetState.missions.find((m) => m.missionId === "M01")?.status, "available");
  assert.equal(resetState.missions.find((m) => m.missionId === "M02")?.status, "locked");
});

// ============================================================================
// 8. SSR UI Rendering & Zero-Day-Streak Compliance
// ============================================================================

test("Phase 4: UI components render clean completion/quiz/dashboard markup with zero day-streak mechanics", () => {
  const m01 = getMissionById("M01");
  const m02 = getMissionById("M02");

  const completionHtml = renderToStaticMarkup(
    React.createElement(MissionCompletionPanel, {
      mission: m01,
      nextMission: m02,
      xpAwarded: 100,
      alreadyCompleted: false,
      unlockedMissions: ["M02"],
      unlockedAchievements: ["A01"],
      onContinueNext: () => undefined,
      onStartOptionalQuiz: () => undefined,
      onDismiss: () => undefined,
    })
  );
  assert.ok(completionHtml.includes("Continue exploring"));
  assert.ok(completionHtml.includes("Check your understanding"));
  assert.ok(completionHtml.includes("Take optional quiz"));
  assert.ok(completionHtml.includes("+100 XP earned"));

  const quizHtml = renderToStaticMarkup(
    React.createElement(OptionalKnowledgeCheckView, {
      missionId: "M01",
      challenges: getChallengesForMission("M01"),
      attempts: [],
      onSubmitAnswer: async () => null,
      onClose: () => undefined,
      onContinueNextMission: () => undefined,
    })
  );
  assert.ok(quizHtml.includes("Optional Knowledge Check"));
  assert.ok(quizHtml.includes("Skip / Return to"));

  const dashboardHtml = renderToStaticMarkup(React.createElement(ProgressScreen));
  assert.ok(dashboardHtml.includes("Learning Dashboard"));
  assert.ok(dashboardHtml.includes("Optional Quiz Mastery"));
  assert.ok(dashboardHtml.includes("Weak Concepts"));

  const labHtml = renderToStaticMarkup(React.createElement(LaboratoryScreen));
  assert.ok(labHtml.includes("Quiz (Optional)"));
  assert.ok(labHtml.includes("Complete M01"));

  const hubHtml = renderToStaticMarkup(React.createElement(MissionHubScreen));
  assert.ok(hubHtml.includes("AI Laboratory Mission Hub"));

  // Product exclusion check: strictly zero day-streak / daily-login pressure copy
  const combined = (completionHtml + quizHtml + dashboardHtml + labHtml + hubHtml).toLowerCase();
  assert.equal(combined.includes("day streak"), false, "Day streak terminology must not appear");
  assert.equal(combined.includes("daily streak"), false, "Daily streak terminology must not appear");
  assert.equal(combined.includes("streak freeze"), false, "Streak freeze terminology must not appear");
});
