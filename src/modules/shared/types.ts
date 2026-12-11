// ============================================================================
// Common API, Computation, Learning, Visualization & Persistence Contracts
// Aligned with PRD v1.0, SDD v1.0, DBD v1.0, API-D v1.0, TCS v1.0
// ============================================================================

export type RequestId = string;
export type SessionId = string;
export type OperationId = string;
export type ChallengeId = string;
export type ExperimentId = string;

export type MissionId =
  | "M01"
  | "M02"
  | "M03"
  | "M04"
  | "M05"
  | "M06"
  | "M07"
  | "M08"
  | "M09"
  | "M10";

export type AchievementId =
  | "A01"
  | "A02"
  | "A03"
  | "A04"
  | "A05"
  | "A06"
  | "A07"
  | "A08"
  | "A09";

export type LearningLevel = "explorer" | "investigator" | "architect";

export type MissionStatus = "locked" | "available" | "in_progress" | "completed";

export type AnimationStatus = "idle" | "playing" | "paused" | "completed" | "error";

export type AppRoute =
  | "landing"
  | "onboarding"
  | "hub"
  | "lab"
  | "architecture"
  | "progress"
  | "settings";

export type Subsystem =
  | "tokenizer"
  | "embedding"
  | "attention"
  | "transformer"
  | "generation"
  | "visualization"
  | "learning"
  | "storage"
  | "worker";

export type ErrorCode =
  | "INVALID_INPUT"
  | "INVALID_CONFIG"
  | "TOKEN_NOT_FOUND"
  | "INVALID_TOKEN_ID"
  | "SEQUENCE_TOO_LONG"
  | "MATRIX_DIMENSION_MISMATCH"
  | "INVALID_ATTENTION_MASK"
  | "NUMERICAL_ERROR"
  | "MODEL_NOT_INITIALIZED"
  | "OPERATION_NOT_FOUND"
  | "SESSION_NOT_FOUND"
  | "CHALLENGE_NOT_FOUND"
  | "MISSION_LOCKED"
  | "STORAGE_UNAVAILABLE"
  | "STORAGE_QUOTA_EXCEEDED"
  | "WORKER_ERROR"
  | "STALE_RESPONSE"
  | "UNSUPPORTED_OPERATION";

export interface APIError {
  code: ErrorCode;
  message: string;
  subsystem: Subsystem;
  recoverable: boolean;
  operationId?: OperationId;
  details?: Record<string, unknown>;
}

export type Result<T> =
  | { success: true; data: T }
  | { success: false; error: APIError };

// ----------------------------------------------------------------------------
// Model Configuration & Tensor Contracts (TCS §2.4, §3.3, API-D §4, §12)
// ----------------------------------------------------------------------------

export interface TransformerConfig {
  vocabSize: number;
  embeddingDimension: number;
  numberOfHeads: number;
  numberOfLayers: number;
  feedForwardDimension: number;
  maximumSequenceLength: number;
  normalizationEpsilon: number;
  seed: number;
}

export const DEFAULT_TRANSFORMER_CONFIG: TransformerConfig = {
  vocabSize: 128,
  embeddingDimension: 8,
  numberOfHeads: 2,
  numberOfLayers: 2,
  feedForwardDimension: 32,
  maximumSequenceLength: 16,
  normalizationEpsilon: 1e-5,
  seed: 42,
};

export interface ModelMetadata {
  modelId: string;
  architecture: "decoder-only";
  config: TransformerConfig;
  initialized: boolean;
  parameterCount: number;
  trained: false;
  initializationSeed: number;
}

export interface TensorData {
  data: Float32Array;
  shape: number[];
  dtype: "float32";
  layout: "row-major";
}

export type TraceOperationType =
  | "TOKENIZE"
  | "TOKEN_EMBEDDING_LOOKUP"
  | "POSITION_EMBEDDING_LOOKUP"
  | "EMBEDDING_ADDITION"
  | "LAYER_NORM"
  | "QUERY_PROJECTION"
  | "KEY_PROJECTION"
  | "VALUE_PROJECTION"
  | "HEAD_SPLIT"
  | "ATTENTION_SCORE"
  | "ATTENTION_SCALE"
  | "CAUSAL_MASK"
  | "SOFTMAX"
  | "VALUE_AGGREGATION"
  | "HEAD_CONCATENATION"
  | "OUTPUT_PROJECTION"
  | "RESIDUAL_ADDITION"
  | "FFN_EXPANSION"
  | "GELU"
  | "FFN_PROJECTION"
  | "FINAL_LAYER_NORM"
  | "VOCABULARY_PROJECTION"
  | "NEXT_TOKEN_SELECTION";

export interface OperationTrace {
  operationId: OperationId;
  operationType: TraceOperationType;
  sequence: number;
  inputReferences: string[];
  outputReference: string;
  inputShapes: number[][];
  outputShapes: number[][];
  durationMs: number;
  metadata?: Record<string, unknown>;
}

export interface OperationInspection {
  operation: OperationTrace;
  inputs: TensorData[];
  output: TensorData;
  formula?: string;
  explanationKey?: string;
}

// ----------------------------------------------------------------------------
// Tokenizer, Embedding, Attention, Block & Generation Contracts (API-D §5-§11)
// ----------------------------------------------------------------------------

export interface TokenInfo {
  text: string;
  id: number;
  startOffset: number;
  endOffset: number;
  isSpecialToken: boolean;
}

export interface TokenizerOutput {
  originalText: string;
  tokens: TokenInfo[];
  tokenIds: number[];
  tokenCount: number;
  unknownTokenCount: number;
  tokenizerVersion: string;
}

export interface EmbeddingOutput {
  vectors: number[][];
  sequenceLength: number;
  embeddingDimension: number;
  shape: [number, number];
}

export interface PositionEmbeddingOutput {
  vectors: number[][];
  sequenceLength: number;
  embeddingDimension: number;
}

export interface CombinedEmbeddingOutput {
  representations: number[][];
  shape: [number, number];
}

export interface QKVOutput {
  query: number[][];
  key: number[][];
  value: number[][];
  shape: [number, number];
}

export interface AttentionScoreOutput {
  scores: number[][][];
  shape: [number, number, number];
}

export interface MaskedAttentionOutput {
  maskedScores: number[][][];
  mask: boolean[][];
  shape: [number, number, number];
}

export interface AttentionWeightsOutput {
  weights: number[][][];
  shape: [number, number, number];
}

export interface SelfAttentionResult {
  query: TensorData;
  key: TensorData;
  value: TensorData;
  attentionScores: TensorData;
  maskedScores: TensorData;
  attentionWeights: TensorData;
  headOutputs: TensorData;
  concatenatedOutput: TensorData;
  finalOutput: TensorData;
  trace: OperationTrace[];
}

export interface LayerNormOutput {
  output: number[][];
  mean: number[];
  variance: number[];
  shape: [number, number];
}

export interface FeedForwardOutput {
  hiddenState: number[][];
  activatedState: number[][];
  output: number[][];
  inputShape: number[];
  hiddenShape: number[];
  outputShape: number[];
}

export interface TransformerBlockOutput {
  blockIndex: number;
  normalizedAttentionInput: number[][];
  attentionOutput: number[][];
  attentionResidualOutput: number[][];
  normalizedFFNInput: number[][];
  feedForwardOutput: number[][];
  finalOutput: number[][];
  trace: OperationTrace[];
}

export interface TokenCandidate {
  tokenId: number;
  token: string;
  logit: number;
  probability: number;
  rank: number;
}

export interface GenerationOptions {
  inputTokenIds: number[];
  maxNewTokens: number;
  strategy: "greedy" | "sampling";
  temperature: number;
  seed: number;
}

export interface GenerationStep {
  step: number;
  inputTokenIds: number[];
  logits: number[];
  probabilities: number[];
  selectedTokenId: number;
  selectedToken: string;
}

export interface GenerationOutput {
  initialTokenIds: number[];
  generatedTokenIds: number[];
  finalSequence: number[];
  steps: GenerationStep[];
  finishReason: "eos" | "max_tokens" | "context_limit";
}

export interface ForwardPassOutput {
  tokenIds: number[];
  inputEmbeddings: TensorData;
  blockOutputs: TransformerBlockOutput[];
  finalNormalizedState: TensorData;
  finalPositionState: TensorData;
  logits: number[];
  probabilities: number[];
  predictedTokenId: number;
  trace: OperationTrace[];
}

// ----------------------------------------------------------------------------
// Web Worker Protocol Contracts (API-D §13)
// ----------------------------------------------------------------------------

export interface AttentionExperimentOverrides {
  enabled: boolean;
  blockIndex: number;
  queryScale: number;
  keyScale: number;
  valueScale: number;
  queryBiasShift: number;
  ablatedHead: number | null;
}

export const DEFAULT_ATTENTION_EXPERIMENT: AttentionExperimentOverrides = {
  enabled: false,
  blockIndex: 0,
  queryScale: 1,
  keyScale: 1,
  valueScale: 1,
  queryBiasShift: 0,
  ablatedHead: null,
};

export interface ModelParameterSummary {
  tokenEmbeddings: number[][];
  positionEmbeddings: number[][];
  ffnBlocks: {
    blockIndex: number;
    W1: number[][];
    b1: number[];
    W2: number[][];
    b2: number[];
  }[];
}

export type WorkerRequestType =
  | "INITIALIZE_MODEL"
  | "TOKENIZE"
  | "FORWARD_PASS"
  | "GENERATE"
  | "INSPECT_OPERATION"
  | "GET_PARAMETER_SNAPSHOT"
  | "APPLY_EXPERIMENT"
  | "RESET_EXPERIMENT"
  | "RESTORE_SESSION"
  | "DISPOSE";

export interface WorkerRequest<T = unknown> {
  apiVersion: "1.0";
  requestId: RequestId;
  sessionId: SessionId;
  type: WorkerRequestType;
  payload: T;
}

export interface WorkerResponse<T = unknown> {
  apiVersion: "1.0";
  requestId: RequestId;
  sessionId: SessionId;
  type: "RESULT" | "ERROR" | "PROGRESS";
  payload?: T;
  error?: APIError;
  progress?: {
    completed: number;
    total: number;
    message: string;
  };
}

// ----------------------------------------------------------------------------
// Learning Engine & Static Curriculum Contracts (PRD §8, §16, API-D §15-§16)
// ----------------------------------------------------------------------------

export type MissionAccent = "cyan" | "purple" | "amber" | "green" | "primary" | "red";

export interface LessonStep {
  stepId: string;
  title: string;
  concept: string;
  problemSolved: string;
  analogy: string;
  misconception: string;
  explanations: {
    explorer: string;
    investigator: string;
    architect: string;
  };
  formula?: string;
  inputShape?: string;
  outputShape?: string;
  computationOperation?: TraceOperationType;
}

export interface MissionDefinition {
  missionId: MissionId;
  order: number;
  title: string;
  shortTitle: string;
  subtitle: string;
  description: string;
  accent: MissionAccent;
  prerequisites: MissionId[];
  achievementId?: AchievementId;
  xpReward: number;
  totalChallenges: number;
  learningObjectives: string[];
  primaryFormula: string;
  tensorFlow: {
    inputShape: string;
    outputShape: string;
  };
  steps: LessonStep[];
}

export type AchievementCategory = "exploration";

export interface AchievementDefinition {
  achievementId: AchievementId;
  category: AchievementCategory;
  title: string;
  description: string;
  unlockCondition: string;
  missionId?: MissionId;
  xpAwarded: number;
}

export type ChallengeType =
  | "multiple_choice"
  | "multiple_select"
  | "drag_drop"
  | "prediction"
  | "numerical"
  | "matrix_inspection"
  | "debugging";

export type ComputationCheckKey =
  | "M01_TOKEN_COUNT"
  | "M02_EMBEDDING_DIM"
  | "M03_POSITION_SUM_D0"
  | "M04_PIZZA_WEIGHT_POS0"
  | "M05_BLOCKED_FUTURE_COUNT"
  | "M06_CONCAT_DIM"
  | "M07_RESIDUAL1_D0"
  | "M08_FFN_HIDDEN_DIM"
  | "M09_PROBABILITY_SUM"
  | "M10_MAX_CONTEXT_LEN";

export interface ChallengeDefinition {
  challengeId: ChallengeId;
  missionId: MissionId;
  concept: string;
  type: ChallengeType;
  question: string;
  options?: string[];
  /** For drag_drop ordering questions: initial scrambled sequence items */
  orderItems?: string[];
  /** For numerical / matrix_inspection questions: tolerance & unit label */
  numericTolerance?: number;
  numericUnit?: string;
  /** Optional dynamic computation check validated against the live Transformer engine */
  computationCheckKey?: ComputationCheckKey;
  hints: string[];
  correctAnswer: unknown;
  explanation: string;
  maxScore: number;
}

export type AssessmentStatus = "not_attempted" | "attempted" | "mastered";

export type MasteryTier = "Not Assessed" | "Discovered" | "Practiced" | "Mastered";

export type DashboardAssessmentState =
  | "Not assessed"
  | "Assessment available"
  | "Concepts to revisit"
  | "Mastered";

export type RewardEventKind = "mission" | "quiz" | "lab" | "achievement";

// ----------------------------------------------------------------------------
// Persistence Contracts (DBD §5, API-D §18 — 6 IndexedDB stores + localStorage)
// ----------------------------------------------------------------------------

export interface LearnerProfile {
  learnerId: string;
  learningLevel: LearningLevel;
  totalXP: number;
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MissionProgress {
  missionId: MissionId;
  status: MissionStatus;
  mastery: number;
  xpEarned: number;
  completedChallenges: number;
  totalChallenges: number;
  currentLearningLevel: LearningLevel;
  /** Optional Knowledge Check status kept strictly independent of mission completion */
  assessmentStatus?: AssessmentStatus;
  startedAt?: string;
  completedAt?: string;
  updatedAt: string;
}

export interface ChallengeAttempt {
  attemptId: string;
  missionId: MissionId;
  challengeId: ChallengeId;
  /** Distinguishes optional knowledge check answers ("quiz") from trace-validated lab challenges ("lab"). */
  attemptKind?: "quiz" | "lab";
  answer: unknown;
  isCorrect: boolean;
  score: number;
  hintsUsed: number;
  timeTakenMs: number;
  attemptedAt: string;
}

export interface Achievement {
  achievementId: AchievementId;
  unlockedAt: string;
  status: "unlocked";
  xpAwarded: number;
}

export interface ActiveSession {
  sessionId: SessionId;
  missionId: MissionId;
  status: "active" | "paused" | "completed";
  inputText: string;
  tokenIds: number[];
  currentStep: number;
  selectedTokenIndex: number | null;
  learningLevel: LearningLevel;
  modelConfig: TransformerConfig;
  modelSeed: number;
  generationStep: number;
  currentSequence: number[];
  createdAt: string;
  updatedAt: string;
}

export type ExperimentType =
  | "attention"
  | "embedding"
  | "position"
  | "prediction"
  | "transformer";

export interface SavedExperiment {
  experimentId: ExperimentId;
  missionId: MissionId;
  experimentName: string;
  description?: string;
  experimentType: ExperimentType;
  modelConfig: TransformerConfig;
  parameterOverrides?: Record<string, unknown>;
  inputData?: unknown;
  createdAt: string;
  updatedAt: string;
}

export interface AppPreferences {
  theme: "dark" | "light";
  animationSpeed: 0.5 | 1 | 1.5 | 2;
  reducedMotion: boolean;
  soundEnabled: boolean;
  showTechnicalInspector: boolean;
  prefer2DHub: boolean;
  lastLearningLevel: LearningLevel;
}

export const DEFAULT_APP_PREFERENCES: AppPreferences = {
  theme: "dark",
  animationSpeed: 1,
  reducedMotion: false,
  soundEnabled: true,
  showTechnicalInspector: true,
  prefer2DHub: false,
  lastLearningLevel: "explorer",
};
