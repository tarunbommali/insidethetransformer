import { Result, Subsystem, TensorData } from "../../shared/types";
import { err, ok } from "../../shared/validation";
import { createTensor } from "../tensor";

/**
 * Pure numerical linear algebra and element-wise operations.
 * Storage convention: Row-major Float32 (TensorData).
 * Accumulation convention: JavaScript Number (float64), rounded to Float32 on output (TCS §3.3-3.4).
 */

export function checkFiniteNumber(
  value: number,
  subsystem: Subsystem,
  allowNegInfinity = false
): Result<number> {
  if (Number.isNaN(value) || value === Number.POSITIVE_INFINITY) {
    return err("NUMERICAL_ERROR", subsystem, `Invalid non-finite value (${value}) encountered.`);
  }
  if (!allowNegInfinity && value === Number.NEGATIVE_INFINITY) {
    return err("NUMERICAL_ERROR", subsystem, "Unexpected -Infinity value encountered.");
  }
  return ok(value);
}

export function validateMatrix2D(
  matrix: number[][],
  subsystem: Subsystem,
  name = "matrix",
  allowNegInfinity = false
): Result<{ rows: number; cols: number }> {
  if (!Array.isArray(matrix) || matrix.length === 0) {
    return err("MATRIX_DIMENSION_MISMATCH", subsystem, `${name} must be a non-empty 2D matrix.`);
  }
  const cols = matrix[0]?.length ?? 0;
  if (cols === 0) {
    return err("MATRIX_DIMENSION_MISMATCH", subsystem, `${name} must have at least 1 column.`);
  }
  for (let r = 0; r < matrix.length; r++) {
    if (matrix[r].length !== cols) {
      return err(
        "MATRIX_DIMENSION_MISMATCH",
        subsystem,
        `${name} row ${r} length (${matrix[r].length}) does not match expected columns (${cols}).`
      );
    }
    for (let c = 0; c < cols; c++) {
      const finite = checkFiniteNumber(matrix[r][c], subsystem, allowNegInfinity);
      if (!finite.success) return finite;
    }
  }
  return ok({ rows: matrix.length, cols });
}

export function matrix2DToTensor(matrix: number[][]): Result<TensorData> {
  const dim = validateMatrix2D(matrix, "transformer", "matrix", true);
  if (!dim.success) return dim;
  const { rows, cols } = dim.data;
  const flat = new Float32Array(rows * cols);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      flat[r * cols + c] = matrix[r][c];
    }
  }
  return createTensor([rows, cols], flat);
}

export function matrix3DToTensor(matrix: number[][][]): Result<TensorData> {
  if (!Array.isArray(matrix) || matrix.length === 0) {
    return err("MATRIX_DIMENSION_MISMATCH", "transformer", "3D tensor must be non-empty.");
  }
  const d0 = matrix.length;
  const d1 = matrix[0]?.length ?? 0;
  const d2 = matrix[0]?.[0]?.length ?? 0;
  if (d1 === 0 || d2 === 0) {
    return err("MATRIX_DIMENSION_MISMATCH", "transformer", "3D tensor dimensions must be positive.");
  }
  const flat = new Float32Array(d0 * d1 * d2);
  let idx = 0;
  for (let i = 0; i < d0; i++) {
    if (matrix[i].length !== d1) {
      return err("MATRIX_DIMENSION_MISMATCH", "transformer", "Inconsistent 3D tensor row count.");
    }
    for (let j = 0; j < d1; j++) {
      if (matrix[i][j].length !== d2) {
        return err("MATRIX_DIMENSION_MISMATCH", "transformer", "Inconsistent 3D tensor col count.");
      }
      for (let k = 0; k < d2; k++) {
        flat[idx++] = matrix[i][j][k];
      }
    }
  }
  return createTensor([d0, d1, d2], flat);
}

export function vectorToTensor(vec: number[]): Result<TensorData> {
  if (!Array.isArray(vec) || vec.length === 0) {
    return err("MATRIX_DIMENSION_MISMATCH", "transformer", "Vector must be non-empty.");
  }
  const flat = new Float32Array(vec.length);
  for (let i = 0; i < vec.length; i++) {
    flat[i] = vec[i];
  }
  return createTensor([vec.length], flat);
}

export function tensorToMatrix2D(tensor: TensorData): Result<number[][]> {
  if (tensor.shape.length !== 2) {
    return err(
      "MATRIX_DIMENSION_MISMATCH",
      "transformer",
      `Expected 2D tensor, received shape [${tensor.shape.join(", ")}].`
    );
  }
  const [rows, cols] = tensor.shape;
  const out: number[][] = new Array(rows);
  for (let r = 0; r < rows; r++) {
    const row = new Array<number>(cols);
    const offset = r * cols;
    for (let c = 0; c < cols; c++) {
      row[c] = tensor.data[offset + c];
    }
    out[r] = row;
  }
  return ok(out);
}

export function matmul(
  A: number[][],
  B: number[][],
  subsystem: Subsystem = "transformer"
): Result<number[][]> {
  const dimA = validateMatrix2D(A, subsystem, "A");
  if (!dimA.success) return dimA;
  const dimB = validateMatrix2D(B, subsystem, "B");
  if (!dimB.success) return dimB;

  if (dimA.data.cols !== dimB.data.rows) {
    return err(
      "MATRIX_DIMENSION_MISMATCH",
      subsystem,
      `Cannot multiply [${dimA.data.rows}, ${dimA.data.cols}] by [${dimB.data.rows}, ${dimB.data.cols}].`
    );
  }

  const M = dimA.data.rows;
  const K = dimA.data.cols;
  const N = dimB.data.cols;

  const out: number[][] = new Array(M);
  for (let i = 0; i < M; i++) {
    const row = new Array<number>(N);
    for (let j = 0; j < N; j++) {
      let acc = 0; // JS Number (float64) accumulation
      for (let k = 0; k < K; k++) {
        acc += A[i][k] * B[k][j];
      }
      const rounded = Math.fround(acc);
      if (!Number.isFinite(rounded)) {
        return err("NUMERICAL_ERROR", subsystem, "Matrix multiplication produced non-finite value.");
      }
      row[j] = rounded;
    }
    out[i] = row;
  }

  return ok(out);
}

export function addBias(
  X: number[][],
  bias: number[],
  subsystem: Subsystem = "transformer"
): Result<number[][]> {
  const dimX = validateMatrix2D(X, subsystem, "X");
  if (!dimX.success) return dimX;
  if (bias.length !== dimX.data.cols) {
    return err(
      "MATRIX_DIMENSION_MISMATCH",
      subsystem,
      `Bias length (${bias.length}) does not match matrix columns (${dimX.data.cols}).`
    );
  }
  for (let c = 0; c < bias.length; c++) {
    const check = checkFiniteNumber(bias[c], subsystem);
    if (!check.success) return check;
  }

  const out: number[][] = new Array(dimX.data.rows);
  for (let r = 0; r < dimX.data.rows; r++) {
    const row = new Array<number>(dimX.data.cols);
    for (let c = 0; c < dimX.data.cols; c++) {
      row[c] = Math.fround(X[r][c] + bias[c]);
    }
    out[r] = row;
  }
  return ok(out);
}

export function addMatrices(
  A: number[][],
  B: number[][],
  subsystem: Subsystem = "transformer"
): Result<number[][]> {
  const dimA = validateMatrix2D(A, subsystem, "A");
  if (!dimA.success) return dimA;
  const dimB = validateMatrix2D(B, subsystem, "B");
  if (!dimB.success) return dimB;

  if (dimA.data.rows !== dimB.data.rows || dimA.data.cols !== dimB.data.cols) {
    return err(
      "MATRIX_DIMENSION_MISMATCH",
      subsystem,
      `Cannot add [${dimA.data.rows}, ${dimA.data.cols}] and [${dimB.data.rows}, ${dimB.data.cols}].`
    );
  }

  const out: number[][] = new Array(dimA.data.rows);
  for (let r = 0; r < dimA.data.rows; r++) {
    const row = new Array<number>(dimA.data.cols);
    for (let c = 0; c < dimA.data.cols; c++) {
      row[c] = Math.fround(A[r][c] + B[r][c]);
    }
    out[r] = row;
  }
  return ok(out);
}

export function transpose2D(
  A: number[][],
  subsystem: Subsystem = "transformer"
): Result<number[][]> {
  const dimA = validateMatrix2D(A, subsystem, "A");
  if (!dimA.success) return dimA;
  const { rows, cols } = dimA.data;
  const out: number[][] = new Array(cols);
  for (let c = 0; c < cols; c++) {
    const row = new Array<number>(rows);
    for (let r = 0; r < rows; r++) {
      row[r] = A[r][c];
    }
    out[c] = row;
  }
  return ok(out);
}

export function scaleMatrix(
  A: number[][],
  scalar: number,
  subsystem: Subsystem = "transformer"
): Result<number[][]> {
  const sc = checkFiniteNumber(scalar, subsystem);
  if (!sc.success) return sc;
  const dimA = validateMatrix2D(A, subsystem, "A");
  if (!dimA.success) return dimA;

  const out: number[][] = new Array(dimA.data.rows);
  for (let r = 0; r < dimA.data.rows; r++) {
    const row = new Array<number>(dimA.data.cols);
    for (let c = 0; c < dimA.data.cols; c++) {
      row[c] = Math.fround(A[r][c] * scalar);
    }
    out[r] = row;
  }
  return ok(out);
}

export function dotProduct(
  a: number[],
  b: number[],
  subsystem: Subsystem = "transformer"
): Result<number> {
  if (a.length === 0 || a.length !== b.length) {
    return err(
      "MATRIX_DIMENSION_MISMATCH",
      subsystem,
      `Dot product vector lengths do not match (${a.length} vs ${b.length}).`
    );
  }
  let acc = 0;
  for (let i = 0; i < a.length; i++) {
    const ca = checkFiniteNumber(a[i], subsystem);
    if (!ca.success) return ca;
    const cb = checkFiniteNumber(b[i], subsystem);
    if (!cb.success) return cb;
    acc += a[i] * b[i];
  }
  return ok(Math.fround(acc));
}

export function cosineSimilarity(a: number[], b: number[]): Result<number> {
  if (a.length === 0 || a.length !== b.length) {
    return err("MATRIX_DIMENSION_MISMATCH", "embedding", "Vector lengths must match for cosine similarity.");
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) {
    return ok(0);
  }
  return ok(Math.fround(dot / denom));
}

const SQRT_2_OVER_PI = Math.sqrt(2 / Math.PI);

/**
 * Tanh approximation of GELU per TCS §11.4:
 * GELU(x) = 0.5 * x * (1 + tanh(sqrt(2 / pi) * (x + 0.044715 * x^3)))
 */
export function geluScalar(x: number): number {
  const inner = SQRT_2_OVER_PI * (x + 0.044715 * x * x * x);
  return Math.fround(0.5 * x * (1 + Math.tanh(inner)));
}

export function geluMatrix(X: number[][]): Result<number[][]> {
  const dim = validateMatrix2D(X, "transformer", "GELU input");
  if (!dim.success) return dim;
  const out: number[][] = new Array(dim.data.rows);
  for (let r = 0; r < dim.data.rows; r++) {
    const row = new Array<number>(dim.data.cols);
    for (let c = 0; c < dim.data.cols; c++) {
      row[c] = geluScalar(X[r][c]);
    }
    out[r] = row;
  }
  return ok(out);
}

/**
 * Numerically stable softmax over a single 1D row (TCS §8.10, §18.1).
 * Masked positions (-Infinity) receive exact 0 probability.
 * Rejects NaN, +Infinity, empty rows, or all-masked rows.
 */
export function stableSoftmaxRow(
  row: number[],
  subsystem: Subsystem = "attention"
): Result<number[]> {
  if (!Array.isArray(row) || row.length === 0) {
    return err("INVALID_INPUT", subsystem, "Softmax input row cannot be empty.");
  }

  let maxVal = Number.NEGATIVE_INFINITY;
  let validCount = 0;

  for (let i = 0; i < row.length; i++) {
    const v = row[i];
    if (Number.isNaN(v) || v === Number.POSITIVE_INFINITY) {
      return err("NUMERICAL_ERROR", subsystem, `Invalid softmax input value (${v}).`);
    }
    if (v !== Number.NEGATIVE_INFINITY) {
      validCount += 1;
      if (v > maxVal) maxVal = v;
    }
  }

  if (validCount === 0) {
    return err(
      "INVALID_ATTENTION_MASK",
      subsystem,
      "All positions in softmax row are masked (-Infinity)."
    );
  }

  const exps = new Array<number>(row.length);
  let sum = 0;
  for (let i = 0; i < row.length; i++) {
    const v = row[i];
    if (v === Number.NEGATIVE_INFINITY) {
      exps[i] = 0;
    } else {
      const e = Math.exp(v - maxVal);
      exps[i] = e;
      sum += e;
    }
  }

  if (!Number.isFinite(sum) || sum <= 0) {
    return err("NUMERICAL_ERROR", subsystem, "Softmax normalization denominator is invalid.");
  }

  const probs = new Array<number>(row.length);
  for (let i = 0; i < row.length; i++) {
    probs[i] = row[i] === Number.NEGATIVE_INFINITY ? 0 : Math.fround(exps[i] / sum);
  }
  return ok(probs);
}
