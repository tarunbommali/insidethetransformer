import { Result, TokenCandidate } from "../../shared/types";
import { err, ok } from "../../shared/validation";
import { addBias, checkFiniteNumber, matmul, stableSoftmaxRow } from "../math/ops";
import { createMulberry32 } from "../parameters/prng";
import { EDUCATIONAL_VOCAB } from "../tokenizer/vocab";

export interface LogitsResult {
  logits: number[];
  vocabularySize: number;
}

export interface ProbabilitiesResult {
  probabilities: number[];
  temperature: number;
  vocabularySize: number;
}

/**
 * Untied Vocabulary Projection (TCS §13.7, API-D §9.1):
 * Logits = h_last * W_vocab + b_vocab -> [V]
 */
export function calculateLogits(
  finalHiddenState: number[],
  W_vocab: number[][],
  b_vocab: number[]
): Result<LogitsResult> {
  if (!Array.isArray(finalHiddenState) || finalHiddenState.length === 0) {
    return err("INVALID_INPUT", "generation", "Final hidden state vector cannot be empty.");
  }

  const mul = matmul([finalHiddenState], W_vocab, "generation");
  if (!mul.success) return mul;
  const withBias = addBias(mul.data, b_vocab, "generation");
  if (!withBias.success) return withBias;

  const logits = withBias.data[0];
  return ok({
    logits,
    vocabularySize: logits.length,
  });
}

/**
 * Temperature-scaled numerically stable softmax (TCS §13.8, §14.4, API-D §9.2):
 * P = softmax(logits / T), T > 0
 */
export function calculateProbabilities(
  logits: number[],
  temperature = 1.0
): Result<ProbabilitiesResult> {
  if (!Number.isFinite(temperature) || temperature <= 0) {
    return err(
      "INVALID_INPUT",
      "generation",
      `Sampling temperature must be a positive finite number (received ${temperature}).`
    );
  }
  if (!Array.isArray(logits) || logits.length === 0) {
    return err("INVALID_INPUT", "generation", "Logits array cannot be empty.");
  }

  const scaled = new Array<number>(logits.length);
  for (let i = 0; i < logits.length; i++) {
    const c = checkFiniteNumber(logits[i], "generation");
    if (!c.success) return c;
    scaled[i] = logits[i] / temperature;
  }

  const probsRes = stableSoftmaxRow(scaled, "generation");
  if (!probsRes.success) return probsRes;

  return ok({
    probabilities: probsRes.data,
    temperature,
    vocabularySize: probsRes.data.length,
  });
}

/**
 * Ranked candidate tokens sorted by descending probability (ties broken by lowest token ID).
 */
export function getTopCandidates(
  logits: number[],
  probabilities: number[],
  limit = 10
): Result<TokenCandidate[]> {
  if (logits.length !== probabilities.length || probabilities.length === 0) {
    return err(
      "MATRIX_DIMENSION_MISMATCH",
      "generation",
      "Logits and probabilities lengths must match."
    );
  }

  const indices = probabilities.map((_, idx) => idx);
  indices.sort((a, b) => {
    const diff = probabilities[b] - probabilities[a];
    if (diff !== 0) return diff;
    return a - b;
  });

  const count = Math.min(Math.max(1, limit), indices.length);
  const candidates: TokenCandidate[] = new Array(count);
  for (let i = 0; i < count; i++) {
    const tokenId = indices[i];
    candidates[i] = {
      tokenId,
      token: EDUCATIONAL_VOCAB[tokenId] ?? `<ID:${tokenId}>`,
      logit: logits[tokenId],
      probability: probabilities[tokenId],
      rank: i + 1,
    };
  }
  return ok(candidates);
}

/**
 * Greedy decoding (TCS §14.3): argmax with lowest-token-ID tie breaking.
 */
export function selectNextTokenGreedy(probabilities: number[]): Result<number> {
  if (!Array.isArray(probabilities) || probabilities.length === 0) {
    return err("INVALID_INPUT", "generation", "Probability distribution cannot be empty.");
  }

  let bestId = 0;
  let bestProb = probabilities[0];

  for (let i = 0; i < probabilities.length; i++) {
    const p = probabilities[i];
    if (!Number.isFinite(p) || p < 0) {
      return err("NUMERICAL_ERROR", "generation", `Invalid probability (${p}) at token ID ${i}.`);
    }
    if (p > bestProb) {
      bestProb = p;
      bestId = i;
    }
  }
  return ok(bestId);
}

/**
 * Seeded deterministic categorical sampling (TCS §14.4–14.5).
 */
export function selectNextTokenSampling(
  probabilities: number[],
  rngOrSeed: number | (() => number)
): Result<number> {
  if (!Array.isArray(probabilities) || probabilities.length === 0) {
    return err("INVALID_INPUT", "generation", "Probability distribution cannot be empty.");
  }

  let total = 0;
  for (let i = 0; i < probabilities.length; i++) {
    const p = probabilities[i];
    if (!Number.isFinite(p) || p < 0) {
      return err("NUMERICAL_ERROR", "generation", `Invalid probability (${p}) at token ID ${i}.`);
    }
    total += p;
  }

  if (total <= 0) {
    return err("NUMERICAL_ERROR", "generation", "Probability distribution sums to zero.");
  }

  const rng = typeof rngOrSeed === "function" ? rngOrSeed : createMulberry32(rngOrSeed);
  const threshold = rng() * total;
  let cumulative = 0;

  for (let i = 0; i < probabilities.length; i++) {
    cumulative += probabilities[i];
    if (threshold < cumulative) {
      return ok(i);
    }
  }

  return ok(probabilities.length - 1);
}
