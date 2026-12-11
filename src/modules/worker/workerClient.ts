import {
  GenerationOptions,
  GenerationOutput,
  ModelMetadata,
  OperationId,
  OperationInspection,
  Result,
  TransformerConfig,
  WorkerRequest,
  WorkerRequestType,
  WorkerResponse,
} from "../shared/types";
import { err, generateUniqueId, ok } from "../shared/validation";
import {
  DetailedForwardPassOutput,
  MiniatureTransformerEngine,
} from "../transformer/engine";
import { DetailedTokenizerOutput } from "../transformer/tokenizer/bpeTokenizer";

interface PendingRequest {
  sessionId: string;
  resolve: (value: Result<unknown>) => void;
}

/**
 * Main-thread client for the Transformer Web Worker (SDD §13, API-D §13).
 * Exposes all Computation APIs, enforces requestId/sessionId matching,
 * rejects stale responses, and falls back seamlessly if Workers are unavailable.
 */
export class TransformerWorkerClient {
  private worker: Worker | null = null;
  private fallbackEngine: MiniatureTransformerEngine | null = null;
  private sessionId: string = generateUniqueId("worker_session");
  private pending = new Map<string, PendingRequest>();

  constructor(options?: { disableWorker?: boolean }) {
    if (options?.disableWorker) {
      this.fallbackEngine = new MiniatureTransformerEngine();
      return;
    }
    this.initWorker();
  }

  private initWorker(): void {
    if (typeof Worker === "undefined") {
      this.fallbackEngine = new MiniatureTransformerEngine();
      return;
    }

    try {
      this.worker = new Worker(new URL("./transformer.worker.ts", import.meta.url), {
        type: "module",
      });

      this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        this.handleWorkerResponse(event.data);
      };

      this.worker.onerror = () => {
        for (const [, entry] of this.pending) {
          entry.resolve(
            err("WORKER_ERROR", "worker", "Background computation worker encountered an error.")
          );
        }
        this.pending.clear();
      };
    } catch {
      this.worker = null;
      this.fallbackEngine = new MiniatureTransformerEngine();
    }
  }

  public handleWorkerResponse(msg: WorkerResponse): void {
    if (!msg || msg.apiVersion !== "1.0") return;
    const entry = this.pending.get(msg.requestId);
    if (!entry) return;
    this.pending.delete(msg.requestId);

    if (msg.sessionId !== this.sessionId || msg.sessionId !== entry.sessionId) {
      entry.resolve(
        err(
          "STALE_RESPONSE",
          "worker",
          "Ignored response from an outdated computation session."
        )
      );
      return;
    }

    if (msg.type === "RESULT") {
      entry.resolve(ok(msg.payload));
    } else if (msg.type === "ERROR" && msg.error) {
      entry.resolve({ success: false, error: msg.error });
    }
  }

  public getSessionId(): string {
    return this.sessionId;
  }

  /**
   * Advances the active session ID so any in-flight responses from prior sessions are rejected as stale.
   */
  public rotateSession(): string {
    const previousSession = this.sessionId;
    this.sessionId = generateUniqueId("worker_session");
    for (const [reqId, entry] of this.pending.entries()) {
      if (entry.sessionId === previousSession) {
        this.pending.delete(reqId);
        entry.resolve(
          err(
            "STALE_RESPONSE",
            "worker",
            "Cancelled in-flight computation from an outdated session."
          )
        );
      }
    }
    return this.sessionId;
  }

  public isDisposed(): boolean {
    return this.worker === null && this.fallbackEngine === null;
  }

  private send<TRes, TReq = unknown>(
    type: WorkerRequestType,
    payload: TReq
  ): Promise<Result<TRes>> {
    if (!this.worker) {
      return Promise.resolve(
        err("WORKER_ERROR", "worker", "Worker has been disposed or is not active.")
      );
    }

    const requestId = generateUniqueId("req");
    const request: WorkerRequest<TReq> = {
      apiVersion: "1.0",
      requestId,
      sessionId: this.sessionId,
      type,
      payload,
    };

    return new Promise<Result<TRes>>((resolve) => {
      this.pending.set(requestId, {
        sessionId: this.sessionId,
        resolve: resolve as (value: Result<unknown>) => void,
      });
      this.worker!.postMessage(request);
    });
  }

  private async runFallback<T>(fn: (engine: MiniatureTransformerEngine) => Promise<Result<T>>): Promise<Result<T>> {
    if (!this.fallbackEngine) {
      return err("WORKER_ERROR", "worker", "Worker client has been disposed.");
    }
    const startSession = this.sessionId;
    const res = await fn(this.fallbackEngine);
    if (this.sessionId !== startSession) {
      return err("STALE_RESPONSE", "worker", "Ignored response from an outdated computation session.");
    }
    return res;
  }

  public async initializeModel(config: TransformerConfig): Promise<Result<ModelMetadata>> {
    if (this.fallbackEngine) {
      return this.runFallback((e) => e.initialize(config));
    }
    return this.send<ModelMetadata, TransformerConfig>("INITIALIZE_MODEL", config);
  }

  public async tokenize(text: string): Promise<Result<DetailedTokenizerOutput>> {
    if (this.fallbackEngine) {
      return this.runFallback((e) => e.tokenize(text));
    }
    return this.send<DetailedTokenizerOutput, { text: string }>("TOKENIZE", { text });
  }

  public async forward(
    tokenIds: number[],
    includeTrace = true
  ): Promise<Result<DetailedForwardPassOutput>> {
    if (this.fallbackEngine) {
      return this.runFallback((e) => e.forward(tokenIds, includeTrace));
    }
    return this.send<
      DetailedForwardPassOutput,
      { tokenIds: number[]; includeTrace: boolean }
    >("FORWARD_PASS", { tokenIds, includeTrace });
  }

  public async generate(options: GenerationOptions): Promise<Result<GenerationOutput>> {
    if (this.fallbackEngine) {
      return this.runFallback((e) => e.generate(options));
    }
    return this.send<GenerationOutput, GenerationOptions>("GENERATE", options);
  }

  public async inspectOperation(
    operationId: OperationId
  ): Promise<Result<OperationInspection>> {
    if (this.fallbackEngine) {
      return this.runFallback((e) => e.inspect(operationId));
    }
    return this.send<OperationInspection, { operationId: OperationId }>(
      "INSPECT_OPERATION",
      { operationId }
    );
  }

  public async getParameterSnapshot(): Promise<
    Result<import("../shared/types").ModelParameterSummary>
  > {
    if (this.fallbackEngine) {
      return this.runFallback(async (e) => e.getParameterSnapshot());
    }
    return this.send<import("../shared/types").ModelParameterSummary>(
      "GET_PARAMETER_SNAPSHOT",
      undefined
    );
  }

  public async applyAttentionExperiment(
    overrides: import("../shared/types").AttentionExperimentOverrides
  ): Promise<Result<void>> {
    if (this.fallbackEngine) {
      return this.runFallback(async (e) => e.applyAttentionExperiment(overrides));
    }
    return this.send<void, import("../shared/types").AttentionExperimentOverrides>(
      "APPLY_EXPERIMENT",
      overrides
    );
  }

  public async resetExperiment(): Promise<Result<void>> {
    if (this.fallbackEngine) {
      return this.runFallback((e) => e.resetExperiment());
    }
    return this.send<void>("RESET_EXPERIMENT", undefined);
  }

  public async restoreSession(config: TransformerConfig): Promise<Result<ModelMetadata>> {
    this.rotateSession();
    if (this.fallbackEngine) {
      return this.runFallback((e) => e.initialize(config));
    }
    return this.send<ModelMetadata, { config: TransformerConfig }>("RESTORE_SESSION", {
      config,
    });
  }

  public dispose(): void {
    for (const [, entry] of this.pending.entries()) {
      entry.resolve(err("WORKER_ERROR", "worker", "Worker client disposed before completion."));
    }
    this.pending.clear();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    if (this.fallbackEngine) {
      void this.fallbackEngine.dispose();
      this.fallbackEngine = null;
    }
  }
}

export const transformerWorkerClient = new TransformerWorkerClient();
