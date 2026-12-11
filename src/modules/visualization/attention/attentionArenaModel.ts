import {
  OperationId,
  OperationTrace,
  TensorData,
  TokenInfo,
  TraceOperationType,
} from "../../shared/types";
import { DetailedForwardPassOutput } from "../../transformer/engine";
import { DetailedTokenizerOutput } from "../../transformer/tokenizer/bpeTokenizer";

export type AttentionStageId =
  | "tokenize"
  | "embeddings"
  | "qkv"
  | "scores"
  | "mask"
  | "softmax"
  | "aggregation"
  | "output";

export interface AttentionStageDescriptor {
  index: number;
  id: AttentionStageId;
  shortLabel: string;
  title: string;
  primaryOp: TraceOperationType;
  relatedOps: TraceOperationType[];
  latex: string;
  misconception: string;
}

export const ATTENTION_ARENA_STAGES: AttentionStageDescriptor[] = [
  {
    index: 0,
    id: "tokenize",
    shortLabel: "1. Tokenize",
    title: "Subword Tokenization",
    primaryOp: "TOKENIZE",
    relatedOps: ["TOKENIZE"],
    latex: "T = \\text{BPE}(\\text{text}) = [t_0, t_1, \\dots, t_{S-1}]",
    misconception:
      "Tokens are not always whole words—leading spaces and punctuation are preserved as explicit subword units with exact character offsets.",
  },
  {
    index: 1,
    id: "embeddings",
    shortLabel: "2. Embeddings",
    title: "Token + Position Embeddings",
    primaryOp: "EMBEDDING_ADDITION",
    relatedOps: [
      "TOKEN_EMBEDDING_LOOKUP",
      "POSITION_EMBEDDING_LOOKUP",
      "EMBEDDING_ADDITION",
    ],
    latex: "X_0[i] = E_{\\text{token}}[t_i] + E_{\\text{position}}[i] \\in \\mathbb{R}^{8}",
    misconception:
      "Position information is added element-wise to token embeddings—not concatenated—keeping the representation dimension fixed at D = 8.",
  },
  {
    index: 2,
    id: "qkv",
    shortLabel: "3. Q · K · V",
    title: "Query, Key, and Value Projections",
    primaryOp: "QUERY_PROJECTION",
    relatedOps: [
      "LAYER_NORM",
      "QUERY_PROJECTION",
      "KEY_PROJECTION",
      "VALUE_PROJECTION",
      "HEAD_SPLIT",
    ],
    latex: "Q = X W_Q + b_Q, \\quad K = X W_K + b_K, \\quad V = X W_V + b_V",
    misconception:
      "Q, K, and V are not pre-stored dictionaries—they are learned linear projections of the same LayerNorm-normalized token vector.",
  },
  {
    index: 3,
    id: "scores",
    shortLabel: "4. Scores",
    title: "Scaled Dot-Product Compatibility",
    primaryOp: "ATTENTION_SCALE",
    relatedOps: ["ATTENTION_SCORE", "ATTENTION_SCALE"],
    latex: "S_{i,j}^{(h)} = \\frac{Q_i^{(h)} \\cdot K_j^{(h)}}{\\sqrt{d_h}}, \\quad d_h = 4",
    misconception:
      "Dividing by √d_h prevents dot products from growing large in magnitude and pushing softmax into near-one-hot saturation.",
  },
  {
    index: 4,
    id: "mask",
    shortLabel: "5. Causal Mask",
    title: "Lower-Triangular Causal Masking",
    primaryOp: "CAUSAL_MASK",
    relatedOps: ["CAUSAL_MASK"],
    latex: "\\tilde{S}_{i,j}^{(h)} = S_{i,j}^{(h)} + M_{i,j}, \\quad M_{i,j} = \\begin{cases} 0 & j \\le i \\\\ -\\infty & j > i \\end{cases}",
    misconception:
      "Replacing future scores with 0 does not block them because exp(0) = 1. Future positions must receive −∞ before softmax.",
  },
  {
    index: 5,
    id: "softmax",
    shortLabel: "6. Softmax",
    title: "Attention Probability Distribution",
    primaryOp: "SOFTMAX",
    relatedOps: ["SOFTMAX"],
    latex: "A_{i,j}^{(h)} = \\frac{\\exp(\\tilde{S}_{i,j}^{(h)} - m_i)}{\\sum_{k=0}^{S-1} \\exp(\\tilde{S}_{i,k}^{(h)} - m_i)}",
    misconception:
      "Attention weights normalize across each query row independently, so every row sums to 1 while blocked future columns are exactly 0.",
  },
  {
    index: 6,
    id: "aggregation",
    shortLabel: "7. Weighted V",
    title: "Weighted Value Aggregation",
    primaryOp: "VALUE_AGGREGATION",
    relatedOps: ["VALUE_AGGREGATION"],
    latex: "O_i^{(h)} = \\sum_{j=0}^{i} A_{i,j}^{(h)} V_j^{(h)} \\in \\mathbb{R}^{4}",
    misconception:
      "Attention does not select a single winning token—it computes a probability-weighted mixture of every visible Value vector.",
  },
  {
    index: 7,
    id: "output",
    shortLabel: "8. Output",
    title: "Head Concatenation & Output Projection",
    primaryOp: "OUTPUT_PROJECTION",
    relatedOps: ["HEAD_CONCATENATION", "OUTPUT_PROJECTION", "RESIDUAL_ADDITION"],
    latex: "\\text{MHA}(X) = \\text{Concat}(O^{(0)}, O^{(1)}) W_O + b_O \\in \\mathbb{R}^{S \\times 8}",
    misconception:
      "Concatenating heads only stacks their independent 4D views; the final W_O projection mixes information across both heads.",
  },
];

export interface DotProductTerm {
  dim: number;
  qVal: number;
  kVal: number;
  product: number;
}

export interface WeightedValueContribution {
  keyIndex: number;
  token: TokenInfo;
  weight: number;
  isMasked: boolean;
  valueVector: number[];
  weightedVector: number[];
}

export interface ExperimentComparison {
  active: boolean;
  baselineRowWeights: number[];
  activeRowWeights: number[];
  weightDeltas: number[];
  maxWeightDelta: number;
  baselineFinalOutput: number[];
  activeFinalOutput: number[];
  outputDeltas: number[];
  outputL2Delta: number;
}

export interface AttentionArenaViewModel {
  tokens: TokenInfo[];
  sequenceLength: number;
  blockIndex: number;
  headIndex: number;
  numberOfHeads: number;
  embeddingDimension: number;
  headDimension: number;
  selectedTokenIndex: number;
  selectedToken: TokenInfo;
  comparedKeyIndex: number;
  comparedKeyToken: TokenInfo;

  // Stage 1: Embeddings
  tokenEmbedding: number[];
  positionEmbedding: number[];
  combinedEmbedding: number[];
  normalizedInput: number[];

  // Stage 2: Q / K / V (full [8] & head [4])
  fullQuery: number[];
  fullKey: number[];
  fullValue: number[];
  headQueries: number[][];
  headKeys: number[][];
  headValues: number[][];
  selectedHeadQuery: number[];
  selectedHeadKey: number[];
  selectedHeadValue: number[];

  // Stage 3-5: S x S Matrices for active head
  rawScoresMatrix: number[][];
  scaledScoresMatrix: number[][];
  maskedScoresMatrix: number[][];
  weightsMatrix: number[][];

  // Selected row highlights
  selectedRawScores: number[];
  selectedScaledScores: number[];
  selectedMaskedScores: number[];
  selectedWeights: number[];
  selectedWeightSum: number;
  visibleCount: number;
  blockedCount: number;
  strongestAttendedIndex: number;
  strongestAttendedWeight: number;

  // Interactive pair (i, j) breakdown
  pairDotTerms: DotProductTerm[];
  pairRawScore: number;
  pairScaledScore: number;
  pairIsMasked: boolean;
  pairWeight: number;

  // Stage 6: Weighted Value Aggregation
  weightedValueContributions: WeightedValueContribution[];
  selectedHeadOutput: number[];

  // Stage 7: Multi-Head Output Projection
  allHeadOutputsForSelected: number[][];
  concatenatedOutputForSelected: number[];
  finalAttentionOutputForSelected: number[];
  residualOutputForSelected: number[];

  // Trace linkage
  stageOperationIds: Record<AttentionStageId, OperationId | null>;
  allBlockTraces: OperationTrace[];
  allForwardTraces: OperationTrace[];

  // Baseline vs Experimental comparison
  comparison: ExperimentComparison;
}

export function extractHeadMatrix2D(
  tensor: TensorData,
  headIndex: number
): number[][] {
  const [H, R, C] = tensor.shape;
  const safeHead = Math.min(Math.max(0, headIndex), H - 1);
  const headOffset = safeHead * R * C;
  const out: number[][] = new Array(R);
  for (let r = 0; r < R; r++) {
    const row = new Array<number>(C);
    const rowOffset = headOffset + r * C;
    for (let c = 0; c < C; c++) {
      row[c] = tensor.data[rowOffset + c];
    }
    out[r] = row;
  }
  return out;
}

export function extractTensorRow2D(tensor: TensorData, rowIndex: number): number[] {
  const [R, C] = tensor.shape;
  const safeRow = Math.min(Math.max(0, rowIndex), R - 1);
  const start = safeRow * C;
  const out = new Array<number>(C);
  for (let c = 0; c < C; c++) {
    out[c] = tensor.data[start + c];
  }
  return out;
}

export function extractTensorMatrix2D(tensor: TensorData): number[][] {
  const [R, C] = tensor.shape;
  const out: number[][] = new Array(R);
  for (let r = 0; r < R; r++) {
    out[r] = extractTensorRow2D(tensor, r);
  }
  return out;
}

function findStageOpId(
  traces: OperationTrace[],
  blockIndex: number,
  stage: AttentionStageDescriptor
): OperationId | null {
  const blockPrefix = `block${blockIndex}_`;
  if (stage.id === "tokenize" || stage.id === "embeddings") {
    const match = traces.find((t) => t.operationType === stage.primaryOp);
    return match?.operationId ?? null;
  }
  const blockMatch = traces.find(
    (t) =>
      t.operationType === stage.primaryOp &&
      (t.outputReference.startsWith(blockPrefix) ||
        t.metadata?.blockIndex === blockIndex)
  );
  if (blockMatch) return blockMatch.operationId;
  const fallback = traces.find((t) => t.operationType === stage.primaryOp);
  return fallback?.operationId ?? null;
}

export function buildAttentionArenaViewModel(params: {
  tokenizerOutput: DetailedTokenizerOutput;
  activeForward: DetailedForwardPassOutput;
  baselineForward: DetailedForwardPassOutput | null;
  blockIndex: number;
  headIndex: number;
  selectedTokenIndex: number;
  comparedKeyIndex: number;
  experimentEnabled: boolean;
}): AttentionArenaViewModel | null {
  const { tokenizerOutput, activeForward, baselineForward, experimentEnabled } = params;
  const tokens = tokenizerOutput.tokens;
  const S = tokens.length;
  if (S === 0 || activeForward.blockDetails.length === 0) {
    return null;
  }

  const blockIndex = Math.min(
    Math.max(0, params.blockIndex),
    activeForward.blockDetails.length - 1
  );
  const block = activeForward.blockDetails[blockIndex];
  const attn = block.attentionResult;

  const [H, , Dh] = attn.headOutputs.shape;
  const D = attn.finalOutput.shape[1];
  const headIndex = Math.min(Math.max(0, params.headIndex), H - 1);
  const i = Math.min(Math.max(0, params.selectedTokenIndex), S - 1);
  const j = Math.min(Math.max(0, params.comparedKeyIndex), S - 1);

  const qMatrix = extractTensorMatrix2D(attn.query);
  const kMatrix = extractTensorMatrix2D(attn.key);
  const vMatrix = extractTensorMatrix2D(attn.value);

  const colStart = headIndex * Dh;
  const headQueries = qMatrix.map((row) => row.slice(colStart, colStart + Dh));
  const headKeys = kMatrix.map((row) => row.slice(colStart, colStart + Dh));
  const headValues = vMatrix.map((row) => row.slice(colStart, colStart + Dh));

  const scaledScoresMatrix = extractHeadMatrix2D(attn.attentionScores, headIndex);
  const maskedScoresMatrix = extractHeadMatrix2D(attn.maskedScores, headIndex);
  const weightsMatrix = extractHeadMatrix2D(attn.attentionWeights, headIndex);

  const sqrtDh = Math.sqrt(Dh);
  const rawScoresMatrix = scaledScoresMatrix.map((row) =>
    row.map((val) => Math.fround(val * sqrtDh))
  );

  const selectedRawScores = rawScoresMatrix[i];
  const selectedScaledScores = scaledScoresMatrix[i];
  const selectedMaskedScores = maskedScoresMatrix[i];
  const selectedWeights = weightsMatrix[i];
  const selectedWeightSum = selectedWeights.reduce((acc, w) => acc + w, 0);

  let strongestIdx = 0;
  let strongestWeight = -1;
  for (let col = 0; col < S; col++) {
    if (selectedWeights[col] > strongestWeight) {
      strongestWeight = selectedWeights[col];
      strongestIdx = col;
    }
  }

  const qVec = headQueries[i];
  const kVec = headKeys[j];
  const pairDotTerms: DotProductTerm[] = qVec.map((qVal, dim) => ({
    dim,
    qVal,
    kVal: kVec[dim],
    product: qVal * kVec[dim],
  }));

  const weightedValueContributions: WeightedValueContribution[] = tokens.map((tok, col) => {
    const w = selectedWeights[col];
    const isMasked = col > i;
    const vVec = headValues[col];
    return {
      keyIndex: col,
      token: tok,
      weight: w,
      isMasked,
      valueVector: vVec,
      weightedVector: vVec.map((v) => w * v),
    };
  });

  const allHeadOutputsForSelected: number[][] = [];
  for (let h = 0; h < H; h++) {
    const headMat = extractHeadMatrix2D(attn.headOutputs, h);
    allHeadOutputsForSelected.push(headMat[i]);
  }
  const selectedHeadOutput = allHeadOutputsForSelected[headIndex];
  const concatenatedOutputForSelected = extractTensorRow2D(attn.concatenatedOutput, i);
  const finalAttentionOutputForSelected = extractTensorRow2D(attn.finalOutput, i);
  const residualOutputForSelected = block.attentionResidualOutput[i];

  const stageOperationIds = {} as Record<AttentionStageId, OperationId | null>;
  for (const stage of ATTENTION_ARENA_STAGES) {
    stageOperationIds[stage.id] = findStageOpId(activeForward.trace, blockIndex, stage);
  }

  const baseBlock = baselineForward?.blockDetails[blockIndex];
  const baseWeightsRow = baseBlock
    ? extractHeadMatrix2D(baseBlock.attentionResult.attentionWeights, headIndex)[i]
    : selectedWeights;
  const baseFinalOut = baseBlock
    ? extractTensorRow2D(baseBlock.attentionResult.finalOutput, i)
    : finalAttentionOutputForSelected;

  const weightDeltas = selectedWeights.map((w, col) => w - (baseWeightsRow[col] ?? w));
  const maxWeightDelta = weightDeltas.reduce((m, d) => Math.max(m, Math.abs(d)), 0);
  const outputDeltas = finalAttentionOutputForSelected.map(
    (v, d) => v - (baseFinalOut[d] ?? v)
  );
  const outputL2Delta = Math.sqrt(
    outputDeltas.reduce((acc, d) => acc + d * d, 0)
  );

  return {
    tokens,
    sequenceLength: S,
    blockIndex,
    headIndex,
    numberOfHeads: H,
    embeddingDimension: D,
    headDimension: Dh,
    selectedTokenIndex: i,
    selectedToken: tokens[i],
    comparedKeyIndex: j,
    comparedKeyToken: tokens[j],

    tokenEmbedding: activeForward.tokenEmbeddings[i],
    positionEmbedding: activeForward.positionEmbeddings[i],
    combinedEmbedding: activeForward.combinedEmbeddings[i],
    normalizedInput: block.normalizedAttentionInput[i],

    fullQuery: qMatrix[i],
    fullKey: kMatrix[i],
    fullValue: vMatrix[i],
    headQueries,
    headKeys,
    headValues,
    selectedHeadQuery: qVec,
    selectedHeadKey: headKeys[i],
    selectedHeadValue: headValues[i],

    rawScoresMatrix,
    scaledScoresMatrix,
    maskedScoresMatrix,
    weightsMatrix,

    selectedRawScores,
    selectedScaledScores,
    selectedMaskedScores,
    selectedWeights,
    selectedWeightSum,
    visibleCount: i + 1,
    blockedCount: S - 1 - i,
    strongestAttendedIndex: strongestIdx,
    strongestAttendedWeight: strongestWeight,

    pairDotTerms,
    pairRawScore: selectedRawScores[j],
    pairScaledScore: selectedScaledScores[j],
    pairIsMasked: j > i,
    pairWeight: selectedWeights[j],

    weightedValueContributions,
    selectedHeadOutput,

    allHeadOutputsForSelected,
    concatenatedOutputForSelected,
    finalAttentionOutputForSelected,
    residualOutputForSelected,

    stageOperationIds,
    allBlockTraces: block.trace,
    allForwardTraces: activeForward.trace,

    comparison: {
      active: experimentEnabled && baselineForward !== null,
      baselineRowWeights: baseWeightsRow,
      activeRowWeights: selectedWeights,
      weightDeltas,
      maxWeightDelta,
      baselineFinalOutput: baseFinalOut,
      activeFinalOutput: finalAttentionOutputForSelected,
      outputDeltas,
      outputL2Delta,
    },
  };
}

export function formatVisibleToken(text: string): string {
  return text.replace(/ /g, "␣");
}

export function getStageExplanation(
  stage: AttentionStageDescriptor,
  level: "explorer" | "investigator" | "architect",
  vm: AttentionArenaViewModel
): string {
  const tok = formatVisibleToken(vm.selectedToken.text);
  const topTok = formatVisibleToken(vm.tokens[vm.strongestAttendedIndex].text);
  const topPct = (vm.strongestAttendedWeight * 100).toFixed(1);

  if (level === "explorer") {
    switch (stage.id) {
      case "tokenize":
        return `The sentence is split into ${vm.sequenceLength} subword pieces. Selected token "${tok}" receives vocabulary ID ${vm.selectedToken.id}.`;
      case "embeddings":
        return `"${tok}" looks up its 8-number meaning vector and adds its position #${vm.selectedTokenIndex} signal so word order is preserved.`;
      case "qkv":
        return `From "${tok}", the model creates a Query (what it looks for), a Key (how it advertises itself), and a Value (information it can share).`;
      case "scores":
        return `"${tok}" compares its Query against every token's Key using dot products, then scales by 0.5 to keep numbers well-behaved.`;
      case "mask":
        return vm.blockedCount > 0
          ? `Causal masking blocks ${vm.blockedCount} future token${vm.blockedCount === 1 ? "" : "s"} after "${tok}" so the decoder cannot peek ahead.`
          : `"${tok}" is the final token, so all ${vm.visibleCount} positions up to it remain visible.`;
      case "softmax":
        return `Softmax converts unmasked scores into probabilities summing to 100%. In Head ${vm.headIndex}, "${tok}" focuses most on "${topTok}" (${topPct}%).`;
      case "aggregation":
        return `Each visible token's Value vector is scaled by its attention probability and summed into Head ${vm.headIndex}'s new context vector for "${tok}".`;
      case "output":
        return `Head 0 and Head 1 outputs are concatenated back to 8 dimensions and projected through W_O to form the final attention update for "${tok}".`;
    }
  }

  if (level === "investigator") {
    switch (stage.id) {
      case "tokenize":
        return `Educational BPE (edu-bpe-1.0) maps input text to [${vm.sequenceLength}] token IDs. Token #${vm.selectedTokenIndex} ("${tok}") has ID ${vm.selectedToken.id} at UTF-16 span [${vm.selectedToken.startOffset}, ${vm.selectedToken.endOffset}).`;
      case "embeddings":
        return `Row ${vm.selectedToken.id} of E_token [128, 8] + row ${vm.selectedTokenIndex} of E_position [16, 8] produces X_0[${vm.selectedTokenIndex}] ∈ R^8 (first value: ${vm.combinedEmbedding[0].toFixed(4)}).`;
      case "qkv":
        return `LayerNorm output [${vm.sequenceLength}, 8] is projected by W_Q, W_K, W_V [8, 8] and split into ${vm.numberOfHeads} heads of dimension d_h = ${vm.headDimension} ([2, ${vm.sequenceLength}, 4]).`;
      case "scores":
        return `Head ${vm.headIndex} computes Q[${vm.selectedTokenIndex}] · K[j] / √4. Pair ("${tok}", "${formatVisibleToken(vm.comparedKeyToken.text)}") has raw score ${vm.pairRawScore.toFixed(4)} → scaled ${vm.pairScaledScore.toFixed(4)}.`;
      case "mask":
        return `For query index i = ${vm.selectedTokenIndex}, keys j ∈ [0..${vm.selectedTokenIndex}] keep their scaled score (+0), while ${vm.blockedCount} future key(s) j > ${vm.selectedTokenIndex} become −∞.`;
      case "softmax":
        return `Row-wise max-shifted softmax over Head ${vm.headIndex} row ${vm.selectedTokenIndex} sums to ${vm.selectedWeightSum.toFixed(6)}; max weight is ${vm.strongestAttendedWeight.toFixed(4)} on "${topTok}" (index ${vm.strongestAttendedIndex}).`;
      case "aggregation":
        return `Matrix product A_h[${vm.selectedTokenIndex}] [1, ${vm.sequenceLength}] × V_h [${vm.sequenceLength}, 4] yields O_h[${vm.selectedTokenIndex}] = [${vm.selectedHeadOutput.map((v) => v.toFixed(3)).join(", ")}].`;
      case "output":
        return `Concatenating 2 × [4] heads forms [${vm.sequenceLength}, 8]; multiplying by W_O [8, 8] + b_O produces the final attention output vector for "${tok}".`;
    }
  }

  switch (stage.id) {
    case "tokenize":
      return `Deterministic BPE merges over fixed 128-token table (PAD=0, UNK=1, BOS=2, EOS=3). Sequence tensor shape: [${vm.sequenceLength}], Float32 trace registered.`;
    case "embeddings":
      return `E_token ∈ R^(128×8), E_pos ∈ R^(16×8) initialized U(-0.1, 0.1) via Mulberry32. Pre-LN Block ${vm.blockIndex} normalizes X using population variance (ε = 1e-5).`;
    case "qkv":
      return `Block ${vm.blockIndex} projects LN1(X) ∈ R^(${vm.sequenceLength}×8) through Xavier-uniform W_Q/W_K/W_V (zero bias), then reshapes head-major to [H=2, S=${vm.sequenceLength}, d_h=4].`;
    case "scores":
      return `Float64 dot-product accumulation rounded to Float32 storage: S_scaled = (Q_h K_h^T) / √4. Pair (${vm.selectedTokenIndex}, ${vm.comparedKeyIndex}) exact scaled logit: ${vm.pairScaledScore.toFixed(6)}.`;
    case "mask":
      return `Strict upper-triangular mask M_{i,j} = −∞ (j > i) applied pre-softmax guarantees exact zero gradient/visibility leakage from future tokens across all blocks.`;
    case "softmax":
      return `Stable softmax subtracts row max m_i before exp(); masked entries evaluate to exact 0.0f. Row ${vm.selectedTokenIndex} entropy-normalized sum = ${vm.selectedWeightSum.toFixed(7)}.`;
    case "aggregation":
      return `O_h[i, d] = Σ_{j≤i} A_h[i, j] · V_h[j, d] ∈ R^(${vm.headDimension}). All ${vm.blockedCount} future Value rows contribute exactly 0.0f.`;
    case "output":
      return `Concat(O^{(0)}, O^{(1)}) ∈ R^(${vm.sequenceLength}×8) projected by W_O ∈ R^(8×8) + b_O, followed by residual skip X_1 = X + MHA(LN1(X)).`;
  }
}
