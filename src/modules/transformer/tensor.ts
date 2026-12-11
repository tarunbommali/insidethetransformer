import { Result, TensorData } from "../shared/types";
import { err, ok } from "../shared/validation";

export function tensorSize(shape: readonly number[]): number {
  if (shape.length === 0) return 0;
  return shape.reduce((acc, dim) => acc * dim, 1);
}

export function createTensor(shape: number[], values?: ArrayLike<number>): Result<TensorData> {
  if (shape.length === 0 || shape.some((d) => !Number.isInteger(d) || d <= 0)) {
    return err(
      "MATRIX_DIMENSION_MISMATCH",
      "transformer",
      `Invalid tensor shape [${shape.join(", ")}]. Every dimension must be a positive integer.`
    );
  }
  const expected = tensorSize(shape);
  const data = new Float32Array(expected);

  if (values) {
    if (values.length !== expected) {
      return err(
        "MATRIX_DIMENSION_MISMATCH",
        "transformer",
        `Tensor data length (${values.length}) does not match shape [${shape.join(", ")}] (${expected} elements).`
      );
    }
    for (let i = 0; i < expected; i++) {
      const v = values[i];
      if (Number.isNaN(v) || v === Number.POSITIVE_INFINITY) {
        return err(
          "NUMERICAL_ERROR",
          "transformer",
          `Invalid numerical value (${v}) encountered while constructing tensor.`
        );
      }
      data[i] = v;
    }
  }

  return ok({
    data,
    shape: [...shape],
    dtype: "float32",
    layout: "row-major",
  });
}

export function validateTensor(tensor: TensorData): boolean {
  if (tensor.dtype !== "float32" || tensor.layout !== "row-major") {
    return false;
  }
  return tensor.data.length === tensorSize(tensor.shape);
}
