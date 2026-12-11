import {
  APIError,
  ErrorCode,
  MissionId,
  Result,
  Subsystem,
  TransformerConfig,
} from "./types";

export const VALID_MISSION_IDS: readonly MissionId[] = [
  "M01",
  "M02",
  "M03",
  "M04",
  "M05",
  "M06",
  "M07",
  "M08",
  "M09",
  "M10",
] as const;

export function ok<T>(data: T): Result<T> {
  return { success: true, data };
}

export function err<T = never>(
  code: ErrorCode,
  subsystem: Subsystem,
  message: string,
  recoverable = true,
  details?: Record<string, unknown>
): Result<T> {
  const error: APIError = {
    code,
    subsystem,
    message,
    recoverable,
    details,
  };
  return { success: false, error };
}

export function isValidMissionId(id: string): id is MissionId {
  return (VALID_MISSION_IDS as readonly string[]).includes(id);
}

export function validateTransformerConfig(
  config: TransformerConfig
): Result<TransformerConfig> {
  if (!Number.isInteger(config.vocabSize) || config.vocabSize < 8 || config.vocabSize > 1024) {
    return err("INVALID_CONFIG", "transformer", "Vocabulary size must be an integer between 8 and 1024.");
  }
  if (!Number.isInteger(config.embeddingDimension) || config.embeddingDimension <= 0) {
    return err("INVALID_CONFIG", "transformer", "Embedding dimension must be a positive integer.");
  }
  if (!Number.isInteger(config.numberOfHeads) || config.numberOfHeads <= 0) {
    return err("INVALID_CONFIG", "transformer", "Number of attention heads must be a positive integer.");
  }
  if (config.embeddingDimension % config.numberOfHeads !== 0) {
    return err(
      "INVALID_CONFIG",
      "transformer",
      `Embedding dimension (${config.embeddingDimension}) must be divisible by number of heads (${config.numberOfHeads}).`
    );
  }
  if (!Number.isInteger(config.numberOfLayers) || config.numberOfLayers <= 0 || config.numberOfLayers > 8) {
    return err("INVALID_CONFIG", "transformer", "Number of Transformer layers must be between 1 and 8.");
  }
  if (!Number.isInteger(config.feedForwardDimension) || config.feedForwardDimension <= 0) {
    return err("INVALID_CONFIG", "transformer", "Feed-forward hidden dimension must be a positive integer.");
  }
  if (
    !Number.isInteger(config.maximumSequenceLength) ||
    config.maximumSequenceLength < 1 ||
    config.maximumSequenceLength > 64
  ) {
    return err("INVALID_CONFIG", "transformer", "Maximum sequence length must be between 1 and 64.");
  }
  if (!Number.isFinite(config.normalizationEpsilon) || config.normalizationEpsilon <= 0) {
    return err("INVALID_CONFIG", "transformer", "Normalization epsilon must be a positive finite number.");
  }
  if (!Number.isInteger(config.seed)) {
    return err("INVALID_CONFIG", "transformer", "Initialization seed must be a valid integer.");
  }
  return ok(config);
}

export function validateSentenceInput(
  text: string,
  maxTokens: number
): { valid: boolean; reason?: string } {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return {
      valid: false,
      reason: "Enter a sentence before starting the laboratory mission.",
    };
  }
  if (trimmed.length > 160) {
    return {
      valid: false,
      reason: `Input is too long for the ${maxTokens}-token educational context window.`,
    };
  }
  return { valid: true };
}

export function generateUniqueId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}
