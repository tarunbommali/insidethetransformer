import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppHeader, AppHeaderView } from "../components/layout/AppHeader";
import { OptionalKnowledgeCheckView } from "../components/learning/OptionalKnowledgeCheck";
import { ACHIEVEMENTS } from "../modules/learning/data/achievements";
import { getChallengesForMission } from "../modules/learning/data/challenges";
import { DEFAULT_SENTENCE, MISSIONS } from "../modules/learning/data/missions";
import {
  buildM06HeadMatchPuzzle,
  buildScrambledTokenIndices,
  compareTemperatureEntropies,
  computeClosestDistinctPairM02,
  findTraceOperations,
  getM05MaskLeakCell,
  INTERACTIVE_LAB_CHALLENGES,
  validateInteractiveLabChallenge,
} from "../modules/learning/engine/interactiveChallengeEngine";
import {
  buildRewardIdempotencyKey,
  computeLearnerLevel,
  extractAwardedRewardKeys,
  formatAssessmentStatusLabel,
  resolveDashboardAssessmentState,
} from "../modules/learning/engine/learningEngine";
import {
  AttentionExperimentOverrides,
  ChallengeAttempt,
  DEFAULT_ATTENTION_EXPERIMENT,
  DEFAULT_TRANSFORMER_CONFIG,
  MissionId,
  MissionProgress,
} from "../modules/shared/types";
import { useAppStore } from "../modules/state/appStore";
import { databaseService, DB_NAME, DB_VERSION, STORES } from "../modules/storage/database";
import { loadPreferences, savePreferences } from "../modules/storage/preferences";
import { DetailedForwardPassOutput, MiniatureTransformerEngine } from "../modules/transformer/engine";
import { DetailedTokenizerOutput, tokenizeText } from "../modules/transformer/tokenizer/bpeTokenizer";
import { resolveChamberVisualState } from "../modules/visualization/world/MissionHub3D";
import { ProgressScreen, ProgressScreenView } from "../screens/ProgressScreen";

// Lightweight Node window.localStorage polyfill with clean teardown
function installMockLocalStorage() {
  const backing = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return backing.size;
    },
    clear() {
      backing.clear();
    },
    getItem(key: string) {
      return backing.has(key) ? backing.get(key)! : null;
    },
    key(index: number) {
      return Array.from(backing.keys())[index] ?? null;
    },
    removeItem(key: string) {
      backing.delete(key);
    },
    setItem(key: string, value: string) {
      backing.set(key, String(value));
    },
  };
  const hadWindow = "window" in globalThis;
  const prevWindow = (globalThis as Record<string, unknown>).window;
  Object.defineProperty(globalThis, "localStorage", {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, "window", {
    value: { localStorage: mockStorage },
    configurable: true,
    writable: true,
  });
  return () => {
    if (hadWindow) {
      Object.defineProperty(globalThis, "window", {
        value: prevWindow,
        configurable: true,
        writable: true,
      });
    } else {
      delete (globalThis as Record<string, unknown>).window;
    }
  };
}

async function deleteDatabaseAsync(name: string): Promise<void> {
  databaseService.close(true);
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(name);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    req.onblocked = () => resolve();
  });
}

async function createLiveTransformerContext(): Promise<{
  engine: MiniatureTransformerEngine;
  tokenizerOutput: DetailedTokenizerOutput;
  baselineForward: DetailedForwardPassOutput;
}> {
  const engine = new MiniatureTransformerEngine();
  const initRes = await engine.initialize(DEFAULT_TRANSFORMER_CONFIG);
  assert.equal(initRes.success, true);

  const tokRes = tokenizeText(DEFAULT_SENTENCE, DEFAULT_TRANSFORMER_CONFIG.maximumSequenceLength);
  assert.equal(tokRes.success, true);
  if (!tokRes.success) throw new Error("Tokenization failed");

  const fwdRes = await engine.forward(tokRes.data.tokenIds, true);
  assert.equal(fwdRes.success, true);
  if (!fwdRes.success) throw new Error("Forward pass failed");

  return { engine, tokenizerOutput: tokRes.data, baselineForward: fwdRes.data };
}

// ============================================================================
// 1. All 10 Trace-Backed Lab Challenge Validators (Pass & Fail, Zero Hardcoded Indices)
// ============================================================================

test("Phase 4 Validators: all 10 lab challenges validate real OperationTrace entries with pass & fail cases", async () => {
  const { engine, tokenizerOutput, baselineForward } = await createLiveTransformerContext();

  // Verify trace lookup never relies on hardcoded array indices by reversing a copy of the 43-op trace
  const reversedTrace = [...baselineForward.trace].reverse();
  const block0Softmax = findTraceOperations(reversedTrace, {
    operationType: "SOFTMAX",
    blockIndex: 0,
  });
  const block1Softmax = findTraceOperations(reversedTrace, {
    operationType: "SOFTMAX",
    blockIndex: 1,
  });
  assert.equal(block0Softmax.length, 1);
  assert.equal(block1Softmax.length, 1);
  assert.notEqual(block0Softmax[0].operationId, block1Softmax[0].operationId);

  // Verify static registry metadata integrity (LAB_M01..LAB_M10, +100 XP each, pure validators)
  for (const m of MISSIONS) {
    const def = INTERACTIVE_LAB_CHALLENGES[m.missionId];
    assert.equal(def.challengeId, `LAB_${m.missionId}`);
    assert.equal(def.xpReward, 100);
    assert.ok(def.instructions.length >= 2);
    assert.ok(def.hints.length >= 2);
    assert.ok(def.requiredTraceOperations.length >= 1);
    assert.equal(typeof def.validate, "function");
  }

  // M01 — Pass & Fail
  const scrambled = buildScrambledTokenIndices(tokenizerOutput.tokenCount);
  const canonical = tokenizerOutput.tokens.map((_, i) => i);
  const m01Fail = validateInteractiveLabChallenge("M01", {
    tokenizerOutput,
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    learnerInput: { m01Order: scrambled },
  });
  assert.equal(m01Fail.traceVerified, true);
  assert.equal(m01Fail.passed, false);

  const m01Pass = validateInteractiveLabChallenge("M01", {
    tokenizerOutput,
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    learnerInput: { m01Order: canonical },
  });
  assert.equal(m01Pass.passed, true);
  assert.ok(m01Pass.matchedOperationTypes.includes("TOKENIZE"));

  // M02 — Pass & Fail
  const bestM02 = computeClosestDistinctPairM02(baselineForward);
  const m02Fail = validateInteractiveLabChallenge("M02", {
    tokenizerOutput,
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    learnerInput: { m02Pair: [0, 0] },
  });
  assert.equal(m02Fail.passed, false);

  const m02Pass = validateInteractiveLabChallenge("M02", {
    tokenizerOutput,
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    learnerInput: { m02Pair: bestM02.pair },
  });
  assert.equal(m02Pass.passed, true);
  assert.ok(m02Pass.matchedOperationTypes.includes("TOKEN_EMBEDDING_LOOKUP"));

  // M03 — Pass & Fail
  const m03Fail = validateInteractiveLabChallenge("M03", {
    tokenizerOutput,
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    learnerInput: { m03Swapped: false },
  });
  assert.equal(m03Fail.passed, false);

  const m03Pass = validateInteractiveLabChallenge("M03", {
    tokenizerOutput,
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    learnerInput: { m03Swapped: true },
  });
  assert.equal(m03Pass.passed, true);
  assert.ok(m03Pass.matchedOperationTypes.includes("POSITION_EMBEDDING_LOOKUP"));

  // M04 — Fail on baseline, Pass on isolated experiment >= 60%
  const m04Fail = validateInteractiveLabChallenge("M04", {
    tokenizerOutput,
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    selectedTokenIndex: 1,
    blockIndex: 0,
    headIndex: 0,
  });
  assert.equal(m04Fail.passed, false);

  const m04Overrides: AttentionExperimentOverrides = {
    enabled: true,
    blockIndex: 0,
    queryScale: 0.25,
    keyScale: 3.0,
    valueScale: 1.0,
    queryBiasShift: 1.5,
    ablatedHead: null,
  };
  assert.equal(engine.applyAttentionExperiment(m04Overrides).success, true);
  const m04ExpFwd = await engine.forward(tokenizerOutput.tokenIds, true);
  assert.equal(m04ExpFwd.success, true);
  if (m04ExpFwd.success) {
    const m04Pass = validateInteractiveLabChallenge("M04", {
      tokenizerOutput,
      baselineForward,
      activeForward: m04ExpFwd.data,
      experimentOverrides: m04Overrides,
      selectedTokenIndex: 1,
      blockIndex: 0,
      headIndex: 0,
    });
    assert.equal(m04Pass.passed, true);
    assert.ok(m04Pass.matchedOperationTypes.includes("SOFTMAX"));
  }
  await engine.resetExperiment();

  // M05 — Pass & Fail
  const leak = getM05MaskLeakCell(tokenizerOutput.tokenCount);
  const m05Fail = validateInteractiveLabChallenge("M05", {
    tokenizerOutput,
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    learnerInput: { m05RepairedCell: { row: 0, col: 0 } },
  });
  assert.equal(m05Fail.passed, false);

  const m05Pass = validateInteractiveLabChallenge("M05", {
    tokenizerOutput,
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    learnerInput: { m05RepairedCell: leak },
  });
  assert.equal(m05Pass.passed, true);
  assert.ok(m05Pass.matchedOperationTypes.includes("CAUSAL_MASK"));

  // M06 — Fail on wrong head, Pass on correct head AND Pass via real Head Ablation L2 delta
  const m06Puzzle = buildM06HeadMatchPuzzle(baselineForward, 0, 1);
  const wrongHead: 0 | 1 = m06Puzzle.correctHeadIndex === 0 ? 1 : 0;
  const m06Fail = validateInteractiveLabChallenge("M06", {
    tokenizerOutput,
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    blockIndex: 0,
    selectedTokenIndex: 1,
    learnerInput: { m06SelectedHead: wrongHead },
  });
  assert.equal(m06Fail.passed, false);

  const m06MatchPass = validateInteractiveLabChallenge("M06", {
    tokenizerOutput,
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    blockIndex: 0,
    selectedTokenIndex: 1,
    learnerInput: { m06SelectedHead: m06Puzzle.correctHeadIndex },
  });
  assert.equal(m06MatchPass.passed, true);

  const m06AblateOverrides: AttentionExperimentOverrides = {
    ...DEFAULT_ATTENTION_EXPERIMENT,
    enabled: true,
    blockIndex: 0,
    ablatedHead: 0,
  };
  assert.equal(engine.applyAttentionExperiment(m06AblateOverrides).success, true);
  const m06AblateFwd = await engine.forward(tokenizerOutput.tokenIds, true);
  assert.equal(m06AblateFwd.success, true);
  if (m06AblateFwd.success) {
    const m06AblatePass = validateInteractiveLabChallenge("M06", {
      tokenizerOutput,
      baselineForward,
      activeForward: m06AblateFwd.data,
      experimentOverrides: m06AblateOverrides,
      blockIndex: 0,
      selectedTokenIndex: 1,
    });
    assert.equal(m06AblatePass.passed, true);
    assert.ok(m06AblatePass.feedback.includes("L2 Δ"));
  }
  await engine.resetExperiment();

  // M07 — Pass & Fail (verifying exact Pre-LN residual equations across Block 0 & Block 1)
  const m07Fail = validateInteractiveLabChallenge("M07", {
    tokenizerOutput,
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    learnerInput: { m07Skip1: "LN1", m07Skip2: "LN2" },
  });
  assert.equal(m07Fail.passed, false);

  const m07Pass = validateInteractiveLabChallenge("M07", {
    tokenizerOutput,
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    learnerInput: { m07Skip1: "X", m07Skip2: "X1" },
  });
  assert.equal(m07Pass.passed, true);
  assert.ok(m07Pass.matchedOperationTypes.includes("RESIDUAL_ADDITION"));

  // M08 — Pass & Fail (smooth GELU wording, never "inactive")
  const m08Fail = validateInteractiveLabChallenge("M08", {
    tokenizerOutput,
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    learnerInput: { m08SelectedFix: "8x32" },
  });
  assert.equal(m08Fail.passed, false);

  const m08Pass = validateInteractiveLabChallenge("M08", {
    tokenizerOutput,
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    learnerInput: { m08SelectedFix: "32x8" },
  });
  assert.equal(m08Pass.passed, true);
  assert.equal(m08Pass.feedback.toLowerCase().includes("inactive"), false);
  assert.ok(m08Pass.matchedOperationTypes.includes("GELU"));

  // M09 — Pass & Fail + monotonic Shannon entropy across temperatures T=0.5 < T=1.0 < T=1.5
  const entropies = compareTemperatureEntropies(baselineForward.logits, [0.5, 1.0, 1.5]);
  assert.ok(entropies[2].entropyBits > entropies[1].entropyBits);
  assert.ok(entropies[1].entropyBits > entropies[0].entropyBits);

  const m09Fail = validateInteractiveLabChallenge("M09", {
    tokenizerOutput,
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    learnerInput: { m09Pick: "A" },
  });
  assert.equal(m09Fail.passed, false);

  const m09Pass = validateInteractiveLabChallenge("M09", {
    tokenizerOutput,
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    learnerInput: { m09Pick: "B" },
  });
  assert.equal(m09Pass.passed, true);
  assert.ok(m09Pass.matchedOperationTypes.includes("VOCABULARY_PROJECTION"));

  // M10 — Fail on wrong ID, Pass on greedy argmax AND Pass on real deterministic generation loop
  const wrongTokenId = baselineForward.predictedTokenId === 0 ? 1 : 0;
  const m10Fail = validateInteractiveLabChallenge("M10", {
    tokenizerOutput,
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    learnerInput: { m10PickId: wrongTokenId },
  });
  assert.equal(m10Fail.passed, false);

  const m10Pass = validateInteractiveLabChallenge("M10", {
    tokenizerOutput,
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    learnerInput: { m10PickId: baselineForward.predictedTokenId },
  });
  assert.equal(m10Pass.passed, true);

  const genRes = await engine.generate({
    inputTokenIds: tokenizerOutput.tokenIds,
    maxNewTokens: 3,
    strategy: "greedy",
    temperature: 1.0,
    seed: 42,
  });
  assert.equal(genRes.success, true);
  if (genRes.success) {
    const m10GenPass = validateInteractiveLabChallenge("M10", {
      tokenizerOutput,
      baselineForward,
      activeForward: baselineForward,
      experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
      generationOutput: genRes.data,
    });
    assert.equal(m10GenPass.passed, true);
  }
});

// ============================================================================
// 2. Deterministic XP Curve, Standardized Rewards & Mastery Rubric Labels
// ============================================================================

test("Phase 4 Curve & Rubric: level = floor(sqrt(totalXP / 100)) + 1, +75 XP achievements, and 3-state labels", () => {
  const cases: [number, number][] = [
    [-50, 1],
    [0, 1],
    [99, 1],
    [100, 2],
    [399, 2],
    [400, 3],
    [899, 3],
    [900, 4],
    [1600, 5],
    [2500, 6],
    [3600, 7],
  ];
  for (const [xp, expectedLevel] of cases) {
    const info = computeLearnerLevel(xp);
    assert.equal(info.level, expectedLevel, `Expected XP ${xp} -> Level ${expectedLevel}`);
    assert.equal(info.minXP, (expectedLevel - 1) ** 2 * 100);
    assert.equal(info.nextLevelXP, expectedLevel ** 2 * 100);
  }

  assert.equal(ACHIEVEMENTS.length, 9);
  for (const ach of ACHIEVEMENTS) {
    assert.equal(ach.xpAwarded, 75, `Achievement ${ach.achievementId} must award +75 XP`);
  }

  assert.equal(formatAssessmentStatusLabel(undefined), "Not Assessed");
  assert.equal(formatAssessmentStatusLabel("not_attempted"), "Not Assessed");
  assert.equal(formatAssessmentStatusLabel("attempted"), "Practiced");
  assert.equal(formatAssessmentStatusLabel("mastered"), "Mastered");
});

// ============================================================================
// 3. Real IndexedDB v1 -> v2 Migration (Preserving Existing v1 Learner Data)
// ============================================================================

test("Phase 4 IndexedDB Migration: upgrading inside_transformer_db from v1 to v2 preserves all pre-existing learner records", async () => {
  const restoreWindow = installMockLocalStorage();
  try {
    await deleteDatabaseAsync(DB_NAME);

  // Seed a genuine v1 database manually with pre-existing learner records
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore(STORES.LEARNER_PROFILE, { keyPath: "learnerId" });
      const mp = db.createObjectStore(STORES.MISSION_PROGRESS, { keyPath: "missionId" });
      mp.createIndex("status", "status", { unique: false });
      const ca = db.createObjectStore(STORES.CHALLENGE_ATTEMPTS, { keyPath: "attemptId" });
      ca.createIndex("missionId", "missionId", { unique: false });
      ca.createIndex("challengeId", "challengeId", { unique: false });
      const ach = db.createObjectStore(STORES.ACHIEVEMENTS, { keyPath: "achievementId" });
      ach.createIndex("unlockedAt", "unlockedAt", { unique: false });
      const sess = db.createObjectStore(STORES.ACTIVE_SESSIONS, { keyPath: "sessionId" });
      sess.createIndex("missionId", "missionId", { unique: false });
      const exp = db.createObjectStore(STORES.SAVED_EXPERIMENTS, { keyPath: "experimentId" });
      exp.createIndex("missionId", "missionId", { unique: false });
    };
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction(Object.values(STORES), "readwrite");
      tx.objectStore(STORES.LEARNER_PROFILE).put({
        learnerId: "v1_learner_preserved",
        learningLevel: "investigator",
        totalXP: 425,
        onboardingCompleted: true,
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-01T10:05:00.000Z",
      });
      tx.objectStore(STORES.MISSION_PROGRESS).put({
        missionId: "M01",
        status: "completed",
        mastery: 25,
        xpEarned: 125,
        completedChallenges: 1,
        totalChallenges: 4,
        currentLearningLevel: "investigator",
        assessmentStatus: "attempted",
        completedAt: "2026-12-01T10:04:00.000Z",
        updatedAt: "2026-12-01T10:04:00.000Z",
      });
      // v1 attempt record intentionally omits `attemptKind`
      tx.objectStore(STORES.CHALLENGE_ATTEMPTS).put({
        attemptId: "v1_att_1",
        missionId: "M01",
        challengeId: "M01_Q1",
        answer: 0,
        isCorrect: true,
        score: 25,
        hintsUsed: 0,
        timeTakenMs: 1200,
        attemptedAt: "2026-12-01T10:03:00.000Z",
      });
      tx.objectStore(STORES.ACHIEVEMENTS).put({
        achievementId: "A01",
        unlockedAt: "2026-12-01T10:04:00.000Z",
        status: "unlocked",
        xpAwarded: 75,
      });
      tx.objectStore(STORES.SAVED_EXPERIMENTS).put({
        experimentId: "v1_exp_1",
        missionId: "M04",
        experimentName: "Legacy V1 Experiment",
        experimentType: "attention",
        modelConfig: { ...DEFAULT_TRANSFORMER_CONFIG },
        inputData: { sentence: DEFAULT_SENTENCE },
        createdAt: "2026-12-01T10:04:30.000Z",
        updatedAt: "2026-12-01T10:04:30.000Z",
      });
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    };
    req.onerror = () => reject(req.error);
  });

  // Open via databaseService -> triggers real v1 -> v2 upgrade!
  const initRes = await databaseService.initialize();
  assert.equal(initRes.success, true);
  assert.equal(databaseService.isPersistent(), true);
  const rawDb = databaseService.getRawDB();
  assert.ok(rawDb);
  assert.equal(rawDb.version, DB_VERSION);
  assert.equal(rawDb.objectStoreNames.length, 6, "Must reuse exact 6 stores with zero duplicates");

  // Confirm attemptKind index was created and v1 record backfilled non-destructively
  const tx = rawDb.transaction(STORES.CHALLENGE_ATTEMPTS, "readonly");
  const attemptStore = tx.objectStore(STORES.CHALLENGE_ATTEMPTS);
  assert.equal(attemptStore.indexNames.contains("attemptKind"), true);

  // Hydrate store from migrated IndexedDB and verify every single v1 record survived intact
  await useAppStore.getState().bootstrap(true);
  const st = useAppStore.getState();
  assert.equal(st.storagePersistent, true);
  assert.equal(st.profile?.learnerId, "v1_learner_preserved");
  assert.equal(st.profile?.totalXP, 425);
  assert.equal(st.missions.find((m) => m.missionId === "M01")?.status, "completed");
  assert.equal(st.achievements.some((a) => a.achievementId === "A01"), true);
  assert.equal(st.savedExperiments.some((e) => e.experimentId === "v1_exp_1"), true);
  const migratedAttempt = st.challengeAttempts.find((a) => a.attemptId === "v1_att_1");
  assert.ok(migratedAttempt);
  assert.equal(migratedAttempt.attemptKind, "quiz");
  } finally {
    restoreWindow();
  }
});

// ============================================================================
// 4. Real IndexedDB Full CRUD, Reload Hydration & Reset (Restoring Seed 42 & Preserving Preferences)
// ============================================================================

test("Phase 4 IndexedDB Persistence: full CRUD across all 6 stores survives simulated reload and resets cleanly", async () => {
  const restoreWindow = installMockLocalStorage();
  try {
    await deleteDatabaseAsync(DB_NAME);

  // Save custom user UI preferences in localStorage
  savePreferences({
    theme: "light",
    animationSpeed: 1.5,
    reducedMotion: true,
    soundEnabled: false,
    showTechnicalInspector: false,
    prefer2DHub: true,
    lastLearningLevel: "architect",
  });

  await useAppStore.getState().bootstrap(true);
  assert.equal(useAppStore.getState().storagePersistent, true);

  // 1. Open M01, complete M01 (+100 mission +75 achievement A01 = 175 XP), solve quiz Q1 (+20 XP = 195 XP)
  await useAppStore.getState().openMission("M01");
  await useAppStore.getState().runSentenceComputation("The dog ran.");
  await useAppStore.getState().completeMission("M01");
  const m01Quiz = getChallengesForMission("M01")[0];
  await useAppStore.getState().submitChallengeAttempt({
    missionId: "M01",
    challengeId: m01Quiz.challengeId,
    answer: m01Quiz.correctAnswer,
  });

  // 2. Complete Interactive Lab Challenge LAB_M04 (+100 XP = 295 XP) — persisted to challenge_attempts!
  const labFirst = await useAppStore.getState().completeInteractiveChallenge("M04", 100);
  assert.equal(labFirst.newlyCompleted, true);
  assert.equal(labFirst.xpAwarded, 100);
  // Duplicate completion must award 0 XP
  const labDup = await useAppStore.getState().completeInteractiveChallenge("M04", 100);
  assert.equal(labDup.newlyCompleted, false);
  assert.equal(labDup.xpAwarded, 0);

  // 3. Open M02 active session and save an experiment snapshot with non-default seed 99
  await useAppStore.getState().openMission("M02");
  useAppStore.setState({
    modelConfig: { ...DEFAULT_TRANSFORMER_CONFIG, seed: 99 },
  });
  await useAppStore.getState().runSentenceComputation("The cat slept.");
  const savedExpOk = await useAppStore
    .getState()
    .saveExperimentSnapshot("IndexedDB Reload Snapshot", "Persisted in fake-indexeddb");
  assert.equal(savedExpOk, true);

  const expectedXP = useAppStore.getState().profile?.totalXP ?? 0;
  assert.equal(expectedXP, 295);

  // Verify idempotency keys across all 4 reward streams before reload
  const preReloadKeys = extractAwardedRewardKeys({
    missions: useAppStore.getState().missions,
    challengeAttempts: useAppStore.getState().challengeAttempts,
    achievements: useAppStore.getState().achievements,
  });
  assert.equal(preReloadKeys.has(buildRewardIdempotencyKey("mission", "M01")), true);
  assert.equal(preReloadKeys.has(buildRewardIdempotencyKey("achievement", "A01")), true);
  assert.equal(preReloadKeys.has(buildRewardIdempotencyKey("quiz", "M01_Q1")), true);
  assert.equal(preReloadKeys.has(buildRewardIdempotencyKey("lab", "LAB_M04")), true);

  // 4. Simulate full browser reload: close IDB + wipe memoryFallback + clear Zustand state
  databaseService.close(true);
  useAppStore.setState({
    initialized: false,
    profile: null,
    missions: [],
    achievements: [],
    challengeAttempts: [],
    completedInteractiveChallenges: [],
    activeSessions: [],
    savedExperiments: [],
  });

  // Re-bootstrap exclusively from real IndexedDB!
  await useAppStore.getState().bootstrap(true);
  const reloaded = useAppStore.getState();
  assert.equal(reloaded.storagePersistent, true);
  assert.equal(reloaded.profile?.totalXP, 295);

  // Post-reload duplicate triggers across all 4 reward types must award strictly 0 XP!
  const dupMission = await useAppStore.getState().completeMission("M01");
  assert.equal(dupMission.xpAwarded, 0);
  assert.equal(dupMission.unlockedAchievements.length, 0);
  const dupQuiz = await useAppStore.getState().submitChallengeAttempt({
    missionId: "M01",
    challengeId: m01Quiz.challengeId,
    answer: m01Quiz.correctAnswer,
  });
  assert.equal(dupQuiz?.xpNewlyAwarded, 0);
  const dupLab = await useAppStore.getState().completeInteractiveChallenge("M04", 100);
  assert.equal(dupLab.xpAwarded, 0);
  assert.equal(useAppStore.getState().profile?.totalXP, 295);
  assert.equal(reloaded.missions.find((m) => m.missionId === "M01")?.status, "completed");
  assert.equal(reloaded.missions.find((m) => m.missionId === "M02")?.status, "in_progress");
  assert.equal(reloaded.achievements.some((a) => a.achievementId === "A01"), true);
  assert.ok(reloaded.achievements.find((a) => a.achievementId === "A01")?.unlockedAt);
  assert.ok(reloaded.completedInteractiveChallenges.includes("M04"));
  assert.equal(
    reloaded.challengeAttempts.some((a) => a.challengeId === "LAB_M04" && a.attemptKind === "lab"),
    true
  );
  assert.equal(
    reloaded.savedExperiments.some((e) => e.experimentName === "IndexedDB Reload Snapshot"),
    true
  );
  assert.equal(
    reloaded.activeSessions.some((s) => s.missionId === "M02" && s.inputText === "The cat slept."),
    true
  );

  // 5. Reset Progress clears all learning stores, restores M01 available & Seed 42, AND preserves localStorage preferences
  await useAppStore.getState().resetAllProgress();
  const afterReset = useAppStore.getState();
  assert.equal(afterReset.profile?.totalXP, 0);
  assert.equal(afterReset.achievements.length, 0);
  assert.equal(afterReset.challengeAttempts.length, 0);
  assert.equal(afterReset.completedInteractiveChallenges.length, 0);
  assert.equal(afterReset.savedExperiments.length, 0);
  assert.equal(afterReset.activeSessions.length, 0);
  assert.equal(afterReset.missions.find((m) => m.missionId === "M01")?.status, "available");
  assert.equal(afterReset.missions.find((m) => m.missionId === "M02")?.status, "locked");
  assert.equal(afterReset.modelConfig.seed, 42, "Reset must restore default Seed 42");

  // Confirm UI preferences in localStorage survived reset untouched!
  const prefsAfterReset = loadPreferences();
  assert.equal(prefsAfterReset.theme, "light");
  assert.equal(prefsAfterReset.soundEnabled, false);
  assert.equal(prefsAfterReset.animationSpeed, 1.5);
  assert.equal(prefsAfterReset.reducedMotion, true);

  // Confirm reset cleared all idempotency keys so fresh earning works cleanly after reset
  const reEarned = await useAppStore.getState().completeMission("M01");
  assert.equal(reEarned.alreadyCompleted, false);
  assert.equal(reEarned.xpAwarded, 175);
  assert.deepEqual(reEarned.unlockedAchievements, ["A01"]);
  } finally {
    restoreWindow();
  }
});

// ============================================================================
// 5. UI/UX Integration: Top HUD, 5-State 3D Hub Classifier, Quiz Answer Review & Dashboard
// ============================================================================

test("Phase 4 UI Integration: Top HUD, 5-state 3D Mission Hub, previous-answer review & Learning Dashboard", () => {
  const mkProgress = (
    status: MissionProgress["status"],
    assessmentStatus: MissionProgress["assessmentStatus"]
  ): MissionProgress => ({
    missionId: "M04",
    status,
    mastery: assessmentStatus === "mastered" ? 100 : 0,
    xpEarned: 0,
    completedChallenges: assessmentStatus === "mastered" ? 5 : 0,
    totalChallenges: 5,
    currentLearningLevel: "explorer",
    assessmentStatus,
    updatedAt: "2026-12-11T00:00:00.000Z",
  });

  // 5 distinct visual chamber states on the 3D Mission Hub
  assert.equal(resolveChamberVisualState(mkProgress("locked", "not_attempted")), "locked");
  assert.equal(resolveChamberVisualState(mkProgress("available", "not_attempted")), "available");
  assert.equal(resolveChamberVisualState(mkProgress("in_progress", "not_attempted")), "in_progress");
  assert.equal(resolveChamberVisualState(mkProgress("completed", "not_attempted")), "completed");
  assert.equal(resolveChamberVisualState(mkProgress("completed", "mastered")), "mastered");

  // Top HUD renders Level, XP, Mission completion, and Achievements without streaks
  const hudHtml = renderToStaticMarkup(
    React.createElement(AppHeaderView, {
      route: "hub",
      totalXP: 450,
      completedCount: 4,
      achievementsCount: 3,
      onNavigate: () => undefined,
      onPrimaryAction: () => undefined,
    })
  );
  assert.ok(hudHtml.includes("Lv.3"), "450 XP must display Lv.3 in Top HUD");
  assert.ok(hudHtml.includes("450 XP"));
  assert.ok(hudHtml.includes("4/10"));
  assert.ok(hudHtml.includes("3/9"));
  assert.equal(/day streak|daily login/i.test(hudHtml), false);

  // Connected AppHeader also renders safely in SSR
  const connectedHeaderHtml = renderToStaticMarkup(React.createElement(AppHeader));
  assert.ok(connectedHeaderHtml.includes("Inside the Transformer"));

  // Optional Knowledge Check renders Previous Answers review block when prior attempts exist
  const m01Challenges = getChallengesForMission("M01");
  const priorAttempts: ChallengeAttempt[] = [
    {
      attemptId: "prev_1",
      missionId: "M01",
      challengeId: m01Challenges[0].challengeId,
      attemptKind: "quiz",
      answer: 2,
      isCorrect: false,
      score: 0,
      hintsUsed: 1,
      timeTakenMs: 500,
      attemptedAt: "2026-12-11T00:01:00.000Z",
    },
    {
      attemptId: "prev_2",
      missionId: "M01",
      challengeId: m01Challenges[0].challengeId,
      attemptKind: "quiz",
      answer: m01Challenges[0].correctAnswer,
      isCorrect: true,
      score: 20,
      hintsUsed: 0,
      timeTakenMs: 800,
      attemptedAt: "2026-12-11T00:02:00.000Z",
    },
  ];
  const quizHtml = renderToStaticMarkup(
    React.createElement(OptionalKnowledgeCheckView, {
      missionId: "M01",
      challenges: m01Challenges,
      attempts: priorAttempts,
      onSubmitAnswer: async () => null,
      onClose: () => undefined,
      onContinueNextMission: () => undefined,
    })
  );
  assert.ok(quizHtml.includes("Previous Answers (2)"));
  assert.ok(quizHtml.includes("Correct"));

  // Learning Dashboard displays Lab Challenge column, Optional Knowledge Checks & Exploration Achievements
  const dashHtml = renderToStaticMarkup(React.createElement(ProgressScreen));
  assert.ok(dashHtml.includes("Lab Challenge"));
  assert.ok(dashHtml.includes("Optional Knowledge Checks"));
  assert.ok(dashHtml.includes("Best / Latest"));
  assert.ok(dashHtml.includes("Exploration Achievements"));
  assert.equal(/day streak|daily login/i.test(dashHtml), false);
});

// ============================================================================
// 6. Phase 4 Final Quality Review: Exploration Achievements & 4 Dashboard States
// ============================================================================

test("Phase 4 Audit: Exploration Achievements never claim technical mastery & Dashboard exposes 4 honest assessment states", () => {
  // 1. Audit all 9 Exploration Achievements
  assert.equal(ACHIEVEMENTS.length, 9);
  for (const ach of ACHIEVEMENTS) {
    assert.equal(ach.category, "exploration");
    assert.ok(ach.unlockCondition.length > 10, `Missing unlockCondition on ${ach.achievementId}`);
    assert.equal(ach.xpAwarded, 75);
    assert.equal(
      /\bmaster\b/i.test(ach.title),
      false,
      `Exploration achievement ${ach.achievementId} title "${ach.title}" must not claim mastery`
    );
    assert.equal(
      /\bmaster\b/i.test(ach.description),
      false,
      `Exploration achievement ${ach.achievementId} description must not claim mastery`
    );
  }

  // 2. Pure 4-state Dashboard classifier
  const notAssessed = resolveDashboardAssessmentState({
    assessedMissionCount: 0,
    masteredMissionCount: 0,
    totalMissions: 10,
    weakConceptCount: 0,
  });
  assert.equal(notAssessed.state, "Not assessed");
  assert.ok(notAssessed.detail.toLowerCase().includes("neither weak nor mastered"));

  const conceptsToRevisit = resolveDashboardAssessmentState({
    assessedMissionCount: 2,
    masteredMissionCount: 0,
    totalMissions: 10,
    weakConceptCount: 2,
  });
  assert.equal(conceptsToRevisit.state, "Concepts to revisit");

  const assessmentAvailable = resolveDashboardAssessmentState({
    assessedMissionCount: 2,
    masteredMissionCount: 1,
    totalMissions: 10,
    weakConceptCount: 0,
  });
  assert.equal(assessmentAvailable.state, "Assessment available");

  const allMastered = resolveDashboardAssessmentState({
    assessedMissionCount: 10,
    masteredMissionCount: 10,
    totalMissions: 10,
    weakConceptCount: 0,
  });
  assert.equal(allMastered.state, "Mastered");

  // 3. SSR verification of all 4 Dashboard states in ProgressScreenView
  const baseProps = {
    profile: {
      learnerId: "audit_learner",
      learningLevel: "explorer" as const,
      totalXP: 0,
      onboardingCompleted: true,
      createdAt: "2026-12-11T00:00:00.000Z",
      updatedAt: "2026-12-11T00:00:00.000Z",
    },
    missions: MISSIONS.map((m) => ({
      missionId: m.missionId,
      status: "completed" as const,
      mastery: 0,
      xpEarned: m.xpReward,
      completedChallenges: 0,
      totalChallenges: 5,
      currentLearningLevel: "explorer" as const,
      assessmentStatus: "not_attempted" as const,
      updatedAt: "2026-12-11T00:00:00.000Z",
    })),
    achievements: [],
    completedInteractiveChallenges: [] as MissionId[],
    activeSessions: [],
    savedExperiments: [],
    experimentOverrides: DEFAULT_ATTENTION_EXPERIMENT,
    storagePersistent: true,
    onOpenMission: () => undefined,
    onOpenOptionalQuiz: () => undefined,
    onResumeActiveSession: () => undefined,
    onLoadSavedExperiment: async () => true,
    onResetExperimentToBaseline: () => undefined,
    onDeleteExperiment: () => undefined,
  };

  // State A: All 10 rooms completed, 0 quizzes taken -> MUST show "Not assessed"
  const htmlUnassessed = renderToStaticMarkup(
    React.createElement(ProgressScreenView, {
      ...baseProps,
      challengeAttempts: [],
    })
  );
  assert.ok(htmlUnassessed.includes("Not assessed"));
  assert.ok(htmlUnassessed.includes("Unassessed concepts are neither weak nor mastered"));

  // State B: Attempted 1 wrong answer -> MUST show "Concepts to revisit (1)"
  const htmlRevisit = renderToStaticMarkup(
    React.createElement(ProgressScreenView, {
      ...baseProps,
      challengeAttempts: [
        {
          attemptId: "a_wrong",
          missionId: "M01",
          challengeId: "M01_Q1",
          attemptKind: "quiz",
          answer: 2,
          isCorrect: false,
          score: 0,
          hintsUsed: 0,
          timeTakenMs: 300,
          attemptedAt: "2026-12-11T00:01:00.000Z",
        },
      ],
    })
  );
  assert.ok(htmlRevisit.includes("Concepts to revisit (1)"));
  assert.ok(htmlRevisit.includes("Retry Question"));

  // State C: 1 mission assessed cleanly, 9 remaining -> MUST show "Assessment available"
  const htmlAvailable = renderToStaticMarkup(
    React.createElement(ProgressScreenView, {
      ...baseProps,
      challengeAttempts: [
        {
          attemptId: "a_ok",
          missionId: "M01",
          challengeId: "M01_Q1",
          attemptKind: "quiz",
          answer: 0,
          isCorrect: true,
          score: 20,
          hintsUsed: 0,
          timeTakenMs: 300,
          attemptedAt: "2026-12-11T00:02:00.000Z",
        },
      ],
    })
  );
  assert.ok(htmlAvailable.includes("Assessment available"));

  // State D: 4/5 solved across all 10 missions (80% each) -> MUST show "Mastered"
  const masteredAttempts: ChallengeAttempt[] = [];
  for (const m of MISSIONS) {
    const qs = getChallengesForMission(m.missionId).slice(0, 4);
    for (const q of qs) {
      masteredAttempts.push({
        attemptId: `m_${q.challengeId}`,
        missionId: m.missionId,
        challengeId: q.challengeId,
        attemptKind: "quiz",
        answer: q.correctAnswer,
        isCorrect: true,
        score: 20,
        hintsUsed: 0,
        timeTakenMs: 250,
        attemptedAt: "2026-12-11T00:03:00.000Z",
      });
    }
  }
  const htmlMastered = renderToStaticMarkup(
    React.createElement(ProgressScreenView, {
      ...baseProps,
      challengeAttempts: masteredAttempts,
    })
  );
  assert.ok(htmlMastered.includes("80%"));
  assert.ok(htmlMastered.includes("Mastered"));
});
