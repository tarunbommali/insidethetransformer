import {
  ForwardPassOutput,
  GenerationOptions,
  GenerationOutput,
  ModelMetadata,
  OperationId,
  OperationInspection,
  OperationTrace,
  Result,
  TokenizerOutput,
  TransformerConfig,
} from "../shared/types";
import { err, ok, validateTransformerConfig } from "../shared/validation";
import {
  DetailedTransformerBlockOutput,
  runTransformerBlock,
} from "./blocks/transformerBlock";
import {
  combineEmbeddings,
  getPositionEmbeddings,
  getTokenEmbeddings,
} from "./embeddings/embeddings";
import { runAutoregressiveGeneration } from "./generation/generation";
import { matrix2DToTensor, vectorToTensor } from "./math/ops";
import { layerNorm } from "./normalization/layerNorm";
import {
  cloneModelParameters,
  initializeModelParameters,
  ModelParameters,
} from "./parameters/initializer";
import { calculateParameterCount } from "./parameters/prng";
import {
  calculateLogits,
  calculateProbabilities,
  selectNextTokenGreedy,
} from "./prediction/prediction";
import { DetailedTokenizerOutput, tokenizeText } from "./tokenizer/bpeTokenizer";
import { ComputationTraceRegistry } from "./trace/traceRegistry";

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

export interface TransformerEngineContract {
  initialize(config: TransformerConfig): Promise<Result<ModelMetadata>>;
  tokenize(text: string): Promise<Result<DetailedTokenizerOutput>>;
  forward(tokenIds: number[], includeTrace?: boolean): Promise<Result<DetailedForwardPassOutput>>;
  generate(options: GenerationOptions): Promise<Result<GenerationOutput>>;
  inspect(operationId: OperationId): Promise<Result<OperationInspection>>;
  resetExperiment(): Promise<Result<void>>;
  dispose(): Promise<void>;
}

export interface DetailedForwardPassOutput extends ForwardPassOutput {
  tokenEmbeddings: number[][];
  positionEmbeddings: number[][];
  combinedEmbeddings: number[][];
  blockDetails: DetailedTransformerBlockOutput[];
}

/**
 * UI-independent Miniature GPT-Style Decoder-Only Transformer Engine (SDD §5, TCS v1.0).
 * Maintains isolated Baseline and Experimental parameter sets; records all 23 trace stages.
 */
export class MiniatureTransformerEngine implements TransformerEngineContract {
  private metadata: ModelMetadata | null = null;
  private baselineParameters: ModelParameters | null = null;
  private activeParameters: ModelParameters | null = null;
  private traceRegistry = new ComputationTraceRegistry();
  private lastTokenizeTrace: OperationTrace | null = null;

  public async initialize(config: TransformerConfig): Promise<Result<ModelMetadata>> {
    const validated = validateTransformerConfig(config);
    if (!validated.success) {
      return validated;
    }

    const paramsRes = initializeModelParameters(config);
    if (!paramsRes.success) return paramsRes;

    const parameterCount = calculateParameterCount(config);
    this.baselineParameters = paramsRes.data;
    this.activeParameters = cloneModelParameters(paramsRes.data);
    this.traceRegistry.clear();
    this.lastTokenizeTrace = null;

    this.metadata = {
      modelId: `mini_gpt_d${config.embeddingDimension}_h${config.numberOfHeads}_l${config.numberOfLayers}_s${config.seed}`,
      architecture: "decoder-only",
      config: { ...config },
      initialized: true,
      parameterCount,
      trained: false,
      initializationSeed: config.seed,
    };

    return ok(this.metadata);
  }

  public getMetadata(): ModelMetadata | null {
    return this.metadata;
  }

  /**
   * Returns a safe deep copy of the active (experimental) parameters for inspection.
   */
  public getActiveParametersSnapshot(): ModelParameters | null {
    return this.activeParameters ? cloneModelParameters(this.activeParameters) : null;
  }

  /**
   * Returns a safe deep copy of the untouched baseline parameters.
   */
  public getBaselineParametersSnapshot(): ModelParameters | null {
    return this.baselineParameters ? cloneModelParameters(this.baselineParameters) : null;
  }

  /**
   * Returns a read-only parameter summary for M02 Embedding Universe and M08 FFN Room inspection.
   */
  public getParameterSnapshot(): Result<import("../shared/types").ModelParameterSummary> {
    if (!this.activeParameters) {
      return err("MODEL_NOT_INITIALIZED", "transformer", "Initialize the model before inspecting parameters.");
    }
    const copy = cloneModelParameters(this.activeParameters);
    return ok({
      tokenEmbeddings: copy.tokenEmbeddings,
      positionEmbeddings: copy.positionEmbeddings,
      ffnBlocks: copy.blocks.map((block, idx) => ({
        blockIndex: idx,
        W1: block.ffn.W1,
        b1: block.ffn.b1,
        W2: block.ffn.W2,
        b2: block.ffn.b2,
      })),
    });
  }

  /**
   * Applies a controlled mutation to experimental parameters only (never mutates baseline).
   */
  public applyExperimentalMutation(mutator: (params: ModelParameters) => void): Result<void> {
    if (!this.activeParameters) {
      return err("MODEL_NOT_INITIALIZED", "transformer", "Initialize the model first.");
    }
    const candidate = cloneModelParameters(this.activeParameters);
    mutator(candidate);
    this.activeParameters = candidate;
    return ok(undefined);
  }

  /**
   * Applies structured Attention Arena experimental parameter overrides starting from a fresh
   * clone of untouched baselineParameters, guaranteeing strict Baseline vs Experimental isolation.
   */
  public applyAttentionExperiment(
    overrides: import("../shared/types").AttentionExperimentOverrides
  ): Result<void> {
    if (!this.baselineParameters || !this.metadata) {
      return err("MODEL_NOT_INITIALIZED", "transformer", "Initialize the model first.");
    }

    const { blockIndex, queryScale, keyScale, valueScale, queryBiasShift, ablatedHead, enabled } =
      overrides;

    if (
      !Number.isFinite(queryScale) ||
      !Number.isFinite(keyScale) ||
      !Number.isFinite(valueScale) ||
      !Number.isFinite(queryBiasShift) ||
      queryScale <= 0 ||
      keyScale <= 0 ||
      valueScale <= 0
    ) {
      return err(
        "INVALID_INPUT",
        "attention",
        "Experimental scale factors must be finite positive numbers and bias shift must be finite."
      );
    }

    if (
      !Number.isInteger(blockIndex) ||
      blockIndex < 0 ||
      blockIndex >= this.baselineParameters.blocks.length
    ) {
      return err(
        "INVALID_INPUT",
        "attention",
        `Block index ${blockIndex} is out of range [0, ${this.baselineParameters.blocks.length - 1}].`
      );
    }

    const numHeads = this.metadata.config.numberOfHeads;
    const headDim = this.metadata.config.embeddingDimension / numHeads;

    if (
      ablatedHead !== null &&
      (!Number.isInteger(ablatedHead) || ablatedHead < 0 || ablatedHead >= numHeads)
    ) {
      return err(
        "INVALID_INPUT",
        "attention",
        `Ablated head index ${ablatedHead} is out of range [0, ${numHeads - 1}].`
      );
    }

    // Always rebuild experimental parameters from untouched baselineParameters
    const candidate = cloneModelParameters(this.baselineParameters);
    if (enabled) {
      const attn = candidate.blocks[blockIndex].attention;
      const scaleMat = (M: number[][], factor: number) => {
        for (let r = 0; r < M.length; r++) {
          for (let c = 0; c < M[r].length; c++) {
            M[r][c] = Math.fround(M[r][c] * factor);
          }
        }
      };

      if (queryScale !== 1) scaleMat(attn.WQ, queryScale);
      if (keyScale !== 1) scaleMat(attn.WK, keyScale);
      if (valueScale !== 1) scaleMat(attn.WV, valueScale);
      if (queryBiasShift !== 0) {
        for (let c = 0; c < attn.bQ.length; c++) {
          attn.bQ[c] = Math.fround(attn.bQ[c] + queryBiasShift);
        }
      }
      if (ablatedHead !== null) {
        const startRow = ablatedHead * headDim;
        const endRow = startRow + headDim;
        // Zero out the ablated head's rows in W_O so its concatenated slice contributes 0
        for (let r = startRow; r < endRow; r++) {
          for (let c = 0; c < attn.WO[r].length; c++) {
            attn.WO[r][c] = 0;
          }
        }
      }
    }

    this.activeParameters = candidate;
    this.traceRegistry.clear();
    return ok(undefined);
  }

  public async tokenize(text: string): Promise<Result<DetailedTokenizerOutput>> {
    if (!this.metadata) {
      return err("MODEL_NOT_INITIALIZED", "tokenizer", "Initialize the model before tokenizing.");
    }

    const t0 = nowMs();
    const res = tokenizeText(text, this.metadata.config.maximumSequenceLength);
    if (!res.success) return res;
    const dur = Math.max(0, nowMs() - t0);

    const tokenIdTensor = vectorToTensor(res.data.tokenIds);
    if (tokenIdTensor.success) {
      this.traceRegistry.registerTensor("token_ids", tokenIdTensor.data);
      this.lastTokenizeTrace = this.traceRegistry.recordOperation({
        operationType: "TOKENIZE",
        inputReferences: ["raw_text"],
        outputReference: "token_ids",
        inputShapes: [[text.length]],
        outputShapes: [[res.data.tokenCount]],
        durationMs: dur,
        formula: "T = \\text{BPE}(\\text{text})",
        metadata: {
          tokenizerVersion: res.data.tokenizerVersion,
          unknownTokenCount: res.data.unknownTokenCount,
        },
      });
    }

    return ok(res.data);
  }

  public runForwardSync(
    tokenIds: number[],
    includeTrace = true
  ): Result<DetailedForwardPassOutput> {
    if (!this.metadata || !this.activeParameters) {
      return err("MODEL_NOT_INITIALIZED", "transformer", "Initialize the model before running forward pass.");
    }

    const cfg = this.metadata.config;
    const params = this.activeParameters;

    if (!Array.isArray(tokenIds) || tokenIds.length === 0) {
      return err("INVALID_INPUT", "transformer", "Token ID sequence cannot be empty.");
    }
    if (tokenIds.length > cfg.maximumSequenceLength) {
      return err(
        "SEQUENCE_TOO_LONG",
        "transformer",
        `Sequence length (${tokenIds.length}) exceeds maximum context length (${cfg.maximumSequenceLength}).`
      );
    }

    const reg = includeTrace ? this.traceRegistry : undefined;
    if (reg) {
      reg.clear();
    }
    const traces: OperationTrace[] = [];

    const S = tokenIds.length;
    const D = cfg.embeddingDimension;

    // Record token_ids input tensor for trace continuity
    if (reg) {
      const idsT = vectorToTensor(tokenIds);
      if (idsT.success) {
        reg.registerTensor("token_ids", idsT.data);
        traces.push(
          reg.recordOperation({
            operationType: "TOKENIZE",
            inputReferences: ["raw_text"],
            outputReference: "token_ids",
            inputShapes: [[S]],
            outputShapes: [[S]],
            durationMs: this.lastTokenizeTrace?.durationMs ?? 0,
            formula: "T = [t_0, \\dots, t_{S-1}]",
          })
        );
      }
    }

    // 1. Token Embedding Lookup
    const tTok = nowMs();
    const tokEmbRes = getTokenEmbeddings(tokenIds, params.tokenEmbeddings);
    if (!tokEmbRes.success) return tokEmbRes;
    const dTok = Math.max(0, nowMs() - tTok);

    if (reg) {
      const t = matrix2DToTensor(tokEmbRes.data.vectors);
      if (t.success) {
        reg.registerTensor("token_embeddings", t.data);
        traces.push(
          reg.recordOperation({
            operationType: "TOKEN_EMBEDDING_LOOKUP",
            inputReferences: ["token_ids"],
            outputReference: "token_embeddings",
            inputShapes: [[S]],
            outputShapes: [[S, D]],
            durationMs: dTok,
            formula: "E_T = E_{\\text{token}}[T]",
          })
        );
      }
    }

    // 2. Position Embedding Lookup
    const tPos = nowMs();
    const posEmbRes = getPositionEmbeddings(S, params.positionEmbeddings);
    if (!posEmbRes.success) return posEmbRes;
    const dPos = Math.max(0, nowMs() - tPos);

    if (reg) {
      const t = matrix2DToTensor(posEmbRes.data.vectors);
      if (t.success) {
        reg.registerTensor("position_embeddings", t.data);
        traces.push(
          reg.recordOperation({
            operationType: "POSITION_EMBEDDING_LOOKUP",
            inputReferences: ["positions"],
            outputReference: "position_embeddings",
            inputShapes: [[S]],
            outputShapes: [[S, D]],
            durationMs: dPos,
            formula: "E_P = E_{\\text{position}}[0:S]",
          })
        );
      }
    }

    // 3. Embedding Addition X_0 = E_T + E_P
    const tAdd = nowMs();
    const combinedRes = combineEmbeddings(tokEmbRes.data.vectors, posEmbRes.data.vectors);
    if (!combinedRes.success) return combinedRes;
    const dAdd = Math.max(0, nowMs() - tAdd);

    const inputEmbTensor = matrix2DToTensor(combinedRes.data.representations);
    if (!inputEmbTensor.success) return inputEmbTensor;

    if (reg) {
      reg.registerTensor("x_0", inputEmbTensor.data);
      traces.push(
        reg.recordOperation({
          operationType: "EMBEDDING_ADDITION",
          inputReferences: ["token_embeddings", "position_embeddings"],
          outputReference: "x_0",
          inputShapes: [[S, D], [S, D]],
          outputShapes: [[S, D]],
          durationMs: dAdd,
          formula: "X_0 = E_T + E_P",
        })
      );
    }

    // 4. Transformer Blocks 0 .. L-1 (independent weights per block)
    let hidden = combinedRes.data.representations;
    let currentRef = "x_0";
    const blockDetails: DetailedTransformerBlockOutput[] = [];

    for (let layer = 0; layer < cfg.numberOfLayers; layer++) {
      const blockRes = runTransformerBlock(hidden, params.blocks[layer], {
        blockIndex: layer,
        numberOfHeads: cfg.numberOfHeads,
        normalizationEpsilon: cfg.normalizationEpsilon,
        traceRegistry: reg,
        inputRef: currentRef,
      });
      if (!blockRes.success) return blockRes;

      blockDetails.push(blockRes.data);
      traces.push(...blockRes.data.trace);
      hidden = blockRes.data.finalOutput;
      currentRef = `block${layer}_output`;
    }

    // 5. Final LayerNorm
    const tFinalLn = nowMs();
    const finalLnRes = layerNorm(
      hidden,
      params.finalLayerNorm.gamma,
      params.finalLayerNorm.beta,
      cfg.normalizationEpsilon
    );
    if (!finalLnRes.success) return finalLnRes;
    const dFinalLn = Math.max(0, nowMs() - tFinalLn);

    const finalNormTensor = matrix2DToTensor(finalLnRes.data.output);
    if (!finalNormTensor.success) return finalNormTensor;

    if (reg) {
      reg.registerTensor("final_ln", finalNormTensor.data);
      traces.push(
        reg.recordOperation({
          operationType: "FINAL_LAYER_NORM",
          inputReferences: [currentRef],
          outputReference: "final_ln",
          inputShapes: [[S, D]],
          outputShapes: [[S, D]],
          durationMs: dFinalLn,
          formula: "H = \\text{LN}_{\\text{final}}(X_L)",
          metadata: { mean: finalLnRes.data.mean, variance: finalLnRes.data.variance },
        })
      );
    }

    // 6. Select Final Sequence Position h_last = H[S - 1]
    const hLast = [...finalLnRes.data.output[S - 1]];
    const finalPosTensor = vectorToTensor(hLast);
    if (!finalPosTensor.success) return finalPosTensor;
    if (reg) {
      reg.registerTensor("h_last", finalPosTensor.data);
    }

    // 7. Vocabulary Projection -> Logits [V]
    const tLogits = nowMs();
    const logitsRes = calculateLogits(
      hLast,
      params.vocabProjection.W,
      params.vocabProjection.b
    );
    if (!logitsRes.success) return logitsRes;
    const dLogits = Math.max(0, nowMs() - tLogits);

    if (reg) {
      const t = vectorToTensor(logitsRes.data.logits);
      if (t.success) {
        reg.registerTensor("logits", t.data);
        traces.push(
          reg.recordOperation({
            operationType: "VOCABULARY_PROJECTION",
            inputReferences: ["h_last"],
            outputReference: "logits",
            inputShapes: [[D]],
            outputShapes: [[cfg.vocabSize]],
            durationMs: dLogits,
            formula: "\\text{Logits} = h_{\\text{last}} W_{\\text{vocab}} + b_{\\text{vocab}}",
          })
        );
      }
    }

    // 8. Softmax & Next-Token Selection (greedy baseline prediction)
    const tPred = nowMs();
    const probsRes = calculateProbabilities(logitsRes.data.logits, 1.0);
    if (!probsRes.success) return probsRes;
    const predRes = selectNextTokenGreedy(probsRes.data.probabilities);
    if (!predRes.success) return predRes;
    const dPred = Math.max(0, nowMs() - tPred);

    if (reg) {
      const t = vectorToTensor(probsRes.data.probabilities);
      if (t.success) {
        reg.registerTensor("probabilities", t.data);
        traces.push(
          reg.recordOperation({
            operationType: "NEXT_TOKEN_SELECTION",
            inputReferences: ["logits"],
            outputReference: "probabilities",
            inputShapes: [[cfg.vocabSize]],
            outputShapes: [[cfg.vocabSize]],
            durationMs: dPred,
            formula: "P = \\text{softmax}(\\text{Logits}),\\; t_{\\text{next}} = \\arg\\max_i P_i",
            metadata: { predictedTokenId: predRes.data },
          })
        );
      }
    }

    return ok({
      tokenIds: [...tokenIds],
      tokenEmbeddings: tokEmbRes.data.vectors,
      positionEmbeddings: posEmbRes.data.vectors,
      combinedEmbeddings: combinedRes.data.representations,
      inputEmbeddings: inputEmbTensor.data,
      blockOutputs: blockDetails.map((b) => ({
        blockIndex: b.blockIndex,
        normalizedAttentionInput: b.normalizedAttentionInput,
        attentionOutput: b.attentionOutput,
        attentionResidualOutput: b.attentionResidualOutput,
        normalizedFFNInput: b.normalizedFFNInput,
        feedForwardOutput: b.feedForwardOutput,
        finalOutput: b.finalOutput,
        trace: b.trace,
      })),
      blockDetails,
      finalNormalizedState: finalNormTensor.data,
      finalPositionState: finalPosTensor.data,
      logits: logitsRes.data.logits,
      probabilities: probsRes.data.probabilities,
      predictedTokenId: predRes.data,
      trace: traces,
    });
  }

  public async forward(
    tokenIds: number[],
    includeTrace = true
  ): Promise<Result<DetailedForwardPassOutput>> {
    return this.runForwardSync(tokenIds, includeTrace);
  }

  public async generate(options: GenerationOptions): Promise<Result<GenerationOutput>> {
    if (!this.metadata) {
      return err("MODEL_NOT_INITIALIZED", "generation", "Initialize the model before generating tokens.");
    }
    return runAutoregressiveGeneration(
      options,
      this.metadata.config.maximumSequenceLength,
      (seq) => this.runForwardSync(seq, false)
    );
  }

  public async inspect(operationId: OperationId): Promise<Result<OperationInspection>> {
    const found = this.traceRegistry.inspect(operationId);
    if (!found) {
      return err(
        "OPERATION_NOT_FOUND",
        "transformer",
        `Operation trace '${operationId}' is not available in the active session.`
      );
    }
    return ok(found);
  }

  public async resetExperiment(): Promise<Result<void>> {
    if (!this.baselineParameters) {
      return err("MODEL_NOT_INITIALIZED", "transformer", "Model is not initialized.");
    }
    this.activeParameters = cloneModelParameters(this.baselineParameters);
    this.traceRegistry.clear();
    return ok(undefined);
  }

  public async dispose(): Promise<void> {
    this.traceRegistry.clear();
    this.baselineParameters = null;
    this.activeParameters = null;
    this.metadata = null;
    this.lastTokenizeTrace = null;
  }
}

export type { TokenizerOutput };
