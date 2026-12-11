import assert from "node:assert/strict";
import { describe, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_TRANSFORMER_CONFIG } from "../modules/shared/types";
import { useAppStore } from "../modules/state/appStore";
import { MiniatureTransformerEngine } from "../modules/transformer/engine";
import { stableSoftmaxRow } from "../modules/transformer/math/ops";
import { calculateProbabilities } from "../modules/transformer/prediction/prediction";
import { tokenizeText } from "../modules/transformer/tokenizer/bpeTokenizer";
import {
  ATTENTION_ARENA_STAGES,
  buildAttentionArenaViewModel,
  getStageExplanation,
} from "../modules/visualization/attention/attentionArenaModel";
import { TransformerWorkerClient } from "../modules/worker/workerClient";
import { LaboratoryScreen } from "../screens/LaboratoryScreen";

function assertClose(actual: number, expected: number, eps = 1e-5, label = "value"): void {
  const diff = Math.abs(actual - expected);
  assert.ok(
    diff <= eps,
    `${label}: expected ${expected} ± ${eps}, got ${actual} (diff=${diff})`
  );
}

// ============================================================================
// A. PHASE 1 HARDENING CHECKS (7 Review Items)
// ============================================================================
describe("Phase 1 Hardening Checks", () => {
  test("1. All-masked softmax row is rejected with INVALID_ATTENTION_MASK", () => {
    const res = stableSoftmaxRow([
      Number.NEGATIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ]);
    assert.equal(res.success, false);
    if (!res.success) {
      assert.equal(res.error.code, "INVALID_ATTENTION_MASK");
    }
  });

  test("2. Temperature edge cases reject zero, negative, NaN, and Infinity", () => {
    const logits = [0.2, -0.5, 1.1, 0.0];
    for (const badTemp of [0, -1, -0.001, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const res = calculateProbabilities(logits, badTemp);
      assert.equal(res.success, false, `Expected failure for temperature=${badTemp}`);
      if (!res.success) {
        assert.equal(res.error.code, "INVALID_INPUT");
      }
    }
  });

  test("3. Unicode surrogate pairs preserve exact UTF-16 character offsets", () => {
    const text = "Hi 🍕 ok";
    const res = tokenizeText(text, 16);
    assert.equal(res.success, true);
    if (!res.success) return;

    assert.equal(res.data.unknownTokenCount, 1);
    const emojiToken = res.data.tokens.find((t) => t.id === 1);
    assert.ok(emojiToken, "Expected <UNK> token for 🍕");
    assert.equal(emojiToken.text, "🍕");
    // "Hi " is 3 UTF-16 code units; 🍕 is a surrogate pair (2 UTF-16 code units -> [3, 5))
    assert.equal(emojiToken.startOffset, 3);
    assert.equal(emojiToken.endOffset, 5);

    for (const tok of res.data.tokens) {
      assert.equal(
        text.slice(tok.startOffset, tok.endOffset),
        tok.text,
        `Offset slice mismatch for token ${JSON.stringify(tok.text)}`
      );
    }
  });

  test("4. Full-context generation stops safely at maximumSequenceLength", async () => {
    const engine = new MiniatureTransformerEngine();
    await engine.initialize(DEFAULT_TRANSFORMER_CONFIG);

    // 14 tokens -> asking for 5 new tokens must stop at 16 with finishReason="context_limit"
    const seq14 = [79, 89, 84, 98, 67, 79, 89, 84, 98, 67, 79, 89, 84, 98];
    const gen14 = await engine.generate({
      inputTokenIds: seq14,
      maxNewTokens: 5,
      strategy: "greedy",
      temperature: 1.0,
      seed: 42,
    });
    assert.equal(gen14.success, true);
    if (gen14.success) {
      assert.ok(gen14.data.finalSequence.length <= 16);
      if (gen14.data.finishReason !== "eos") {
        assert.equal(gen14.data.finishReason, "context_limit");
        assert.equal(gen14.data.finalSequence.length, 16);
      }
    }

    // Already at full 16-token context -> 0 new tokens, context_limit
    const seq16 = [...seq14, 67, 67];
    const gen16 = await engine.generate({
      inputTokenIds: seq16,
      maxNewTokens: 3,
      strategy: "greedy",
      temperature: 1.0,
      seed: 42,
    });
    assert.equal(gen16.success, true);
    if (gen16.success) {
      assert.equal(gen16.data.finishReason, "context_limit");
      assert.equal(gen16.data.generatedTokenIds.length, 0);
      assert.equal(gen16.data.finalSequence.length, 16);
    }
  });

  test("5. Worker disposal releases resources and rejects subsequent calls", async () => {
    const client = new TransformerWorkerClient({ disableWorker: true });
    const initRes = await client.initializeModel(DEFAULT_TRANSFORMER_CONFIG);
    assert.equal(initRes.success, true);
    assert.equal(client.isDisposed(), false);

    client.dispose();
    assert.equal(client.isDisposed(), true);

    const afterDispose = await client.tokenize("The pizza is delicious.");
    assert.equal(afterDispose.success, false);
    if (!afterDispose.success) {
      assert.equal(afterDispose.error.code, "WORKER_ERROR");
    }
  });

  test("6. Rapid session rotation rejects stale worker responses", async () => {
    const client = new TransformerWorkerClient({ disableWorker: true });
    await client.initializeModel(DEFAULT_TRANSFORMER_CONFIG);

    const firstSession = client.getSessionId();
    const p1 = client.tokenize("The dog runs.");
    const secondSession = client.rotateSession();
    assert.notEqual(firstSession, secondSession);

    const r1 = await p1;
    assert.equal(r1.success, false);
    if (!r1.success) {
      assert.equal(r1.error.code, "STALE_RESPONSE");
    }

    const r2 = await client.tokenize("The pizza is delicious.");
    assert.equal(r2.success, true);
    client.dispose();
  });

  test("7. Trace lifecycle clears old tensor references on new forward pass and dispose", async () => {
    const engine = new MiniatureTransformerEngine();
    await engine.initialize(DEFAULT_TRANSFORMER_CONFIG);

    const tok1 = await engine.tokenize("The pizza is delicious.");
    assert.equal(tok1.success, true);
    if (!tok1.success) return;
    const fwd1 = await engine.forward(tok1.data.tokenIds, true);
    assert.equal(fwd1.success, true);
    if (!fwd1.success) return;

    const firstScoreOp = fwd1.data.trace.find((t) => t.operationType === "SOFTMAX")!;
    const insp1 = await engine.inspect(firstScoreOp.operationId);
    assert.equal(insp1.success, true);
    if (insp1.success) {
      assert.deepEqual(insp1.data.output.shape, [2, 5, 5]);
    }

    // Second shorter forward pass must overwrite/release the 5x5 trace tensors with 2x2
    const tok2 = await engine.tokenize("Hi.");
    assert.equal(tok2.success, true);
    if (!tok2.success) return;
    const fwd2 = await engine.forward(tok2.data.tokenIds, true);
    assert.equal(fwd2.success, true);
    if (!fwd2.success) return;

    const secondScoreOp = fwd2.data.trace.find((t) => t.operationType === "SOFTMAX")!;
    const insp2 = await engine.inspect(secondScoreOp.operationId);
    assert.equal(insp2.success, true);
    if (insp2.success) {
      assert.deepEqual(insp2.data.output.shape, [2, tok2.data.tokenCount, tok2.data.tokenCount]);
    }

    // Disposing engine releases all trace references
    await engine.dispose();
    const afterDispose = await engine.inspect(secondScoreOp.operationId);
    assert.equal(afterDispose.success, false);
    if (!afterDispose.success) {
      assert.equal(afterDispose.error.code, "OPERATION_NOT_FOUND");
    }
  });
});

// ============================================================================
// B. PHASE 2 ATTENTION ARENA INTEGRATION & E2E TESTS (12 Areas)
// ============================================================================
describe("Phase 2 — Live Attention Arena Integration & E2E Flow", () => {
  test("1-7. Full Critical User Journey on 'The pizza is delicious.' selecting ' pizza'", async () => {
    const store = useAppStore.getState();
    store.setSentence("The pizza is delicious.");
    await store.runSentenceComputation("The pizza is delicious.");

    const s1 = useAppStore.getState();
    assert.equal(s1.computationError, null);
    assert.ok(s1.tokenizerOutput, "Tokenizer output should be populated");
    assert.ok(s1.activeForward, "Forward pass output should be populated");
    assert.equal(s1.tokenizerOutput.tokenCount, 5);
    assert.deepEqual(
      s1.tokenizerOutput.tokens.map((t) => t.text),
      ["The", " pizza", " is", " delicious", "."]
    );
    assert.deepEqual(s1.tokenizerOutput.tokenIds, [79, 89, 84, 98, 67]);

    // 2. Select token " pizza" (index 1) -> must NOT rerun forward pass
    const countBeforeSelect = s1.forwardPassCount;
    s1.setSelectedTokenIndex(1);
    s1.setSelectedKeyIndex(0);
    assert.equal(useAppStore.getState().forwardPassCount, countBeforeSelect);

    const vm = buildAttentionArenaViewModel({
      tokenizerOutput: s1.tokenizerOutput,
      activeForward: s1.activeForward,
      baselineForward: s1.baselineForward,
      blockIndex: 0,
      headIndex: 0,
      selectedTokenIndex: 1,
      comparedKeyIndex: 0,
      experimentEnabled: false,
    });
    assert.ok(vm, "AttentionArenaViewModel must build cleanly");
    assert.equal(vm.selectedToken.text, " pizza");
    assert.equal(vm.selectedToken.id, 89);

    // 3. Q/K/V inspection matches real tensors
    assert.equal(vm.fullQuery.length, 8);
    assert.equal(vm.fullKey.length, 8);
    assert.equal(vm.fullValue.length, 8);
    assert.equal(vm.selectedHeadQuery.length, 4);

    // 4. Scaled dot-product score matches Q[1] · K[0] / sqrt(4)
    const manualDot = vm.pairDotTerms.reduce((acc, t) => acc + t.qVal * t.kVal, 0);
    assertClose(vm.pairRawScore, manualDot, 1e-4, "pair raw dot product");
    assertClose(vm.pairScaledScore, manualDot / Math.sqrt(4), 1e-4, "pair scaled score");

    // 5. Causal masking for token index 1: j=0,1 visible; j=2,3,4 are -Infinity
    assert.equal(vm.visibleCount, 2);
    assert.equal(vm.blockedCount, 3);
    assert.ok(Number.isFinite(vm.selectedMaskedScores[0]));
    assert.ok(Number.isFinite(vm.selectedMaskedScores[1]));
    assert.equal(vm.selectedMaskedScores[2], Number.NEGATIVE_INFINITY);
    assert.equal(vm.selectedMaskedScores[3], Number.NEGATIVE_INFINITY);
    assert.equal(vm.selectedMaskedScores[4], Number.NEGATIVE_INFINITY);

    // 6. Softmax probabilities sum to 1 and future weights are exact 0
    assertClose(vm.selectedWeightSum, 1.0, 1e-5, "softmax row sum");
    assert.equal(vm.selectedWeights[2], 0);
    assert.equal(vm.selectedWeights[3], 0);
    assert.equal(vm.selectedWeights[4], 0);

    // 7. Weighted Value aggregation matches headOutputs[0][1]
    for (let d = 0; d < 4; d++) {
      const summed = vm.weightedValueContributions.reduce(
        (acc, row) => acc + row.weightedVector[d],
        0
      );
      assertClose(summed, vm.selectedHeadOutput[d], 1e-5, `headOutput[d=${d}]`);
    }
    assert.equal(vm.finalAttentionOutputForSelected.length, 8);
  });

  test("8-9. Technical Inspector modes & Animation playback execute ZERO duplicate forward passes", async () => {
    const s0 = useAppStore.getState();
    await s0.runSentenceComputation("The pizza is delicious.");
    const baselinePasses = useAppStore.getState().forwardPassCount;

    // Switch through all 3 learning levels
    for (const lvl of ["explorer", "investigator", "architect"] as const) {
      await useAppStore.getState().setLearningLevel(lvl);
    }
    assert.equal(
      useAppStore.getState().forwardPassCount,
      baselinePasses,
      "Switching learning levels must not rerun forward pass"
    );

    // Inspect live trace operation via worker
    const { tokenizerOutput, activeForward, baselineForward } = useAppStore.getState();
    assert.ok(tokenizerOutput && activeForward);
    const vm = buildAttentionArenaViewModel({
      tokenizerOutput,
      activeForward,
      baselineForward,
      blockIndex: 0,
      headIndex: 0,
      selectedTokenIndex: 1,
      comparedKeyIndex: 0,
      experimentEnabled: false,
    })!;

    // Verify all 3 modes produce distinct non-empty explanations for Softmax stage
    const softmaxStage = ATTENTION_ARENA_STAGES[5];
    const expExplorer = getStageExplanation(softmaxStage, "explorer", vm);
    const expInvestigator = getStageExplanation(softmaxStage, "investigator", vm);
    const expArchitect = getStageExplanation(softmaxStage, "architect", vm);
    assert.notEqual(expExplorer, expInvestigator);
    assert.notEqual(expInvestigator, expArchitect);

    // Live worker INSPECT_OPERATION
    const softmaxOpId = vm.stageOperationIds.softmax!;
    assert.ok(softmaxOpId);
    await useAppStore.getState().inspectTraceOperation(softmaxOpId);
    const inspected = useAppStore.getState().activeOperationInspection;
    assert.ok(inspected, "Active operation inspection should resolve");
    assert.equal(inspected.operation.operationType, "SOFTMAX");
    assert.deepEqual(inspected.output.shape, [2, 5, 5]);

    // Step/play/pause/restart through all 8 animation stages -> ZERO extra forward passes
    useAppStore.getState().setAnimationStatus("playing");
    for (let step = 0; step < ATTENTION_ARENA_STAGES.length; step++) {
      useAppStore.getState().setCurrentStep(step);
    }
    useAppStore.getState().setAnimationStatus("paused");
    useAppStore.getState().setCurrentStep(0);
    useAppStore.getState().setAnimationStatus("idle");

    assert.equal(
      useAppStore.getState().forwardPassCount,
      baselinePasses,
      "Animation playback & scrubbing must replay cached results without rerunning model"
    );
  });

  test("10. Experiment Mode isolates baseline parameters, produces real shifts, and resets cleanly", async () => {
    await useAppStore.getState().resetExperimentToBaseline();
    await useAppStore.getState().runSentenceComputation("The pizza is delicious.");

    const before = useAppStore.getState();
    assert.ok(before.baselineForward && before.tokenizerOutput);
    const savedBaselineOut = Array.from(
      before.baselineForward.blockDetails[0].attentionResult.finalOutput.data
    );

    // Mutate experimental W_Q scale to 2.5x
    await useAppStore.getState().updateExperiment({ queryScale: 2.5 });
    const afterExp = useAppStore.getState();
    assert.ok(afterExp.baselineForward && afterExp.activeForward && afterExp.tokenizerOutput);

    // Baseline must remain bit-identical
    const baselineAfter = Array.from(
      afterExp.baselineForward.blockDetails[0].attentionResult.finalOutput.data
    );
    assert.deepEqual(baselineAfter, savedBaselineOut, "Baseline must never be mutated");

    // Experimental output must show genuine numerical shift
    const expVm = buildAttentionArenaViewModel({
      tokenizerOutput: afterExp.tokenizerOutput,
      activeForward: afterExp.activeForward,
      baselineForward: afterExp.baselineForward,
      blockIndex: 0,
      headIndex: 0,
      selectedTokenIndex: 1,
      comparedKeyIndex: 0,
      experimentEnabled: true,
    })!;
    assert.equal(expVm.comparison.active, true);
    assert.ok(expVm.comparison.maxWeightDelta > 1e-4, "Query scale 2.5x should shift attention weights");
    assert.ok(expVm.comparison.outputL2Delta > 1e-4, "Query scale 2.5x should shift attention output");

    // Reset to baseline must restore exact zero delta
    await useAppStore.getState().resetExperimentToBaseline();
    const afterReset = useAppStore.getState();
    const resetVm = buildAttentionArenaViewModel({
      tokenizerOutput: afterReset.tokenizerOutput!,
      activeForward: afterReset.activeForward!,
      baselineForward: afterReset.baselineForward!,
      blockIndex: 0,
      headIndex: 0,
      selectedTokenIndex: 1,
      comparedKeyIndex: 0,
      experimentEnabled: afterReset.experimentOverrides.enabled,
    })!;
    assert.equal(resetVm.comparison.active, false);
    assert.equal(resetVm.comparison.maxWeightDelta, 0);
    assert.equal(resetVm.comparison.outputL2Delta, 0);
  });

  test("11. Rapid input changes reject stale computations and halt active animation", async () => {
    useAppStore.getState().setAnimationStatus("playing");
    const firstRun = useAppStore.getState().runSentenceComputation("The dog runs.");
    const secondRun = useAppStore.getState().runSentenceComputation("The pizza is delicious.");
    await Promise.all([firstRun, secondRun]);

    const finalState = useAppStore.getState();
    assert.equal(finalState.animationStatus, "idle");
    assert.equal(finalState.tokenizerOutput?.originalText, "The pizza is delicious.");
    assert.deepEqual(finalState.tokenizerOutput?.tokenIds, [79, 89, 84, 98, 67]);
  });

  test("12. Attention Arena UI & Responsive components render real computed values across all 8 stages and 3 learning levels", async () => {
    const { AttentionTokenArcStage } = await import(
      "../modules/visualization/attention/AttentionTokenArcStage"
    );
    const { AttentionStageVisuals } = await import(
      "../modules/visualization/attention/AttentionStageVisuals"
    );
    const { ExperimentControlDeck } = await import(
      "../modules/visualization/attention/ExperimentControlDeck"
    );

    await useAppStore.getState().resetExperimentToBaseline();
    await useAppStore.getState().runSentenceComputation("The pizza is delicious.");
    const state = useAppStore.getState();
    assert.ok(state.tokenizerOutput && state.activeForward);

    const vm = buildAttentionArenaViewModel({
      tokenizerOutput: state.tokenizerOutput,
      activeForward: state.activeForward,
      baselineForward: state.baselineForward,
      blockIndex: 0,
      headIndex: 0,
      selectedTokenIndex: 1, // " pizza"
      comparedKeyIndex: 0, // "The"
      experimentEnabled: false,
    })!;
    assert.ok(vm);

    // 1. Focal Token & Attention Arcs stage renders real token text, ID 89, and Blocked markers
    const arcHtml = renderToStaticMarkup(
      React.createElement(AttentionTokenArcStage, {
        vm,
        activeStage: "softmax",
        onSelectToken: () => {},
        onSelectKey: () => {},
      })
    );
    assert.ok(arcHtml.includes("␣pizza"), 'Missing live token "␣pizza" in arc stage');
    assert.ok(arcHtml.includes("ID 89"), "Missing real token ID 89 in arc stage");
    assert.ok(arcHtml.includes("Blocked"), "Missing causal mask Blocked label");
    assert.ok(
      arcHtml.includes(`${(vm.selectedWeights[1] * 100).toFixed(1)}%`),
      "Missing real computed softmax percentage in arc stage"
    );

    // 2. All 8 Attention Arena stages render cleanly across Explorer, Investigator, Architect
    for (const level of ["explorer", "investigator", "architect"] as const) {
      for (const stage of ATTENTION_ARENA_STAGES) {
        const stageHtml = renderToStaticMarkup(
          React.createElement(AttentionStageVisuals, {
            vm,
            stage,
            learningLevel: level,
            tokenizerOutput: state.tokenizerOutput,
            onSelectToken: () => {},
            onSelectKey: () => {},
          })
        );
        assert.ok(
          stageHtml.includes(stage.title.replace(/&/g, "&amp;")),
          `Stage ${stage.id} missing title in ${level} mode`
        );
        assert.ok(
          stageHtml.includes(stage.primaryOp),
          `Stage ${stage.id} missing primary operation ${stage.primaryOp}`
        );
      }
    }

    // 3. Experiment Control Deck renders live sliders and baseline comparison metrics
    const expHtml = renderToStaticMarkup(
      React.createElement(ExperimentControlDeck, {
        overrides: state.experimentOverrides,
        vm,
        computing: false,
        onUpdate: () => {},
        onReset: () => {},
      })
    );
    assert.ok(expHtml.includes("Query Scale (W_Q)"), "Missing Query Scale slider");
    assert.ok(expHtml.includes("Reset to Baseline"), "Missing Reset to Baseline button");
    assert.ok(expHtml.includes("Matches Baseline"), "Missing baseline match indicator");

    // 4. LaboratoryScreen shell renders responsive mobile chamber switcher & inspector wrapper
    const labHtml = renderToStaticMarkup(React.createElement(LaboratoryScreen));
    assert.ok(labHtml.includes("mobile-chamber-select"), "Missing mobile chamber switcher");
    assert.ok(labHtml.includes("xl:hidden"), "Missing responsive inspector wrapper");
  });
});
