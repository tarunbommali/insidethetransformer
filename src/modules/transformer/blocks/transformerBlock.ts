import {
  OperationTrace,
  Result,
  SelfAttentionResult,
  TransformerBlockOutput,
} from "../../shared/types";
import { ok } from "../../shared/validation";
import { runSelfAttention } from "../attention/selfAttention";
import { runFeedForward, TracedFeedForwardOutput } from "../feed-forward/feedForward";
import {
  addMatrices,
  matrix2DToTensor,
  tensorToMatrix2D,
  validateMatrix2D,
} from "../math/ops";
import { layerNorm } from "../normalization/layerNorm";
import { TransformerBlockParameters } from "../parameters/initializer";
import { ComputationTraceRegistry } from "../trace/traceRegistry";

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

export interface DetailedTransformerBlockOutput extends TransformerBlockOutput {
  attentionResult: SelfAttentionResult;
  ffnResult: TracedFeedForwardOutput;
}

/**
 * Pre-LayerNorm Decoder Transformer Block (TCS §12, API-D §8.3):
 * 1. LN1(X)
 * 2. Masked Multi-Head Self-Attention(LN1(X))
 * 3. Residual 1: X1 = X + Attn
 * 4. LN2(X1)
 * 5. FFN(LN2(X1))
 * 6. Residual 2: X2 = X1 + FFN
 */
export function runTransformerBlock(
  input: number[][],
  parameters: TransformerBlockParameters,
  config: {
    blockIndex: number;
    numberOfHeads: number;
    normalizationEpsilon: number;
    traceRegistry?: ComputationTraceRegistry;
    inputRef?: string;
  }
): Result<DetailedTransformerBlockOutput> {
  const { blockIndex, numberOfHeads, normalizationEpsilon, traceRegistry: reg } = config;
  const pfx = `block${blockIndex}`;
  const inRef = config.inputRef ?? `${pfx}_input`;
  const traces: OperationTrace[] = [];

  const inDim = validateMatrix2D(input, "transformer", `Block ${blockIndex} input`);
  if (!inDim.success) return inDim;
  const { rows: S, cols: D } = inDim.data;

  // 1. LayerNorm 1
  const tLn1 = nowMs();
  const ln1Res = layerNorm(
    input,
    parameters.ln1.gamma,
    parameters.ln1.beta,
    normalizationEpsilon
  );
  if (!ln1Res.success) return ln1Res;
  const dLn1 = Math.max(0, nowMs() - tLn1);

  if (reg) {
    const t = matrix2DToTensor(ln1Res.data.output);
    if (t.success) {
      reg.registerTensor(`${pfx}_ln1`, t.data);
      traces.push(
        reg.recordOperation({
          operationType: "LAYER_NORM",
          inputReferences: [inRef],
          outputReference: `${pfx}_ln1`,
          inputShapes: [[S, D]],
          outputShapes: [[S, D]],
          durationMs: dLn1,
          formula: "\\text{LN}_1(X)",
          metadata: { blockIndex, stage: "pre_attention", mean: ln1Res.data.mean, variance: ln1Res.data.variance },
        })
      );
    }
  }

  // 2. Masked Multi-Head Self-Attention
  const attnRes = runSelfAttention(ln1Res.data.output, parameters.attention, numberOfHeads, {
    traceRegistry: reg,
    prefix: `${pfx}_attn`,
    inputRef: `${pfx}_ln1`,
  });
  if (!attnRes.success) return attnRes;
  traces.push(...attnRes.data.trace);

  const attnOutMat = tensorToMatrix2D(attnRes.data.finalOutput);
  if (!attnOutMat.success) return attnOutMat;

  // 3. Residual Addition 1: X1 = X + Attention(LN1(X))
  const tRes1 = nowMs();
  const res1 = addMatrices(input, attnOutMat.data, "transformer");
  if (!res1.success) return res1;
  const dRes1 = Math.max(0, nowMs() - tRes1);

  if (reg) {
    const t = matrix2DToTensor(res1.data);
    if (t.success) {
      reg.registerTensor(`${pfx}_res1`, t.data);
      traces.push(
        reg.recordOperation({
          operationType: "RESIDUAL_ADDITION",
          inputReferences: [inRef, `${pfx}_attn_output`],
          outputReference: `${pfx}_res1`,
          inputShapes: [[S, D], [S, D]],
          outputShapes: [[S, D]],
          durationMs: dRes1,
          formula: "X_1 = X + \\text{MHA}(\\text{LN}_1(X))",
          metadata: { blockIndex, stage: "post_attention" },
        })
      );
    }
  }

  // 4. LayerNorm 2
  const tLn2 = nowMs();
  const ln2Res = layerNorm(
    res1.data,
    parameters.ln2.gamma,
    parameters.ln2.beta,
    normalizationEpsilon
  );
  if (!ln2Res.success) return ln2Res;
  const dLn2 = Math.max(0, nowMs() - tLn2);

  if (reg) {
    const t = matrix2DToTensor(ln2Res.data.output);
    if (t.success) {
      reg.registerTensor(`${pfx}_ln2`, t.data);
      traces.push(
        reg.recordOperation({
          operationType: "LAYER_NORM",
          inputReferences: [`${pfx}_res1`],
          outputReference: `${pfx}_ln2`,
          inputShapes: [[S, D]],
          outputShapes: [[S, D]],
          durationMs: dLn2,
          formula: "\\text{LN}_2(X_1)",
          metadata: { blockIndex, stage: "pre_ffn", mean: ln2Res.data.mean, variance: ln2Res.data.variance },
        })
      );
    }
  }

  // 5. Feed-Forward Network
  const ffnRes = runFeedForward(ln2Res.data.output, parameters.ffn, {
    traceRegistry: reg,
    prefix: `${pfx}_ffn`,
    inputRef: `${pfx}_ln2`,
  });
  if (!ffnRes.success) return ffnRes;
  traces.push(...ffnRes.data.trace);

  // 6. Residual Addition 2: X2 = X1 + FFN(LN2(X1))
  const tRes2 = nowMs();
  const res2 = addMatrices(res1.data, ffnRes.data.output, "transformer");
  if (!res2.success) return res2;
  const dRes2 = Math.max(0, nowMs() - tRes2);

  if (reg) {
    const t = matrix2DToTensor(res2.data);
    if (t.success) {
      reg.registerTensor(`${pfx}_output`, t.data);
      traces.push(
        reg.recordOperation({
          operationType: "RESIDUAL_ADDITION",
          inputReferences: [`${pfx}_res1`, `${pfx}_ffn_output`],
          outputReference: `${pfx}_output`,
          inputShapes: [[S, D], [S, D]],
          outputShapes: [[S, D]],
          durationMs: dRes2,
          formula: "X_2 = X_1 + \\text{FFN}(\\text{LN}_2(X_1))",
          metadata: { blockIndex, stage: "post_ffn" },
        })
      );
    }
  }

  return ok({
    blockIndex,
    normalizedAttentionInput: ln1Res.data.output,
    attentionOutput: attnOutMat.data,
    attentionResidualOutput: res1.data,
    normalizedFFNInput: ln2Res.data.output,
    feedForwardOutput: ffnRes.data.output,
    finalOutput: res2.data,
    trace: traces,
    attentionResult: attnRes.data,
    ffnResult: ffnRes.data,
  });
}
