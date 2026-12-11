import {
  CombinedEmbeddingOutput,
  EmbeddingOutput,
  PositionEmbeddingOutput,
  Result,
} from "../../shared/types";
import { err, ok } from "../../shared/validation";
import { addMatrices, validateMatrix2D } from "../math/ops";

/**
 * Token Embedding Lookup (TCS §6.1, API-D §6.1)
 * E_token ∈ R^(V × D) -> X_token ∈ R^(S × D)
 */
export function getTokenEmbeddings(
  tokenIds: number[],
  tokenEmbeddingMatrix: number[][]
): Result<EmbeddingOutput> {
  if (!Array.isArray(tokenIds) || tokenIds.length === 0) {
    return err("INVALID_INPUT", "embedding", "Token ID sequence cannot be empty.");
  }

  const dim = validateMatrix2D(tokenEmbeddingMatrix, "embedding", "tokenEmbeddings");
  if (!dim.success) return dim;

  const vocabSize = dim.data.rows;
  const embeddingDimension = dim.data.cols;
  const vectors: number[][] = new Array(tokenIds.length);

  for (let i = 0; i < tokenIds.length; i++) {
    const id = tokenIds[i];
    if (!Number.isInteger(id) || id < 0 || id >= vocabSize) {
      return err(
        "INVALID_TOKEN_ID",
        "embedding",
        `Token ID ${id} at position ${i} is outside vocabulary range [0, ${vocabSize - 1}].`
      );
    }
    vectors[i] = [...tokenEmbeddingMatrix[id]];
  }

  return ok({
    vectors,
    sequenceLength: tokenIds.length,
    embeddingDimension,
    shape: [tokenIds.length, embeddingDimension],
  });
}

/**
 * Learned Absolute Positional Embedding Lookup (TCS §6.2, API-D §6.2)
 * E_position ∈ R^(maxS × D) -> X_pos ∈ R^(S × D)
 */
export function getPositionEmbeddings(
  sequenceLength: number,
  positionEmbeddingMatrix: number[][]
): Result<PositionEmbeddingOutput> {
  if (!Number.isInteger(sequenceLength) || sequenceLength <= 0) {
    return err("INVALID_INPUT", "embedding", "Sequence length must be a positive integer.");
  }

  const dim = validateMatrix2D(positionEmbeddingMatrix, "embedding", "positionEmbeddings");
  if (!dim.success) return dim;

  const maxSeqLen = dim.data.rows;
  const embeddingDimension = dim.data.cols;

  if (sequenceLength > maxSeqLen) {
    return err(
      "SEQUENCE_TOO_LONG",
      "embedding",
      `Sequence length (${sequenceLength}) exceeds maximum positional context length (${maxSeqLen}).`
    );
  }

  const vectors: number[][] = new Array(sequenceLength);
  for (let pos = 0; pos < sequenceLength; pos++) {
    vectors[pos] = [...positionEmbeddingMatrix[pos]];
  }

  return ok({
    vectors,
    sequenceLength,
    embeddingDimension,
  });
}

/**
 * Element-wise Embedding Addition (TCS §6.3, API-D §6.3)
 * X_0 = E_token + E_position ∈ R^(S × D)
 */
export function combineEmbeddings(
  tokenEmbeddings: number[][],
  positionEmbeddings: number[][]
): Result<CombinedEmbeddingOutput> {
  const sum = addMatrices(tokenEmbeddings, positionEmbeddings, "embedding");
  if (!sum.success) return sum;

  return ok({
    representations: sum.data,
    shape: [sum.data.length, sum.data[0].length],
  });
}
