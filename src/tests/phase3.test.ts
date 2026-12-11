import assert from "node:assert/strict";
import { describe, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LiveMissionInspectorBody } from "../components/inspector/TechnicalInspector";
import { getMissionById, MISSIONS } from "../modules/learning/data/missions";
import { DEFAULT_TRANSFORMER_CONFIG, MissionId } from "../modules/shared/types";
import { useAppStore } from "../modules/state/appStore";
import { MiniatureTransformerEngine } from "../modules/transformer/engine";
import { buildAttentionArenaViewModel } from "../modules/visualization/attention/attentionArenaModel";
import { CausalMaskingView } from "../modules/visualization/rooms/CausalMaskingRoom";
import { FeedForwardView } from "../modules/visualization/rooms/FeedForwardRoom";
import { GenerationSimulatorView } from "../modules/visualization/rooms/GenerationSimulatorRoom";
import { MultiHeadView } from "../modules/visualization/rooms/MultiHeadRoom";
import { PredictionTerminalView } from "../modules/visualization/rooms/PredictionTerminalRoom";
import {
  buildEmbeddingUniverseViewModel,
  buildFeedForwardRoomViewModel,
  buildGenerationStepSummary,
  buildMultiHeadViewModel,
  buildPositionLabViewModel,
  buildPredictionTerminalViewModel,
  buildSwappedSentence,
  buildTokenFactoryViewModel,
  buildTransformerBlockLabViewModel,
} from "../modules/visualization/rooms/roomAdapters";
import { TransformerBlockView } from "../modules/visualization/rooms/TransformerBlockRoom";
import { LaboratoryScreen } from "../screens/LaboratoryScreen";

function assertClose(actual: number, expected: number, eps = 1e-4, label = "value"): void {
  const diff = Math.abs(actual - expected);
  assert.ok(
    diff <= eps,
    `${label}: expected ${expected} ± ${eps}, got ${actual} (diff=${diff})`
  );
}

const DEFAULT_TEXT = "The pizza is delicious.";

describe("Phase 3 — Complete Transformer Learning Rooms (M01–M10)", () => {
  test("M01 Token Factory: live BPE tokens, exact UTF-16 spans, and merge-step progression", async () => {
    const store = useAppStore.getState();
    await store.runSentenceComputation(DEFAULT_TEXT);
    const s = useAppStore.getState();
    assert.ok(s.tokenizerOutput, "Expected live tokenizerOutput");

    const vm = buildTokenFactoryViewModel(s.tokenizerOutput, 1);
    assert.ok(vm, "Expected TokenFactoryViewModel");
    assert.equal(vm.tokenizerVersion, "edu-bpe-1.0");
    assert.equal(vm.tokenCount, 5);
    assert.equal(vm.selectedToken.text, " pizza");
    assert.equal(
      DEFAULT_TEXT.slice(vm.selectedToken.startOffset, vm.selectedToken.endOffset),
      vm.selectedToken.text
    );
    assert.ok(vm.mergeSteps.length > 0, "Expected at least one BPE merge step");
    const lastMerge = vm.mergeSteps[vm.mergeSteps.length - 1];
    assert.deepEqual(
      lastMerge.tokensAfter,
      vm.tokens.map((t) => t.text)
    );
  });

  test("M02 Embedding Universe: exact 128x8 lookup, cosine matrix, and transparent 3D projection (d0,d1,d2)", async () => {
    const store = useAppStore.getState();
    await store.runSentenceComputation(DEFAULT_TEXT);
    await store.fetchParameterSnapshot();
    const s = useAppStore.getState();
    assert.ok(s.tokenizerOutput && s.activeForward && s.parameterSnapshot);

    const pizzaId = s.tokenizerOutput.tokens[1].id;
    const vm = buildEmbeddingUniverseViewModel({
      tokenizerOutput: s.tokenizerOutput,
      activeForward: s.activeForward,
      parameterSnapshot: s.parameterSnapshot,
      selectedTokenIndex: 1,
      compareTokenIndex: 3,
      vocabRowId: pizzaId,
    });
    assert.ok(vm, "Expected EmbeddingUniverseViewModel");
    assert.equal(vm.tokenEmbedding.length, 8);
    assert.equal(vm.projectedPoints3D.length, vm.tokens.length);

    // Verify 3D projection is exact first 3 coordinates (d0, d1, d2) of combined 8D embedding
    for (let i = 0; i < vm.tokens.length; i++) {
      assertClose(vm.projectedPoints3D[i].x, s.activeForward.combinedEmbeddings[i][0], 1e-6);
      assertClose(vm.projectedPoints3D[i].y, s.activeForward.combinedEmbeddings[i][1], 1e-6);
      assertClose(vm.projectedPoints3D[i].z, s.activeForward.combinedEmbeddings[i][2], 1e-6);
    }

    // Verify parameter snapshot row matches active token embedding exactly
    assert.ok(vm.vocabRowVector);
    for (let d = 0; d < 8; d++) {
      assertClose(vm.vocabRowVector[d], vm.tokenEmbedding[d], 1e-6, `E_token[${pizzaId}][${d}]`);
    }

    // Cosine similarity matrix must have diagonal 1.0 and be symmetric
    for (let r = 0; r < vm.tokens.length; r++) {
      assertClose(vm.sentenceCosineMatrix[r][r], 1.0, 1e-5, `cos[${r},${r}]`);
      for (let c = 0; c < vm.tokens.length; c++) {
        assertClose(
          vm.sentenceCosineMatrix[r][c],
          vm.sentenceCosineMatrix[c][r],
          1e-5,
          `symmetry[${r},${c}]`
        );
      }
    }
  });

  test("M03 Position Laboratory: element-wise E_token + E_pos = X0 and real rearranged-order recomputation", async () => {
    const store = useAppStore.getState();
    await store.runSentenceComputation("The cat sat on the mat.");
    const before = useAppStore.getState();
    assert.ok(before.tokenizerOutput && before.activeForward);

    const vmBefore = buildPositionLabViewModel(before.tokenizerOutput, before.activeForward, 1);
    assert.ok(vmBefore);
    for (const term of vmBefore.additionTerms) {
      assertClose(
        term.tokenVal + term.posVal,
        term.sumVal,
        1e-5,
        `E_token + E_pos at d${term.dim}`
      );
    }

    const swapped = buildSwappedSentence(before.tokenizerOutput.tokens, 1, 2);
    assert.notEqual(swapped, "The cat sat on the mat.");
    await store.runSentenceComputation(swapped);
    const after = useAppStore.getState();
    assert.ok(after.activeForward);

    // Moving tokens into new positions must change combined embedding at index 1 and final logits
    const l2Diff = Math.sqrt(
      before.activeForward.logits.reduce(
        (acc, v, idx) => acc + (v - after.activeForward!.logits[idx]) ** 2,
        0
      )
    );
    assert.ok(l2Diff > 1e-4, `Expected non-zero logit shift after reordering, got ${l2Diff}`);
  });

  test("M05 Causal Masking Chamber: reuses Attention Arena outputs, enforces j > i = -Infinity / weight 0, renders SSR", async () => {
    const store = useAppStore.getState();
    await store.runSentenceComputation(DEFAULT_TEXT);
    const s = useAppStore.getState();
    assert.ok(s.tokenizerOutput && s.activeForward);

    const vm = buildAttentionArenaViewModel({
      tokenizerOutput: s.tokenizerOutput,
      activeForward: s.activeForward,
      baselineForward: s.baselineForward,
      blockIndex: 0,
      headIndex: 0,
      selectedTokenIndex: 1,
      comparedKeyIndex: 0,
      experimentEnabled: false,
    });
    assert.ok(vm);
    assert.equal(vm.visibleCount, 2);
    assert.equal(vm.blockedCount, 3);
    assertClose(vm.selectedWeightSum, 1.0, 1e-5);
    for (let j = 2; j < vm.sequenceLength; j++) {
      assert.equal(vm.selectedMaskedScores[j], Number.NEGATIVE_INFINITY);
      assert.equal(vm.selectedWeights[j], 0);
    }

    const html = renderToStaticMarkup(
      React.createElement(CausalMaskingView, {
        vm,
        learningLevel: "investigator",
        onSelectToken: () => {},
        onSelectBlock: () => {},
        onSelectHead: () => {},
      })
    );
    assert.ok(html.includes("Lower-Triangular Causal Mask Matrix"));
    assert.ok(html.includes("Blocked (future)"));
    assert.ok(html.includes("67.7%") || html.includes("67.66") || html.includes("0.6766"));
  });

  test("M06 Multi-Head Control Room: independent Head 0 & Head 1 outputs concatenate exactly and project via W_O", async () => {
    const store = useAppStore.getState();
    await store.runSentenceComputation(DEFAULT_TEXT);
    const s = useAppStore.getState();
    assert.ok(s.tokenizerOutput && s.activeForward);

    const vm = buildMultiHeadViewModel({
      tokenizerOutput: s.tokenizerOutput,
      activeForward: s.activeForward,
      baselineForward: s.baselineForward,
      blockIndex: 0,
      selectedTokenIndex: 2,
      experimentEnabled: false,
    });
    assert.ok(vm);
    assert.equal(vm.heads.length, 2);
    assert.equal(vm.concatenatedOutput.length, 8);
    assert.equal(vm.finalProjectedOutput.length, 8);
    assert.ok(vm.headWeightL1Divergence > 1e-4, "Head 0 and Head 1 should attend differently");

    // Concatenation must equal [O_0[0..3], O_1[0..3]]
    for (let d = 0; d < 4; d++) {
      assertClose(vm.concatenatedOutput[d], vm.heads[0].selectedHeadOutput[d], 1e-6);
      assertClose(vm.concatenatedOutput[4 + d], vm.heads[1].selectedHeadOutput[d], 1e-6);
    }

    const html = renderToStaticMarkup(
      React.createElement(MultiHeadView, {
        vm,
        learningLevel: "architect",
        onSelectToken: () => {},
        onSelectBlock: () => {},
      })
    );
    assert.ok(html.includes("Head 0"));
    assert.ok(html.includes("Head 1"));
    assert.ok(html.includes("Head Concatenation &amp; Output Projection"));
  });

  test("M07 Transformer Block Lab: Pre-LN pipeline, exact residuals (X + Attn, X1 + FFN), Block 0->1 handoff", async () => {
    const store = useAppStore.getState();
    await store.runSentenceComputation(DEFAULT_TEXT);
    const s = useAppStore.getState();
    assert.ok(s.tokenizerOutput && s.activeForward);

    const vm0 = buildTransformerBlockLabViewModel({
      tokenizerOutput: s.tokenizerOutput,
      activeForward: s.activeForward,
      blockIndex: 0,
      selectedTokenIndex: 1,
    });
    const vm1 = buildTransformerBlockLabViewModel({
      tokenizerOutput: s.tokenizerOutput,
      activeForward: s.activeForward,
      blockIndex: 1,
      selectedTokenIndex: 1,
    });
    assert.ok(vm0 && vm1);

    // Verify exact Residual 1 and Residual 2 equations in Block 0
    for (let d = 0; d < 8; d++) {
      assertClose(
        vm0.blockInput[d] + vm0.attentionOutput[d],
        vm0.residual1Output[d],
        1e-5,
        `Block0 Res1[d${d}]`
      );
      assertClose(
        vm0.residual1Output[d] + vm0.ffnOutput[d],
        vm0.residual2Output[d],
        1e-5,
        `Block0 Res2[d${d}]`
      );
      // Verify Block 1 input is exact Block 0 output
      assertClose(vm1.blockInput[d], vm0.residual2Output[d], 1e-6, `Block1 Input[d${d}]`);
    }

    const html = renderToStaticMarkup(
      React.createElement(TransformerBlockView, {
        vm: vm0,
        learningLevel: "investigator",
        activeStageIndex: 3,
        animationStatus: "paused",
        onSelectToken: () => {},
        onSelectBlock: () => {},
        onSelectStage: () => {},
        onTogglePlay: () => {},
        onRestart: () => {},
      })
    );
    assert.ok(html.includes("Pre-LayerNorm Transformer Block"));
    assert.ok(html.includes("Residual 1 Element-Wise Sum"));
  });

  test("M08 Feed-Forward Processing Room: 8D->32D->8D matches exact W1/b1 dot product & GELU tanh", async () => {
    const store = useAppStore.getState();
    await store.runSentenceComputation(DEFAULT_TEXT);
    await store.fetchParameterSnapshot();
    const s = useAppStore.getState();
    assert.ok(s.tokenizerOutput && s.activeForward && s.parameterSnapshot);

    const vm = buildFeedForwardRoomViewModel({
      tokenizerOutput: s.tokenizerOutput,
      activeForward: s.activeForward,
      parameterSnapshot: s.parameterSnapshot,
      blockIndex: 0,
      selectedTokenIndex: 1,
      selectedNeuronIndex: 5,
    });
    assert.ok(vm);
    assert.equal(vm.input8D.length, 8);
    assert.equal(vm.hiddenPreGelu32D.length, 32);
    assert.equal(vm.hiddenPostGelu32D.length, 32);
    assert.equal(vm.output8D.length, 8);
    assert.equal(vm.positiveNeuronCount + vm.suppressedNeuronCount, 32);

    // Cross-check real parameter snapshot W1[:, 5] and b1[5] against pre-activation hiddenState[1][5]
    assert.ok(vm.selectedNeuron.w1Column && vm.selectedNeuron.b1Scalar !== null);
    let dot = vm.selectedNeuron.b1Scalar;
    for (let d = 0; d < 8; d++) {
      dot += vm.input8D[d] * vm.selectedNeuron.w1Column[d];
    }
    assertClose(dot, vm.selectedNeuron.preActivation, 1e-4, "FFN W1[:,5] dot product");

    const html = renderToStaticMarkup(
      React.createElement(FeedForwardView, {
        vm,
        learningLevel: "architect",
        onSelectToken: () => {},
        onSelectBlock: () => {},
        onSelectNeuron: () => {},
      })
    );
    assert.ok(html.includes("Position-Wise Feed-Forward Network"));
    assert.ok(html.includes("32-Neuron Hidden Expansion"));
  });

  test("M09 Prediction Terminal: logits vs probabilities, temperature sharpening/flattening, greedy & sampling", async () => {
    const store = useAppStore.getState();
    await store.runSentenceComputation(DEFAULT_TEXT);
    const s = useAppStore.getState();
    assert.ok(s.tokenizerOutput && s.activeForward);

    const vmLowT = buildPredictionTerminalViewModel({
      tokenizerOutput: s.tokenizerOutput,
      activeForward: s.activeForward,
      temperature: 0.25,
      strategy: "greedy",
      seed: 42,
    });
    const vmHighT = buildPredictionTerminalViewModel({
      tokenizerOutput: s.tokenizerOutput,
      activeForward: s.activeForward,
      temperature: 2.0,
      strategy: "sampling",
      seed: 42,
    });
    assert.ok(vmLowT && vmHighT);
    assert.equal(vmLowT.logits.length, 128);
    assertClose(vmLowT.probabilitySum, 1.0, 1e-5, "Low-T probability sum");
    assertClose(vmHighT.probabilitySum, 1.0, 1e-5, "High-T probability sum");
    assert.equal(vmLowT.selectedTokenId, vmLowT.topCandidates[0].tokenId, "Greedy picks rank #1");
    assert.ok(
      vmLowT.entropyBits < vmHighT.entropyBits,
      `Expected lower entropy at T=0.25 (${vmLowT.entropyBits}) than T=2.0 (${vmHighT.entropyBits})`
    );

    // Deterministic sampling check: same seed yields identical token
    const vmHighTRepeat = buildPredictionTerminalViewModel({
      tokenizerOutput: s.tokenizerOutput,
      activeForward: s.activeForward,
      temperature: 2.0,
      strategy: "sampling",
      seed: 42,
    });
    assert.equal(vmHighTRepeat?.selectedTokenId, vmHighT.selectedTokenId);

    const html = renderToStaticMarkup(
      React.createElement(PredictionTerminalView, {
        vm: vmLowT,
        learningLevel: "investigator",
        onChangeStrategy: () => {},
        onChangeTemperature: () => {},
        onChangeSeed: () => {},
      })
    );
    assert.ok(html.includes("Raw Logits vs. Softmax Probabilities"));
    assert.ok(html.includes("Softmax Temperature (T)"));
  });

  test("M10 Generation Simulator: real repeated full forward passes (no KV cache), step replay, and context limit", async () => {
    const store = useAppStore.getState();
    await store.runSentenceComputation(DEFAULT_TEXT);
    await store.runGeneration({
      maxNewTokens: 4,
      strategy: "greedy",
      temperature: 1.0,
      seed: 42,
    });
    const s = useAppStore.getState();
    assert.ok(s.tokenizerOutput && s.generationOutput);
    assert.ok(s.generationOutput.steps.length >= 1 && s.generationOutput.steps.length <= 4);

    // Verify each generation step feeds a strictly longer sequence (full forward pass, no KV cache)
    const promptLen = s.tokenizerOutput.tokenCount;
    const genOut = s.generationOutput;
    for (let idx = 0; idx < genOut.steps.length; idx++) {
      const genStep = genOut.steps[idx];
      assert.equal(genStep.inputTokenIds.length, promptLen + idx);
      const summary = buildGenerationStepSummary(genOut, idx);
      assert.ok(summary);
      assert.equal(summary.selectedTokenId, genStep.selectedTokenId);
      assert.ok(summary.topCandidates.length > 0);
    }

    // Verify context_limit termination when requesting beyond maxSequenceLength (16)
    await store.runGeneration({
      maxNewTokens: 20,
      strategy: "greedy",
      temperature: 1.0,
      seed: 42,
    });
    const fullCtx = useAppStore.getState().generationOutput;
    assert.ok(fullCtx);
    assert.ok(fullCtx.finalSequence.length <= DEFAULT_TRANSFORMER_CONFIG.maximumSequenceLength);
    assert.ok(
      fullCtx.finishReason === "context_limit" || fullCtx.finishReason === "eos",
      `Expected context_limit or eos, got ${fullCtx.finishReason}`
    );

    const html = renderToStaticMarkup(
      React.createElement(GenerationSimulatorView, {
        promptTokens: s.tokenizerOutput.tokens,
        maxContextLength: 16,
        generationOutput: s.generationOutput,
        generating: false,
        generationError: null,
        learningLevel: "architect",
        maxNewTokens: 4,
        strategy: "greedy",
        temperature: 1.0,
        seed: 42,
        activeStepIndex: 0,
        animationStatus: "idle",
        onChangeMaxNewTokens: () => {},
        onChangeStrategy: () => {},
        onChangeTemperature: () => {},
        onChangeSeed: () => {},
        onRunGeneration: () => {},
        onSelectStep: () => {},
        onTogglePlay: () => {},
        onRestart: () => {},
      })
    );
    assert.ok(html.includes("complete full forward pass per step (no KV cache)"));
    assert.ok(html.includes("Generation Timeline Replay"));
  });

  test("Adaptive Technical Inspector: all 10 missions render live data across Explorer/Investigator/Architect with 0 model reruns", async () => {
    const store = useAppStore.getState();
    await store.runSentenceComputation(DEFAULT_TEXT);
    const beforeCount = useAppStore.getState().forwardPassCount;

    await store.setLearningLevel("explorer");
    await store.setLearningLevel("investigator");
    await store.setLearningLevel("architect");
    assert.equal(
      useAppStore.getState().forwardPassCount,
      beforeCount,
      "Switching learning levels must never trigger a forward pass rerun"
    );

    const s = useAppStore.getState();
    const nonM04: MissionId[] = ["M01", "M02", "M03", "M05", "M06", "M07", "M08", "M09", "M10"];
    for (const id of nonM04) {
      const mission = getMissionById(id);
      for (const level of ["explorer", "investigator", "architect"] as const) {
        const html = renderToStaticMarkup(
          React.createElement(LiveMissionInspectorBody, {
            mission,
            fallbackStep: mission.steps[0],
            learningLevel: level,
            sentence: DEFAULT_TEXT,
            maxSeqLen: 16,
            tokenizerOutput: s.tokenizerOutput,
            activeForward: s.activeForward,
            generationOutput: s.generationOutput,
            selectedTokenIndex: 1,
            selectedBlockIndex: 0,
            selectedHeadIndex: 0,
            activeOperationInspection: null,
            inspectTraceOperation: async () => {},
          })
        );
        assert.ok(html.includes("Live Computation Snapshot"), `${id}/${level} missing snapshot`);
        if (level === "architect") {
          assert.ok(html.includes("Computation Trace (43 ops)"), `${id} architect missing 43-op trace`);
        }
      }
    }

    // Verify LaboratoryScreen responsive shell renders cleanly with all 10 chambers listed
    const labHtml = renderToStaticMarkup(React.createElement(LaboratoryScreen));
    for (const m of MISSIONS) {
      assert.ok(labHtml.includes(m.missionId), `LaboratoryScreen missing chamber ${m.missionId}`);
    }
  });

  test("Phase 2 Review §3.B/C + M04 Regression: multi-parameter experiment reset equality & rapid sentence trace cleanup", async () => {
    // 1. Direct engine parameter-array equality check across combined WQ + WK + WV + bQ + head ablation
    const engine = new MiniatureTransformerEngine();
    await engine.initialize(DEFAULT_TRANSFORMER_CONFIG);
    const baselineParams = engine.getBaselineParametersSnapshot();
    assert.ok(baselineParams);

    const tokRes = await engine.tokenize(DEFAULT_TEXT);
    assert.equal(tokRes.success, true);
    if (!tokRes.success) return;

    const baseRun = engine.runForwardSync(tokRes.data.tokenIds, true);
    assert.equal(baseRun.success, true);
    if (!baseRun.success) return;

    const expRes = engine.applyAttentionExperiment({
      enabled: true,
      blockIndex: 0,
      queryScale: 1.75,
      keyScale: 0.6,
      valueScale: 1.35,
      queryBiasShift: 0.45,
      ablatedHead: 1,
    });
    assert.equal(expRes.success, true);

    const expRun = engine.runForwardSync(tokRes.data.tokenIds, true);
    assert.equal(expRun.success, true);
    if (!expRun.success) return;

    // Confirm experiment changed logits while baseline parameters remained intact
    const expLogitDiff = Math.max(
      ...baseRun.data.logits.map((v: number, idx: number) => Math.abs(v - expRun.data.logits[idx]))
    );
    assert.ok(expLogitDiff > 1e-3, "Combined experiment must visibly alter model output");

    // Reset and verify bit-for-bit equality across ALL Block 0 & Block 1 attention parameter arrays
    const resetRes = await engine.resetExperiment();
    assert.equal(resetRes.success, true);
    const restoredParams = engine.getActiveParametersSnapshot();
    assert.ok(restoredParams);
    if (!baselineParams || !restoredParams) return;
    type BlockParams = (typeof baselineParams.blocks)[number];
    for (let b = 0; b < 2; b++) {
      const baseBlock: BlockParams = baselineParams.blocks[b];
      const restBlock: BlockParams = restoredParams.blocks[b];
      assert.deepEqual(restBlock.attention.WQ, baseBlock.attention.WQ);
      assert.deepEqual(restBlock.attention.WK, baseBlock.attention.WK);
      assert.deepEqual(restBlock.attention.WV, baseBlock.attention.WV);
      assert.deepEqual(restBlock.attention.WO, baseBlock.attention.WO);
      assert.deepEqual(restBlock.attention.bQ, baseBlock.attention.bQ);
      assert.deepEqual(restBlock.attention.bK, baseBlock.attention.bK);
      assert.deepEqual(restBlock.attention.bV, baseBlock.attention.bV);
      assert.deepEqual(restBlock.attention.bO, baseBlock.attention.bO);
    }

    // 2. Rapid sentence switching trace cleanup + M04 exact numerical regression
    const sentences = ["The cat sat.", "A small dog runs.", DEFAULT_TEXT];
    await Promise.all(sentences.map((txt) => useAppStore.getState().runSentenceComputation(txt)));
    const finalState = useAppStore.getState();
    assert.equal(finalState.sentence, DEFAULT_TEXT);
    assert.equal(finalState.generationOutput, null, "New sentence run must clear stale generationOutput");
    assert.equal(finalState.activeForward?.trace.length, 43, "Trace count must remain exactly 43 ops");

    // M04 Attention Arena regression check for " pizza" (position 1, Block 0, Head 0)
    const m04Vm = buildAttentionArenaViewModel({
      tokenizerOutput: finalState.tokenizerOutput!,
      activeForward: finalState.activeForward!,
      baselineForward: finalState.baselineForward,
      blockIndex: 0,
      headIndex: 0,
      selectedTokenIndex: 1,
      comparedKeyIndex: 0,
      experimentEnabled: false,
    });
    assert.ok(m04Vm);
    assertClose(m04Vm.selectedWeights[0], 0.6766, 1e-3, "M04 regression weight[0]");
    assertClose(m04Vm.selectedWeights[1], 0.3234, 1e-3, "M04 regression weight[1]");
    assert.equal(m04Vm.selectedWeights[2], 0);
    assert.equal(m04Vm.selectedWeights[3], 0);
    assert.equal(m04Vm.selectedWeights[4], 0);
  });
});
