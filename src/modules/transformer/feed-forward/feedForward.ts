import { FeedForwardOutput, OperationTrace, Result } from "../../shared/types";
import { ok } from "../../shared/validation";
import {
  addBias,
  geluMatrix,
  matmul,
  matrix2DToTensor,
  validateMatrix2D,
} from "../math/ops";
import { FeedForwardParameters } from "../parameters/initializer";
import { ComputationTraceRegistry } from "../trace/traceRegistry";

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

export interface TracedFeedForwardOutput extends FeedForwardOutput {
  trace: OperationTrace[];
}

/**
 * Position-wise Feed-Forward Network (TCS §11, API-D §8.2):
 * Z1 = X W1 + b1       ([S, D] -> [S, F])
 * A1 = GELU(Z1)        ([S, F] -> [S, F])
 * Y  = A1 W2 + b2      ([S, F] -> [S, D])
 */
export function runFeedForward(
  input: number[][],
  parameters: FeedForwardParameters,
  options?: {
    traceRegistry?: ComputationTraceRegistry;
    prefix?: string;
    inputRef?: string;
  }
): Result<TracedFeedForwardOutput> {
  const reg = options?.traceRegistry;
  const pfx = options?.prefix ?? "ffn";
  const inRef = options?.inputRef ?? `${pfx}_input`;
  const traces: OperationTrace[] = [];

  const inDim = validateMatrix2D(input, "transformer", "FFN input");
  if (!inDim.success) return inDim;
  const { rows: S, cols: D } = inDim.data;

  // 1. Expansion projection [S, D] -> [S, F]
  const t1 = nowMs();
  const z1Mul = matmul(input, parameters.W1, "transformer");
  if (!z1Mul.success) return z1Mul;
  const z1 = addBias(z1Mul.data, parameters.b1, "transformer");
  if (!z1.success) return z1;
  const d1 = Math.max(0, nowMs() - t1);
  const F = z1.data[0].length;

  if (reg) {
    const tZ1 = matrix2DToTensor(z1.data);
    if (tZ1.success) {
      reg.registerTensor(`${pfx}_hidden`, tZ1.data);
      traces.push(
        reg.recordOperation({
          operationType: "FFN_EXPANSION",
          inputReferences: [inRef],
          outputReference: `${pfx}_hidden`,
          inputShapes: [[S, D]],
          outputShapes: [[S, F]],
          durationMs: d1,
          formula: "Z_1 = XW_1 + b_1",
        })
      );
    }
  }

  // 2. GELU activation (tanh approximation)
  const t2 = nowMs();
  const activated = geluMatrix(z1.data);
  if (!activated.success) return activated;
  const d2 = Math.max(0, nowMs() - t2);

  if (reg) {
    const tAct = matrix2DToTensor(activated.data);
    if (tAct.success) {
      reg.registerTensor(`${pfx}_gelu`, tAct.data);
      traces.push(
        reg.recordOperation({
          operationType: "GELU",
          inputReferences: [`${pfx}_hidden`],
          outputReference: `${pfx}_gelu`,
          inputShapes: [[S, F]],
          outputShapes: [[S, F]],
          durationMs: d2,
          formula: "\\text{GELU}(Z_1)",
        })
      );
    }
  }

  // 3. Output projection [S, F] -> [S, D]
  const t3 = nowMs();
  const outMul = matmul(activated.data, parameters.W2, "transformer");
  if (!outMul.success) return outMul;
  const out = addBias(outMul.data, parameters.b2, "transformer");
  if (!out.success) return out;
  const d3 = Math.max(0, nowMs() - t3);

  if (reg) {
    const tOut = matrix2DToTensor(out.data);
    if (tOut.success) {
      reg.registerTensor(`${pfx}_output`, tOut.data);
      traces.push(
        reg.recordOperation({
          operationType: "FFN_PROJECTION",
          inputReferences: [`${pfx}_gelu`],
          outputReference: `${pfx}_output`,
          inputShapes: [[S, F]],
          outputShapes: [[S, D]],
          durationMs: d3,
          formula: "\\text{FFN}(X) = \\text{GELU}(Z_1)W_2 + b_2",
        })
      );
    }
  }

  return ok({
    hiddenState: z1.data,
    activatedState: activated.data,
    output: out.data,
    inputShape: [S, D],
    hiddenShape: [S, F],
    outputShape: [S, D],
    trace: traces,
  });
}
