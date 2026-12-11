import { LayerNormOutput, Result } from "../../shared/types";
import { err, ok } from "../../shared/validation";
import { checkFiniteNumber, validateMatrix2D } from "../math/ops";

/**
 * Layer Normalization across feature dimension D independently per token (TCS §7, API-D §8.1).
 * Uses population variance (1/D) and epsilon inside sqrt:
 * LN(x) = gamma * ((x - mean) / sqrt(variance + epsilon)) + beta
 */
export function layerNorm(
  input: number[][],
  gamma: number[],
  beta: number[],
  epsilon: number
): Result<LayerNormOutput> {
  if (!Number.isFinite(epsilon) || epsilon <= 0) {
    return err("INVALID_INPUT", "transformer", "LayerNorm epsilon must be a positive finite number.");
  }

  const dim = validateMatrix2D(input, "transformer", "LayerNorm input");
  if (!dim.success) return dim;

  const { rows: S, cols: D } = dim.data;

  if (gamma.length !== D || beta.length !== D) {
    return err(
      "MATRIX_DIMENSION_MISMATCH",
      "transformer",
      `LayerNorm gamma (${gamma.length}) and beta (${beta.length}) must match feature dimension (${D}).`
    );
  }

  for (let d = 0; d < D; d++) {
    const cg = checkFiniteNumber(gamma[d], "transformer");
    if (!cg.success) return cg;
    const cb = checkFiniteNumber(beta[d], "transformer");
    if (!cb.success) return cb;
  }

  const output: number[][] = new Array(S);
  const meanArr = new Array<number>(S);
  const varianceArr = new Array<number>(S);

  for (let s = 0; s < S; s++) {
    const row = input[s];

    // Population mean
    let sum = 0;
    for (let d = 0; d < D; d++) {
      sum += row[d];
    }
    const mean = sum / D;

    // Population variance (1 / D)
    let sqDiffSum = 0;
    for (let d = 0; d < D; d++) {
      const diff = row[d] - mean;
      sqDiffSum += diff * diff;
    }
    const variance = sqDiffSum / D;
    const invStd = 1 / Math.sqrt(variance + epsilon);

    const outRow = new Array<number>(D);
    for (let d = 0; d < D; d++) {
      const normalized = (row[d] - mean) * invStd;
      const val = Math.fround(gamma[d] * normalized + beta[d]);
      if (!Number.isFinite(val)) {
        return err("NUMERICAL_ERROR", "transformer", "LayerNorm produced non-finite output.");
      }
      outRow[d] = val;
    }

    output[s] = outRow;
    meanArr[s] = Math.fround(mean);
    varianceArr[s] = Math.fround(variance);
  }

  return ok({
    output,
    mean: meanArr,
    variance: varianceArr,
    shape: [S, D],
  });
}
