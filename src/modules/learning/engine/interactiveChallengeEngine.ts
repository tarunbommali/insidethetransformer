import {
  AttentionExperimentOverrides,
  DEFAULT_TRANSFORMER_CONFIG,
  GenerationOutput,
  MissionId,
  OperationTrace,
  TraceOperationType,
} from "../../shared/types";
import { DetailedForwardPassOutput } from "../../transformer/engine";
import { calculateProbabilities } from "../../transformer/prediction/prediction";
import { DetailedTokenizerOutput } from "../../transformer/tokenizer/bpeTokenizer";
import { EDUCATIONAL_VOCAB } from "../../transformer/tokenizer/vocab";
import { extractHeadMatrix2D } from "../../visualization/attention/attentionArenaModel";

// ============================================================================
// Trace Query Helpers (Strictly by Operation Type / Block / Stage — ZERO indices)
// ============================================================================

export interface TraceOperationQuery {
  operationType: TraceOperationType;
  blockIndex?: number;
  stage?: string;
}

export function extractBlockIndexFromTrace(trace: OperationTrace): number | undefined {
  if (typeof trace.metadata?.blockIndex === "number") {
    return trace.metadata.blockIndex;
  }
  const match = /^block(\d+)_/.exec(trace.outputReference);
  if (match) {
    return Number(match[1]);
  }
  return undefined;
}

/**
 * Filters a forward-pass OperationTrace[] strictly by operationType, optional blockIndex,
 * and optional stage metadata — never relying on brittle hardcoded array indices.
 */
export function findTraceOperations(
  traces: OperationTrace[],
  query: TraceOperationQuery
): OperationTrace[] {
  return traces.filter((tr) => {
    if (tr.operationType !== query.operationType) return false;
    if (query.blockIndex !== undefined) {
      const traceBlock = extractBlockIndexFromTrace(tr);
      if (traceBlock !== query.blockIndex) return false;
    }
    if (query.stage !== undefined && tr.metadata?.stage !== query.stage) {
      return false;
    }
    return true;
  });
}

// ============================================================================
// Unified Interactive Lab Challenge Contracts (Static Definitions — Never Persisted)
// ============================================================================

export interface InteractiveChallengeMeta {
  challengeId: string;
  missionId: MissionId;
  title: string;
  objective: string;
  disclaimer?: string;
  xpReward: number;
}

export interface TraceValidationMetric {
  label: string;
  value: string;
  status: "pass" | "pending" | "info";
}

export interface TraceLabValidationContext {
  tokenizerOutput: DetailedTokenizerOutput;
  baselineForward: DetailedForwardPassOutput;
  activeForward: DetailedForwardPassOutput;
  experimentOverrides: AttentionExperimentOverrides;
  selectedTokenIndex?: number;
  blockIndex?: number;
  headIndex?: number;
  generationOutput?: GenerationOutput | null;
  maxContextLength?: number;
  /** Learner interactive state inputs per mission */
  learnerInput?: {
    m01Order?: number[];
    m02Pair?: [number, number];
    m03Swapped?: boolean;
    m03BaselineSentence?: string;
    m05RepairedCell?: { row: number; col: number } | null;
    m06SelectedHead?: 0 | 1 | null;
    m07Skip1?: string;
    m07Skip2?: string;
    m08SelectedFix?: string;
    m09Pick?: "A" | "B" | null;
    m10PickId?: number | null;
  };
}

export interface TraceLabValidationResult {
  challengeId: string;
  missionId: MissionId;
  passed: boolean;
  traceVerified: boolean;
  matchedTraceIds: string[];
  matchedOperationTypes: TraceOperationType[];
  metrics: TraceValidationMetric[];
  summary: string;
  feedback: string;
}

export interface InteractiveLabChallengeDefinition extends InteractiveChallengeMeta {
  type: "trace_lab";
  instructions: string[];
  hints: string[];
  explanation: string;
  requiredTraceOperations: TraceOperationType[];
  validate: (ctx: TraceLabValidationContext) => TraceLabValidationResult;
}

// ============================================================================
// Numerical Utility Helpers
// ============================================================================

function cosine8D(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 1e-12 ? dot / denom : 0;
}

function l2Distance(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let sum = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

function matrixL2Diff(a: number[][], b: number[][]): number {
  let sum = 0;
  const rows = Math.min(a.length, b.length);
  for (let r = 0; r < rows; r++) {
    const cols = Math.min(a[r].length, b[r].length);
    for (let c = 0; c < cols; c++) {
      const d = a[r][c] - b[r][c];
      sum += d * d;
    }
  }
  return Math.sqrt(sum);
}

export function computeShannonEntropyBits(probabilities: number[]): number {
  let h = 0;
  for (let i = 0; i < probabilities.length; i++) {
    const p = probabilities[i];
    if (p > 1e-15) {
      h -= p * Math.log2(p);
    }
  }
  return h;
}

export interface TemperatureEntropySnapshot {
  temperature: number;
  entropyBits: number;
  topProbability: number;
  topTokenId: number;
}

export function compareTemperatureEntropies(
  logits: number[],
  temperatures: number[] = [0.5, 1.0, 1.5]
): TemperatureEntropySnapshot[] {
  return temperatures.map((temperature) => {
    const res = calculateProbabilities(logits, temperature);
    const probs = res.success ? res.data.probabilities : [];
    let topProb = 0;
    let topId = 0;
    for (let i = 0; i < probs.length; i++) {
      if (probs[i] > topProb) {
        topProb = probs[i];
        topId = i;
      }
    }
    return {
      temperature,
      entropyBits: computeShannonEntropyBits(probs),
      topProbability: topProb,
      topTokenId: topId,
    };
  });
}

// ============================================================================
// Existing Mission Helpers (Preserved for Full Backwards Compatibility)
// ============================================================================

/**
 * M01: Deterministic non-identical scramble of token indices [0..S-1].
 */
export function buildScrambledTokenIndices(tokenCount: number): number[] {
  const indices = Array.from({ length: tokenCount }, (_, i) => i);
  if (tokenCount <= 1) return indices;
  const rotated = [...indices.slice(1), indices[0]];
  if (tokenCount >= 3) {
    const tmp = rotated[0];
    rotated[0] = rotated[tokenCount - 2];
    rotated[tokenCount - 2] = tmp;
  }
  return rotated;
}

export function verifyM01TokenSequence(
  orderedIndices: number[],
  tokenizerOutput: DetailedTokenizerOutput
): boolean {
  const expectedIds = tokenizerOutput.tokens.map((t) => t.id);
  if (orderedIndices.length !== expectedIds.length) return false;
  return orderedIndices.every(
    (origIdx, pos) => tokenizerOutput.tokens[origIdx]?.id === expectedIds[pos]
  );
}

/**
 * M02: Exact highest-cosine distinct token pair from live combined embeddings.
 */
export function computeClosestDistinctPairM02(activeForward: DetailedForwardPassOutput): {
  pair: [number, number];
  cosine: number;
} {
  const vecs = activeForward.combinedEmbeddings;
  let bestPair: [number, number] = [0, Math.min(1, vecs.length - 1)];
  let bestCos = -Infinity;

  for (let i = 0; i < vecs.length; i++) {
    for (let j = i + 1; j < vecs.length; j++) {
      const c = cosine8D(vecs[i], vecs[j]);
      if (c > bestCos) {
        bestCos = c;
        bestPair = [i, j];
      }
    }
  }
  return { pair: bestPair, cosine: Number.isFinite(bestCos) ? bestCos : 0 };
}

/**
 * M04: Live Attention Arena >= 60% Experimental Target Evaluator.
 */
export interface M04AttentionTargetState {
  queryIndex: number;
  targetKeyIndex: number;
  targetThreshold: number;
  baselineWeight: number;
  activeWeight: number;
  experimentEnabled: boolean;
  baselinePreserved: boolean;
  achieved: boolean;
}

export function evaluateM04AttentionTarget(params: {
  baselineForward: DetailedForwardPassOutput;
  activeForward: DetailedForwardPassOutput;
  experimentOverrides: AttentionExperimentOverrides;
  selectedTokenIndex: number;
  blockIndex: number;
  headIndex: number;
  targetThreshold?: number;
}): M04AttentionTargetState {
  const {
    baselineForward,
    activeForward,
    experimentOverrides,
    selectedTokenIndex,
    blockIndex,
    headIndex,
    targetThreshold = 0.6,
  } = params;

  const baseBlock = baselineForward.blockDetails[blockIndex] ?? baselineForward.blockDetails[0];
  const actBlock = activeForward.blockDetails[blockIndex] ?? activeForward.blockDetails[0];
  const baseMatrix = extractHeadMatrix2D(baseBlock.attentionResult.attentionWeights, headIndex);
  const actMatrix = extractHeadMatrix2D(actBlock.attentionResult.attentionWeights, headIndex);

  const S = baseMatrix.length;
  const queryIndex = S >= 2 ? Math.max(1, Math.min(selectedTokenIndex, S - 1)) : 0;

  let targetKeyIndex = 0;
  let lowestUnderThreshold = Infinity;
  for (let j = 0; j <= queryIndex; j++) {
    const w = baseMatrix[queryIndex][j];
    if (w < 0.58 && w < lowestUnderThreshold) {
      lowestUnderThreshold = w;
      targetKeyIndex = j;
    }
  }
  if (lowestUnderThreshold === Infinity) {
    targetKeyIndex = queryIndex;
  }

  const baselineWeight = baseMatrix[queryIndex][targetKeyIndex];
  const activeWeight = actMatrix[queryIndex][targetKeyIndex];

  const baselinePreserved = baselineWeight < 0.999;
  const achieved =
    experimentOverrides.enabled &&
    baselinePreserved &&
    activeWeight >= targetThreshold - 1e-6;

  return {
    queryIndex,
    targetKeyIndex,
    targetThreshold,
    baselineWeight,
    activeWeight,
    experimentEnabled: experimentOverrides.enabled,
    baselinePreserved,
    achieved,
  };
}

/**
 * M05: Deterministic causal mask leak coordinates (row < col -> illegal future token!).
 */
export function getM05MaskLeakCell(sequenceLength: number): { row: number; col: number } {
  if (sequenceLength <= 1) return { row: 0, col: 0 };
  if (sequenceLength === 2) return { row: 0, col: 1 };
  return { row: 1, col: 2 };
}

/**
 * M06: Selects a live head output signature from the active forward pass for matching.
 */
export function buildM06HeadMatchPuzzle(
  activeForward: DetailedForwardPassOutput,
  blockIndex: number,
  selectedTokenIndex: number
): {
  correctHeadIndex: 0 | 1;
  vector4D: number[];
} {
  const block = activeForward.blockDetails[blockIndex] ?? activeForward.blockDetails[0];
  const S = activeForward.combinedEmbeddings.length;
  const tokIdx = Math.min(Math.max(0, selectedTokenIndex), Math.max(0, S - 1));
  const correctHeadIndex: 0 | 1 = (tokIdx + blockIndex) % 2 === 0 ? 1 : 0;
  const headOut = block.attentionResult.headOutputs.data;
  const dHead = 4;
  const start = (correctHeadIndex * S + tokIdx) * dHead;
  const vector4D = Array.from(headOut.slice(start, start + dHead));
  return { correctHeadIndex, vector4D };
}

/**
 * M09 & M10: Top-k live candidates with raw logits & softmax probabilities.
 */
export function getTopCandidatesFromForward(
  activeForward: DetailedForwardPassOutput,
  k = 4
): {
  tokenId: number;
  text: string;
  logit: number;
  probability: number;
}[] {
  const indexed = activeForward.probabilities.map((p, tokenId) => ({
    tokenId,
    text: EDUCATIONAL_VOCAB[tokenId] ?? `<ID:${tokenId}>`,
    logit: activeForward.logits[tokenId] ?? 0,
    probability: p,
  }));
  indexed.sort((a, b) => b.probability - a.probability);
  return indexed.slice(0, k);
}

// ============================================================================
// Pure Deterministic Trace-Backed Validators (M01–M10)
// ============================================================================

function validateM01(ctx: TraceLabValidationContext): TraceLabValidationResult {
  const tokenizeTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "TOKENIZE",
  });
  const traceVerified =
    tokenizeTraces.length > 0 &&
    tokenizeTraces[0].outputShapes[0]?.[0] === ctx.tokenizerOutput.tokenCount;

  const order = ctx.learnerInput?.m01Order;
  const orderValid = order ? verifyM01TokenSequence(order, ctx.tokenizerOutput) : false;

  const spansContiguous = ctx.tokenizerOutput.tokens.every((t, idx) => {
    if (idx === 0) return t.startOffset >= 0 && t.endOffset >= t.startOffset;
    return t.startOffset >= ctx.tokenizerOutput.tokens[idx - 1].endOffset;
  });

  const passed = traceVerified && orderValid && spansContiguous;
  return {
    challengeId: "LAB_M01",
    missionId: "M01",
    passed,
    traceVerified,
    matchedTraceIds: tokenizeTraces.map((t) => t.operationId),
    matchedOperationTypes: tokenizeTraces.map((t) => t.operationType),
    metrics: [
      {
        label: "Trace TOKENIZE",
        value: traceVerified
          ? `${tokenizeTraces[0].operationId} → [${ctx.tokenizerOutput.tokenCount}]`
          : "Missing",
        status: traceVerified ? "pass" : "pending",
      },
      {
        label: "Unknown Tokens (<UNK>)",
        value: String(ctx.tokenizerOutput.unknownTokenCount),
        status: "info",
      },
      {
        label: "UTF-16 Span Order",
        value: spansContiguous ? "Contiguous" : "Disjoint",
        status: spansContiguous ? "pass" : "pending",
      },
      {
        label: "Reconstructed Order",
        value: orderValid ? "Exact BPE match" : "Pending alignment",
        status: orderValid ? "pass" : "pending",
      },
    ],
    summary: `Validated ${ctx.tokenizerOutput.tokenCount} educational BPE tokens against TOKENIZE trace.`,
    feedback: passed
      ? `Exact BPE token sequence verified (${ctx.tokenizerOutput.tokenCount} tokens, ${ctx.tokenizerOutput.unknownTokenCount} unknown) against trace ${tokenizeTraces[0]?.operationId}.`
      : "Arrange the tokens into left-to-right UTF-16 offset order matching the live TOKENIZE trace.",
  };
}

function validateM02(ctx: TraceLabValidationContext): TraceLabValidationResult {
  const tokEmbTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "TOKEN_EMBEDDING_LOOKUP",
  });
  const addTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "EMBEDDING_ADDITION",
  });
  const matched = [...tokEmbTraces, ...addTraces];
  const S = ctx.tokenizerOutput.tokenCount;
  const D = ctx.activeForward.combinedEmbeddings[0]?.length ?? 8;
  const traceVerified =
    tokEmbTraces.length > 0 &&
    addTraces.length > 0 &&
    tokEmbTraces[0].outputShapes[0]?.[0] === S &&
    tokEmbTraces[0].outputShapes[0]?.[1] === D;

  const best = computeClosestDistinctPairM02(ctx.activeForward);
  const pair = ctx.learnerInput?.m02Pair;
  let pairValid = false;
  let chosenCosine: number | null = null;

  if (pair && pair[0] !== pair[1]) {
    const sorted: [number, number] = pair[0] < pair[1] ? [pair[0], pair[1]] : [pair[1], pair[0]];
    const vecA = ctx.activeForward.combinedEmbeddings[sorted[0]];
    const vecB = ctx.activeForward.combinedEmbeddings[sorted[1]];
    if (vecA && vecB) {
      chosenCosine = cosine8D(vecA, vecB);
      pairValid =
        (sorted[0] === best.pair[0] && sorted[1] === best.pair[1]) ||
        Math.abs(chosenCosine - best.cosine) < 1e-6;
    }
  }

  const passed = traceVerified && pairValid;
  return {
    challengeId: "LAB_M02",
    missionId: "M02",
    passed,
    traceVerified,
    matchedTraceIds: matched.map((t) => t.operationId),
    matchedOperationTypes: matched.map((t) => t.operationType),
    metrics: [
      {
        label: "Trace E_token + X₀",
        value: traceVerified ? `[${S}, ${D}] verified` : "Missing",
        status: traceVerified ? "pass" : "pending",
      },
      {
        label: "Max Distinct 8D Cosine",
        value: best.cosine.toFixed(4),
        status: "info",
      },
      {
        label: "Selected Pair Cosine",
        value: chosenCosine !== null ? chosenCosine.toFixed(4) : "Select i ≠ j",
        status: pairValid ? "pass" : "pending",
      },
    ],
    summary: `Inspected ${S}×${D} combined vectors from TOKEN_EMBEDDING_LOOKUP & EMBEDDING_ADDITION traces.`,
    feedback: passed
      ? `Verified highest 8D geometric cosine alignment (${best.cosine.toFixed(4)}) on untrained Seed-42 vectors.`
      : "Select two distinct token positions (i ≠ j) whose 8D cosine similarity is highest in the matrix above.",
  };
}

function validateM03(ctx: TraceLabValidationContext): TraceLabValidationResult {
  const posTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "POSITION_EMBEDDING_LOOKUP",
  });
  const addTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "EMBEDDING_ADDITION",
  });
  const matched = [...posTraces, ...addTraces];
  const S = ctx.activeForward.positionEmbeddings.length;
  const traceVerified = posTraces.length > 0 && addTraces.length > 0 && S >= 1;

  // Verify X0[i] === E_token[i] + E_pos[i] numerically across the sequence
  let maxAddErr = 0;
  for (let i = 0; i < S; i++) {
    for (let d = 0; d < ctx.activeForward.combinedEmbeddings[i].length; d++) {
      const expected =
        ctx.activeForward.tokenEmbeddings[i][d] + ctx.activeForward.positionEmbeddings[i][d];
      maxAddErr = Math.max(maxAddErr, Math.abs(ctx.activeForward.combinedEmbeddings[i][d] - expected));
    }
  }
  const posDelta01 =
    S >= 2
      ? l2Distance(ctx.activeForward.positionEmbeddings[0], ctx.activeForward.positionEmbeddings[1])
      : 0;
  const swapped = Boolean(ctx.learnerInput?.m03Swapped);
  const mathExact = maxAddErr < 1e-5 && (S < 2 || posDelta01 > 1e-4);
  const passed = traceVerified && mathExact && swapped;

  return {
    challengeId: "LAB_M03",
    missionId: "M03",
    passed,
    traceVerified,
    matchedTraceIds: matched.map((t) => t.operationId),
    matchedOperationTypes: matched.map((t) => t.operationType),
    metrics: [
      {
        label: "Trace E_pos + Add",
        value: traceVerified ? `${posTraces[0].operationId} + ${addTraces[0].operationId}` : "Missing",
        status: traceVerified ? "pass" : "pending",
      },
      {
        label: "‖E_pos[0] − E_pos[1]‖₂",
        value: posDelta01.toFixed(4),
        status: posDelta01 > 1e-4 ? "pass" : "info",
      },
      {
        label: "Max |X₀ − (E_tok + E_pos)|",
        value: maxAddErr.toExponential(2),
        status: maxAddErr < 1e-5 ? "pass" : "pending",
      },
      {
        label: "Order Swap Verified",
        value: swapped ? "Confirmed" : "Swap words first",
        status: swapped ? "pass" : "pending",
      },
    ],
    summary: `Verified exact X₀ = E_token + E_pos addition and distinct position vectors (Δ=${posDelta01.toFixed(4)}).`,
    feedback: passed
      ? `Confirmed against POSITION_EMBEDDING_LOOKUP & EMBEDDING_ADDITION traces: E_token[id] stays invariant while distinct E_pos rows shift X₀ (‖E_pos[0]−E_pos[1]‖₂ = ${posDelta01.toFixed(4)}).`
      : "Swap the first two words to run a new forward pass, then confirm that E_token stayed invariant while X₀ shifted.",
  };
}

function validateM04(ctx: TraceLabValidationContext): TraceLabValidationResult {
  const blockIndex = ctx.blockIndex ?? 0;
  const headIndex = ctx.headIndex ?? 0;
  const maskTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "CAUSAL_MASK",
    blockIndex,
  });
  const softmaxTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "SOFTMAX",
    blockIndex,
  });
  const matched = [...maskTraces, ...softmaxTraces];
  const traceVerified = maskTraces.length > 0 && softmaxTraces.length > 0;

  const target = evaluateM04AttentionTarget({
    baselineForward: ctx.baselineForward,
    activeForward: ctx.activeForward,
    experimentOverrides: ctx.experimentOverrides,
    selectedTokenIndex: ctx.selectedTokenIndex ?? 1,
    blockIndex,
    headIndex,
    targetThreshold: 0.6,
  });

  const delta = target.activeWeight - target.baselineWeight;
  const passed = traceVerified && target.achieved;

  return {
    challengeId: "LAB_M04",
    missionId: "M04",
    passed,
    traceVerified,
    matchedTraceIds: matched.map((t) => t.operationId),
    matchedOperationTypes: matched.map((t) => t.operationType),
    metrics: [
      {
        label: `Trace Block ${blockIndex} SOFTMAX`,
        value: traceVerified ? softmaxTraces[0].operationId : "Missing",
        status: traceVerified ? "pass" : "pending",
      },
      {
        label: "Baseline Weight (Isolated)",
        value: `${(target.baselineWeight * 100).toFixed(2)}%`,
        status: target.baselinePreserved ? "pass" : "pending",
      },
      {
        label: "Active Experiment Weight",
        value: `${(target.activeWeight * 100).toFixed(2)}% (Δ ${(delta >= 0 ? "+" : "") + (delta * 100).toFixed(2)}%)`,
        status: target.achieved ? "pass" : "pending",
      },
      {
        label: "Experiment Mode",
        value: target.experimentEnabled ? "Enabled (Isolated)" : "Disabled",
        status: target.experimentEnabled ? "pass" : "pending",
      },
    ],
    summary: `Block ${blockIndex} Head ${headIndex}: active ${(target.activeWeight * 100).toFixed(2)}% vs baseline ${(target.baselineWeight * 100).toFixed(2)}%.`,
    feedback: passed
      ? `Target achieved (${(target.activeWeight * 100).toFixed(2)}% ≥ 60.0%) on ${softmaxTraces[0]?.operationId} while baseline weights remained strictly untouched at ${(target.baselineWeight * 100).toFixed(2)}%.`
      : "Enable Experiment Mode and tune Q/K scale or Query bias shift to raise the target key's attention probability to at least 60.0% without mutating baseline parameters.",
  };
}

function validateM05(ctx: TraceLabValidationContext): TraceLabValidationResult {
  const blockIndex = ctx.blockIndex ?? 0;
  const maskTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "CAUSAL_MASK",
    blockIndex,
  });
  const softmaxTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "SOFTMAX",
    blockIndex,
  });
  const matched = [...maskTraces, ...softmaxTraces];
  const traceVerified = maskTraces.length > 0 && softmaxTraces.length > 0;

  const block = ctx.activeForward.blockDetails[blockIndex] ?? ctx.activeForward.blockDetails[0];
  const H = block.attentionResult.maskedScores.shape[0];
  const S = block.attentionResult.maskedScores.shape[1];

  let futureCellCount = 0;
  let allFutureNegInf = true;
  let maxFutureWeight = 0;
  for (let h = 0; h < H; h++) {
    const maskedMat = extractHeadMatrix2D(block.attentionResult.maskedScores, h);
    const weightMat = extractHeadMatrix2D(block.attentionResult.attentionWeights, h);
    for (let i = 0; i < S; i++) {
      for (let j = i + 1; j < S; j++) {
        futureCellCount++;
        if (maskedMat[i][j] !== -Infinity) {
          allFutureNegInf = false;
        }
        maxFutureWeight = Math.max(maxFutureWeight, Math.abs(weightMat[i][j]));
      }
    }
  }

  const leak = getM05MaskLeakCell(S);
  const repaired = ctx.learnerInput?.m05RepairedCell;
  const leakRepaired = Boolean(repaired && repaired.row === leak.row && repaired.col === leak.col);
  const maskExact = allFutureNegInf && maxFutureWeight <= 1e-12;
  const passed = traceVerified && maskExact && leakRepaired;

  return {
    challengeId: "LAB_M05",
    missionId: "M05",
    passed,
    traceVerified,
    matchedTraceIds: matched.map((t) => t.operationId),
    matchedOperationTypes: matched.map((t) => t.operationType),
    metrics: [
      {
        label: "Trace CAUSAL_MASK",
        value: traceVerified ? `${maskTraces[0].operationId} + ${softmaxTraces[0].operationId}` : "Missing",
        status: traceVerified ? "pass" : "pending",
      },
      {
        label: "Future Cells (j > i)",
        value: `${futureCellCount} cells (${allFutureNegInf ? "all −∞" : "unmasked!"})`,
        status: allFutureNegInf ? "pass" : "pending",
      },
      {
        label: "Max Future Weight",
        value: maxFutureWeight.toFixed(6),
        status: maxFutureWeight <= 1e-12 ? "pass" : "pending",
      },
      {
        label: "Leak Repair",
        value: leakRepaired ? `Sealed (${leak.row}, ${leak.col})` : "Click leaked j > i cell",
        status: leakRepaired ? "pass" : "pending",
      },
    ],
    summary: `Audited ${futureCellCount} upper-triangle cells across ${H} heads (max future weight = ${maxFutureWeight.toFixed(6)}).`,
    feedback: passed
      ? `Causal mask invariant verified across all ${futureCellCount} future positions (j > i → −∞, softmax = 0.000000) and simulated leak sealed.`
      : "Identify and click the single leaked upper-triangle cell (j > i) to seal it back to −∞.",
  };
}

function validateM06(ctx: TraceLabValidationContext): TraceLabValidationResult {
  const blockIndex = ctx.blockIndex ?? 0;
  const splitTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "HEAD_SPLIT",
    blockIndex,
  });
  const concatTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "HEAD_CONCATENATION",
    blockIndex,
  });
  const projTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "OUTPUT_PROJECTION",
    blockIndex,
  });
  const matched = [...splitTraces, ...concatTraces, ...projTraces];
  const traceVerified =
    splitTraces.length > 0 && concatTraces.length > 0 && projTraces.length > 0;

  const baseBlock = ctx.baselineForward.blockDetails[blockIndex] ?? ctx.baselineForward.blockDetails[0];
  const actBlock = ctx.activeForward.blockDetails[blockIndex] ?? ctx.activeForward.blockDetails[0];

  const S = ctx.activeForward.combinedEmbeddings.length;
  const tokIdx = Math.min(Math.max(0, ctx.selectedTokenIndex ?? 1), Math.max(0, S - 1));
  const headData = actBlock.attentionResult.headOutputs.data;
  const h0Vec = Array.from(headData.slice((0 * S + tokIdx) * 4, (0 * S + tokIdx) * 4 + 4));
  const h1Vec = Array.from(headData.slice((1 * S + tokIdx) * 4, (1 * S + tokIdx) * 4 + 4));
  const headDiffL2 = l2Distance(h0Vec, h1Vec);

  const ablationOutputDeltaL2 = l2Distance(
    baseBlock.attentionResult.finalOutput.data,
    actBlock.attentionResult.finalOutput.data
  );
  const ablationActive =
    ctx.experimentOverrides.enabled &&
    ctx.experimentOverrides.ablatedHead !== null &&
    ablationOutputDeltaL2 > 1e-4;

  const puzzle = buildM06HeadMatchPuzzle(ctx.activeForward, blockIndex, tokIdx);
  const headMatchSolved = ctx.learnerInput?.m06SelectedHead === puzzle.correctHeadIndex;

  const passed = traceVerified && (headMatchSolved || ablationActive);

  return {
    challengeId: "LAB_M06",
    missionId: "M06",
    passed,
    traceVerified,
    matchedTraceIds: matched.map((t) => t.operationId),
    matchedOperationTypes: matched.map((t) => t.operationType),
    metrics: [
      {
        label: "Trace Concat → W_O",
        value: traceVerified
          ? `${concatTraces[0].operationId} → ${projTraces[0].operationId}`
          : "Missing",
        status: traceVerified ? "pass" : "pending",
      },
      {
        label: "‖Head 0 − Head 1‖₂",
        value: headDiffL2.toFixed(4),
        status: headDiffL2 > 1e-4 ? "pass" : "info",
      },
      {
        label: "Head Ablation ΔW_O",
        value:
          ctx.experimentOverrides.ablatedHead !== null
            ? `Head ${ctx.experimentOverrides.ablatedHead} ablated · L2 Δ = ${ablationOutputDeltaL2.toFixed(4)}`
            : "Both heads active (Δ = 0.0000)",
        status: ablationActive ? "pass" : "info",
      },
      {
        label: "Head Signature Match",
        value: headMatchSolved
          ? `Matched Head ${puzzle.correctHeadIndex}`
          : ablationActive
            ? "Verified via ablation"
            : "Pending",
        status: headMatchSolved || ablationActive ? "pass" : "pending",
      },
    ],
    summary: `Head 0 vs Head 1 L2 divergence = ${headDiffL2.toFixed(4)}; W_O ablation delta = ${ablationOutputDeltaL2.toFixed(4)}.`,
    feedback: passed
      ? ablationActive
        ? `Head ${ctx.experimentOverrides.ablatedHead} ablation verified on ${projTraces[0]?.operationId}: zeroing its W_O slice shifted the multi-head output by L2 Δ = ${ablationOutputDeltaL2.toFixed(4)} while baseline stayed untouched.`
        : `Exact match! Head ${puzzle.correctHeadIndex} produced that live 4D subspace vector before HEAD_CONCATENATION & OUTPUT_PROJECTION.`
      : "Match the unlabeled 4D vector to Head 0 or Head 1, or ablate a head below to measure its exact L2 contribution to OUTPUT_PROJECTION.",
  };
}

function validateM07(ctx: TraceLabValidationContext): TraceLabValidationResult {
  const b0LnTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "LAYER_NORM",
    blockIndex: 0,
  });
  const b0ResTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "RESIDUAL_ADDITION",
    blockIndex: 0,
  });
  const b1ResTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "RESIDUAL_ADDITION",
    blockIndex: 1,
  });
  const matched = [...b0LnTraces, ...b0ResTraces, ...b1ResTraces];
  const traceVerified =
    b0LnTraces.length >= 2 && b0ResTraces.length >= 2 && b1ResTraces.length >= 2;

  const b0 = ctx.activeForward.blockDetails[0];
  const b1 = ctx.activeForward.blockDetails[1];
  const x0 = ctx.activeForward.combinedEmbeddings;

  // Verify Pre-LN Residual Equations: X1 = X0 + MHA(LN1(X0)), X2 = X1 + FFN(LN2(X1))
  let maxRes1Err = 0;
  let maxRes2Err = 0;
  for (let s = 0; s < x0.length; s++) {
    for (let d = 0; d < x0[s].length; d++) {
      const expRes1 = x0[s][d] + b0.attentionOutput[s][d];
      maxRes1Err = Math.max(maxRes1Err, Math.abs(b0.attentionResidualOutput[s][d] - expRes1));
      const expRes2 = b0.attentionResidualOutput[s][d] + b0.feedForwardOutput[s][d];
      maxRes2Err = Math.max(maxRes2Err, Math.abs(b0.finalOutput[s][d] - expRes2));
    }
  }
  const block0To1ShiftL2 = b1 ? matrixL2Diff(b0.finalOutput, b1.finalOutput) : 0;

  const skipWired =
    ctx.learnerInput?.m07Skip1 === "X" && ctx.learnerInput?.m07Skip2 === "X1";
  const equationsExact = maxRes1Err < 1e-5 && maxRes2Err < 1e-5 && block0To1ShiftL2 > 1e-4;
  const passed = traceVerified && equationsExact && skipWired;

  return {
    challengeId: "LAB_M07",
    missionId: "M07",
    passed,
    traceVerified,
    matchedTraceIds: matched.map((t) => t.operationId),
    matchedOperationTypes: matched.map((t) => t.operationType),
    metrics: [
      {
        label: "Trace Pre-LN Blocks 0 & 1",
        value: traceVerified
          ? `${b0LnTraces.length} LN + ${b0ResTraces.length + b1ResTraces.length} Residual ops`
          : "Missing",
        status: traceVerified ? "pass" : "pending",
      },
      {
        label: "Max Residual Eq Error",
        value: Math.max(maxRes1Err, maxRes2Err).toExponential(2),
        status: maxRes1Err < 1e-5 && maxRes2Err < 1e-5 ? "pass" : "pending",
      },
      {
        label: "‖Block 1 − Block 0‖₂",
        value: block0To1ShiftL2.toFixed(4),
        status: block0To1ShiftL2 > 1e-4 ? "pass" : "info",
      },
      {
        label: "Skip Highway Wiring",
        value: skipWired ? "X → Add 1, X₁ → Add 2" : "Select both skip sources",
        status: skipWired ? "pass" : "pending",
      },
    ],
    summary: `Verified Pre-LN residual equations (max err ${Math.max(maxRes1Err, maxRes2Err).toExponential(2)}) and Block 0 → Block 1 shift (${block0To1ShiftL2.toFixed(4)}).`,
    feedback: passed
      ? `Pre-LayerNorm residual highways verified across Block 0 & Block 1: X₁ = X + MHA(LN1(X)) and X₂ = X₁ + FFN(LN2(X₁)).`
      : "Select the pre-normalization residual streams (X for Highway 1 and X₁ for Highway 2) to verify the Pre-LayerNorm identity path.",
  };
}

function validateM08(ctx: TraceLabValidationContext): TraceLabValidationResult {
  const blockIndex = ctx.blockIndex ?? 0;
  const expTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "FFN_EXPANSION",
    blockIndex,
  });
  const geluTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "GELU",
    blockIndex,
  });
  const projTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "FFN_PROJECTION",
    blockIndex,
  });
  const matched = [...expTraces, ...geluTraces, ...projTraces];
  const S = ctx.activeForward.combinedEmbeddings.length;
  const traceVerified =
    expTraces.length > 0 &&
    geluTraces.length > 0 &&
    projTraces.length > 0 &&
    expTraces[0].outputShapes[0]?.[1] === 32 &&
    projTraces[0].outputShapes[0]?.[1] === 8;

  const block = ctx.activeForward.blockDetails[blockIndex] ?? ctx.activeForward.blockDetails[0];
  const geluVals = block.ffnResult.activatedState.flat();
  const minGelu = Math.min(...geluVals);
  const maxGelu = Math.max(...geluVals);
  const negGeluCount = geluVals.filter((v) => v < 0).length;

  const fixSelected = ctx.learnerInput?.m08SelectedFix === "32x8";
  const passed = traceVerified && fixSelected;

  return {
    challengeId: "LAB_M08",
    missionId: "M08",
    passed,
    traceVerified,
    matchedTraceIds: matched.map((t) => t.operationId),
    matchedOperationTypes: matched.map((t) => t.operationType),
    metrics: [
      {
        label: "Trace 8D → 32D → 8D",
        value: traceVerified ? `[${S},8] → [${S},32] → [${S},8]` : "Missing",
        status: traceVerified ? "pass" : "pending",
      },
      {
        label: "Smooth GELU Range",
        value: `[${minGelu.toFixed(3)}, ${maxGelu.toFixed(3)}] (${negGeluCount} smooth negative values)`,
        status: "info",
      },
      {
        label: "W₂ Projection Fix",
        value: fixSelected ? "[32, 8] validated" : "Select valid W₂ shape",
        status: fixSelected ? "pass" : "pending",
      },
    ],
    summary: `Verified FFN_EXPANSION → GELU → FFN_PROJECTION shapes ([${S},8]→[${S},32]→[${S},8]).`,
    feedback: passed
      ? `Validated against ${projTraces[0]?.operationId}: W₂ must be [32, 8] so [S, 32] × [32, 8] = [S, 8]. Note that GELU smoothly attenuates negative inputs (min=${minGelu.toFixed(3)}) rather than hard-zeroing them.`
      : "Choose the W₂ matrix dimensions that match inner dimension 32 and project back to D = 8.",
  };
}

function validateM09(ctx: TraceLabValidationContext): TraceLabValidationResult {
  const vocabTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "VOCABULARY_PROJECTION",
  });
  const nextTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "NEXT_TOKEN_SELECTION",
  });
  const matched = [...vocabTraces, ...nextTraces];
  const traceVerified =
    vocabTraces.length > 0 &&
    nextTraces.length > 0 &&
    vocabTraces[0].outputShapes[0]?.[0] === 128;

  const probSum = ctx.activeForward.probabilities.reduce((acc, p) => acc + p, 0);
  const temps = compareTemperatureEntropies(ctx.activeForward.logits, [0.5, 1.0, 1.5]);
  const [tLow, tBase, tHigh] = temps;
  const entropyMonotonic =
    tHigh.entropyBits > tBase.entropyBits && tBase.entropyBits > tLow.entropyBits;

  const pickedProbs = ctx.learnerInput?.m09Pick === "B";
  const passed = traceVerified && Math.abs(probSum - 1) < 1e-5 && entropyMonotonic && pickedProbs;

  return {
    challengeId: "LAB_M09",
    missionId: "M09",
    passed,
    traceVerified,
    matchedTraceIds: matched.map((t) => t.operationId),
    matchedOperationTypes: matched.map((t) => t.operationType),
    metrics: [
      {
        label: "Trace Vocab → Softmax",
        value: traceVerified ? `${vocabTraces[0].operationId} → ${nextTraces[0].operationId}` : "Missing",
        status: traceVerified ? "pass" : "pending",
      },
      {
        label: "∑ Probabilities (128)",
        value: probSum.toFixed(6),
        status: Math.abs(probSum - 1) < 1e-5 ? "pass" : "pending",
      },
      {
        label: "Entropy H(T=0.5 → 1.5)",
        value: `${tLow.entropyBits.toFixed(2)}b → ${tBase.entropyBits.toFixed(2)}b → ${tHigh.entropyBits.toFixed(2)}b`,
        status: entropyMonotonic ? "pass" : "info",
      },
      {
        label: "Logit vs Prob Distinction",
        value: pickedProbs ? "Vector B verified" : "Identify probability vector",
        status: pickedProbs ? "pass" : "pending",
      },
    ],
    summary: `Probability sum = ${probSum.toFixed(6)}; Shannon entropy rises from ${tLow.entropyBits.toFixed(2)} bits (T=0.5) to ${tHigh.entropyBits.toFixed(2)} bits (T=1.5).`,
    feedback: passed
      ? `Verified on ${nextTraces[0]?.operationId}: softmax outputs lie in [0, 1] and sum to ${probSum.toFixed(6)}, while raising temperature from 0.5 to 1.5 flattens the distribution (entropy ${tLow.entropyBits.toFixed(2)} → ${tHigh.entropyBits.toFixed(2)} bits).`
      : "Distinguish raw unbounded logits (Vector A) from normalized softmax probabilities (Vector B) that sum to 1.0000.",
  };
}

function validateM10(ctx: TraceLabValidationContext): TraceLabValidationResult {
  const vocabTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "VOCABULARY_PROJECTION",
  });
  const nextTraces = findTraceOperations(ctx.activeForward.trace, {
    operationType: "NEXT_TOKEN_SELECTION",
  });
  const matched = [...vocabTraces, ...nextTraces];
  const traceVerified = vocabTraces.length > 0 && nextTraces.length > 0;

  const maxCtx = ctx.maxContextLength ?? DEFAULT_TRANSFORMER_CONFIG.maximumSequenceLength;
  const top = getTopCandidatesFromForward(ctx.activeForward, 1)[0];
  const argmaxMatches = top && top.tokenId === ctx.activeForward.predictedTokenId;
  const pickedArgmax = ctx.learnerInput?.m10PickId === ctx.activeForward.predictedTokenId;

  const gen = ctx.generationOutput ?? null;
  const genValid = Boolean(
    gen &&
      gen.steps.length > 0 &&
      gen.finalSequence.length === gen.initialTokenIds.length + gen.generatedTokenIds.length &&
      gen.finalSequence.length <= maxCtx &&
      (gen.finishReason === "eos" ||
        gen.finishReason === "max_tokens" ||
        gen.finishReason === "context_limit")
  );

  const passed = traceVerified && Boolean(argmaxMatches) && (pickedArgmax || genValid);

  return {
    challengeId: "LAB_M10",
    missionId: "M10",
    passed,
    traceVerified,
    matchedTraceIds: matched.map((t) => t.operationId),
    matchedOperationTypes: matched.map((t) => t.operationType),
    metrics: [
      {
        label: "Trace Next-Token Selection",
        value: traceVerified
          ? `${nextTraces[0].operationId} → ID ${ctx.activeForward.predictedTokenId}`
          : "Missing",
        status: traceVerified ? "pass" : "pending",
      },
      {
        label: "Context Usage",
        value: `${gen ? gen.finalSequence.length : ctx.tokenizerOutput.tokenCount} / ${maxCtx} tokens`,
        status: "info",
      },
      {
        label: "Autoregressive Loop",
        value: genValid && gen
          ? `${gen.steps.length} step(s) · stop=${gen.finishReason}`
          : "Run generation or pick argmax",
        status: genValid ? "pass" : "info",
      },
      {
        label: "Greedy Argmax Match",
        value: pickedArgmax
          ? `ID ${ctx.activeForward.predictedTokenId} verified`
          : genValid
            ? "Verified via loop"
            : "Select top candidate",
        status: pickedArgmax || genValid ? "pass" : "pending",
      },
    ],
    summary: `Argmax token ID ${ctx.activeForward.predictedTokenId} verified against NEXT_TOKEN_SELECTION trace (max context ${maxCtx}).`,
    feedback: passed
      ? genValid && gen && !pickedArgmax
        ? `Verified deterministic autoregressive loop (${gen.steps.length} step(s), final length ${gen.finalSequence.length}/${maxCtx}, finishReason="${gen.finishReason}").`
        : `Exact greedy argmax verified! Token ID ${ctx.activeForward.predictedTokenId} ("${top?.text ?? ""}") holds peak probability (${((top?.probability ?? 0) * 100).toFixed(2)}%) under untrained Seed-42 weights.`
      : "Select the single highest-probability candidate that greedy decoding (argmax) appends next, or run the autoregressive generation loop.",
  };
}

// ============================================================================
// Unified Static Registry of All 10 Interactive Lab Challenges (LAB_M01–LAB_M10)
// ============================================================================

export const INTERACTIVE_LAB_CHALLENGES: Record<MissionId, InteractiveLabChallengeDefinition> = {
  M01: {
    challengeId: "LAB_M01",
    missionId: "M01",
    type: "trace_lab",
    title: "Reconstruct the Live Token Sequence",
    objective:
      "Arrange the scrambled educational BPE tokens back into the exact left-to-right sequence produced by the tokenizer for your active sentence.",
    instructions: [
      "Inspect the live educational BPE tokens and UTF-16 character spans in Token Factory.",
      "Reorder the scrambled slots below into left-to-right token order.",
      "Click Verify Token Sequence to validate against the live TOKENIZE operation trace.",
    ],
    hints: [
      "Match each token's visible text and ID against the ordered token ribbon above.",
      "Punctuation like '.' and leading spaces (' pizza') are separate BPE tokens in this 128-token vocabulary.",
    ],
    explanation:
      "Tokenization deterministically splits raw text into integer token IDs with exact UTF-16 character offsets before any matrix math begins.",
    xpReward: 100,
    requiredTraceOperations: ["TOKENIZE"],
    validate: validateM01,
  },
  M02: {
    challengeId: "LAB_M02",
    missionId: "M02",
    type: "trace_lab",
    title: "Find the Closest 8D Numerical Vector Pair",
    objective:
      "Inspect the 3D vector space and 8D cosine similarity matrix to identify which pair of distinct tokens has the highest numerical cosine alignment.",
    instructions: [
      "Examine the 8D Cosine Similarity Matrix across distinct token positions (i ≠ j).",
      "Choose the pair (Token A, Token B) with the highest off-diagonal cosine value.",
      "Click Check Pair Alignment to validate against TOKEN_EMBEDDING_LOOKUP & EMBEDDING_ADDITION traces.",
    ],
    hints: [
      "Ignore the diagonal (i = j) where every vector has cosine 1.0000 with itself.",
      "Compare the combined X₀ = E_token + E_pos 8D cosine matrix for the maximum off-diagonal entry.",
    ],
    explanation:
      "Embeddings map each discrete token ID to a continuous 8D vector. Cosine similarity measures the angle between two 8D vectors geometrically.",
    disclaimer:
      "Untrained Seed-42 weights: cosine similarity measures geometric vector alignment, not learned semantic meaning.",
    xpReward: 100,
    requiredTraceOperations: ["TOKEN_EMBEDDING_LOOKUP", "EMBEDDING_ADDITION"],
    validate: validateM02,
  },
  M03: {
    challengeId: "LAB_M03",
    missionId: "M03",
    type: "trace_lab",
    title: "Prove Positional Sensitivity",
    objective:
      "Verify how rearranging token order changes X₀ = E_token + E_pos while each token's E_token lookup row remains invariant.",
    instructions: [
      "Click 'Swap First Two Words Live' to trigger a real forward pass with reordered tokens.",
      "Observe that each token keeps the same E_token[id] row while receiving a different E_pos[p] vector.",
      "Confirm the invariant to validate against POSITION_EMBEDDING_LOOKUP & EMBEDDING_ADDITION traces.",
    ],
    hints: [
      "Check ‖E_pos[0] − E_pos[1]‖₂ in the trace panel — non-zero distance proves position 0 and position 1 inject distinct offsets.",
      "Because addition is element-wise (X₀ = E_token + E_pos), moving a token to a new slot strictly changes its X₀ vector.",
    ],
    explanation:
      "Self-attention is permutation-equivariant without position signals. Adding E_pos[p] breaks order symmetry while preserving token identity lookup.",
    xpReward: 100,
    requiredTraceOperations: ["POSITION_EMBEDDING_LOOKUP", "EMBEDDING_ADDITION"],
    validate: validateM03,
  },
  M04: {
    challengeId: "LAB_M04",
    missionId: "M04",
    type: "trace_lab",
    title: "Attention Distribution Sandbox Target",
    objective:
      "Achieve at least 60% attention probability on the specified target token using isolated experimental overrides without modifying baseline weights.",
    instructions: [
      "Focus the target query token and enable isolated Experiment Mode.",
      "Adjust Query/Key scale or Query bias shift to raise the target key's probability to ≥ 60%.",
      "Verify that Baseline weights stay completely untouched while the experimental SOFTMAX trace hits ≥ 60%.",
    ],
    hints: [
      "Scaling Q or K sharpens dot-product scores before softmax; shifting Query bias alters which key aligns best with the query.",
      "You can also test the Experimental Preset button (queryScale=0.25, keyScale=3.0, queryBiasShift=1.5) and inspect the exact numerical delta.",
    ],
    explanation:
      "Attention probabilities are softmax-normalized scaled dot products QKᵀ/√d_h. Isolating experimental overrides lets you test sensitivity without corrupting baseline Seed-42 parameters.",
    disclaimer:
      "This is an experimental sandbox challenge, not a claim that attention weights directly measure semantic importance.",
    xpReward: 100,
    requiredTraceOperations: ["CAUSAL_MASK", "SOFTMAX"],
    validate: validateM04,
  },
  M05: {
    challengeId: "LAB_M05",
    missionId: "M05",
    type: "trace_lab",
    title: "Repair the Causal Mask Leak",
    objective:
      "A future-token leak has been injected into the attention matrix. Click the illegal cell (j > i) to restore the causal mask (−∞ / 0.00 weight).",
    instructions: [
      "Inspect the live CAUSAL_MASK and SOFTMAX traces confirming all future cells (j > i) are −∞ / 0.0000.",
      "Locate the single highlighted leaked upper-triangle cell (column > row) in the matrix below.",
      "Click the leaked cell to seal it back to −∞.",
    ],
    hints: [
      "Row i is the query position; column j is the key position. Any cell strictly to the right of the diagonal has j > i (future).",
      "Look for the red cell showing a non-zero weight (0.41) in the upper-right triangle.",
    ],
    explanation:
      "Autoregressive decoders forbid attending to future tokens by adding −∞ to all upper-triangle scores (j > i) before softmax, forcing their probability to exact 0.",
    xpReward: 100,
    requiredTraceOperations: ["CAUSAL_MASK", "SOFTMAX"],
    validate: validateM05,
  },
  M06: {
    challengeId: "LAB_M06",
    missionId: "M06",
    type: "trace_lab",
    title: "Inspect Multi-Head Subspaces & Head Ablation",
    objective:
      "Compare Head 0 (d0–d3) and Head 1 (d4–d7) outputs, match the unlabeled 4D head signature, or ablate a head to measure its exact L2 effect on OUTPUT_PROJECTION.",
    instructions: [
      "Compare the 4D head output signature against Head 0 and Head 1 in the active block, OR test live Head Ablation.",
      "Observe how zeroing an ablated head's rows in W_O measurably shifts the concatenated output projection.",
      "Check the trace metrics to confirm HEAD_SPLIT → HEAD_CONCATENATION → OUTPUT_PROJECTION.",
    ],
    hints: [
      "Head 0 uses dimensions d0–d3 while Head 1 uses d4–d7; their attention weights and weighted values differ independently.",
      "Click 'Ablate Head 0' or 'Ablate Head 1' to measure the live L2 delta on OUTPUT_PROJECTION without altering baseline weights.",
    ],
    explanation:
      "Multi-head attention runs parallel 4D attention subspaces, concatenates them back to 8D, and mixes them via W_O + b_O.",
    xpReward: 100,
    requiredTraceOperations: ["HEAD_SPLIT", "HEAD_CONCATENATION", "OUTPUT_PROJECTION"],
    validate: validateM06,
  },
  M07: {
    challengeId: "LAB_M07",
    missionId: "M07",
    type: "trace_lab",
    title: "Reconstruct Pre-LN Residual Connections",
    objective:
      "Wire both Pre-LayerNorm residual skip highways (X → Add 1 and X₁ → Add 2) and verify Block 0 vs Block 1 residual stream equations.",
    instructions: [
      "Inspect the live Pre-LayerNorm trace across Block 0 and Block 1.",
      "Wire Residual Highway 1 to add the original pre-norm input X to MHA(LN1(X)).",
      "Wire Residual Highway 2 to add X₁ to FFN(LN2(X₁)) and verify zero equation error.",
    ],
    hints: [
      "In Pre-LayerNorm Transformers, LayerNorm sits inside the branch — the skip highway carries the un-normalized stream directly around it.",
      "Highway 1 carries X; Highway 2 carries X₁ (the post-attention residual state).",
    ],
    explanation:
      "Pre-LayerNorm residual connections create an unobstructed identity path across stacked blocks: X₁ = X + MHA(LN1(X)) and X₂ = X₁ + FFN(LN2(X₁)).",
    xpReward: 100,
    requiredTraceOperations: ["LAYER_NORM", "RESIDUAL_ADDITION"],
    validate: validateM07,
  },
  M08: {
    challengeId: "LAB_M08",
    missionId: "M08",
    type: "trace_lab",
    title: "Debug FFN Tensor Dimensions & Smooth GELU",
    objective:
      "Spot the corrupted matrix shape in the 8D → 32D → 8D Feed-Forward pipeline and verify smooth GELU outputs across the 32-unit hidden layer.",
    instructions: [
      "Inspect the live FFN_EXPANSION ([S, 8] → [S, 32]), GELU, and FFN_PROJECTION ([S, 32] → [S, 8]) traces.",
      "Notice that GELU smoothly attenuates negative pre-activations rather than hard-zeroing them.",
      "Select the mathematically valid W₂ projection shape to return from 32D to 8D.",
    ],
    hints: [
      "Matrix multiplication [S, 32] × [rows, cols] requires rows = 32 to match the inner dimension.",
      "To restore the residual stream width D = 8, W₂ must have 8 columns: [32, 8].",
    ],
    explanation:
      "Each position passes independently through expansion W₁ [8, 32], smooth non-linear GELU, and contraction W₂ [32, 8] back to model width D = 8.",
    xpReward: 100,
    requiredTraceOperations: ["FFN_EXPANSION", "GELU", "FFN_PROJECTION"],
    validate: validateM08,
  },
  M09: {
    challengeId: "LAB_M09",
    missionId: "M09",
    type: "trace_lab",
    title: "Distinguish Logits, Probabilities & Temperature Entropy",
    objective:
      "Identify the normalized softmax probability vector (sum = 1.0000) and inspect how temperature scales Shannon entropy across live Seed-42 logits.",
    instructions: [
      "Compare Vector A (raw unbounded logits) and Vector B (softmax probabilities in [0, 1]).",
      "Inspect the live Shannon entropy comparison across T = 0.5, T = 1.0, and T = 1.5.",
      "Select which vector represents normalized probabilities to validate against VOCABULARY_PROJECTION & NEXT_TOKEN_SELECTION.",
    ],
    hints: [
      "Raw logits can be negative or exceed 1.0; softmax probabilities are strictly in [0, 1] and sum to 1.0000 across all 128 tokens.",
      "Lower temperature (T = 0.5) lowers entropy and concentrates mass on the top logit; higher temperature (T = 1.5) raises entropy.",
    ],
    explanation:
      "Vocabulary projection computes 128 unbounded logits; softmax converts them into a normalized probability distribution whose sharpness is controlled by temperature T.",
    xpReward: 100,
    requiredTraceOperations: ["VOCABULARY_PROJECTION", "NEXT_TOKEN_SELECTION"],
    validate: validateM09,
  },
  M10: {
    challengeId: "LAB_M10",
    missionId: "M10",
    type: "trace_lab",
    title: "Verify Greedy Argmax & Autoregressive Generation",
    objective:
      "Predict which token greedy decoding (argmax) appends next from live probabilities, or run deterministic generation respecting EOS and the 16-token context limit.",
    instructions: [
      "Inspect the top live vocabulary candidates produced by NEXT_TOKEN_SELECTION.",
      "Click the highest-probability candidate that greedy argmax appends next (or run the generation loop).",
      "Verify deterministic stopping rules (EOS, max_tokens, or context_limit = 16).",
    ],
    hints: [
      "Greedy decoding always chooses the single token ID with the largest probability (argmax P).",
      "Autoregressive generation feeds each newly appended token back into a full forward pass until EOS, maxNewTokens, or 16 tokens.",
    ],
    explanation:
      "Autoregressive text generation is a deterministic loop of repeated full forward passes, appending one token per step until a stopping condition triggers.",
    disclaimer:
      "Version 1 uses genuine untrained deterministic weights (Seed 42); predictions follow exact logits rather than fluent English.",
    xpReward: 100,
    requiredTraceOperations: ["VOCABULARY_PROJECTION", "NEXT_TOKEN_SELECTION"],
    validate: validateM10,
  },
};

/**
 * Preserved export alias for backwards compatibility across rooms & tests.
 */
export const INTERACTIVE_CHALLENGE_META: Record<MissionId, InteractiveChallengeMeta> =
  INTERACTIVE_LAB_CHALLENGES;

export function getInteractiveLabChallenge(missionId: MissionId): InteractiveLabChallengeDefinition {
  return INTERACTIVE_LAB_CHALLENGES[missionId];
}

export function validateInteractiveLabChallenge(
  missionId: MissionId,
  ctx: TraceLabValidationContext
): TraceLabValidationResult {
  return INTERACTIVE_LAB_CHALLENGES[missionId].validate(ctx);
}
