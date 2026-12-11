import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LiveMissionInspectorBody } from "../components/inspector/TechnicalInspector";
import { AppHeader } from "../components/layout/AppHeader";
import { BottomNav } from "../components/layout/BottomNav";
import { OptionalKnowledgeCheckView } from "../components/learning/OptionalKnowledgeCheck";
import { ACHIEVEMENTS } from "../modules/learning/data/achievements";
import { getChallengesForMission } from "../modules/learning/data/challenges";
import { DEFAULT_SENTENCE, getMissionById, MISSIONS } from "../modules/learning/data/missions";
import { computeMissionMastery } from "../modules/learning/engine/learningEngine";
import { formatHashRoute, parseHashRoute } from "../modules/shared/hashRoute";
import {
  AttentionExperimentOverrides,
  ChallengeAttempt,
  DEFAULT_TRANSFORMER_CONFIG,
  LearningLevel,
  MissionId,
  MissionProgress,
} from "../modules/shared/types";
import { useAppStore } from "../modules/state/appStore";
import { MiniatureTransformerEngine } from "../modules/transformer/engine";
import { tokenizeText } from "../modules/transformer/tokenizer/bpeTokenizer";
import {
  AXIS_TRIPLES,
  buildEmbedding3DNodes,
} from "../modules/visualization/spatial3d/EmbeddingUniverse3D";
import { computeMultiHeadChamberPositions } from "../modules/visualization/spatial3d/MultiHeadControl3D";
import { getTransformerBlock3DLayout } from "../modules/visualization/spatial3d/TransformerBlock3D";
import { resolveChamberVisualState } from "../modules/visualization/world/MissionHub3D";
import { ArchitectureExplorerScreen } from "../screens/ArchitectureExplorerScreen";
import { LaboratoryScreen } from "../screens/LaboratoryScreen";
import { LandingScreen } from "../screens/LandingScreen";
import { MissionHubScreen } from "../screens/MissionHubScreen";
import { ProgressScreenView } from "../screens/ProgressScreen";
import { SettingsScreen } from "../screens/SettingsScreen";

const BASE_EXPERIMENT: AttentionExperimentOverrides = {
  enabled: false,
  blockIndex: 0,
  queryScale: 1,
  keyScale: 1,
  valueScale: 1,
  queryBiasShift: 0,
  ablatedHead: null,
};

function makeMissionProgress(
  missionId: MissionId,
  overrides: Partial<MissionProgress>
): MissionProgress {
  return {
    missionId,
    status: "available",
    mastery: 0,
    xpEarned: 0,
    completedChallenges: 0,
    totalChallenges: 5,
    currentLearningLevel: "explorer",
    assessmentStatus: "not_attempted",
    updatedAt: "2026-06-01T10:00:00.000Z",
    ...overrides,
  };
}

function maxAbsDiff2D(a: number[][], b: number[][]): number {
  assert.equal(a.length, b.length, "2D outer length mismatch");
  let max = 0;
  for (let i = 0; i < a.length; i++) {
    assert.equal(a[i].length, b[i].length, `2D inner length mismatch at row ${i}`);
    for (let j = 0; j < a[i].length; j++) {
      const d = Math.abs(a[i][j] - b[i][j]);
      if (d > max) max = d;
    }
  }
  return max;
}

describe("Phase 6 — Final QA, Optimization & Release 1.0 Verification", () => {
  test("1. Phase 4 carryover polish: A07 semantic rename & Latest Attempt vs Best Score distinction", () => {
    // A07 renamed to Transformer Block Explorer; zero exploration achievements claim mastery or architect status
    const a07 = ACHIEVEMENTS.find((a) => a.achievementId === "A07");
    assert.ok(a07);
    assert.equal(a07.title, "Transformer Block Explorer");
    for (const ach of ACHIEVEMENTS) {
      assert.equal(ach.category, "exploration");
      assert.equal(
        /\b(master|architect)\b/i.test(ach.title),
        false,
        `Unexpected exploration achievement title: ${ach.title}`
      );
    }

    // Learner earns 4/5 (80% Mastered) on Pass 1, then retakes Q1 and misses on Pass 2
    const attempts: ChallengeAttempt[] = [
      {
        attemptId: "att_1",
        missionId: "M04",
        challengeId: "M04_Q1",
        attemptKind: "quiz",
        answer: 0,
        isCorrect: true,
        score: 20,
        hintsUsed: 0,
        timeTakenMs: 1200,
        attemptedAt: "2026-06-01T10:00:00.000Z",
      },
      {
        attemptId: "att_2",
        missionId: "M04",
        challengeId: "M04_Q2",
        attemptKind: "quiz",
        answer: 1,
        isCorrect: true,
        score: 20,
        hintsUsed: 0,
        timeTakenMs: 1400,
        attemptedAt: "2026-06-01T10:01:00.000Z",
      },
      {
        attemptId: "att_3",
        missionId: "M04",
        challengeId: "M04_Q3",
        attemptKind: "quiz",
        answer: 0,
        isCorrect: true,
        score: 20,
        hintsUsed: 0,
        timeTakenMs: 1300,
        attemptedAt: "2026-06-01T10:02:00.000Z",
      },
      {
        attemptId: "att_4",
        missionId: "M04",
        challengeId: "M04_Q4",
        attemptKind: "quiz",
        answer: 0,
        isCorrect: true,
        score: 20,
        hintsUsed: 0,
        timeTakenMs: 1100,
        attemptedAt: "2026-06-01T10:03:00.000Z",
      },
      {
        attemptId: "att_5",
        missionId: "M04",
        challengeId: "M04_Q1",
        attemptKind: "quiz",
        answer: 2,
        isCorrect: false,
        score: 0,
        hintsUsed: 0,
        timeTakenMs: 1500,
        attemptedAt: "2026-06-01T10:05:00.000Z",
      },
    ];

    const summary = computeMissionMastery("M04", attempts);
    assert.equal(summary.solvedUniqueCount, 4, "Best cumulative solved count stays 4/5");
    assert.equal(summary.masteryPercent, 80, "Best mastery remains 80%");
    assert.equal(summary.assessmentStatus, "mastered", "Earned mastery is never revoked on retake");
    assert.equal(summary.latestSolvedUniqueCount, 3, "Latest pass shows 3/5 currently correct");
    assert.equal(summary.latestMasteryPercent, 60, "Latest mastery shows 60%");
    assert.equal(summary.totalAttemptsCount, 5);
    assert.equal(summary.latestAttemptAt, "2026-06-01T10:05:00.000Z");

    // Dashboard displays Best and Latest separately
    const html = renderToStaticMarkup(
      React.createElement(ProgressScreenView, {
        profile: {
          learnerId: "qa_learner",
          learningLevel: "investigator",
          totalXP: 400,
          onboardingCompleted: true,
          createdAt: "2026-06-01T00:00:00.000Z",
          updatedAt: "2026-06-01T10:05:00.000Z",
        },
        missions: MISSIONS.map((m) =>
          makeMissionProgress(
            m.missionId,
            m.missionId === "M04"
              ? {
                  status: "completed",
                  mastery: 80,
                  assessmentStatus: "mastered",
                  completedChallenges: 4,
                  xpEarned: 180,
                }
              : {}
          )
        ),
        achievements: [],
        challengeAttempts: attempts,
        completedInteractiveChallenges: [],
        activeSessions: [],
        savedExperiments: [],
        experimentOverrides: BASE_EXPERIMENT,
        storagePersistent: true,
        onOpenMission: () => undefined,
        onOpenOptionalQuiz: () => undefined,
        onResumeActiveSession: () => undefined,
        onLoadSavedExperiment: async () => true,
        onResetExperimentToBaseline: () => undefined,
        onDeleteExperiment: () => undefined,
      })
    );

    assert.ok(html.includes("Best / Latest"));
    assert.ok(html.includes("Best 4/5 (80%)"));
    assert.ok(html.includes("Latest 3/5 (60%)"));
    assert.ok(html.includes("Transformer Block Explorer"));
  });

  test("2. All 10 learning rooms (M01–M10) x all 3 learning modes (Explorer / Investigator / Architect) render cleanly without recomputing engine state", async () => {
    const store = useAppStore.getState();
    await store.runSentenceComputation(DEFAULT_SENTENCE);
    await store.fetchParameterSnapshot();

    const s = useAppStore.getState();
    assert.ok(s.baselineForward && s.tokenizerOutput, "Expected live Transformer state");
    const baselineRef = s.baselineForward;

    // Verify LaboratoryScreen renders cleanly
    const labHtml = renderToStaticMarkup(React.createElement(LaboratoryScreen));
    assert.ok(labHtml.length > 500);
    assert.ok(labHtml.includes("<main"));

    const levels: LearningLevel[] = ["explorer", "investigator", "architect"];
    for (const mission of MISSIONS) {
      const def = getMissionById(mission.missionId);
      const firstStep = def.steps[0];
      assert.ok(firstStep, `Expected at least one lesson step for ${mission.missionId}`);
      // Verify all 3 modes have distinct mission explanations
      assert.notEqual(firstStep.explanations.explorer, firstStep.explanations.architect);
      assert.notEqual(firstStep.explanations.explorer, firstStep.explanations.investigator);

      const inspectorByLevel: Record<LearningLevel, string> = {
        explorer: "",
        investigator: "",
        architect: "",
      };

      for (const level of levels) {
        await useAppStore.getState().setLearningLevel(level);
        assert.equal(useAppStore.getState().learningLevel, level);
        assert.equal(
          useAppStore.getState().baselineForward,
          baselineRef,
          `Switching learning mode to ${level} on ${mission.missionId} must not recompute baselineForward`
        );

        const html = renderToStaticMarkup(
          React.createElement(LiveMissionInspectorBody, {
            mission: def,
            fallbackStep: firstStep,
            learningLevel: level,
            sentence: DEFAULT_SENTENCE,
            maxSeqLen: DEFAULT_TRANSFORMER_CONFIG.maximumSequenceLength,
            tokenizerOutput: s.tokenizerOutput,
            activeForward: s.activeForward,
            generationOutput: s.generationOutput,
            selectedTokenIndex: 1,
            selectedBlockIndex: 0,
            selectedHeadIndex: 0,
            activeOperationInspection: null,
            inspectTraceOperation: async () => undefined,
          })
        );
        assert.ok(html.length > 120, `Expected non-empty inspector for ${mission.missionId} (${level})`);
        inspectorByLevel[level] = html;
      }

      assert.notEqual(
        inspectorByLevel.explorer,
        inspectorByLevel.architect,
        `${mission.missionId} Explorer vs Architect Technical Inspector output should differ`
      );
    }
  });

  test("3. 3D environments: spatial geometry invariants, 5-state hub classifier, reduced-motion & GPU disposal hardening", async () => {
    // Hub 5-state visual classifier
    assert.equal(resolveChamberVisualState(undefined), "locked");
    assert.equal(
      resolveChamberVisualState(makeMissionProgress("M01", { status: "available" })),
      "available"
    );
    assert.equal(
      resolveChamberVisualState(makeMissionProgress("M01", { status: "in_progress" })),
      "in_progress"
    );
    assert.equal(
      resolveChamberVisualState(
        makeMissionProgress("M01", {
          status: "completed",
          mastery: 0,
          assessmentStatus: "not_attempted",
          xpEarned: 100,
        })
      ),
      "completed"
    );
    assert.equal(
      resolveChamberVisualState(
        makeMissionProgress("M01", {
          status: "completed",
          mastery: 80,
          assessmentStatus: "mastered",
          completedChallenges: 4,
          xpEarned: 180,
        })
      ),
      "mastered"
    );

    // M02, M06, M07 pure 3D coordinate invariants
    const engine = new MiniatureTransformerEngine();
    await engine.initialize(DEFAULT_TRANSFORMER_CONFIG);
    const tokRes = tokenizeText(DEFAULT_SENTENCE, DEFAULT_TRANSFORMER_CONFIG.maximumSequenceLength);
    assert.equal(tokRes.success, true);
    if (!tokRes.success) throw new Error("Tokenizer failed");
    const fwdRes = await engine.forward(tokRes.data.tokenIds, true);
    assert.equal(fwdRes.success, true);
    if (!fwdRes.success) throw new Error("Forward failed");

    for (const triple of Object.keys(AXIS_TRIPLES) as Array<keyof typeof AXIS_TRIPLES>) {
      const { nodes } = buildEmbedding3DNodes(
        tokRes.data.tokens,
        fwdRes.data.tokenEmbeddings,
        fwdRes.data.combinedEmbeddings,
        triple
      );
      assert.equal(nodes.length, tokRes.data.tokenCount);
      for (const n of nodes) {
        assert.ok(n.tokenPos3D.every(Number.isFinite));
        assert.ok(n.combinedPos3D.every(Number.isFinite));
      }
    }

    const m06Layout = computeMultiHeadChamberPositions(tokRes.data.tokenCount);
    assert.equal(m06Layout.head0Tokens.length, tokRes.data.tokenCount);
    assert.equal(m06Layout.head1Tokens.length, tokRes.data.tokenCount);
    assert.ok(m06Layout.head0Tokens[0][0] < 0 && m06Layout.head1Tokens[0][0] > 0);

    const m07Layout = getTransformerBlock3DLayout();
    assert.equal(m07Layout.stages.length, 7);
    assert.ok(m07Layout.residual1ControlPoints.length >= 3);
    assert.ok(m07Layout.residual2ControlPoints.length >= 3);

    // Static verification of Phase 6 GPU disposal & reducedMotion damping fixes across all 4 WebGL scenes
    const root = process.cwd();
    const threeHelpersSrc = fs.readFileSync(
      path.join(root, "src/modules/visualization/spatial3d/threeHelpers.ts"),
      "utf8"
    );
    assert.ok(
      threeHelpersSrc.includes("roomEnv.dispose()"),
      "threeHelpers must dispose RoomEnvironment"
    );
    assert.ok(
      threeHelpersSrc.includes("isDisposed?.()"),
      "scheduleAfterDraw must guard fenceSync disposal"
    );

    for (const rel of [
      "src/modules/visualization/world/MissionHub3D.tsx",
      "src/modules/visualization/spatial3d/EmbeddingUniverse3D.tsx",
      "src/modules/visualization/spatial3d/MultiHeadControl3D.tsx",
      "src/modules/visualization/spatial3d/TransformerBlock3D.tsx",
    ]) {
      const src = fs.readFileSync(path.join(root, rel), "utf8");
      assert.ok(src.includes("envTarget.dispose()"), `${rel} must dispose PMREM WebGLRenderTarget`);
      assert.ok(
        src.includes("controls.enableDamping = !isSoftwareGl && !"),
        `${rel} must honor reducedMotion on OrbitControls`
      );
      assert.ok(src.includes("renderer.dispose()"), `${rel} must dispose WebGLRenderer on unmount`);
    }
  });

  test("4. Accessibility, mobile usability, favicon & zero-streak product integrity across all screens", () => {
    const indexHtml = fs.readFileSync(path.join(process.cwd(), "index.html"), "utf8");
    assert.ok(
      indexHtml.includes('rel="icon" href="/favicon.ico"'),
      "index.html must link favicon.ico"
    );

    const css = fs.readFileSync(path.join(process.cwd(), "src/index.css"), "utf8");
    assert.ok(css.includes("@media (prefers-reduced-motion: reduce)"));
    assert.ok(css.includes(".reduced-motion *"));
    assert.ok(css.includes("textarea:focus-visible"));

    // BottomNav mobile touch target >= 44px and ARIA navigation landmark
    const bottomNavHtml = renderToStaticMarkup(React.createElement(BottomNav));
    assert.ok(bottomNavHtml.includes('aria-label="Mobile navigation"'));
    assert.ok(bottomNavHtml.includes("min-h-[44px]"));

    const headerHtml = renderToStaticMarkup(React.createElement(AppHeader));
    assert.ok(headerHtml.includes('aria-label="Primary navigation"'));

    // Mobile quiz controls: responsive numeric width & >=36px touch reorder buttons (rendered immediately on initial pass)
    const m01Challenges = getChallengesForMission("M01");
    const dragDropChallenge = m01Challenges.find((c) => c.type === "drag_drop");
    assert.ok(dragDropChallenge);
    const quizDragHtml = renderToStaticMarkup(
      React.createElement(OptionalKnowledgeCheckView, {
        missionId: "M01",
        challenges: m01Challenges,
        attempts: [],
        initialChallengeId: dragDropChallenge.challengeId,
        onSubmitAnswer: async () => null,
        onClose: () => undefined,
        onContinueNextMission: () => undefined,
      })
    );
    assert.ok(quizDragHtml.includes("min-h-[36px] min-w-[36px]"));

    const numChallenge = m01Challenges.find((c) => c.type === "numerical");
    assert.ok(numChallenge);
    const quizNumHtml = renderToStaticMarkup(
      React.createElement(OptionalKnowledgeCheckView, {
        missionId: "M01",
        challenges: m01Challenges,
        attempts: [],
        initialChallengeId: numChallenge.challengeId,
        onSubmitAnswer: async () => null,
        onClose: () => undefined,
        onContinueNextMission: () => undefined,
      })
    );
    assert.ok(quizNumHtml.includes('inputMode="decimal"'));

    // All primary screens render cleanly with <main> landmark and zero daily-streak copy
    const screensHtml = [
      renderToStaticMarkup(React.createElement(LandingScreen)),
      renderToStaticMarkup(React.createElement(MissionHubScreen)),
      renderToStaticMarkup(React.createElement(ArchitectureExplorerScreen)),
      renderToStaticMarkup(React.createElement(SettingsScreen)),
    ];
    for (const html of screensHtml) {
      assert.ok(html.includes("<main"), "Every screen must expose a <main> landmark");
      assert.equal(
        /day streak|daily streak|daily login/i.test(html),
        false,
        "No streak copy permitted"
      );
    }
  });

  test("5. Final mathematical regression: 4,064 params, 43-op trace, Seed 42 determinism, causal invariance, softmax conservation, Pre-LN residuals & experiment isolation", async () => {
    const engineA = new MiniatureTransformerEngine();
    const initA = await engineA.initialize(DEFAULT_TRANSFORMER_CONFIG);
    assert.equal(initA.success, true);
    if (!initA.success) throw new Error("Init A failed");
    assert.equal(initA.data.parameterCount, 4064);

    const engineB = new MiniatureTransformerEngine();
    const initB = await engineB.initialize(DEFAULT_TRANSFORMER_CONFIG);
    assert.equal(initB.success, true);

    const tok1 = tokenizeText(
      "The pizza is delicious.",
      DEFAULT_TRANSFORMER_CONFIG.maximumSequenceLength
    );
    const tok2 = tokenizeText(
      "The pizza was cold!",
      DEFAULT_TRANSFORMER_CONFIG.maximumSequenceLength
    );
    assert.equal(tok1.success && tok2.success, true);
    if (!tok1.success || !tok2.success) throw new Error("Tokenization failed");

    // Shared prefix token IDs at positions 0 and 1 ("The", " pizza")
    assert.equal(tok1.data.tokenIds[0], tok2.data.tokenIds[0]);
    assert.equal(tok1.data.tokenIds[1], tok2.data.tokenIds[1]);

    const fwdA1 = await engineA.forward(tok1.data.tokenIds, true);
    const fwdB1 = await engineB.forward(tok1.data.tokenIds, true);
    const fwdA2 = await engineA.forward(tok2.data.tokenIds, true);
    assert.equal(fwdA1.success && fwdB1.success && fwdA2.success, true);
    if (!fwdA1.success || !fwdB1.success || !fwdA2.success) throw new Error("Forward failed");

    // 43-operation trace completeness (42 forward ops + 1 tokenize op = 43 when tokenize runs on engine; forward alone produces 42, let's verify full engine tokenize+forward = 43)
    const tokViaEngine = await engineA.tokenize("The pizza is delicious.");
    assert.equal(tokViaEngine.success, true);
    const fullTraced = await engineA.forward(tok1.data.tokenIds, true);
    assert.equal(fullTraced.success, true);
    if (!fullTraced.success) throw new Error("Full traced forward failed");
    assert.equal(fullTraced.data.trace.length, 43);

    const lastBlockA1 = fwdA1.data.blockOutputs[fwdA1.data.blockOutputs.length - 1].finalOutput;
    const lastBlockB1 = fwdB1.data.blockOutputs[fwdB1.data.blockOutputs.length - 1].finalOutput;
    const lastBlockA2 = fwdA2.data.blockOutputs[fwdA2.data.blockOutputs.length - 1].finalOutput;

    // Bitwise deterministic repeatability across separate Seed=42 instances
    assert.equal(maxAbsDiff2D(lastBlockA1, lastBlockB1), 0);

    // Exact causal future-token invariance across shared prefix positions 0 and 1
    assert.equal(
      maxAbsDiff2D(lastBlockA1.slice(0, 2), lastBlockA2.slice(0, 2)),
      0,
      "Future tokens must have zero effect on shared prefix positions"
    );

    // Next-token softmax probability conservation
    const probSum = fwdA1.data.probabilities.reduce((acc, p) => acc + p, 0);
    assert.ok(Math.abs(probSum - 1.0) < 1e-6, `Expected prob sum 1.0, got ${probSum}`);
    assert.ok(fwdA1.data.probabilities.every((p) => Number.isFinite(p) && p >= 0 && p <= 1));

    // Pre-LN residual exactness for both Transformer blocks: X1 = X + MHA, X2 = X1 + FFN
    let prevX = fwdA1.data.combinedEmbeddings;
    for (const block of fwdA1.data.blockDetails) {
      for (let t = 0; t < prevX.length; t++) {
        for (let d = 0; d < DEFAULT_TRANSFORMER_CONFIG.embeddingDimension; d++) {
          const expectedRes1 = prevX[t][d] + block.attentionOutput[t][d];
          assert.ok(
            Math.abs(block.attentionResidualOutput[t][d] - expectedRes1) < 1e-5,
            `Block ${block.blockIndex} residual 1 mismatch at [${t}][${d}]`
          );
          const expectedRes2 = block.attentionResidualOutput[t][d] + block.feedForwardOutput[t][d];
          assert.ok(
            Math.abs(block.finalOutput[t][d] - expectedRes2) < 1e-5,
            `Block ${block.blockIndex} residual 2 mismatch at [${t}][${d}]`
          );
        }
      }
      prevX = block.finalOutput;
    }

    // Strict baseline vs experimental isolation
    const applyRes = engineA.applyAttentionExperiment({
      enabled: true,
      blockIndex: 0,
      queryScale: 2.0,
      keyScale: 1.0,
      valueScale: 1.0,
      queryBiasShift: 0.4,
      ablatedHead: 1,
    });
    assert.equal(applyRes.success, true);

    const expFwd = await engineA.forward(tok1.data.tokenIds, true);
    assert.equal(expFwd.success, true);
    if (!expFwd.success) throw new Error("Experimental forward failed");

    const expLastBlock = expFwd.data.blockOutputs[expFwd.data.blockOutputs.length - 1].finalOutput;
    assert.ok(
      maxAbsDiff2D(lastBlockA1, expLastBlock) > 1e-4,
      "Experimental overrides must alter experimentalForward"
    );

    // Resetting experiment restores bitwise identical baseline
    const resetRes = await engineA.resetExperiment();
    assert.equal(resetRes.success, true);
    const baselineAfterExp = await engineA.forward(tok1.data.tokenIds, true);
    assert.equal(baselineAfterExp.success, true);
    if (!baselineAfterExp.success) throw new Error("Post-experiment baseline failed");
    const restoredLastBlock =
      baselineAfterExp.data.blockOutputs[baselineAfterExp.data.blockOutputs.length - 1].finalOutput;
    assert.equal(
      maxAbsDiff2D(lastBlockA1, restoredLastBlock),
      0,
      "Baseline Transformer weights must remain strictly isolated from experiments"
    );
  });

  test("6. Direct navigation & refresh preservation: URL hash routing round-trips cleanly across all routes and missions", () => {
    assert.deepEqual(parseHashRoute("#hub"), { route: "hub" });
    assert.deepEqual(parseHashRoute("#/progress"), { route: "progress" });
    assert.deepEqual(parseHashRoute("#lab/M04"), { route: "lab", missionId: "M04" });
    assert.deepEqual(parseHashRoute("#lab/m07"), { route: "lab", missionId: "M07" });
    assert.deepEqual(parseHashRoute("#lab/INVALID"), { route: "lab" });
    assert.equal(parseHashRoute("#unknown-route"), null);
    assert.equal(parseHashRoute(""), null);

    assert.equal(formatHashRoute("hub", "M01"), "#hub");
    assert.equal(formatHashRoute("lab", "M06"), "#lab/M06");
    assert.equal(formatHashRoute("settings", "M01"), "#settings");
  });
});
