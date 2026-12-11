import assert from "node:assert/strict";
import test, { describe } from "node:test";
import {
  DEFAULT_TRANSFORMER_CONFIG,
  TraceOperationType,
  TransformerConfig,
} from "../modules/shared/types";
import {
  calculateAttentionOutput,
  calculateAttentionScores,
  calculateAttentionWeights,
  calculateQKV,
  concatHeads,
  runSelfAttention,
  splitHeads,
} from "../modules/transformer/attention/selfAttention";
import { runTransformerBlock } from "../modules/transformer/blocks/transformerBlock";
import {
  combineEmbeddings,
  getPositionEmbeddings,
  getTokenEmbeddings,
} from "../modules/transformer/embeddings/embeddings";
import { MiniatureTransformerEngine } from "../modules/transformer/engine";
import { runFeedForward } from "../modules/transformer/feed-forward/feedForward";
import { applyCausalMask } from "../modules/transformer/masking/causalMask";
import {
  addMatrices,
  geluScalar,
  matmul,
  stableSoftmaxRow,
  tensorToMatrix2D,
} from "../modules/transformer/math/ops";
import { layerNorm } from "../modules/transformer/normalization/layerNorm";
import { initializeModelParameters } from "../modules/transformer/parameters/initializer";
import { createMulberry32 } from "../modules/transformer/parameters/prng";
import {
  calculateProbabilities,
  getTopCandidates,
  selectNextTokenGreedy,
  selectNextTokenSampling,
} from "../modules/transformer/prediction/prediction";
import { decodeTokenIds, tokenizeText } from "../modules/transformer/tokenizer/bpeTokenizer";
import { EDUCATIONAL_VOCAB, SPECIAL_TOKENS } from "../modules/transformer/tokenizer/vocab";
import { dispatchWorkerRequest } from "../modules/worker/dispatcher";
import { TransformerWorkerClient } from "../modules/worker/workerClient";

function assertClose(actual: number, expected: number, tol: number, label = "value"): void {
  const diff = Math.abs(actual - expected);
  assert.ok(
    diff <= tol,
    `${label}: expected ${expected} (±${tol}), got ${actual} (abs diff ${diff})`
  );
}

function assertMatrixClose(
  actual: number[][],
  expected: number[][],
  tol: number,
  label = "matrix"
): void {
  assert.equal(actual.length, expected.length, `${label}: row count mismatch`);
  for (let r = 0; r < actual.length; r++) {
    assert.equal(actual[r].length, expected[r].length, `${label}[${r}]: col count mismatch`);
    for (let c = 0; c < actual[r].length; c++) {
      assertClose(actual[r][c], expected[r][c], tol, `${label}[${r}][${c}]`);
    }
  }
}

// ============================================================================
// 1. EDUCATIONAL BPE TOKENIZER TESTS (TCS §4, QA §6.2)
// ============================================================================
describe("Educational BPE Tokenizer", () => {
  test("has exact 128-entry vocabulary and reserved special token IDs", () => {
    assert.equal(EDUCATIONAL_VOCAB.length, 128);
    assert.equal(EDUCATIONAL_VOCAB[0], SPECIAL_TOKENS.PAD.text);
    assert.equal(EDUCATIONAL_VOCAB[1], SPECIAL_TOKENS.UNK.text);
    assert.equal(EDUCATIONAL_VOCAB[2], SPECIAL_TOKENS.BOS.text);
    assert.equal(EDUCATIONAL_VOCAB[3], SPECIAL_TOKENS.EOS.text);
  });

  test('tokenizes "The pizza is delicious." deterministically with exact offsets', () => {
    const r1 = tokenizeText("The pizza is delicious.", 16);
    const r2 = tokenizeText("The pizza is delicious.", 16);
    assert.equal(r1.success, true);
    assert.equal(r2.success, true);
    if (!r1.success || !r2.success) return;

    assert.deepEqual(
      r1.data.tokens.map((t) => t.text),
      ["The", " pizza", " is", " delicious", "."]
    );
    assert.deepEqual(r1.data.tokenIds, r2.data.tokenIds);
    assert.equal(r1.data.unknownTokenCount, 0);
    assert.equal(r1.data.tokenizerVersion, "edu-bpe-1.0");
    assert.ok(r1.data.mergeSteps.length > 0);

    // Every token offset must slice back to the exact substring in original text
    for (const tok of r1.data.tokens) {
      assert.equal(
        r1.data.originalText.slice(tok.startOffset, tok.endOffset),
        tok.text
      );
    }

    const decoded = decodeTokenIds(r1.data.tokenIds);
    assert.equal(decoded.success, true);
    if (decoded.success) {
      assert.equal(decoded.data, "The pizza is delicious.");
    }
  });

  test("handles single-token input, unknown Unicode, empty input, and >16 token overflow", () => {
    const single = tokenizeText("Hello", 16);
    assert.equal(single.success, true);
    if (single.success) {
      assert.equal(single.data.tokenCount, 1);
      assert.equal(single.data.tokens[0].text, "Hello");
    }

    const unk = tokenizeText("Hi 🍕!", 16);
    assert.equal(unk.success, true);
    if (unk.success) {
      assert.equal(unk.data.unknownTokenCount, 1);
      const unkTok = unk.data.tokens.find((t) => t.id === SPECIAL_TOKENS.UNK.id);
      assert.ok(unkTok);
      assert.equal(unkTok.text, "🍕");
      assert.equal(unk.data.originalText.slice(unkTok.startOffset, unkTok.endOffset), "🍕");
    }

    const empty = tokenizeText("   ", 16);
    assert.equal(empty.success, false);
    if (!empty.success) assert.equal(empty.error.code, "INVALID_INPUT");

    const tooLong = tokenizeText("a b c d e f g h i j k", 16);
    assert.equal(tooLong.success, false);
    if (!tooLong.success) assert.equal(tooLong.error.code, "SEQUENCE_TOO_LONG");
  });
});

// ============================================================================
// 2. MANDATORY NUMERICAL REFERENCE TESTS (TCS §17 — Tests 1 to 13)
// ============================================================================
describe("TCS §17 Numerical Reference Tests", () => {
  test("1. Matrix Multiplication reference [[1,2],[3,4]] x [[5,6],[7,8]] = [[19,22],[43,50]]", () => {
    const res = matmul(
      [
        [1, 2],
        [3, 4],
      ],
      [
        [5, 6],
        [7, 8],
      ]
    );
    assert.equal(res.success, true);
    if (!res.success) return;
    assertMatrixClose(
      res.data,
      [
        [19, 22],
        [43, 50],
      ],
      1e-6,
      "matmul"
    );

    // Dimension mismatch must be rejected
    const bad = matmul([[1, 2, 3]], [[1, 2]]);
    assert.equal(bad.success, false);
    if (!bad.success) assert.equal(bad.error.code, "MATRIX_DIMENSION_MISMATCH");
  });

  test("2. Softmax reference [0, 0] -> [0.5, 0.5] and large-logit stability", () => {
    const res = stableSoftmaxRow([0, 0]);
    assert.equal(res.success, true);
    if (!res.success) return;
    assertClose(res.data[0], 0.5, 1e-6, "softmax[0]");
    assertClose(res.data[1], 0.5, 1e-6, "softmax[1]");

    const large = stableSoftmaxRow([1000, 1000]);
    assert.equal(large.success, true);
    if (large.success) {
      assertClose(large.data[0], 0.5, 1e-6, "large softmax[0]");
      assertClose(large.data[1], 0.5, 1e-6, "large softmax[1]");
    }
  });

  test("3. Causal Masking reference 3x3 zero scores -> [[1,0,0],[0.5,0.5,0],[1/3,1/3,1/3]]", () => {
    const zeros = [
      [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ],
    ];
    const masked = applyCausalMask(zeros);
    assert.equal(masked.success, true);
    if (!masked.success) return;

    assert.equal(masked.data.maskedScores[0][0][1], Number.NEGATIVE_INFINITY);
    assert.equal(masked.data.maskedScores[0][0][2], Number.NEGATIVE_INFINITY);
    assert.equal(masked.data.maskedScores[0][1][2], Number.NEGATIVE_INFINITY);

    const weights = calculateAttentionWeights(masked.data.maskedScores);
    assert.equal(weights.success, true);
    if (!weights.success) return;

    assertMatrixClose(
      weights.data.weights[0],
      [
        [1, 0, 0],
        [0.5, 0.5, 0],
        [1 / 3, 1 / 3, 1 / 3],
      ],
      1e-5,
      "causal attention weights"
    );
  });

  test("4. Scaled Dot-Product Attention reference (TCS §17.4)", () => {
    const Q = [[[1, 0]]]; // [H=1, S_q=1, Dh=2]
    const K = [
      [
        [1, 0],
        [0, 1],
      ],
    ]; // [H=1, S_k=2, Dh=2]
    const V = [
      [
        [2, 0],
        [0, 4],
      ],
    ]; // [H=1, S_k=2, Dh=2]

    const scaled = calculateAttentionScores(Q, K, 2);
    assert.equal(scaled.success, true);
    if (!scaled.success) return;
    assertClose(scaled.data.scores[0][0][0], 1 / Math.SQRT2, 1e-5, "scaled[0]");
    assertClose(scaled.data.scores[0][0][1], 0, 1e-5, "scaled[1]");

    const weights = calculateAttentionWeights(scaled.data.scores);
    assert.equal(weights.success, true);
    if (!weights.success) return;
    assertClose(weights.data.weights[0][0][0], 0.669762, 1e-5, "weight[0]");
    assertClose(weights.data.weights[0][0][1], 0.330238, 1e-5, "weight[1]");

    const out = calculateAttentionOutput(weights.data.weights, V);
    assert.equal(out.success, true);
    if (!out.success) return;
    assertClose(out.data.output[0][0][0], 1.339523, 1e-5, "output[0]");
    assertClose(out.data.output[0][0][1], 1.320954, 1e-5, "output[1]");
  });

  test("5. LayerNorm reference x=[1,2,3], gamma=1, beta=0, eps=1e-5 -> [-1.224735, 0, 1.224735]", () => {
    const res = layerNorm([[1, 2, 3]], [1, 1, 1], [0, 0, 0], 1e-5);
    assert.equal(res.success, true);
    if (!res.success) return;
    assertClose(res.data.mean[0], 2, 1e-6, "mean");
    assertClose(res.data.variance[0], 2 / 3, 1e-5, "variance");
    assertClose(res.data.output[0][0], -1.224735, 1e-5, "ln[0]");
    assertClose(res.data.output[0][1], 0, 1e-5, "ln[1]");
    assertClose(res.data.output[0][2], 1.224735, 1e-5, "ln[2]");
  });

  test("6. Residual Addition reference [1,2] + [3,4] = [4,6] without mutating input", () => {
    const x = [[1, 2]];
    const fx = [[3, 4]];
    const res = addMatrices(x, fx);
    assert.equal(res.success, true);
    if (!res.success) return;
    assertMatrixClose(res.data, [[4, 6]], 1e-6, "residual");
    assert.deepEqual(x, [[1, 2]]);
  });

  test("7. GELU tanh approximation verified across [-2, -1, 0, 1, 2]", () => {
    const xs = [-2, -1, 0, 1, 2];
    for (const x of xs) {
      const expected =
        0.5 * x * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (x + 0.044715 * x * x * x)));
      assertClose(geluScalar(x), expected, 1e-6, `gelu(${x})`);
    }
  });

  test("8. Multi-Head Attention matches independent manual step-by-step computation", () => {
    const paramsRes = initializeModelParameters(DEFAULT_TRANSFORMER_CONFIG);
    assert.equal(paramsRes.success, true);
    if (!paramsRes.success) return;
    const attnParams = paramsRes.data.blocks[0].attention;
    const X = [
      [0.1, -0.2, 0.3, -0.4, 0.5, -0.1, 0.2, 0.0],
      [-0.3, 0.4, -0.1, 0.2, -0.2, 0.6, -0.5, 0.1],
      [0.2, 0.1, 0.0, -0.3, 0.4, 0.2, -0.1, -0.2],
    ];

    const mha = runSelfAttention(X, attnParams, 2);
    assert.equal(mha.success, true);
    if (!mha.success) return;

    // Independent manual pipeline verification
    const qkv = calculateQKV(X, attnParams);
    assert.equal(qkv.success, true);
    if (!qkv.success) return;
    const qH = splitHeads(qkv.data.query, 2);
    const kH = splitHeads(qkv.data.key, 2);
    const vH = splitHeads(qkv.data.value, 2);
    assert.ok(qH.success && kH.success && vH.success);
    if (!qH.success || !kH.success || !vH.success) return;

    const scores = calculateAttentionScores(qH.data, kH.data, 4);
    assert.equal(scores.success, true);
    if (!scores.success) return;
    const masked = applyCausalMask(scores.data.scores);
    assert.equal(masked.success, true);
    if (!masked.success) return;
    const weights = calculateAttentionWeights(masked.data.maskedScores);
    assert.equal(weights.success, true);
    if (!weights.success) return;
    const headOut = calculateAttentionOutput(weights.data.weights, vH.data);
    assert.equal(headOut.success, true);
    if (!headOut.success) return;
    const cat = concatHeads(headOut.data.output);
    assert.equal(cat.success, true);
    if (!cat.success) return;
    const refFinal = matmul(cat.data, attnParams.WO);
    assert.equal(refFinal.success, true);
    if (!refFinal.success) return;

    const actualFinal = tensorToMatrix2D(mha.data.finalOutput);
    assert.equal(actualFinal.success, true);
    if (!actualFinal.success) return;
    assert.deepEqual(mha.data.finalOutput.shape, [3, 8]);
    assertMatrixClose(actualFinal.data, refFinal.data, 1e-5, "MHA final output");
  });

  test("9. Feed-Forward Network expands 8 -> 32 -> 8 and processes positions independently", () => {
    const paramsRes = initializeModelParameters(DEFAULT_TRANSFORMER_CONFIG);
    assert.equal(paramsRes.success, true);
    if (!paramsRes.success) return;
    const ffnParams = paramsRes.data.blocks[0].ffn;

    const row0 = [0.25, -0.5, 0.75, 0.1, -0.3, 0.4, -0.2, 0.6];
    const row1A = [-0.1, 0.2, -0.3, 0.4, 0.5, -0.6, 0.7, -0.8];
    const row1B = [1.5, -1.2, 0.9, -0.7, 0.3, 0.8, -0.4, 1.1];

    const outA = runFeedForward([row0, row1A], ffnParams);
    const outB = runFeedForward([row0, row1B], ffnParams);
    assert.ok(outA.success && outB.success);
    if (!outA.success || !outB.success) return;

    assert.deepEqual(outA.data.inputShape, [2, 8]);
    assert.deepEqual(outA.data.hiddenShape, [2, 32]);
    assert.deepEqual(outA.data.outputShape, [2, 8]);
    // Changing row 1 must not alter row 0 (strict position independence)
    assert.deepEqual(outA.data.output[0], outB.data.output[0]);
  });

  test("10. Complete Pre-LayerNorm Transformer Block matches independent composition", () => {
    const paramsRes = initializeModelParameters(DEFAULT_TRANSFORMER_CONFIG);
    assert.equal(paramsRes.success, true);
    if (!paramsRes.success) return;
    const blockParams = paramsRes.data.blocks[0];
    const X = [
      [0.12, -0.05, 0.08, 0.03, -0.11, 0.07, -0.02, 0.09],
      [-0.04, 0.14, -0.09, 0.06, 0.02, -0.08, 0.11, -0.03],
    ];

    const blockOut = runTransformerBlock(X, blockParams, {
      blockIndex: 0,
      numberOfHeads: 2,
      normalizationEpsilon: 1e-5,
    });
    assert.equal(blockOut.success, true);
    if (!blockOut.success) return;

    // Independent manual Pre-LN sequence: X1 = X + MHA(LN1(X)), X2 = X1 + FFN(LN2(X1))
    const ln1 = layerNorm(X, blockParams.ln1.gamma, blockParams.ln1.beta, 1e-5);
    assert.equal(ln1.success, true);
    if (!ln1.success) return;
    const mha = runSelfAttention(ln1.data.output, blockParams.attention, 2);
    assert.equal(mha.success, true);
    if (!mha.success) return;
    const mhaMat = tensorToMatrix2D(mha.data.finalOutput);
    assert.equal(mhaMat.success, true);
    if (!mhaMat.success) return;
    const x1 = addMatrices(X, mhaMat.data);
    assert.equal(x1.success, true);
    if (!x1.success) return;
    const ln2 = layerNorm(x1.data, blockParams.ln2.gamma, blockParams.ln2.beta, 1e-5);
    assert.equal(ln2.success, true);
    if (!ln2.success) return;
    const ffn = runFeedForward(ln2.data.output, blockParams.ffn);
    assert.equal(ffn.success, true);
    if (!ffn.success) return;
    const x2 = addMatrices(x1.data, ffn.data.output);
    assert.equal(x2.success, true);
    if (!x2.success) return;

    assertMatrixClose(blockOut.data.finalOutput, x2.data, 1e-5, "Transformer block output");
  });

  test("11. Full Forward Pass executes all 23 trace stages and produces valid [128] probabilities", async () => {
    const engine = new MiniatureTransformerEngine();
    const init = await engine.initialize(DEFAULT_TRANSFORMER_CONFIG);
    assert.equal(init.success, true);

    const tok = await engine.tokenize("The pizza is delicious.");
    assert.equal(tok.success, true);
    if (!tok.success) return;

    const fwd = await engine.forward(tok.data.tokenIds, true);
    assert.equal(fwd.success, true);
    if (!fwd.success) return;

    assert.equal(fwd.data.blockOutputs.length, 2);
    assert.deepEqual(fwd.data.inputEmbeddings.shape, [5, 8]);
    assert.deepEqual(fwd.data.finalNormalizedState.shape, [5, 8]);
    assert.deepEqual(fwd.data.finalPositionState.shape, [8]);
    assert.equal(fwd.data.logits.length, 128);
    assert.equal(fwd.data.probabilities.length, 128);

    const probSum = fwd.data.probabilities.reduce((a, b) => a + b, 0);
    assertClose(probSum, 1.0, 1e-4, "final probability sum");

    // Verify all 23 required trace stages (TCS §16.3) are present
    const requiredStages: TraceOperationType[] = [
      "TOKENIZE",
      "TOKEN_EMBEDDING_LOOKUP",
      "POSITION_EMBEDDING_LOOKUP",
      "EMBEDDING_ADDITION",
      "LAYER_NORM",
      "QUERY_PROJECTION",
      "KEY_PROJECTION",
      "VALUE_PROJECTION",
      "HEAD_SPLIT",
      "ATTENTION_SCORE",
      "ATTENTION_SCALE",
      "CAUSAL_MASK",
      "SOFTMAX",
      "VALUE_AGGREGATION",
      "HEAD_CONCATENATION",
      "OUTPUT_PROJECTION",
      "RESIDUAL_ADDITION",
      "FFN_EXPANSION",
      "GELU",
      "FFN_PROJECTION",
      "FINAL_LAYER_NORM",
      "VOCABULARY_PROJECTION",
      "NEXT_TOKEN_SELECTION",
    ];
    const observed = new Set(fwd.data.trace.map((t) => t.operationType));
    for (const stage of requiredStages) {
      assert.ok(observed.has(stage), `Missing required trace stage: ${stage}`);
    }

    // Verify trace inspection returns real tensor data
    const firstAttnOp = fwd.data.trace.find((t) => t.operationType === "SOFTMAX");
    assert.ok(firstAttnOp);
    const inspected = await engine.inspect(firstAttnOp.operationId);
    assert.equal(inspected.success, true);
    if (inspected.success) {
      assert.deepEqual(inspected.data.output.shape, [2, 5, 5]);
    }
  });

  test("12. Greedy Decoding selects argmax with deterministic lowest-ID tie-breaking", () => {
    const r1 = selectNextTokenGreedy([0.1, 0.5, 0.4]);
    assert.equal(r1.success, true);
    if (r1.success) assert.equal(r1.data, 1);

    // Tie between ID 2 and ID 4 -> must pick ID 2
    const r2 = selectNextTokenGreedy([0.1, 0.1, 0.4, 0.0, 0.4]);
    assert.equal(r2.success, true);
    if (r2.success) assert.equal(r2.data, 2);

    const top = getTopCandidates([0.1, 2.0, 1.0], [0.1, 0.7, 0.2], 2);
    assert.equal(top.success, true);
    if (top.success) {
      assert.equal(top.data[0].tokenId, 1);
      assert.equal(top.data[1].tokenId, 2);
    }
  });

  test("13. Temperature Sampling concentrates distribution at low T and reproduces with same seed", () => {
    const logits = [2.0, 1.0, 0.0, -1.0];
    const pLow = calculateProbabilities(logits, 0.5);
    const pMid = calculateProbabilities(logits, 1.0);
    const pHigh = calculateProbabilities(logits, 2.0);
    assert.ok(pLow.success && pMid.success && pHigh.success);
    if (!pLow.success || !pMid.success || !pHigh.success) return;

    // Lower temperature must concentrate more probability on the max logit
    assert.ok(pLow.data.probabilities[0] > pMid.data.probabilities[0]);
    assert.ok(pMid.data.probabilities[0] > pHigh.data.probabilities[0]);

    // Same seed produces identical sampled token
    const s1 = selectNextTokenSampling(pMid.data.probabilities, 99);
    const s2 = selectNextTokenSampling(pMid.data.probabilities, 99);
    assert.ok(s1.success && s2.success);
    if (s1.success && s2.success) assert.equal(s1.data, s2.data);

    // Invalid temperature rejected
    const badTemp = calculateProbabilities(logits, 0);
    assert.equal(badTemp.success, false);
    if (!badTemp.success) assert.equal(badTemp.error.code, "INVALID_INPUT");
  });
});

// ============================================================================
// 3. PROPERTY-BASED & INVARIANT TESTS (QA §7, Phase 1 §9)
// ============================================================================
describe("Property-Based Invariants & Causal Leakage Verification", () => {
  test("MANDATORY Causal Invariance: modifying future tokens produces EXACT ZERO change on earlier positions", async () => {
    const engine = new MiniatureTransformerEngine();
    await engine.initialize(DEFAULT_TRANSFORMER_CONFIG);

    const rng = createMulberry32(2026);
    for (let trial = 0; trial < 12; trial++) {
      const seqLen = 2 + Math.floor(rng() * 10); // S in [2, 11]
      const seqA = Array.from({ length: seqLen }, () => Math.floor(rng() * 128));
      const pivot = 1 + Math.floor(rng() * (seqLen - 1)); // index >= 1 to mutate
      const seqB = [...seqA];
      for (let k = pivot; k < seqLen; k++) {
        seqB[k] = (seqB[k] + 17 + k) % 128;
      }

      const outA = await engine.forward(seqA, false);
      const outB = await engine.forward(seqB, false);
      assert.ok(outA.success && outB.success);
      if (!outA.success || !outB.success) return;

      const finalA = tensorToMatrix2D(outA.data.finalNormalizedState);
      const finalB = tensorToMatrix2D(outB.data.finalNormalizedState);
      assert.ok(finalA.success && finalB.success);
      if (!finalA.success || !finalB.success) return;

      // Every position i < pivot must be bit-identical across blocks and final LayerNorm
      for (let i = 0; i < pivot; i++) {
        assert.deepEqual(
          outA.data.blockOutputs[0].finalOutput[i],
          outB.data.blockOutputs[0].finalOutput[i],
          `Causal leakage detected in Block 0 at pos ${i} (pivot=${pivot})`
        );
        assert.deepEqual(
          outA.data.blockOutputs[1].finalOutput[i],
          outB.data.blockOutputs[1].finalOutput[i],
          `Causal leakage detected in Block 1 at pos ${i} (pivot=${pivot})`
        );
        assert.deepEqual(
          finalA.data[i],
          finalB.data[i],
          `Causal leakage detected in Final LayerNorm at pos ${i} (pivot=${pivot})`
        );
      }
    }
  });

  test("Attention probabilities sum to ~1 and masked future entries (j > i) are exact 0 across all heads and layers", async () => {
    const engine = new MiniatureTransformerEngine();
    await engine.initialize(DEFAULT_TRANSFORMER_CONFIG);
    const rng = createMulberry32(777);

    for (let trial = 0; trial < 8; trial++) {
      const seqLen = 1 + Math.floor(rng() * 12);
      const tokenIds = Array.from({ length: seqLen }, () => Math.floor(rng() * 128));
      const fwd = await engine.forward(tokenIds, false);
      assert.equal(fwd.success, true);
      if (!fwd.success) return;

      for (const block of fwd.data.blockDetails) {
        const wTensor = block.attentionResult.attentionWeights;
        const [H, S1, S2] = wTensor.shape;
        assert.equal(H, 2);
        assert.equal(S1, seqLen);
        assert.equal(S2, seqLen);

        for (let h = 0; h < H; h++) {
          for (let i = 0; i < seqLen; i++) {
            let rowSum = 0;
            for (let j = 0; j < seqLen; j++) {
              const val = wTensor.data[(h * seqLen + i) * seqLen + j];
              assert.ok(val >= 0, `Negative attention weight ${val}`);
              if (j > i) {
                assert.equal(val, 0, `Future attention weight at [${h},${i},${j}] must be 0`);
              }
              rowSum += val;
            }
            assertClose(rowSum, 1.0, 1e-5, `rowSum[h=${h},i=${i}]`);
          }
        }
      }
    }
  });

  test("Reproducibility: fixed seed produces bit-identical parameters and forward-pass outputs across engines", async () => {
    const engine1 = new MiniatureTransformerEngine();
    const engine2 = new MiniatureTransformerEngine();
    await engine1.initialize(DEFAULT_TRANSFORMER_CONFIG);
    await engine2.initialize(DEFAULT_TRANSFORMER_CONFIG);

    assert.deepEqual(
      engine1.getBaselineParametersSnapshot(),
      engine2.getBaselineParametersSnapshot()
    );

    const tok = await engine1.tokenize("The pizza is delicious.");
    assert.equal(tok.success, true);
    if (!tok.success) return;

    const f1 = await engine1.forward(tok.data.tokenIds, false);
    const f2 = await engine2.forward(tok.data.tokenIds, false);
    assert.ok(f1.success && f2.success);
    if (!f1.success || !f2.success) return;

    assert.deepEqual(f1.data.logits, f2.data.logits);
    assert.deepEqual(f1.data.probabilities, f2.data.probabilities);
    assert.equal(f1.data.predictedTokenId, f2.data.predictedTokenId);
  });

  test("Baseline vs Experimental Isolation: experimental mutation never alters baseline and resets cleanly", async () => {
    const engine = new MiniatureTransformerEngine();
    await engine.initialize(DEFAULT_TRANSFORMER_CONFIG);
    const baseBefore = engine.getBaselineParametersSnapshot();
    const fBefore = await engine.forward([79, 89, 84], false);

    engine.applyExperimentalMutation((p) => {
      p.blocks[0].attention.WQ[0][0] += 2.5;
    });

    const baseAfterMutation = engine.getBaselineParametersSnapshot();
    assert.deepEqual(baseBefore, baseAfterMutation);

    const fMutated = await engine.forward([79, 89, 84], false);
    assert.ok(fBefore.success && fMutated.success);
    if (fBefore.success && fMutated.success) {
      assert.notDeepEqual(fBefore.data.logits, fMutated.data.logits);
    }

    await engine.resetExperiment();
    const fReset = await engine.forward([79, 89, 84], false);
    assert.ok(fBefore.success && fReset.success);
    if (fBefore.success && fReset.success) {
      assert.deepEqual(fBefore.data.logits, fReset.data.logits);
    }
  });

  test("Embedding dimensions, positional order sensitivity, and autoregressive context limits", async () => {
    const engine = new MiniatureTransformerEngine();
    await engine.initialize(DEFAULT_TRANSFORMER_CONFIG);
    const params = engine.getBaselineParametersSnapshot()!;

    // Positional sensitivity: "The dog bites the man." vs "The man bites the dog."
    const t1 = await engine.tokenize("The dog bites the man.");
    const t2 = await engine.tokenize("The man bites the dog.");
    assert.ok(t1.success && t2.success);
    if (!t1.success || !t2.success) return;

    const e1 = getTokenEmbeddings(t1.data.tokenIds, params.tokenEmbeddings);
    const p1 = getPositionEmbeddings(t1.data.tokenCount, params.positionEmbeddings);
    const c1 = e1.success && p1.success ? combineEmbeddings(e1.data.vectors, p1.data.vectors) : null;
    assert.ok(c1?.success);
    if (c1?.success) {
      assert.deepEqual(c1.data.shape, [t1.data.tokenCount, 8]);
    }

    const fwd1 = await engine.forward(t1.data.tokenIds, false);
    const fwd2 = await engine.forward(t2.data.tokenIds, false);
    assert.ok(fwd1.success && fwd2.success);
    if (fwd1.success && fwd2.success) {
      assert.notDeepEqual(fwd1.data.logits, fwd2.data.logits);
    }

    // Autoregressive generation: greedy reproducibility + sampling reproducibility + context limit
    const g1 = await engine.generate({
      inputTokenIds: [79, 89, 84],
      maxNewTokens: 5,
      strategy: "greedy",
      temperature: 1.0,
      seed: 42,
    });
    const g2 = await engine.generate({
      inputTokenIds: [79, 89, 84],
      maxNewTokens: 5,
      strategy: "greedy",
      temperature: 1.0,
      seed: 42,
    });
    assert.ok(g1.success && g2.success);
    if (!g1.success || !g2.success) return;
    assert.deepEqual(g1.data.generatedTokenIds, g2.data.generatedTokenIds);
    assert.ok(g1.data.finalSequence.length <= 16);
    for (const id of g1.data.generatedTokenIds) {
      assert.ok(id >= 0 && id < 128, `Generated token ID ${id} outside vocab`);
    }

    // Context limit boundary test (start at 14 tokens, request 5 new -> must stop at 16)
    const nearLimit = await engine.generate({
      inputTokenIds: Array.from({ length: 14 }, (_, i) => i + 4),
      maxNewTokens: 5,
      strategy: "sampling",
      temperature: 0.9,
      seed: 123,
    });
    assert.equal(nearLimit.success, true);
    if (nearLimit.success) {
      assert.ok(nearLimit.data.finalSequence.length <= 16);
      assert.ok(
        nearLimit.data.finishReason === "context_limit" || nearLimit.data.finishReason === "eos"
      );
    }
  });
});

// ============================================================================
// 4. WEB WORKER PROTOCOL & STALE RESPONSE CONTRACT TESTS (API-D §13)
// ============================================================================
describe("Web Worker v1.0 Protocol & Stale-Response Protection", () => {
  test("dispatches INITIALIZE_MODEL, TOKENIZE, FORWARD_PASS, INSPECT_OPERATION, GENERATE", async () => {
    const engine = new MiniatureTransformerEngine();
    const sessionId = "session_test_01";

    const rInit = await dispatchWorkerRequest(engine, {
      apiVersion: "1.0",
      requestId: "req_1",
      sessionId,
      type: "INITIALIZE_MODEL",
      payload: DEFAULT_TRANSFORMER_CONFIG,
    });
    assert.equal(rInit.type, "RESULT");
    assert.equal(rInit.requestId, "req_1");
    assert.equal(rInit.sessionId, sessionId);

    const rTok = await dispatchWorkerRequest(engine, {
      apiVersion: "1.0",
      requestId: "req_2",
      sessionId,
      type: "TOKENIZE",
      payload: { text: "The pizza is delicious." },
    });
    assert.equal(rTok.type, "RESULT");

    const tokData = rTok.payload as { tokenIds: number[] };
    const rFwd = await dispatchWorkerRequest(engine, {
      apiVersion: "1.0",
      requestId: "req_3",
      sessionId,
      type: "FORWARD_PASS",
      payload: { tokenIds: tokData.tokenIds, includeTrace: true },
    });
    assert.equal(rFwd.type, "RESULT");

    const rGen = await dispatchWorkerRequest(engine, {
      apiVersion: "1.0",
      requestId: "req_4",
      sessionId,
      type: "GENERATE",
      payload: {
        inputTokenIds: tokData.tokenIds,
        maxNewTokens: 3,
        strategy: "greedy",
        temperature: 1.0,
        seed: 42,
      },
    });
    assert.equal(rGen.type, "RESULT");

    // Reject invalid model configuration
    const badCfg: TransformerConfig = { ...DEFAULT_TRANSFORMER_CONFIG, numberOfHeads: 3 };
    const rBad = await dispatchWorkerRequest(engine, {
      apiVersion: "1.0",
      requestId: "req_5",
      sessionId,
      type: "INITIALIZE_MODEL",
      payload: badCfg,
    });
    assert.equal(rBad.type, "ERROR");
    assert.equal(rBad.error?.code, "INVALID_CONFIG");
  });

  test("TransformerWorkerClient rejects stale responses when sessionId rotates", async () => {
    const client = new TransformerWorkerClient({ disableWorker: true });
    const oldSession = client.getSessionId();
    const init = await client.initializeModel(DEFAULT_TRANSFORMER_CONFIG);
    assert.equal(init.success, true);

    const newSession = client.rotateSession();
    assert.notEqual(oldSession, newSession);

    // Simulate a late response arriving with an outdated session ID
    let capturedErrorCode: string | null = null;
    // Inject a pending promise to verify stale-session filtering directly
    const pendingMap = (
      client as unknown as {
        pending: Map<string, { sessionId: string; resolve: (v: unknown) => void }>;
      }
    ).pending;
    const stalePromise = new Promise<void>((resolve) => {
      pendingMap.set("req_stale", {
        sessionId: oldSession,
        resolve: (res) => {
          const r = res as { success: boolean; error?: { code: string } };
          capturedErrorCode = r.success ? null : (r.error?.code ?? null);
          resolve();
        },
      });
    });

    client.handleWorkerResponse({
      apiVersion: "1.0",
      requestId: "req_stale",
      sessionId: oldSession,
      type: "RESULT",
      payload: {},
    });
    await stalePromise;
    assert.equal(capturedErrorCode, "STALE_RESPONSE");
    client.dispose();
  });
});
