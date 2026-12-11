import {
  GenerationOptions,
  OperationId,
  TransformerConfig,
  WorkerRequest,
  WorkerResponse,
} from "../shared/types";
import { MiniatureTransformerEngine } from "../transformer/engine";

/**
 * Pure request dispatcher for the Web Worker protocol (API-D §13 v1.0).
 * Separated from `self` so worker contracts can be tested directly in Node/Vitest.
 */
export async function dispatchWorkerRequest(
  engine: MiniatureTransformerEngine,
  request: WorkerRequest
): Promise<WorkerResponse> {
  const { requestId, sessionId, type, payload } = request;

  const okResp = <T>(data: T): WorkerResponse<T> => ({
    apiVersion: "1.0",
    requestId,
    sessionId,
    type: "RESULT",
    payload: data,
  });

  const errResp = (
    error: NonNullable<WorkerResponse["error"]>
  ): WorkerResponse => ({
    apiVersion: "1.0",
    requestId,
    sessionId,
    type: "ERROR",
    error,
  });

  if (!request || request.apiVersion !== "1.0") {
    return errResp({
      code: "INVALID_INPUT",
      subsystem: "worker",
      message: "Unsupported or missing worker API version.",
      recoverable: true,
    });
  }

  try {
    switch (type) {
      case "INITIALIZE_MODEL": {
        const res = await engine.initialize(payload as TransformerConfig);
        return res.success ? okResp(res.data) : errResp(res.error);
      }
      case "TOKENIZE": {
        const { text } = payload as { text: string };
        const res = await engine.tokenize(text);
        return res.success ? okResp(res.data) : errResp(res.error);
      }
      case "FORWARD_PASS": {
        const { tokenIds, includeTrace = true } = payload as {
          tokenIds: number[];
          includeTrace?: boolean;
        };
        const res = await engine.forward(tokenIds, includeTrace);
        return res.success ? okResp(res.data) : errResp(res.error);
      }
      case "GENERATE": {
        const res = await engine.generate(payload as GenerationOptions);
        return res.success ? okResp(res.data) : errResp(res.error);
      }
      case "INSPECT_OPERATION": {
        const { operationId } = payload as { operationId: OperationId };
        const res = await engine.inspect(operationId);
        return res.success ? okResp(res.data) : errResp(res.error);
      }
      case "GET_PARAMETER_SNAPSHOT": {
        const res = engine.getParameterSnapshot();
        return res.success ? okResp(res.data) : errResp(res.error);
      }
      case "APPLY_EXPERIMENT": {
        const res = engine.applyAttentionExperiment(
          payload as import("../shared/types").AttentionExperimentOverrides
        );
        return res.success ? okResp(null) : errResp(res.error);
      }
      case "RESET_EXPERIMENT": {
        const res = await engine.resetExperiment();
        return res.success ? okResp(null) : errResp(res.error);
      }
      case "RESTORE_SESSION": {
        const { config } = payload as { config: TransformerConfig };
        const res = await engine.initialize(config);
        return res.success ? okResp(res.data) : errResp(res.error);
      }
      case "DISPOSE": {
        await engine.dispose();
        return okResp(null);
      }
      default:
        return errResp({
          code: "UNSUPPORTED_OPERATION",
          subsystem: "worker",
          message: `Unsupported worker request type: ${String(type)}`,
          recoverable: true,
        });
    }
  } catch (e) {
    return errResp({
      code: "WORKER_ERROR",
      subsystem: "worker",
      message: e instanceof Error ? e.message : "Unexpected computation worker error.",
      recoverable: true,
    });
  }
}
