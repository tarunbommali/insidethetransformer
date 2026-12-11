import { Result, TransformerConfig } from "../../shared/types";
import { ok, validateTransformerConfig } from "../../shared/validation";
import { createMulberry32, uniformSample } from "./prng";

export interface LayerNormParameters {
  gamma: number[];
  beta: number[];
}

export interface AttentionParameters {
  WQ: number[][];
  WK: number[][];
  WV: number[][];
  WO: number[][];
  bQ: number[];
  bK: number[];
  bV: number[];
  bO: number[];
}

export interface FeedForwardParameters {
  W1: number[][];
  b1: number[];
  W2: number[][];
  b2: number[];
}

export interface TransformerBlockParameters {
  ln1: LayerNormParameters;
  attention: AttentionParameters;
  ln2: LayerNormParameters;
  ffn: FeedForwardParameters;
}

export interface ModelParameters {
  tokenEmbeddings: number[][];
  positionEmbeddings: number[][];
  blocks: TransformerBlockParameters[];
  finalLayerNorm: LayerNormParameters;
  vocabProjection: {
    W: number[][];
    b: number[];
  };
}

function initUniformMatrix(
  rng: () => number,
  rows: number,
  cols: number,
  min: number,
  max: number
): number[][] {
  const mat: number[][] = new Array(rows);
  for (let r = 0; r < rows; r++) {
    const row = new Array<number>(cols);
    for (let c = 0; c < cols; c++) {
      row[c] = Math.fround(uniformSample(rng, min, max));
    }
    mat[r] = row;
  }
  return mat;
}

function initXavierUniformMatrix(
  rng: () => number,
  fanIn: number,
  fanOut: number
): number[][] {
  const limit = Math.sqrt(6 / (fanIn + fanOut));
  return initUniformMatrix(rng, fanIn, fanOut, -limit, limit);
}

function zeros(length: number): number[] {
  return new Array<number>(length).fill(0);
}

function ones(length: number): number[] {
  return new Array<number>(length).fill(1);
}

/**
 * Deterministic parameter initialization following exact TCS §5.3–5.7 order:
 * 1. Token embeddings U(-0.1, 0.1)
 * 2. Position embeddings U(-0.1, 0.1)
 * 3. Blocks 0..L-1 (WQ, WK, WV, WO, FFN W1, FFN W2 via Xavier uniform; zero biases; LN gamma=1, beta=0)
 * 4. Final LayerNorm (gamma=1, beta=0)
 * 5. Untied Vocabulary Projection (Xavier uniform, zero bias)
 */
export function initializeModelParameters(
  config: TransformerConfig
): Result<ModelParameters> {
  const valid = validateTransformerConfig(config);
  if (!valid.success) return valid;

  const {
    vocabSize: V,
    embeddingDimension: D,
    numberOfLayers: L,
    feedForwardDimension: F,
    maximumSequenceLength: maxS,
    seed,
  } = config;

  const rng = createMulberry32(seed);

  // 1. Token embeddings [V, D]
  const tokenEmbeddings = initUniformMatrix(rng, V, D, -0.1, 0.1);

  // 2. Position embeddings [maxS, D]
  const positionEmbeddings = initUniformMatrix(rng, maxS, D, -0.1, 0.1);

  // 3. Transformer blocks (independent weights per block)
  const blocks: TransformerBlockParameters[] = [];
  for (let layer = 0; layer < L; layer++) {
    const WQ = initXavierUniformMatrix(rng, D, D);
    const WK = initXavierUniformMatrix(rng, D, D);
    const WV = initXavierUniformMatrix(rng, D, D);
    const WO = initXavierUniformMatrix(rng, D, D);
    const W1 = initXavierUniformMatrix(rng, D, F);
    const W2 = initXavierUniformMatrix(rng, F, D);

    blocks.push({
      ln1: { gamma: ones(D), beta: zeros(D) },
      attention: {
        WQ,
        WK,
        WV,
        WO,
        bQ: zeros(D),
        bK: zeros(D),
        bV: zeros(D),
        bO: zeros(D),
      },
      ln2: { gamma: ones(D), beta: zeros(D) },
      ffn: {
        W1,
        b1: zeros(F),
        W2,
        b2: zeros(D),
      },
    });
  }

  // 4. Final LayerNorm
  const finalLayerNorm: LayerNormParameters = {
    gamma: ones(D),
    beta: zeros(D),
  };

  // 5. Untied vocabulary projection [D, V]
  const vocabProjection = {
    W: initXavierUniformMatrix(rng, D, V),
    b: zeros(V),
  };

  return ok({
    tokenEmbeddings,
    positionEmbeddings,
    blocks,
    finalLayerNorm,
    vocabProjection,
  });
}

function cloneMatrix2D(mat: number[][]): number[][] {
  return mat.map((row) => [...row]);
}

/**
 * Deep clone to strictly isolate Baseline Parameters from Experimental Parameters (SDD §6.3, TCS §5.8).
 */
export function cloneModelParameters(params: ModelParameters): ModelParameters {
  return {
    tokenEmbeddings: cloneMatrix2D(params.tokenEmbeddings),
    positionEmbeddings: cloneMatrix2D(params.positionEmbeddings),
    blocks: params.blocks.map((block) => ({
      ln1: { gamma: [...block.ln1.gamma], beta: [...block.ln1.beta] },
      attention: {
        WQ: cloneMatrix2D(block.attention.WQ),
        WK: cloneMatrix2D(block.attention.WK),
        WV: cloneMatrix2D(block.attention.WV),
        WO: cloneMatrix2D(block.attention.WO),
        bQ: [...block.attention.bQ],
        bK: [...block.attention.bK],
        bV: [...block.attention.bV],
        bO: [...block.attention.bO],
      },
      ln2: { gamma: [...block.ln2.gamma], beta: [...block.ln2.beta] },
      ffn: {
        W1: cloneMatrix2D(block.ffn.W1),
        b1: [...block.ffn.b1],
        W2: cloneMatrix2D(block.ffn.W2),
        b2: [...block.ffn.b2],
      },
    })),
    finalLayerNorm: {
      gamma: [...params.finalLayerNorm.gamma],
      beta: [...params.finalLayerNorm.beta],
    },
    vocabProjection: {
      W: cloneMatrix2D(params.vocabProjection.W),
      b: [...params.vocabProjection.b],
    },
  };
}
