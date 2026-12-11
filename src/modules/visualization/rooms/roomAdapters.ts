import {
  GenerationOutput,
  ModelParameterSummary,
  TokenCandidate,
  TokenInfo,
} from "../../shared/types";
import { DetailedForwardPassOutput } from "../../transformer/engine";
import { cosineSimilarity } from "../../transformer/math/ops";
import {
  calculateProbabilities,
  getTopCandidates,
  selectNextTokenGreedy,
  selectNextTokenSampling,
} from "../../transformer/prediction/prediction";
import {
  BPEMergeStepTrace,
  DetailedTokenizerOutput,
} from "../../transformer/tokenizer/bpeTokenizer";
import { EDUCATIONAL_VOCAB } from "../../transformer/tokenizer/vocab";
import {
  buildAttentionArenaViewModel,
  extractTensorRow2D,
} from "../attention/attentionArenaModel";

// ============================================================================
// M01 — Token Factory Adapter
// ============================================================================
export interface TokenFactoryViewModel {
  originalText: string;
  tokens: TokenInfo[];
  tokenIds: number[];
  tokenCount: number;
  unknownTokenCount: number;
  tokenizerVersion: string;
  selectedIndex: number;
  selectedToken: TokenInfo;
  mergeSteps: BPEMergeStepTrace[];
  initialCharSymbols: string[];
  activeVocabIds: Set<number>;
}

export function buildTokenFactoryViewModel(
  tokenizerOutput: DetailedTokenizerOutput,
  selectedTokenIndex: number
): TokenFactoryViewModel | null {
  if (!tokenizerOutput || tokenizerOutput.tokens.length === 0) return null;
  const idx = Math.min(Math.max(0, selectedTokenIndex), tokenizerOutput.tokens.length - 1);
  const initialCharSymbols = Array.from(tokenizerOutput.originalText);
  return {
    originalText: tokenizerOutput.originalText,
    tokens: tokenizerOutput.tokens,
    tokenIds: tokenizerOutput.tokenIds,
    tokenCount: tokenizerOutput.tokenCount,
    unknownTokenCount: tokenizerOutput.unknownTokenCount,
    tokenizerVersion: tokenizerOutput.tokenizerVersion,
    selectedIndex: idx,
    selectedToken: tokenizerOutput.tokens[idx],
    mergeSteps: tokenizerOutput.mergeSteps,
    initialCharSymbols,
    activeVocabIds: new Set(tokenizerOutput.tokenIds),
  };
}

// ============================================================================
// M02 — Embedding Universe Adapter
// ============================================================================
export interface ProjectedPoint3D {
  tokenIndex: number;
  token: TokenInfo;
  x: number;
  y: number;
  z: number;
}

export interface EmbeddingUniverseViewModel {
  tokens: TokenInfo[];
  selectedIndex: number;
  selectedToken: TokenInfo;
  compareIndex: number;
  compareToken: TokenInfo;
  tokenEmbedding: number[];
  positionEmbedding: number[];
  combinedEmbedding: number[];
  compareTokenEmbedding: number[];
  pairCosineToken: number;
  pairCosineCombined: number;
  sentenceCosineMatrix: number[][];
  projectedPoints3D: ProjectedPoint3D[];
  vocabRowId: number;
  vocabRowText: string;
  vocabRowVector: number[] | null;
  selectedToVocabCosine: number | null;
}

export function buildEmbeddingUniverseViewModel(params: {
  tokenizerOutput: DetailedTokenizerOutput;
  activeForward: DetailedForwardPassOutput;
  parameterSnapshot: ModelParameterSummary | null;
  selectedTokenIndex: number;
  compareTokenIndex: number;
  vocabRowId: number;
}): EmbeddingUniverseViewModel | null {
  const { tokenizerOutput, activeForward, parameterSnapshot } = params;
  const tokens = tokenizerOutput.tokens;
  const S = tokens.length;
  if (S === 0) return null;

  const i = Math.min(Math.max(0, params.selectedTokenIndex), S - 1);
  const j = Math.min(Math.max(0, params.compareTokenIndex), S - 1);
  const vocabId = Math.min(Math.max(0, params.vocabRowId), EDUCATIONAL_VOCAB.length - 1);

  const sentenceCosineMatrix: number[][] = Array.from({ length: S }, (_, r) =>
    Array.from({ length: S }, (_, c) => {
      const res = cosineSimilarity(
        activeForward.tokenEmbeddings[r],
        activeForward.tokenEmbeddings[c]
      );
      return res.success ? res.data : 0;
    })
  );

  const pairCombRes = cosineSimilarity(
    activeForward.combinedEmbeddings[i],
    activeForward.combinedEmbeddings[j]
  );

  // Explicit transparent 3D projection: first 3 orthogonal coordinates (d0, d1, d2) of 8D vectors
  const projectedPoints3D: ProjectedPoint3D[] = tokens.map((tok, idx) => {
    const v = activeForward.combinedEmbeddings[idx];
    return {
      tokenIndex: idx,
      token: tok,
      x: v[0] ?? 0,
      y: v[1] ?? 0,
      z: v[2] ?? 0,
    };
  });

  const vocabRowVector = parameterSnapshot?.tokenEmbeddings[vocabId] ?? null;
  let selectedToVocabCosine: number | null = null;
  if (vocabRowVector) {
    const c = cosineSimilarity(activeForward.tokenEmbeddings[i], vocabRowVector);
    selectedToVocabCosine = c.success ? c.data : null;
  }

  return {
    tokens,
    selectedIndex: i,
    selectedToken: tokens[i],
    compareIndex: j,
    compareToken: tokens[j],
    tokenEmbedding: activeForward.tokenEmbeddings[i],
    positionEmbedding: activeForward.positionEmbeddings[i],
    combinedEmbedding: activeForward.combinedEmbeddings[i],
    compareTokenEmbedding: activeForward.tokenEmbeddings[j],
    pairCosineToken: sentenceCosineMatrix[i][j],
    pairCosineCombined: pairCombRes.success ? pairCombRes.data : 0,
    sentenceCosineMatrix,
    projectedPoints3D,
    vocabRowId: vocabId,
    vocabRowText: EDUCATIONAL_VOCAB[vocabId] ?? `<ID:${vocabId}>`,
    vocabRowVector,
    selectedToVocabCosine,
  };
}

// ============================================================================
// M03 — Position Laboratory Adapter
// ============================================================================
export interface PositionLabViewModel {
  tokens: TokenInfo[];
  selectedIndex: number;
  selectedToken: TokenInfo;
  tokenEmbedding: number[];
  positionEmbedding: number[];
  combinedEmbedding: number[];
  allPositionEmbeddings: number[][];
  additionTerms: { dim: number; tokenVal: number; posVal: number; sumVal: number }[];
}

export function buildPositionLabViewModel(
  tokenizerOutput: DetailedTokenizerOutput,
  activeForward: DetailedForwardPassOutput,
  selectedTokenIndex: number
): PositionLabViewModel | null {
  const tokens = tokenizerOutput.tokens;
  if (tokens.length === 0) return null;
  const i = Math.min(Math.max(0, selectedTokenIndex), tokens.length - 1);
  const tVec = activeForward.tokenEmbeddings[i];
  const pVec = activeForward.positionEmbeddings[i];
  const cVec = activeForward.combinedEmbeddings[i];

  return {
    tokens,
    selectedIndex: i,
    selectedToken: tokens[i],
    tokenEmbedding: tVec,
    positionEmbedding: pVec,
    combinedEmbedding: cVec,
    allPositionEmbeddings: activeForward.positionEmbeddings,
    additionTerms: tVec.map((tv, dim) => ({
      dim,
      tokenVal: tv,
      posVal: pVec[dim],
      sumVal: cVec[dim],
    })),
  };
}

/**
 * Produces a valid rearranged sentence by swapping two token text slices cleanly.
 */
export function buildSwappedSentence(tokens: TokenInfo[], idxA: number, idxB: number): string {
  if (idxA < 0 || idxB < 0 || idxA >= tokens.length || idxB >= tokens.length || idxA === idxB) {
    return tokens.map((t) => t.text).join("");
  }
  const cleanWords = tokens.map((t) => t.text);
  // Normalize leading-space convention cleanly when swapping token 0 with a space-prefixed token
  const a = cleanWords[idxA];
  const b = cleanWords[idxB];
  const aHasSpace = a.startsWith(" ");
  const bHasSpace = b.startsWith(" ");
  const next = [...cleanWords];
  next[idxA] = (aHasSpace ? " " : "") + b.trimStart();
  next[idxB] = (bHasSpace ? " " : "") + a.trimStart();
  return next.join("").trim();
}

// ============================================================================
// M06 — Multi-Head Control Room Adapter
// ============================================================================
export interface MultiHeadViewModel {
  tokens: TokenInfo[];
  blockIndex: number;
  selectedIndex: number;
  selectedToken: TokenInfo;
  heads: NonNullable<ReturnType<typeof buildAttentionArenaViewModel>>[];
  concatenatedOutput: number[];
  finalProjectedOutput: number[];
  headWeightL1Divergence: number;
}

export function buildMultiHeadViewModel(params: {
  tokenizerOutput: DetailedTokenizerOutput;
  activeForward: DetailedForwardPassOutput;
  baselineForward: DetailedForwardPassOutput | null;
  blockIndex: number;
  selectedTokenIndex: number;
  experimentEnabled: boolean;
}): MultiHeadViewModel | null {
  const { tokenizerOutput, activeForward, baselineForward, blockIndex, selectedTokenIndex, experimentEnabled } =
    params;
  if (tokenizerOutput.tokens.length === 0 || activeForward.blockDetails.length === 0) {
    return null;
  }

  const head0 = buildAttentionArenaViewModel({
    tokenizerOutput,
    activeForward,
    baselineForward,
    blockIndex,
    headIndex: 0,
    selectedTokenIndex,
    comparedKeyIndex: 0,
    experimentEnabled,
  });
  const head1 = buildAttentionArenaViewModel({
    tokenizerOutput,
    activeForward,
    baselineForward,
    blockIndex,
    headIndex: 1,
    selectedTokenIndex,
    comparedKeyIndex: 0,
    experimentEnabled,
  });
  if (!head0 || !head1) return null;

  const headWeightL1Divergence = head0.selectedWeights.reduce(
    (acc, w0, j) => acc + Math.abs(w0 - head1.selectedWeights[j]),
    0
  );

  return {
    tokens: head0.tokens,
    blockIndex: head0.blockIndex,
    selectedIndex: head0.selectedTokenIndex,
    selectedToken: head0.selectedToken,
    heads: [head0, head1],
    concatenatedOutput: head0.concatenatedOutputForSelected,
    finalProjectedOutput: head0.finalAttentionOutputForSelected,
    headWeightL1Divergence,
  };
}

// ============================================================================
// M07 — Transformer Block Laboratory Adapter
// ============================================================================
export interface TransformerBlockLabViewModel {
  tokens: TokenInfo[];
  blockIndex: number;
  selectedIndex: number;
  selectedToken: TokenInfo;
  blockInput: number[];
  ln1Output: number[];
  ln1Mean: number;
  ln1Variance: number;
  attentionOutput: number[];
  residual1Output: number[];
  ln2Output: number[];
  ln2Mean: number;
  ln2Variance: number;
  ffnOutput: number[];
  residual2Output: number[];
  inputToOutputDelta: number[];
  inputToOutputL2: number;
}

export function buildTransformerBlockLabViewModel(params: {
  tokenizerOutput: DetailedTokenizerOutput;
  activeForward: DetailedForwardPassOutput;
  blockIndex: number;
  selectedTokenIndex: number;
}): TransformerBlockLabViewModel | null {
  const { tokenizerOutput, activeForward } = params;
  const tokens = tokenizerOutput.tokens;
  if (tokens.length === 0 || activeForward.blockDetails.length === 0) return null;

  const bIdx = Math.min(Math.max(0, params.blockIndex), activeForward.blockDetails.length - 1);
  const i = Math.min(Math.max(0, params.selectedTokenIndex), tokens.length - 1);
  const block = activeForward.blockDetails[bIdx];

  const blockInput =
    bIdx === 0
      ? activeForward.combinedEmbeddings[i]
      : activeForward.blockDetails[bIdx - 1].finalOutput[i];

  const lnTraces = block.trace.filter((t) => t.operationType === "LAYER_NORM");
  const ln1Meta = lnTraces[0]?.metadata as { mean?: number[]; variance?: number[] } | undefined;
  const ln2Meta = lnTraces[1]?.metadata as { mean?: number[]; variance?: number[] } | undefined;

  const outVec = block.finalOutput[i];
  const delta = outVec.map((v, d) => v - blockInput[d]);
  const l2 = Math.sqrt(delta.reduce((acc, d) => acc + d * d, 0));

  return {
    tokens,
    blockIndex: bIdx,
    selectedIndex: i,
    selectedToken: tokens[i],
    blockInput,
    ln1Output: block.normalizedAttentionInput[i],
    ln1Mean: ln1Meta?.mean?.[i] ?? 0,
    ln1Variance: ln1Meta?.variance?.[i] ?? 0,
    attentionOutput: block.attentionOutput[i],
    residual1Output: block.attentionResidualOutput[i],
    ln2Output: block.normalizedFFNInput[i],
    ln2Mean: ln2Meta?.mean?.[i] ?? 0,
    ln2Variance: ln2Meta?.variance?.[i] ?? 0,
    ffnOutput: block.feedForwardOutput[i],
    residual2Output: outVec,
    inputToOutputDelta: delta,
    inputToOutputL2: l2,
  };
}

// ============================================================================
// M08 — Feed-Forward Processing Room Adapter
// ============================================================================
export interface FFNNeuronDetail {
  neuronIndex: number;
  preActivation: number;
  postGelu: number;
  geluAttenuation: number;
  w1Column: number[] | null; // [8]
  b1Scalar: number | null;
  w2Row: number[] | null; // [8]
}

export interface FeedForwardRoomViewModel {
  tokens: TokenInfo[];
  blockIndex: number;
  selectedIndex: number;
  selectedToken: TokenInfo;
  selectedNeuronIndex: number;
  input8D: number[];
  hiddenPreGelu32D: number[];
  hiddenPostGelu32D: number[];
  output8D: number[];
  selectedNeuron: FFNNeuronDetail;
  outputBias8D: number[] | null;
  positiveNeuronCount: number;
  suppressedNeuronCount: number;
}

export function buildFeedForwardRoomViewModel(params: {
  tokenizerOutput: DetailedTokenizerOutput;
  activeForward: DetailedForwardPassOutput;
  parameterSnapshot: ModelParameterSummary | null;
  blockIndex: number;
  selectedTokenIndex: number;
  selectedNeuronIndex: number;
}): FeedForwardRoomViewModel | null {
  const { tokenizerOutput, activeForward, parameterSnapshot } = params;
  const tokens = tokenizerOutput.tokens;
  if (tokens.length === 0 || activeForward.blockDetails.length === 0) return null;

  const bIdx = Math.min(Math.max(0, params.blockIndex), activeForward.blockDetails.length - 1);
  const i = Math.min(Math.max(0, params.selectedTokenIndex), tokens.length - 1);
  const block = activeForward.blockDetails[bIdx];
  const ffn = block.ffnResult;

  const pre = ffn.hiddenState[i];
  const post = ffn.activatedState[i];
  const nIdx = Math.min(Math.max(0, params.selectedNeuronIndex), pre.length - 1);

  const ffnParams = parameterSnapshot?.ffnBlocks[bIdx] ?? null;
  const w1Column = ffnParams ? ffnParams.W1.map((row) => row[nIdx]) : null;
  const b1Scalar = ffnParams ? ffnParams.b1[nIdx] : null;
  const w2Row = ffnParams ? ffnParams.W2[nIdx] : null;

  let positiveCount = 0;
  let suppressedCount = 0;
  for (let k = 0; k < pre.length; k++) {
    if (pre[k] >= 0) positiveCount += 1;
    else suppressedCount += 1;
  }

  return {
    tokens,
    blockIndex: bIdx,
    selectedIndex: i,
    selectedToken: tokens[i],
    selectedNeuronIndex: nIdx,
    input8D: block.normalizedFFNInput[i],
    hiddenPreGelu32D: pre,
    hiddenPostGelu32D: post,
    output8D: ffn.output[i],
    selectedNeuron: {
      neuronIndex: nIdx,
      preActivation: pre[nIdx],
      postGelu: post[nIdx],
      geluAttenuation: post[nIdx] - pre[nIdx],
      w1Column,
      b1Scalar,
      w2Row,
    },
    outputBias8D: ffnParams?.b2 ?? null,
    positiveNeuronCount: positiveCount,
    suppressedNeuronCount: suppressedCount,
  };
}

// ============================================================================
// M09 — Prediction Terminal Adapter
// ============================================================================
export interface PredictionTerminalViewModel {
  tokens: TokenInfo[];
  lastTokenIndex: number;
  lastToken: TokenInfo;
  finalBlockLastRow: number[];
  finalLayerNormLastRow: number[];
  logits: number[];
  probabilities: number[];
  probabilitySum: number;
  temperature: number;
  strategy: "greedy" | "sampling";
  seed: number;
  topCandidates: TokenCandidate[];
  selectedTokenId: number;
  selectedTokenText: string;
  selectedProbability: number;
  entropyBits: number;
}

export function buildPredictionTerminalViewModel(params: {
  tokenizerOutput: DetailedTokenizerOutput;
  activeForward: DetailedForwardPassOutput;
  temperature: number;
  strategy: "greedy" | "sampling";
  seed: number;
  topK?: number;
}): PredictionTerminalViewModel | null {
  const { tokenizerOutput, activeForward, temperature, strategy, seed, topK = 10 } = params;
  const tokens = tokenizerOutput.tokens;
  if (tokens.length === 0) return null;

  const safeTemp = Number.isFinite(temperature) && temperature > 0 ? temperature : 1.0;
  const probsRes = calculateProbabilities(activeForward.logits, safeTemp);
  if (!probsRes.success) return null;
  const probabilities = probsRes.data.probabilities;

  const topRes = getTopCandidates(activeForward.logits, probabilities, topK);
  if (!topRes.success) return null;

  const selRes =
    strategy === "greedy"
      ? selectNextTokenGreedy(probabilities)
      : selectNextTokenSampling(probabilities, seed);
  const selectedTokenId = selRes.success ? selRes.data : activeForward.predictedTokenId;

  const lastIdx = tokens.length - 1;
  const lastBlock = activeForward.blockDetails[activeForward.blockDetails.length - 1];
  const finalBlockLastRow = lastBlock.finalOutput[lastIdx];
  const finalLayerNormLastRow = extractTensorRow2D(activeForward.finalNormalizedState, lastIdx);

  let entropyBits = 0;
  let probSum = 0;
  for (let v = 0; v < probabilities.length; v++) {
    const p = probabilities[v];
    probSum += p;
    if (p > 0) entropyBits -= p * Math.log2(p);
  }

  return {
    tokens,
    lastTokenIndex: lastIdx,
    lastToken: tokens[lastIdx],
    finalBlockLastRow,
    finalLayerNormLastRow,
    logits: activeForward.logits,
    probabilities,
    probabilitySum: probSum,
    temperature: safeTemp,
    strategy,
    seed,
    topCandidates: topRes.data,
    selectedTokenId,
    selectedTokenText: EDUCATIONAL_VOCAB[selectedTokenId] ?? `<ID:${selectedTokenId}>`,
    selectedProbability: probabilities[selectedTokenId] ?? 0,
    entropyBits,
  };
}

// ============================================================================
// M10 — Generation Simulator Adapter
// ============================================================================
export interface GenerationStepSummary {
  stepNumber: number;
  inputSequenceTokens: { id: number; text: string }[];
  selectedTokenId: number;
  selectedTokenText: string;
  selectedProbability: number;
  topCandidates: TokenCandidate[];
}

export function buildGenerationStepSummary(
  generationOutput: GenerationOutput,
  stepIndex: number
): GenerationStepSummary | null {
  if (!generationOutput || generationOutput.steps.length === 0) return null;
  const idx = Math.min(Math.max(0, stepIndex), generationOutput.steps.length - 1);
  const step = generationOutput.steps[idx];
  const topRes = getTopCandidates(step.logits, step.probabilities, 6);

  return {
    stepNumber: step.step,
    inputSequenceTokens: step.inputTokenIds.map((id) => ({
      id,
      text: EDUCATIONAL_VOCAB[id] ?? `<ID:${id}>`,
    })),
    selectedTokenId: step.selectedTokenId,
    selectedTokenText: step.selectedToken,
    selectedProbability: step.probabilities[step.selectedTokenId] ?? 0,
    topCandidates: topRes.success ? topRes.data : [],
  };
}
