import {
  OperationId,
  OperationInspection,
  OperationTrace,
  TensorData,
  TraceOperationType,
} from "../../shared/types";

interface StoredTraceEntry {
  trace: OperationTrace;
  formula?: string;
  explanationKey?: string;
}

/**
 * Runtime-only Computation Trace Registry (SDD §8, TCS §16).
 * Keeps lightweight trace metadata separated from raw tensor values.
 */
export class ComputationTraceRegistry {
  private traces = new Map<OperationId, StoredTraceEntry>();
  private tensors = new Map<string, TensorData>();
  private sequenceCounter = 0;

  public clear(): void {
    this.traces.clear();
    this.tensors.clear();
    this.sequenceCounter = 0;
  }

  public registerTensor(ref: string, tensor: TensorData): void {
    this.tensors.set(ref, tensor);
  }

  public recordOperation(params: {
    operationType: TraceOperationType;
    inputReferences: string[];
    outputReference: string;
    inputShapes: number[][];
    outputShapes: number[][];
    durationMs: number;
    formula?: string;
    explanationKey?: string;
    metadata?: Record<string, unknown>;
  }): OperationTrace {
    this.sequenceCounter += 1;
    const operationId = `op_${String(this.sequenceCounter).padStart(3, "0")}_${params.operationType.toLowerCase()}`;
    const trace: OperationTrace = {
      operationId,
      operationType: params.operationType,
      sequence: this.sequenceCounter,
      inputReferences: params.inputReferences,
      outputReference: params.outputReference,
      inputShapes: params.inputShapes,
      outputShapes: params.outputShapes,
      durationMs: params.durationMs,
      metadata: params.metadata,
    };
    this.traces.set(operationId, {
      trace,
      formula: params.formula,
      explanationKey: params.explanationKey,
    });
    return trace;
  }

  public getAllTraces(): OperationTrace[] {
    return Array.from(this.traces.values()).map((entry) => entry.trace);
  }

  public inspect(operationId: OperationId): OperationInspection | null {
    const entry = this.traces.get(operationId);
    if (!entry) return null;
    const output = this.tensors.get(entry.trace.outputReference);
    if (!output) return null;
    const inputs: TensorData[] = [];
    for (const ref of entry.trace.inputReferences) {
      const tensor = this.tensors.get(ref);
      if (tensor) inputs.push(tensor);
    }
    return {
      operation: entry.trace,
      inputs,
      output,
      formula: entry.formula,
      explanationKey: entry.explanationKey,
    };
  }
}
