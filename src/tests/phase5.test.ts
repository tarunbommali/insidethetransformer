import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AchievementToastBanner } from "../components/feedback/AchievementToastBanner";
import { InteractiveMissionChallenge } from "../components/learning/InteractiveMissionChallenge";
import { DEFAULT_SENTENCE, MISSIONS } from "../modules/learning/data/missions";
import {
  buildM06HeadMatchPuzzle,
  buildScrambledTokenIndices,
  computeClosestDistinctPairM02,
  evaluateM04AttentionTarget,
  getM05MaskLeakCell,
  getTopCandidatesFromForward,
  INTERACTIVE_CHALLENGE_META,
  verifyM01TokenSequence,
} from "../modules/learning/engine/interactiveChallengeEngine";
import { labAudio } from "../modules/shared/audioEngine";
import {
  AttentionExperimentOverrides,
  DEFAULT_APP_PREFERENCES,
  DEFAULT_TRANSFORMER_CONFIG,
  MissionId,
} from "../modules/shared/types";
import { useAppStore } from "../modules/state/appStore";
import { DetailedForwardPassOutput, MiniatureTransformerEngine } from "../modules/transformer/engine";
import { cosineSimilarity } from "../modules/transformer/math/ops";
import { DetailedTokenizerOutput, tokenizeText } from "../modules/transformer/tokenizer/bpeTokenizer";
import { EmbeddingUniverseRoom } from "../modules/visualization/rooms/EmbeddingUniverseRoom";
import { MultiHeadView } from "../modules/visualization/rooms/MultiHeadRoom";
import {
  buildMultiHeadViewModel,
  buildTransformerBlockLabViewModel,
} from "../modules/visualization/rooms/roomAdapters";
import { TransformerBlockView } from "../modules/visualization/rooms/TransformerBlockRoom";
import {
  AXIS_TRIPLES,
  buildEmbedding3DNodes,
  EmbeddingUniverse3D,
  euclideanDistance8D,
} from "../modules/visualization/spatial3d/EmbeddingUniverse3D";
import { computeMultiHeadChamberPositions } from "../modules/visualization/spatial3d/MultiHeadControl3D";
import { getTransformerBlock3DLayout } from "../modules/visualization/spatial3d/TransformerBlock3D";
import { LaboratoryScreen } from "../screens/LaboratoryScreen";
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

async function createBaselineContext(): Promise<{
  engine: MiniatureTransformerEngine;
  tokenizerOutput: DetailedTokenizerOutput;
  baselineForward: DetailedForwardPassOutput;
}> {
  const engine = new MiniatureTransformerEngine();
  const initRes = await engine.initialize(DEFAULT_TRANSFORMER_CONFIG);
  assert.equal(initRes.success, true);

  const tokRes = tokenizeText(DEFAULT_SENTENCE, DEFAULT_TRANSFORMER_CONFIG.maximumSequenceLength);
  assert.equal(tokRes.success, true);
  if (!tokRes.success) throw new Error("Tokenizer failed");

  const fwdRes = await engine.forward(tokRes.data.tokenIds, true);
  assert.equal(fwdRes.success, true);
  if (!fwdRes.success) throw new Error("Forward pass failed");

  return {
    engine,
    tokenizerOutput: tokRes.data,
    baselineForward: fwdRes.data,
  };
}

test("Phase 5.1 — M02 3D Embedding Universe explicit 8D -> 3D axis projections & 8D Euclidean distance", async () => {
  const { tokenizerOutput, baselineForward } = await createBaselineContext();
  const triples = Object.keys(AXIS_TRIPLES) as Array<keyof typeof AXIS_TRIPLES>;
  assert.deepEqual(triples, ["d0_d1_d2", "d3_d4_d5", "d5_d6_d7"]);

  for (const triple of triples) {
    const { nodes, scaleFactor } = buildEmbedding3DNodes(
      tokenizerOutput.tokens,
      baselineForward.tokenEmbeddings,
      baselineForward.combinedEmbeddings,
      triple
    );
    assert.equal(nodes.length, tokenizerOutput.tokens.length);
    assert.ok(scaleFactor > 0);

    const [ix, iy, iz] = AXIS_TRIPLES[triple].indices;
    nodes.forEach((node, i) => {
      const rawTok = baselineForward.tokenEmbeddings[i];
      const rawComb = baselineForward.combinedEmbeddings[i];
      assert.ok(Math.abs(node.tokenPos3D[0] - rawTok[ix] * scaleFactor) < 1e-6);
      assert.ok(Math.abs(node.tokenPos3D[1] - rawTok[iy] * scaleFactor) < 1e-6);
      assert.ok(Math.abs(node.tokenPos3D[2] - rawTok[iz] * scaleFactor) < 1e-6);
      assert.ok(Math.abs(node.combinedPos3D[0] - rawComb[ix] * scaleFactor) < 1e-6);
      assert.ok(Math.abs(node.combinedPos3D[1] - rawComb[iy] * scaleFactor) < 1e-6);
      assert.ok(Math.abs(node.combinedPos3D[2] - rawComb[iz] * scaleFactor) < 1e-6);
    });
  }

  // Exact 8D Euclidean distance
  const a = baselineForward.combinedEmbeddings[0];
  const b = baselineForward.combinedEmbeddings[1];
  assert.equal(euclideanDistance8D(a, a), 0);
  const expectedDist = Math.sqrt(
    a.reduce((acc: number, v: number, d: number) => acc + (v - b[d]) ** 2, 0)
  );
  assert.ok(Math.abs(euclideanDistance8D(a, b) - expectedDist) < 1e-10);
});

test("Phase 5.2 — M06 3D Dual Parallel Head Chambers & M07 Elevated Residual Skip Highways geometry", async () => {
  const { tokenizerOutput } = await createBaselineContext();
  const layout6 = computeMultiHeadChamberPositions(tokenizerOutput.tokens.length);
  assert.equal(layout6.head0Tokens.length, tokenizerOutput.tokens.length);
  assert.equal(layout6.head1Tokens.length, tokenizerOutput.tokens.length);
  for (let i = 0; i < tokenizerOutput.tokens.length; i++) {
    assert.ok(layout6.head0Tokens[i][0] < 0, "Head 0 must sit in left 3D chamber");
    assert.ok(layout6.head1Tokens[i][0] > 0, "Head 1 must sit in right 3D chamber");
    assert.equal(layout6.head0Tokens[i][0], -layout6.head1Tokens[i][0]);
    assert.equal(layout6.head0Tokens[i][2], layout6.head1Tokens[i][2]);
  }
  assert.equal(layout6.concatNode[0], 0);
  assert.equal(layout6.woNode[0], 0);
  assert.ok(layout6.woNode[2] > layout6.concatNode[2]);

  const layout7 = getTransformerBlock3DLayout();
  assert.equal(layout7.stages.length, 7);
  for (let i = 1; i < layout7.stages.length; i++) {
    assert.ok(
      layout7.stages[i].position[0] > layout7.stages[i - 1].position[0],
      "Block stages must progress monotonically along X"
    );
  }
  // Both Residual Skip Highways arch cleanly above Y > 2.0
  assert.ok(layout7.residual1ControlPoints.some((pt) => pt[1] > 2.0 && pt[2] < -1.0));
  assert.ok(layout7.residual2ControlPoints.some((pt) => pt[1] > 2.0 && pt[2] < -1.0));
  assert.deepEqual(layout7.residual1ControlPoints[0], layout7.stages[0].position);
  assert.deepEqual(
    layout7.residual1ControlPoints[layout7.residual1ControlPoints.length - 1],
    layout7.stages[3].position
  );
  assert.deepEqual(layout7.residual2ControlPoints[0], layout7.stages[3].position);
  assert.deepEqual(
    layout7.residual2ControlPoints[layout7.residual2ControlPoints.length - 1],
    layout7.stages[6].position
  );
});

test("Phase 5.3 — All 10 Interactive Lab Challenges (M01–M10) evaluate live Transformer computations", async () => {
  const { tokenizerOutput, baselineForward } = await createBaselineContext();

  // All 10 missions have metadata and positive XP rewards
  for (const m of MISSIONS) {
    const meta = INTERACTIVE_CHALLENGE_META[m.missionId];
    assert.ok(meta, `Missing interactive challenge metadata for ${m.missionId}`);
    assert.ok(meta.title.length > 5);
    assert.ok(meta.xpReward > 0);
  }

  // M01: scrambled order fails, canonical order passes
  const scrambled = buildScrambledTokenIndices(tokenizerOutput.tokens.length);
  assert.equal(verifyM01TokenSequence(scrambled, tokenizerOutput), false);
  const canonical = tokenizerOutput.tokens.map((_: unknown, i: number) => i);
  assert.equal(verifyM01TokenSequence(canonical, tokenizerOutput), true);

  // M02: closest distinct 8D pair really maximizes pairwise combined cosine
  const bestPair = computeClosestDistinctPairM02(baselineForward);
  assert.ok(bestPair.pair[0] < bestPair.pair[1]);
  for (let i = 0; i < tokenizerOutput.tokens.length; i++) {
    for (let j = i + 1; j < tokenizerOutput.tokens.length; j++) {
      const c = cosineSimilarity(
        baselineForward.combinedEmbeddings[i],
        baselineForward.combinedEmbeddings[j]
      );
      assert.equal(c.success, true);
      if (c.success) {
        assert.ok(c.data <= bestPair.cosine + 1e-9);
      }
    }
  }

  // M05: leak cell is always in strict upper-right future triangle (col > row)
  const leak = getM05MaskLeakCell(tokenizerOutput.tokens.length);
  assert.ok(leak.col > leak.row, "Causal leak must be a future key position j > i");
  assert.ok(leak.col < tokenizerOutput.tokens.length);

  // M06: unlabeled 4D vector matches live head output exactly
  const m06 = buildM06HeadMatchPuzzle(baselineForward, 0, 1);
  const headData = baselineForward.blockDetails[0].attentionResult.headOutputs.data;
  const S = tokenizerOutput.tokens.length;
  const offset = (m06.correctHeadIndex * S + 1) * 4;
  for (let d = 0; d < 4; d++) {
    assert.ok(Math.abs(m06.vector4D[d] - headData[offset + d]) < 1e-7);
  }

  // M09 & M10: top candidate matches argmax predictedTokenId
  const top4 = getTopCandidatesFromForward(baselineForward, 4);
  assert.equal(top4.length, 4);
  assert.equal(top4[0].tokenId, baselineForward.predictedTokenId);
  for (const c of top4) {
    assert.ok(c.probability >= 0 && c.probability <= 1);
  }
});

test("Phase 5.4 — M04 Live Attention >= 60% Experimental Target & strict baseline isolation", async () => {
  const { engine, tokenizerOutput, baselineForward } = await createBaselineContext();

  // Baseline state (experiment disabled) must NOT already be achieved
  const baseEval = evaluateM04AttentionTarget({
    baselineForward,
    activeForward: baselineForward,
    experimentOverrides: BASE_EXPERIMENT,
    selectedTokenIndex: 1,
    blockIndex: 0,
    headIndex: 0,
    targetThreshold: 0.6,
  });
  assert.equal(baseEval.experimentEnabled, false);
  assert.equal(baseEval.achieved, false);
  assert.ok(
    baseEval.baselineWeight < 0.6,
    `Expected baseline target weight < 0.60, got ${baseEval.baselineWeight}`
  );

  // Test the isolated experimental override preset used in InteractiveMissionChallenge.tsx
  // Pushes " pizza" (key 1) from 32.34% -> 61.89% (>= 60%) within exact UI slider limits
  const expOverrides: AttentionExperimentOverrides = {
    enabled: true,
    blockIndex: 0,
    queryScale: 0.25,
    keyScale: 3.0,
    valueScale: 1.0,
    queryBiasShift: 1.5,
    ablatedHead: null,
  };
  const applyRes = engine.applyAttentionExperiment(expOverrides);
  assert.equal(applyRes.success, true);

  const expFwdRes = await engine.forward(tokenizerOutput.tokenIds, true);
  assert.equal(expFwdRes.success, true);
  if (!expFwdRes.success) return;

  const expEval = evaluateM04AttentionTarget({
    baselineForward,
    activeForward: expFwdRes.data,
    experimentOverrides: expOverrides,
    selectedTokenIndex: 1,
    blockIndex: 0,
    headIndex: 0,
    targetThreshold: 0.6,
  });

  // Verify baseline stayed untouched AND experiment reached >= 60%
  assert.equal(expEval.baselineWeight, baseEval.baselineWeight);
  assert.equal(expEval.experimentEnabled, true);
  assert.equal(expEval.baselinePreserved, true);
  assert.ok(
    expEval.activeWeight >= 0.6,
    `Expected experimental preset to push target weight >= 0.60, got ${expEval.activeWeight.toFixed(4)} (query=${expEval.queryIndex}, targetKey=${expEval.targetKeyIndex})`
  );
  assert.equal(expEval.achieved, true);

  // Reset experiment and confirm baseline weights return identically
  const resetRes = engine.applyAttentionExperiment(BASE_EXPERIMENT);
  assert.equal(resetRes.success, true);
  const restoredRes = await engine.forward(tokenizerOutput.tokenIds, true);
  assert.equal(restoredRes.success, true);
  if (restoredRes.success) {
    const baseW = baselineForward.blockDetails[0].attentionResult.attentionWeights.data;
    const restoredW = restoredRes.data.blockDetails[0].attentionResult.attentionWeights.data;
    for (let i = 0; i < baseW.length; i++) {
      assert.ok(Math.abs(baseW[i] - restoredW[i]) < 1e-7);
    }
  }
});

test("Phase 5.5 — Optional audio engine SSR safety, idempotent interactive challenge XP & toast banner", async () => {
  await useAppStore.getState().bootstrap();

  // Audio engine must never throw in Node SSR
  labAudio.setEnabled(true);
  labAudio.play("mission_complete");
  labAudio.play("achievement");
  labAudio.setEnabled(false);
  labAudio.play("select");
  assert.equal(labAudio.isEnabled(), false);
  assert.equal(DEFAULT_APP_PREFERENCES.soundEnabled, true);

  // Store interactive challenge XP idempotency
  const beforeXp = useAppStore.getState().profile?.totalXP ?? 0;
  const first = await useAppStore.getState().completeInteractiveChallenge("M04", 35);
  assert.equal(first.xpAwarded, 35);
  assert.equal(useAppStore.getState().profile?.totalXP, beforeXp + 35);
  assert.ok(useAppStore.getState().completedInteractiveChallenges.includes("M04"));

  // Second completion of same mission challenge awards 0 duplicate XP
  const second = await useAppStore.getState().completeInteractiveChallenge("M04", 35);
  assert.equal(second.xpAwarded, 0);
  assert.equal(useAppStore.getState().profile?.totalXP, beforeXp + 35);

  // AchievementToastBanner renders cleanly when toast queued
  useAppStore.setState({ recentAchievementToast: ["A01"] });
  const toastHtml = renderToStaticMarkup(
    React.createElement(AchievementToastBanner, {
      achievementIds: ["A01"],
      reducedMotion: false,
      onDismiss: () => {},
    })
  );
  assert.ok(toastHtml.includes("Achievement Unlocked"));
  assert.ok(toastHtml.includes("Token Explorer"));
  useAppStore.getState().dismissAchievementToast();
  assert.equal(useAppStore.getState().recentAchievementToast.length, 0);
});

test("Phase 5.6 — SSR renders 3D rooms, all 10 interactive challenges, Lab & Settings cleanly", async () => {
  const { tokenizerOutput, baselineForward } = await createBaselineContext();

  // M02 EmbeddingUniverse3D + EmbeddingUniverseRoom render cleanly in SSR
  const m023dHtml = renderToStaticMarkup(
    React.createElement(EmbeddingUniverse3D, {
      tokens: tokenizerOutput.tokens,
      tokenVectors: baselineForward.tokenEmbeddings,
      combinedVectors: baselineForward.combinedEmbeddings,
      selectedIndex: 1,
      compareIndex: 0,
      pairCosineCombined: 0.25,
      pairCosineToken: 0.15,
      reducedMotion: false,
      onSelectToken: () => {},
      onFallbackTo2D: () => {},
    })
  );
  assert.ok(m023dHtml.includes("d0, d1, d2"));
  assert.ok(m023dHtml.includes("8D"));

  const m02RoomHtml = renderToStaticMarkup(React.createElement(EmbeddingUniverseRoom));
  assert.ok(m02RoomHtml.length > 0);

  // M06 View with MultiHeadControl3D
  const m06Vm = buildMultiHeadViewModel({
    tokenizerOutput,
    activeForward: baselineForward,
    baselineForward,
    blockIndex: 0,
    selectedTokenIndex: 1,
    experimentEnabled: false,
  });
  assert.ok(m06Vm);
  const m06Html = renderToStaticMarkup(
    React.createElement(MultiHeadView, {
      vm: m06Vm!,
      learningLevel: "investigator",
      onSelectToken: () => {},
      onSelectBlock: () => {},
    })
  );
  assert.ok(m06Html.includes("3D Dual-Head Parallel Chambers"));

  // M07 View with TransformerBlock3D
  const m07Vm = buildTransformerBlockLabViewModel({
    tokenizerOutput,
    activeForward: baselineForward,
    blockIndex: 0,
    selectedTokenIndex: 1,
  });
  assert.ok(m07Vm);
  const m07Html = renderToStaticMarkup(
    React.createElement(TransformerBlockView, {
      vm: m07Vm!,
      learningLevel: "investigator",
      activeStageIndex: 3,
      animationStatus: "idle",
      onSelectToken: () => {},
      onSelectBlock: () => {},
      onSelectStage: () => {},
      onTogglePlay: () => {},
      onRestart: () => {},
    })
  );
  assert.ok(m07Html.includes("Elevated Residual Skip Highways"));

  // All 10 Interactive Challenges render cleanly with live Transformer tensors
  const allMissionIds: MissionId[] = [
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
  for (const id of allMissionIds) {
    const chHtml = renderToStaticMarkup(
      React.createElement(InteractiveMissionChallenge, {
        missionId: id,
        fallbackTokenizerOutput: tokenizerOutput,
        fallbackBaselineForward: baselineForward,
        fallbackActiveForward: baselineForward,
      })
    );
    assert.ok(chHtml.includes("Interactive Lab Challenge"), `Challenge ${id} failed to render`);
    assert.ok(chHtml.includes("Optional"), `Challenge ${id} must remain clearly optional`);
  }

  // LaboratoryScreen & SettingsScreen render sound controls + zero day streak language
  const labHtml = renderToStaticMarkup(React.createElement(LaboratoryScreen));
  assert.ok(labHtml.includes("Lab Challenge"));
  assert.ok(!/day streak|daily login/i.test(labHtml));

  const settingsHtml = renderToStaticMarkup(React.createElement(SettingsScreen));
  assert.ok(settingsHtml.includes("Optional Sound Effects"));
});
