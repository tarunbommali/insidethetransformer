import { MaskedAttentionOutput, Result } from "../../shared/types";
import { err, ok } from "../../shared/validation";
import { validateMatrix2D } from "../math/ops";

/**
 * Creates a boolean lower-triangular causal mask (TCS §8.9):
 * mask[i][j] === true  -> key position j <= i is PERMITTED
 * mask[i][j] === false -> key position j >  i is BLOCKED (-Infinity before softmax)
 */
export function createCausalMask(sequenceLength: number): Result<boolean[][]> {
  if (!Number.isInteger(sequenceLength) || sequenceLength <= 0) {
    return err("INVALID_ATTENTION_MASK", "attention", "Sequence length must be a positive integer.");
  }
  const mask: boolean[][] = new Array(sequenceLength);
  for (let i = 0; i < sequenceLength; i++) {
    const row = new Array<boolean>(sequenceLength);
    for (let j = 0; j < sequenceLength; j++) {
      row[j] = j <= i;
    }
    mask[i] = row;
  }
  return ok(mask);
}

/**
 * Applies the causal mask across [H, S, S] scaled attention scores (TCS §8.9, API-D §7.3).
 * Future positions (j > i) receive -Infinity strictly before softmax.
 */
export function applyCausalMask(scores: number[][][]): Result<MaskedAttentionOutput> {
  if (!Array.isArray(scores) || scores.length === 0) {
    return err("INVALID_ATTENTION_MASK", "attention", "Attention scores tensor cannot be empty.");
  }

  const numHeads = scores.length;
  const S = scores[0]?.length ?? 0;
  if (S === 0) {
    return err("INVALID_ATTENTION_MASK", "attention", "Attention score sequence length must be positive.");
  }

  const maskRes = createCausalMask(S);
  if (!maskRes.success) return maskRes;
  const mask = maskRes.data;

  const maskedScores: number[][][] = new Array(numHeads);

  for (let h = 0; h < numHeads; h++) {
    const dim = validateMatrix2D(scores[h], "attention", `scores[head=${h}]`);
    if (!dim.success) return dim;
    if (dim.data.rows !== S || dim.data.cols !== S) {
      return err(
        "MATRIX_DIMENSION_MISMATCH",
        "attention",
        `Head ${h} attention scores must be square [${S}, ${S}], received [${dim.data.rows}, ${dim.data.cols}].`
      );
    }

    const headMasked: number[][] = new Array(S);
    for (let i = 0; i < S; i++) {
      const row = new Array<number>(S);
      for (let j = 0; j < S; j++) {
        row[j] = mask[i][j] ? scores[h][i][j] : Number.NEGATIVE_INFINITY;
      }
      headMasked[i] = row;
    }
    maskedScores[h] = headMasked;
  }

  return ok({
    maskedScores,
    mask,
    shape: [numHeads, S, S],
  });
}
