import { TransformerConfig } from "../../shared/types";

/**
 * Deterministic Mulberry32 PRNG per TCS §5.2.
 * Produces identical sequences for the same 32-bit integer seed.
 */
export function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function uniformSample(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

/**
 * Exact trainable parameter count for the Decoder-only MVP Transformer (TCS §5.7):
 * - Token embeddings: V * D
 * - Position embeddings: maxSeqLen * D
 * - Per block (x L):
 *   - LN1 (gamma + beta): 2 * D
 *   - Attention WQ, WK, WV, WO + biases: 4 * (D * D + D)
 *   - LN2 (gamma + beta): 2 * D
 *   - FFN W1 (D * F + F) + W2 (F * D + D)
 * - Final LN (gamma + beta): 2 * D
 * - Untied vocab projection (D * V + V)
 */
export function calculateParameterCount(config: TransformerConfig): number {
  const {
    vocabSize: V,
    embeddingDimension: D,
    numberOfLayers: L,
    feedForwardDimension: F,
    maximumSequenceLength: S,
  } = config;

  const embeddings = V * D + S * D;
  const perBlock =
    2 * D +
    4 * (D * D + D) +
    2 * D +
    (D * F + F) +
    (F * D + D);
  const finalNorm = 2 * D;
  const vocabHead = D * V + V;

  return embeddings + L * perBlock + finalNorm + vocabHead;
}
