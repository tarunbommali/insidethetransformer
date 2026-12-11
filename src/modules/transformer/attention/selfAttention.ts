import {
  AttentionScoreOutput,
  AttentionWeightsOutput,
  OperationTrace,
  QKVOutput,
  Result,
  SelfAttentionResult,
} from "../../shared/types";
import { err, ok } from "../../shared/validation";
import { applyCausalMask } from "../masking/causalMask";
import {
  addBias,
  matmul,
  matrix2DToTensor,
  matrix3DToTensor,
  scaleMatrix,
  stableSoftmaxRow,
  transpose2D,
  validateMatrix2D,
} from "../math/ops";
import { AttentionParameters } from "../parameters/initializer";
import { ComputationTraceRegistry } from "../trace/traceRegistry";

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

/**
 * Linear Q, K, V projections (TCS §8.3–8.5, API-D §7.1):
 * Q = X * W_Q + b_Q, K = X * W_K + b_K, V = X * W_V + b_V
 */
export function calculateQKV(
  input: number[][],
  parameters: Pick<AttentionParameters, "WQ" | "WK" | "WV" | "bQ" | "bK" | "bV">
): Result<QKVOutput> {
  const qMul = matmul(input, parameters.WQ, "attention");
  if (!qMul.success) return qMul;
  const query = addBias(qMul.data, parameters.bQ, "attention");
  if (!query.success) return query;

  const kMul = matmul(input, parameters.WK, "attention");
  if (!kMul.success) return kMul;
  const key = addBias(kMul.data, parameters.bK, "attention");
  if (!key.success) return key;

  const vMul = matmul(input, parameters.WV, "attention");
  if (!vMul.success) return vMul;
  const value = addBias(vMul.data, parameters.bV, "attention");
  if (!value.success) return value;

  return ok({
    query: query.data,
    key: key.data,
    value: value.data,
    shape: [query.data.length, query.data[0].length],
  });
}

/**
 * Splits [S, D] into head-major [H, S, Dh] (TCS §8.7).
 */
export function splitHeads(
  matrix: number[][],
  numberOfHeads: number
): Result<number[][][]> {
  const dim = validateMatrix2D(matrix, "attention", "splitHeads input");
  if (!dim.success) return dim;
  const { rows: S, cols: D } = dim.data;

  if (!Number.isInteger(numberOfHeads) || numberOfHeads <= 0 || D % numberOfHeads !== 0) {
    return err(
      "MATRIX_DIMENSION_MISMATCH",
      "attention",
      `Feature dimension (${D}) is not divisible by head count (${numberOfHeads}).`
    );
  }

  const Dh = D / numberOfHeads;
  const heads: number[][][] = new Array(numberOfHeads);
  for (let h = 0; h < numberOfHeads; h++) {
    const headMat: number[][] = new Array(S);
    const colStart = h * Dh;
    for (let s = 0; s < S; s++) {
      headMat[s] = matrix[s].slice(colStart, colStart + Dh);
    }
    heads[h] = headMat;
  }
  return ok(heads);
}

/**
 * Concatenates head-major [H, S, Dh] back into [S, D] (TCS §9.3).
 */
export function concatHeads(headOutputs: number[][][]): Result<number[][]> {
  if (!Array.isArray(headOutputs) || headOutputs.length === 0) {
    return err("MATRIX_DIMENSION_MISMATCH", "attention", "Head outputs cannot be empty.");
  }
  const H = headOutputs.length;
  const firstDim = validateMatrix2D(headOutputs[0], "attention", "headOutputs[0]");
  if (!firstDim.success) return firstDim;

  const S = firstDim.data.rows;
  const Dh = firstDim.data.cols;
  const D = H * Dh;

  for (let h = 1; h < H; h++) {
    const dim = validateMatrix2D(headOutputs[h], "attention", `headOutputs[${h}]`);
    if (!dim.success) return dim;
    if (dim.data.rows !== S || dim.data.cols !== Dh) {
      return err(
        "MATRIX_DIMENSION_MISMATCH",
        "attention",
        `Head ${h} shape [${dim.data.rows}, ${dim.data.cols}] does not match [${S}, ${Dh}].`
      );
    }
  }

  const out: number[][] = new Array(S);
  for (let s = 0; s < S; s++) {
    const row = new Array<number>(D);
    for (let h = 0; h < H; h++) {
      const offset = h * Dh;
      for (let d = 0; d < Dh; d++) {
        row[offset + d] = headOutputs[h][s][d];
      }
    }
    out[s] = row;
  }
  return ok(out);
}

/**
 * Unscaled dot-product attention scores Q_h * K_h^T -> [H, S, S] (TCS §8.8).
 */
export function calculateRawAttentionScores(
  queryHeads: number[][][],
  keyHeads: number[][][]
): Result<AttentionScoreOutput> {
  if (queryHeads.length === 0 || queryHeads.length !== keyHeads.length) {
    return err("MATRIX_DIMENSION_MISMATCH", "attention", "Query and Key head counts must match.");
  }
  const H = queryHeads.length;
  const scores: number[][][] = new Array(H);

  for (let h = 0; h < H; h++) {
    const kT = transpose2D(keyHeads[h], "attention");
    if (!kT.success) return kT;
    const prod = matmul(queryHeads[h], kT.data, "attention");
    if (!prod.success) return prod;
    scores[h] = prod.data;
  }

  const S = scores[0].length;
  return ok({
    scores,
    shape: [H, S, S],
  });
}

/**
 * Scaled dot-product attention scores (Q_h * K_h^T) / sqrt(d_head) -> [H, S, S] (TCS §8.8, API-D §7.2).
 */
export function calculateAttentionScores(
  queryHeads: number[][][],
  keyHeads: number[][][],
  headDimension: number
): Result<AttentionScoreOutput> {
  if (!Number.isFinite(headDimension) || headDimension <= 0) {
    return err("INVALID_INPUT", "attention", "Head dimension must be a positive number.");
  }
  const raw = calculateRawAttentionScores(queryHeads, keyHeads);
  if (!raw.success) return raw;

  const invScale = 1 / Math.sqrt(headDimension);
  const scaled: number[][][] = new Array(raw.data.scores.length);
  for (let h = 0; h < raw.data.scores.length; h++) {
    const s = scaleMatrix(raw.data.scores[h], invScale, "attention");
    if (!s.success) return s;
    scaled[h] = s.data;
  }

  return ok({
    scores: scaled,
    shape: raw.data.shape,
  });
}

/**
 * Row-wise numerically stable softmax across [H, S, S] masked scores (TCS §8.10, API-D §7.4).
 */
export function calculateAttentionWeights(
  maskedScores: number[][][]
): Result<AttentionWeightsOutput> {
  if (!Array.isArray(maskedScores) || maskedScores.length === 0) {
    return err("INVALID_INPUT", "attention", "Masked scores tensor cannot be empty.");
  }
  const H = maskedScores.length;
  const S = maskedScores[0]?.length ?? 0;
  if (S === 0) {
    return err("INVALID_INPUT", "attention", "Masked scores sequence length must be positive.");
  }

  const weights: number[][][] = new Array(H);
  for (let h = 0; h < H; h++) {
    const headWeights: number[][] = new Array(S);
    for (let i = 0; i < S; i++) {
      const rowProbs = stableSoftmaxRow(maskedScores[h][i], "attention");
      if (!rowProbs.success) return rowProbs;
      headWeights[i] = rowProbs.data;
    }
    weights[h] = headWeights;
  }

  return ok({
    weights,
    shape: [H, S, S],
  });
}

/**
 * Weighted Value aggregation O_h = A_h * V_h -> [H, S, Dh] (TCS §8.11, API-D §7.5).
 */
export function calculateAttentionOutput(
  weights: number[][][],
  valueHeads: number[][][]
): Result<{ output: number[][][]; shape: [number, number, number] }> {
  if (weights.length === 0 || weights.length !== valueHeads.length) {
    return err(
      "MATRIX_DIMENSION_MISMATCH",
      "attention",
      "Attention weight heads and Value heads counts must match."
    );
  }
  const H = weights.length;
  const outputs: number[][][] = new Array(H);

  for (let h = 0; h < H; h++) {
    const prod = matmul(weights[h], valueHeads[h], "attention");
    if (!prod.success) return prod;
    outputs[h] = prod.data;
  }

  const S = outputs[0].length;
  const Dh = outputs[0][0].length;
  return ok({
    output: outputs,
    shape: [H, S, Dh],
  });
}

/**
 * Complete Masked Multi-Head Self-Attention pipeline (TCS §8–9, API-D §7.6).
 * Records full operation traces into ComputationTraceRegistry when provided.
 */
export function runSelfAttention(
  input: number[][],
  parameters: AttentionParameters,
  numberOfHeads: number,
  options?: {
    traceRegistry?: ComputationTraceRegistry;
    prefix?: string;
    inputRef?: string;
  }
): Result<SelfAttentionResult> {
  const reg = options?.traceRegistry;
  const pfx = options?.prefix ?? "attn";
  const inRef = options?.inputRef ?? `${pfx}_input`;
  const traces: OperationTrace[] = [];

  const inDim = validateMatrix2D(input, "attention", "Self-Attention input");
  if (!inDim.success) return inDim;
  const { rows: S, cols: D } = inDim.data;

  if (D % numberOfHeads !== 0) {
    return err(
      "MATRIX_DIMENSION_MISMATCH",
      "attention",
      `Model dimension (${D}) must be divisible by heads (${numberOfHeads}).`
    );
  }
  const Dh = D / numberOfHeads;

  // 1. Q, K, V projections
  const tQkv0 = nowMs();
  const qkvRes = calculateQKV(input, parameters);
  if (!qkvRes.success) return qkvRes;
  const qkvDur = Math.max(0, nowMs() - tQkv0);

  const qTensor = matrix2DToTensor(qkvRes.data.query);
  const kTensor = matrix2DToTensor(qkvRes.data.key);
  const vTensor = matrix2DToTensor(qkvRes.data.value);
  if (!qTensor.success) return qTensor;
  if (!kTensor.success) return kTensor;
  if (!vTensor.success) return vTensor;

  if (reg) {
    reg.registerTensor(`${pfx}_Q`, qTensor.data);
    reg.registerTensor(`${pfx}_K`, kTensor.data);
    reg.registerTensor(`${pfx}_V`, vTensor.data);
    traces.push(
      reg.recordOperation({
        operationType: "QUERY_PROJECTION",
        inputReferences: [inRef],
        outputReference: `${pfx}_Q`,
        inputShapes: [[S, D]],
        outputShapes: [[S, D]],
        durationMs: qkvDur / 3,
        formula: "Q = XW_Q + b_Q",
      }),
      reg.recordOperation({
        operationType: "KEY_PROJECTION",
        inputReferences: [inRef],
        outputReference: `${pfx}_K`,
        inputShapes: [[S, D]],
        outputShapes: [[S, D]],
        durationMs: qkvDur / 3,
        formula: "K = XW_K + b_K",
      }),
      reg.recordOperation({
        operationType: "VALUE_PROJECTION",
        inputReferences: [inRef],
        outputReference: `${pfx}_V`,
        inputShapes: [[S, D]],
        outputShapes: [[S, D]],
        durationMs: qkvDur / 3,
        formula: "V = XW_V + b_V",
      })
    );
  }

  // 2. Head split [S, D] -> [H, S, Dh]
  const tSplit0 = nowMs();
  const qHeadsRes = splitHeads(qkvRes.data.query, numberOfHeads);
  const kHeadsRes = splitHeads(qkvRes.data.key, numberOfHeads);
  const vHeadsRes = splitHeads(qkvRes.data.value, numberOfHeads);
  if (!qHeadsRes.success) return qHeadsRes;
  if (!kHeadsRes.success) return kHeadsRes;
  if (!vHeadsRes.success) return vHeadsRes;
  const splitDur = Math.max(0, nowMs() - tSplit0);

  if (reg) {
    const qhT = matrix3DToTensor(qHeadsRes.data);
    const khT = matrix3DToTensor(kHeadsRes.data);
    const vhT = matrix3DToTensor(vHeadsRes.data);
    if (qhT.success && khT.success && vhT.success) {
      reg.registerTensor(`${pfx}_Q_heads`, qhT.data);
      reg.registerTensor(`${pfx}_K_heads`, khT.data);
      reg.registerTensor(`${pfx}_V_heads`, vhT.data);
      traces.push(
        reg.recordOperation({
          operationType: "HEAD_SPLIT",
          inputReferences: [`${pfx}_Q`, `${pfx}_K`, `${pfx}_V`],
          outputReference: `${pfx}_Q_heads`,
          inputShapes: [[S, D], [S, D], [S, D]],
          outputShapes: [[numberOfHeads, S, Dh]],
          durationMs: splitDur,
          formula: "d_h = D / H",
        })
      );
    }
  }

  // 3. Raw attention scores Q_h K_h^T
  const tRaw0 = nowMs();
  const rawScoresRes = calculateRawAttentionScores(qHeadsRes.data, kHeadsRes.data);
  if (!rawScoresRes.success) return rawScoresRes;
  const rawDur = Math.max(0, nowMs() - tRaw0);

  if (reg) {
    const rawT = matrix3DToTensor(rawScoresRes.data.scores);
    if (rawT.success) {
      reg.registerTensor(`${pfx}_raw_scores`, rawT.data);
      traces.push(
        reg.recordOperation({
          operationType: "ATTENTION_SCORE",
          inputReferences: [`${pfx}_Q_heads`, `${pfx}_K_heads`],
          outputReference: `${pfx}_raw_scores`,
          inputShapes: [[numberOfHeads, S, Dh], [numberOfHeads, S, Dh]],
          outputShapes: [[numberOfHeads, S, S]],
          durationMs: rawDur,
          formula: "Scores_h = Q_h K_h^T",
        })
      );
    }
  }

  // 4. Scaled attention scores / sqrt(Dh)
  const tScale0 = nowMs();
  const invScale = 1 / Math.sqrt(Dh);
  const scaledScores: number[][][] = new Array(numberOfHeads);
  for (let h = 0; h < numberOfHeads; h++) {
    const s = scaleMatrix(rawScoresRes.data.scores[h], invScale, "attention");
    if (!s.success) return s;
    scaledScores[h] = s.data;
  }
  const scaleDur = Math.max(0, nowMs() - tScale0);
  const scaledTensor = matrix3DToTensor(scaledScores);
  if (!scaledTensor.success) return scaledTensor;

  if (reg) {
    reg.registerTensor(`${pfx}_scaled_scores`, scaledTensor.data);
    traces.push(
      reg.recordOperation({
        operationType: "ATTENTION_SCALE",
        inputReferences: [`${pfx}_raw_scores`],
        outputReference: `${pfx}_scaled_scores`,
        inputShapes: [[numberOfHeads, S, S]],
        outputShapes: [[numberOfHeads, S, S]],
        durationMs: scaleDur,
        formula: "Scores_{scaled} = Q_h K_h^T / \\sqrt{d_h}",
        metadata: { headDimension: Dh, scaleFactor: Math.sqrt(Dh) },
      })
    );
  }

  // 5. Causal mask (-Infinity for j > i)
  const tMask0 = nowMs();
  const maskedRes = applyCausalMask(scaledScores);
  if (!maskedRes.success) return maskedRes;
  const maskDur = Math.max(0, nowMs() - tMask0);
  const maskedTensor = matrix3DToTensor(maskedRes.data.maskedScores);
  if (!maskedTensor.success) return maskedTensor;

  if (reg) {
    reg.registerTensor(`${pfx}_masked_scores`, maskedTensor.data);
    traces.push(
      reg.recordOperation({
        operationType: "CAUSAL_MASK",
        inputReferences: [`${pfx}_scaled_scores`],
        outputReference: `${pfx}_masked_scores`,
        inputShapes: [[numberOfHeads, S, S]],
        outputShapes: [[numberOfHeads, S, S]],
        durationMs: maskDur,
        formula: "Scores_{masked} = Scores_{scaled} + M",
      })
    );
  }

  // 6. Numerically stable softmax
  const tSoft0 = nowMs();
  const weightsRes = calculateAttentionWeights(maskedRes.data.maskedScores);
  if (!weightsRes.success) return weightsRes;
  const softDur = Math.max(0, nowMs() - tSoft0);
  const weightsTensor = matrix3DToTensor(weightsRes.data.weights);
  if (!weightsTensor.success) return weightsTensor;

  if (reg) {
    reg.registerTensor(`${pfx}_weights`, weightsTensor.data);
    traces.push(
      reg.recordOperation({
        operationType: "SOFTMAX",
        inputReferences: [`${pfx}_masked_scores`],
        outputReference: `${pfx}_weights`,
        inputShapes: [[numberOfHeads, S, S]],
        outputShapes: [[numberOfHeads, S, S]],
        durationMs: softDur,
        formula: "A_h = \\text{softmax}(Scores_{masked})",
      })
    );
  }

  // 7. Weighted Value aggregation O_h = A_h V_h
  const tVal0 = nowMs();
  const headOutRes = calculateAttentionOutput(weightsRes.data.weights, vHeadsRes.data);
  if (!headOutRes.success) return headOutRes;
  const valDur = Math.max(0, nowMs() - tVal0);
  const headOutTensor = matrix3DToTensor(headOutRes.data.output);
  if (!headOutTensor.success) return headOutTensor;

  if (reg) {
    reg.registerTensor(`${pfx}_head_outputs`, headOutTensor.data);
    traces.push(
      reg.recordOperation({
        operationType: "VALUE_AGGREGATION",
        inputReferences: [`${pfx}_weights`, `${pfx}_V_heads`],
        outputReference: `${pfx}_head_outputs`,
        inputShapes: [[numberOfHeads, S, S], [numberOfHeads, S, Dh]],
        outputShapes: [[numberOfHeads, S, Dh]],
        durationMs: valDur,
        formula: "O_h = A_h V_h",
      })
    );
  }

  // 8. Concatenate heads [H, S, Dh] -> [S, D]
  const tCat0 = nowMs();
  const concatRes = concatHeads(headOutRes.data.output);
  if (!concatRes.success) return concatRes;
  const catDur = Math.max(0, nowMs() - tCat0);
  const concatTensor = matrix2DToTensor(concatRes.data);
  if (!concatTensor.success) return concatTensor;

  if (reg) {
    reg.registerTensor(`${pfx}_concat`, concatTensor.data);
    traces.push(
      reg.recordOperation({
        operationType: "HEAD_CONCATENATION",
        inputReferences: [`${pfx}_head_outputs`],
        outputReference: `${pfx}_concat`,
        inputShapes: [[numberOfHeads, S, Dh]],
        outputShapes: [[S, D]],
        durationMs: catDur,
        formula: "O_{concat} = \\text{Concat}(head_1, \\dots, head_H)",
      })
    );
  }

  // 9. Output projection O = O_concat W_O + b_O
  const tProj0 = nowMs();
  const projMul = matmul(concatRes.data, parameters.WO, "attention");
  if (!projMul.success) return projMul;
  const finalMat = addBias(projMul.data, parameters.bO, "attention");
  if (!finalMat.success) return finalMat;
  const projDur = Math.max(0, nowMs() - tProj0);
  const finalTensor = matrix2DToTensor(finalMat.data);
  if (!finalTensor.success) return finalTensor;

  if (reg) {
    reg.registerTensor(`${pfx}_output`, finalTensor.data);
    traces.push(
      reg.recordOperation({
        operationType: "OUTPUT_PROJECTION",
        inputReferences: [`${pfx}_concat`],
        outputReference: `${pfx}_output`,
        inputShapes: [[S, D]],
        outputShapes: [[S, D]],
        durationMs: projDur,
        formula: "O = O_{concat} W_O + b_O",
      })
    );
  }

  return ok({
    query: qTensor.data,
    key: kTensor.data,
    value: vTensor.data,
    attentionScores: scaledTensor.data,
    maskedScores: maskedTensor.data,
    attentionWeights: weightsTensor.data,
    headOutputs: headOutTensor.data,
    concatenatedOutput: concatTensor.data,
    finalOutput: finalTensor.data,
    trace: traces,
  });
}
