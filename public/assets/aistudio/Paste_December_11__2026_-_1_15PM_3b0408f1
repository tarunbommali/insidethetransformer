# API DESIGN DOCUMENT (API-D)

# Inside the Transformer

**Version:** 1.0  
**Status:** Proposed  
**Based on:** PRD v1.0, SDD v1.0, DBD v1.0  
**API Architecture:** Client-side modular API  
**Communication:** TypeScript interfaces and Web Worker messaging  
**Backend:** Not required for MVP

---

# 1. Introduction

## 1.1 Purpose

This document defines the API contracts and communication interfaces for Inside the Transformer.

It establishes how different application modules communicate and exchange data.

The API design covers:

1. Application APIs.
2. Transformer computation APIs.
3. Tokenizer APIs.
4. Embedding APIs.
5. Attention APIs.
6. Transformer block APIs.
7. Prediction and generation APIs.
8. Web Worker communication APIs.
9. Computation trace APIs.
10. Visualization APIs.
11. Learning and challenge APIs.
12. Progress management APIs.
13. Database repository APIs.
14. Error handling.
15. Future external integration APIs.

## 1.2 API Design Objectives

- Maintain clear boundaries between modules.
- Avoid tight coupling between computation and visualization.
- Ensure numerical consistency.
- Use strongly typed request and response contracts.
- Support asynchronous computation.
- Make every important computation inspectable.
- Allow individual modules to be tested independently.
- Support future pretrained model integration without redesigning the application.

## 1.3 Core API Principle

The Transformer computation engine is the source of truth.

The visualization engine consumes computation results through defined interfaces.

The learning engine consumes educational events and computation metadata.

The database layer persists learner-related information through repository interfaces.

---

# 2. API Architecture

## 2.1 API Categories

The system uses five categories of APIs.

| API Category | Responsibility |
|---|---|
| Computation APIs | Execute Transformer operations |
| Worker APIs | Communicate with background computation |
| Visualization APIs | Convert computation results into visual representations |
| Learning APIs | Manage lessons, challenges and progression |
| Storage APIs | Read and write persistent learner data |

## 2.2 API Communication Architecture

```mermaid
flowchart TD
    UI[React Application]

    subgraph LEARNING[Learning APIs]
        LESSON[Lesson API]
        CHALLENGE[Challenge API]
        PROGRESS[Progress API]
    end

    subgraph COMPUTATION[Computation APIs]
        TOKENIZER[Tokenizer API]
        EMBEDDING[Embedding API]
        ATTENTION[Attention API]
        BLOCK[Transformer API]
        GENERATION[Generation API]
    end

    WORKER[Web Worker API]

    subgraph VISUAL[Visualization APIs]
        ADAPTER[Visualization Adapter]
        WORLD[3D World API]
        MATRIX[Matrix API]
        HEATMAP[Attention Map API]
    end

    subgraph STORAGE[Storage APIs]
        PROFILE[Profile Repository]
        MISSION[Mission Repository]
        SESSION[Session Repository]
        EXPERIMENT[Experiment Repository]
    end

    UI --> LEARNING
    UI --> WORKER
    WORKER --> COMPUTATION
    COMPUTATION --> TOKENIZER
    COMPUTATION --> EMBEDDING
    COMPUTATION --> ATTENTION
    COMPUTATION --> BLOCK
    COMPUTATION --> GENERATION

    WORKER --> ADAPTER
    ADAPTER --> WORLD
    ADAPTER --> MATRIX
    ADAPTER --> HEATMAP

    LEARNING --> STORAGE
    STORAGE --> PROFILE
    STORAGE --> MISSION
    STORAGE --> SESSION
    STORAGE --> EXPERIMENT
```

## 2.3 Communication Rules

1. React components must not directly implement Transformer calculations.
2. Visualization components must not independently calculate attention scores.
3. The computation engine must not depend on React or Three.js.
4. Learning APIs must not directly manipulate Transformer parameters.
5. Database operations must be accessed through repositories.
6. Worker messages must follow explicitly defined request and response contracts.

---

# 3. Common API Standards

## 3.1 Naming Conventions

- Interfaces: PascalCase.
- Types: PascalCase.
- Functions: camelCase.
- Constants: UPPER_SNAKE_CASE.
- API request identifiers: requestId.
- Session identifiers: sessionId.
- Mission identifiers: missionId.
- Operation identifiers: operationId.

## 3.2 Common Response Structure

Asynchronous module APIs use a consistent result structure.

```ts
type Result<T> =
  | {
      success: true;
      data: T;
    }
  | {
      success: false;
      error: APIError;
    };
```

## 3.3 Error Structure

```ts
interface APIError {
  code: string;
  message: string;

  subsystem:
    | "tokenizer"
    | "embedding"
    | "attention"
    | "transformer"
    | "generation"
    | "visualization"
    | "learning"
    | "storage"
    | "worker";

  recoverable: boolean;

  operationId?: string;
  details?: Record<string, unknown>;
}
```

## 3.4 Identifier Standards

```ts
type RequestId = string;
type SessionId = string;
type OperationId = string;
type MissionId = string;
type ChallengeId = string;
type ExperimentId = string;
```

All generated identifiers must be unique within their respective contexts.

---

# 4. Transformer Computation API

This API provides the main interface for executing the miniature Transformer.

## 4.1 Transformer Engine Interface

```ts
interface TransformerEngine {
  initialize(
    config: TransformerConfig
  ): Promise<Result<ModelMetadata>>;

  tokenize(
    text: string
  ): Promise<Result<TokenizerOutput>>;

  forward(
    tokenIds: number[]
  ): Promise<Result<ForwardPassOutput>>;

  generate(
    options: GenerationOptions
  ): Promise<Result<GenerationOutput>>;

  inspect(
    operationId: OperationId
  ): Promise<Result<OperationTrace>>;

  resetExperiment(): Promise<Result<void>>;

  dispose(): Promise<void>;
}
```

## 4.2 Initialize Model API

### Function

`initialize(config)`

### Purpose

Initializes the educational Transformer using the supplied configuration.

### Request

```ts
interface TransformerConfig {
  vocabSize: number;
  embeddingDimension: number;
  numberOfHeads: number;
  numberOfLayers: number;
  feedForwardDimension: number;
  maximumSequenceLength: number;
  normalizationEpsilon: number;
  seed: number;
}
```

### Response

```ts
interface ModelMetadata {
  modelId: string;
  architecture: "decoder-only";

  config: TransformerConfig;

  initialized: boolean;

  parameterCount: number;

  trained: false;

  initializationSeed: number;
}
```

### Validation

- Vocabulary size must be positive.
- Embedding dimension must be positive.
- Embedding dimension must be divisible by the number of heads.
- Number of layers must be positive.
- FFN dimension must be positive.
- Maximum sequence length must be positive.
- Normalization epsilon must be positive.
- Seed must be a valid integer.

### Acceptance Criteria

- Model initializes successfully for valid configuration.
- Same configuration and seed produce identical parameters.
- Invalid configurations return structured errors.
- Model metadata is returned without exposing unnecessary internal implementation details.

---

# 5. Tokenizer APIs

## 5.1 Tokenize Text

### Function

`tokenize(text)`

### Purpose

Converts user-provided text into tokens and token IDs.

### Request

```ts
interface TokenizeRequest {
  text: string;
}
```

### Response

```ts
interface TokenizerOutput {
  originalText: string;

  tokens: TokenInfo[];

  tokenIds: number[];

  tokenCount: number;
}

interface TokenInfo {
  text: string;
  id: number;

  startOffset: number;
  endOffset: number;

  isSpecialToken: boolean;
}
```

### Example Request

```json
{
  "text": "The pizza is delicious."
}
```

### Example Response

```json
{
  "originalText": "The pizza is delicious.",
  "tokens": [
    {
      "text": "The",
      "id": 12,
      "startOffset": 0,
      "endOffset": 3,
      "isSpecialToken": false
    },
    {
      "text": " pizza",
      "id": 31,
      "startOffset": 3,
      "endOffset": 9,
      "isSpecialToken": false
    },
    {
      "text": " is",
      "id": 18,
      "startOffset": 9,
      "endOffset": 12,
      "isSpecialToken": false
    },
    {
      "text": " delicious",
      "id": 45,
      "startOffset": 12,
      "endOffset": 22,
      "isSpecialToken": false
    },
    {
      "text": ".",
      "id": 7,
      "startOffset": 22,
      "endOffset": 23,
      "isSpecialToken": false
    }
  ],
  "tokenIds": [12, 31, 18, 45, 7],
  "tokenCount": 5
}
```

The token IDs above are illustrative examples. Actual values must come from the configured tokenizer vocabulary.

### Validation

- Empty text is rejected.
- Input length is validated.
- Token IDs must exist in the configured vocabulary.
- Unknown-token behavior must be explicit.
- Token offsets must correspond to the original input.

### Acceptance Criteria

- Identical text produces identical tokenization.
- Token IDs match vocabulary entries.
- Token offsets are valid.
- Tokenization output can be passed directly to the embedding API.

---

# 6. Embedding APIs

## 6.1 Get Token Embeddings

### Function

`getTokenEmbeddings(tokenIds)`

### Purpose

Retrieves embedding vectors for the supplied token IDs.

### Request

```ts
interface EmbeddingRequest {
  tokenIds: number[];
}
```

### Response

```ts
interface EmbeddingOutput {
  vectors: number[][];

  sequenceLength: number;

  embeddingDimension: number;

  shape: [number, number];
}
```

### Acceptance Criteria

- Every token ID maps to the correct embedding row.
- Output dimensions match model configuration.
- Invalid IDs are rejected.
- Returned values match the model parameters.

## 6.2 Get Positional Embeddings

### Function

`getPositionEmbeddings(sequenceLength)`

### Request

```ts
interface PositionEmbeddingRequest {
  sequenceLength: number;
}
```

### Response

```ts
interface PositionEmbeddingOutput {
  vectors: number[][];

  sequenceLength: number;

  embeddingDimension: number;
}
```

### Validation

Sequence length must not exceed maximum context length.

## 6.3 Combine Embeddings

### Function

`combineEmbeddings(tokenEmbeddings, positionEmbeddings)`

### Purpose

Combines token and positional representations.

Mathematical operation:

X = E_token + E_position

### Response

```ts
interface CombinedEmbeddingOutput {
  representations: number[][];

  shape: [number, number];
}
```

### Acceptance Criteria

- Both matrices must have matching dimensions.
- Addition must be element-wise.
- Result must match the expected numerical output.

---

# 7. Attention APIs

The Attention Arena uses these APIs.

## 7.1 Calculate Q, K, V

### Function

`calculateQKV(input, parameters)`

### Request

```ts
interface QKVRequest {
  input: number[][];

  parameters: {
    WQ: number[][];
    WK: number[][];
    WV: number[][];

    bQ: number[];
    bK: number[];
    bV: number[];
  };
}
```

### Response

```ts
interface QKVOutput {
  query: number[][];
  key: number[][];
  value: number[][];

  shape: [number, number];
}
```

### Operations

Q = XWQ + bQ

K = XWK + bK

V = XWV + bV

### Acceptance Criteria

- Projection matrices must have valid dimensions.
- Bias vectors must match output dimensions.
- Q, K and V must be calculated independently.
- Returned matrices must be inspectable.

## 7.2 Calculate Attention Scores

### Function

`calculateAttentionScores(query, key, headDimension)`

### Purpose

Calculates scaled Query-Key dot products.

### Mathematical operation

Scores = QKᵀ / √d_head

### Response

```ts
interface AttentionScoreOutput {
  scores: number[][][];

  shape: [number, number, number];
}
```

For the MVP, the output is represented as:

[heads, sequenceLength, sequenceLength]

### Acceptance Criteria

- Dot products are calculated correctly.
- Scaling uses the head dimension.
- Matrix dimensions are correct.

## 7.3 Apply Causal Mask

### Function

`applyCausalMask(scores)`

### Response

```ts
interface MaskedAttentionOutput {
  maskedScores: number[][][];

  mask: boolean[][];

  shape: [number, number, number];
}
```

### Behavior

- Past and current positions remain accessible.
- Future positions receive negative infinity before softmax.
- No future-token attention is permitted.

## 7.4 Calculate Softmax

### Function

`calculateAttentionWeights(maskedScores)`

### Response

```ts
interface AttentionWeightsOutput {
  weights: number[][][];

  shape: [number, number, number];
}
```

### Acceptance Criteria

- Softmax is numerically stable.
- Every valid attention row sums to approximately 1.
- Masked positions have zero probability.
- Invalid numerical results are rejected.

## 7.5 Calculate Attention Output

### Function

`calculateAttentionOutput(weights, values)`

### Mathematical operation

Output = AttentionWeights × Values

### Response

```ts
interface AttentionOutput {
  output: number[][][];

  shape: [number, number, number];
}
```

## 7.6 Complete Self-Attention API

### Function

`runSelfAttention(input, parameters)`

This combines:

1. QKV projection.
2. Head splitting.
3. Attention score calculation.
4. Scaling.
5. Causal masking.
6. Softmax.
7. Weighted Value aggregation.
8. Head concatenation.
9. Output projection.

### Response

```ts
interface SelfAttentionResult {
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
```

Every returned intermediate value must correspond to the actual computation.

---

# 8. Transformer Block APIs

## 8.1 Layer Normalization API

### Function

`layerNorm(input, parameters)`

### Request

```ts
interface LayerNormRequest {
  input: number[][];

  gamma: number[];
  beta: number[];

  epsilon: number;
}
```

### Response

```ts
interface LayerNormOutput {
  output: number[][];

  mean: number[];
  variance: number[];

  shape: [number, number];
}
```

## 8.2 Feed-Forward API

### Function

`runFeedForward(input, parameters)`

### Operations

1. Linear projection.
2. GELU activation.
3. Output projection.

### Response

```ts
interface FeedForwardOutput {
  hiddenState: number[][];

  activatedState: number[][];

  output: number[][];

  inputShape: number[];
  hiddenShape: number[];
  outputShape: number[];
}
```

## 8.3 Transformer Block API

### Function

`runTransformerBlock(input, parameters)`

### Request

```ts
interface TransformerBlockRequest {
  input: number[][];

  parameters: TransformerBlockParameters;

  blockIndex: number;
}
```

### Response

```ts
interface TransformerBlockOutput {
  blockIndex: number;

  normalizedAttentionInput: number[][];

  attentionOutput: number[][];

  attentionResidualOutput: number[][];

  normalizedFFNInput: number[][];

  feedForwardOutput: number[][];

  finalOutput: number[][];

  trace: OperationTrace[];
}
```

### Acceptance Criteria

- Correct Pre-LayerNorm operation order.
- Residual dimensions match.
- Both residual additions are correct.
- Attention and FFN outputs are inspectable.
- Each block uses its own parameter set.

---

# 9. Prediction APIs

## 9.1 Calculate Logits

### Function

`calculateLogits(finalHiddenState, vocabularyParameters)`

### Purpose

Projects the final-position hidden representation into vocabulary space.

### Response

```ts
interface LogitsOutput {
  logits: number[];

  vocabularySize: number;
}
```

## 9.2 Calculate Probabilities

### Function

`calculateProbabilities(logits, temperature)`

### Response

```ts
interface ProbabilityOutput {
  probabilities: number[];

  temperature: number;

  vocabularySize: number;
}
```

### Acceptance Criteria

- Logits are not confused with probabilities.
- Probabilities are non-negative.
- Probability distribution sums to approximately 1.
- Temperature must be positive.
- Stable softmax must be used.

## 9.3 Get Candidate Tokens

### Function

`getTopCandidates(probabilities, limit)`

### Response

```ts
interface TokenCandidate {
  tokenId: number;

  token: string;

  probability: number;

  rank: number;
}

interface CandidateOutput {
  candidates: TokenCandidate[];
}
```

Candidates must be sorted by descending probability.

---

# 10. Generation APIs

## 10.1 Generation Configuration

```ts
interface GenerationOptions {
  inputTokenIds: number[];

  maxNewTokens: number;

  strategy: "greedy" | "sampling";

  temperature: number;

  seed: number;
}
```

## 10.2 Generate Text

### Function

`generate(options)`

### Response

```ts
interface GenerationOutput {
  initialTokenIds: number[];

  generatedTokenIds: number[];

  finalSequence: number[];

  steps: GenerationStep[];

  finishReason:
    | "eos"
    | "max_tokens";
}

interface GenerationStep {
  step: number;

  inputTokenIds: number[];

  logits: number[];

  probabilities: number[];

  selectedTokenId: number;

  selectedToken: string;
}
```

### Behavior

1. Validate input sequence.
2. Run forward pass.
3. Obtain final-position logits.
4. Apply decoding strategy.
5. Select the next token.
6. Append token.
7. Check EOS and maximum length.
8. Repeat when appropriate.

### Acceptance Criteria

- Generated tokens are valid vocabulary IDs.
- EOS terminates generation.
- Maximum token count is respected.
- Greedy decoding selects the highest probability.
- Sampling is reproducible with the same seed.
- Every generation step is inspectable.

---

# 11. Complete Forward Pass API

This is the central computation API.

## Function

`forward(tokenIds)`

## Request

```ts
interface ForwardPassRequest {
  tokenIds: number[];

  includeTrace: boolean;
}
```

## Response

```ts
interface ForwardPassOutput {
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
```

### Execution Sequence

Text
→ Token IDs
→ Token Embeddings
→ Position Embeddings
→ Embedding Addition
→ Transformer Block 1
→ Transformer Block 2
→ Final LayerNorm
→ Vocabulary Projection
→ Logits
→ Softmax
→ Predicted Token

### Acceptance Criteria

- Every stage executes in the correct order.
- All tensor dimensions are valid.
- Every trace operation corresponds to a real operation.
- Output is deterministic for fixed model parameters and inputs.

---

# 12. Tensor and Computation Trace API

## 12.1 Tensor Contract

All internal tensors use a consistent row-major representation.

```ts
interface TensorData {
  data: Float32Array;

  shape: number[];

  dtype: "float32";

  layout: "row-major";
}
```

The tensor API must validate that the number of elements equals the product of its dimensions.

## 12.2 Operation Trace

```ts
interface OperationTrace {
  operationId: string;

  operationType: string;

  sequence: number;

  inputReferences: string[];

  outputReference: string;

  inputShapes: number[][];

  outputShapes: number[][];

  durationMs: number;
}
```

## 12.3 Inspect Operation

### Function

`inspectOperation(operationId)`

### Response

```ts
interface OperationInspection {
  operation: OperationTrace;

  inputs: TensorData[];

  output: TensorData;

  formula?: string;

  explanationKey?: string;
}
```

### Important Rule

The trace metadata and tensor values must come from the computation engine.

The visualization layer must not recalculate operations to produce inspection results.

---

# 13. Web Worker API

The Web Worker provides asynchronous communication between the application and the computation engine.

## 13.1 Request Contract

Every worker request contains:

- Request ID.
- Session ID.
- API version.
- Request type.
- Payload.

```ts
interface WorkerRequest<T = unknown> {
  apiVersion: "1.0";

  requestId: string;

  sessionId: string;

  type: WorkerRequestType;

  payload: T;
}
```

## 13.2 Worker Request Types

```ts
type WorkerRequestType =
  | "INITIALIZE_MODEL"
  | "TOKENIZE"
  | "FORWARD_PASS"
  | "GENERATE"
  | "INSPECT_OPERATION"
  | "RESET_EXPERIMENT"
  | "RESTORE_SESSION"
  | "DISPOSE";
```

## 13.3 Request Payloads

| Request | Payload |
|---|---|
| INITIALIZE_MODEL | TransformerConfig |
| TOKENIZE | Text input |
| FORWARD_PASS | Token IDs and trace options |
| GENERATE | GenerationOptions |
| INSPECT_OPERATION | Operation ID |
| RESET_EXPERIMENT | Empty payload |
| RESTORE_SESSION | Saved session configuration |
| DISPOSE | Empty payload |

## 13.4 Worker Response Contract

```ts
interface WorkerResponse<T = unknown> {
  apiVersion: "1.0";

  requestId: string;

  sessionId: string;

  type: "RESULT" | "ERROR" | "PROGRESS";

  payload?: T;

  error?: APIError;

  progress?: {
    completed: number;
    total: number;
    message: string;
  };
}
```

## 13.5 Example Worker Request

```json
{
  "apiVersion": "1.0",
  "requestId": "req_001",
  "sessionId": "session_001",
  "type": "FORWARD_PASS",
  "payload": {
    "tokenIds": [12, 31, 18, 45, 7],
    "includeTrace": true
  }
}
```

## 13.6 Example Worker Response

```json
{
  "apiVersion": "1.0",
  "requestId": "req_001",
  "sessionId": "session_001",
  "type": "RESULT",
  "payload": {
    "success": true,
    "operationCount": 24,
    "finalShape": [5, 8]
  }
}
```

The example shows response metadata only. Actual tensor results are returned in the typed response payload.

## 13.7 Worker Communication Rules

- Every request must have a unique request ID.
- Every response must reference the original request ID.
- Stale responses must be ignored.
- Errors must follow the common error contract.
- Long-running operations may emit progress messages.
- The UI must remain responsive.
- Disposing a session must release associated runtime resources.

For the MVP's small numerical tensors, structured cloning is acceptable. Transferable buffers can be introduced if larger computations require them.

---

# 14. Visualization API

The visualization engine consumes computation results and converts them into visual data.

## 14.1 Visualization Adapter

```ts
interface VisualizationAdapter {
  renderTokens(
    output: TokenizerOutput
  ): TokenVisualizationData;

  renderEmbeddings(
    output: EmbeddingOutput
  ): EmbeddingVisualizationData;

  renderAttention(
    output: SelfAttentionResult
  ): AttentionVisualizationData;

  renderMatrix(
    tensor: TensorData
  ): MatrixVisualizationData;

  renderArchitecture(
    trace: OperationTrace[]
  ): ArchitectureVisualizationData;
}
```

## 14.2 Token Visualization API

```ts
interface TokenVisualizationData {
  tokens: {
    id: number;
    text: string;
    position: number;
    highlighted: boolean;
  }[];
}
```

## 14.3 Attention Visualization API

```ts
interface AttentionVisualizationData {
  headIndex: number;

  sequenceLength: number;

  weights: number[][];

  tokenLabels: string[];

  maskedPositions: boolean[][];
}
```

### Behavior

- Attention weights determine connection intensity.
- Token selection highlights the relevant row.
- Head selection changes the displayed attention matrix.
- Masked positions remain visually distinguishable.
- Numeric values remain accessible independently of color or opacity.

## 14.4 Matrix Visualization API

```ts
interface MatrixVisualizationData {
  values: number[][];

  rows: number;

  columns: number;

  label: string;

  precision: number;
}
```

### Acceptance Criteria

- Displayed values match the source tensor.
- Dimensions match tensor metadata.
- Rounding is presentation-only.
- Visualization must not modify computation results.

---

# 15. Learning APIs

The learning engine manages educational content independently of Transformer computation.

## 15.1 Lesson API

```ts
interface LessonService {
  getMission(
    missionId: string
  ): Promise<Result<MissionDefinition>>;

  getLessonStep(
    missionId: string,
    stepId: string,
    level: LearningLevel
  ): Promise<Result<LessonStep>>;

  getMissionList(): Promise<Result<MissionDefinition[]>>;
}
```

## 15.2 Learning Levels

```ts
type LearningLevel =
  | "explorer"
  | "investigator"
  | "architect";
```

## 15.3 Lesson Definition

```ts
interface MissionDefinition {
  missionId: string;

  title: string;

  description: string;

  order: number;

  prerequisites: string[];

  learningObjectives: string[];

  steps: LessonStep[];
}
```

## 15.4 Lesson Step

```ts
interface LessonStep {
  stepId: string;

  title: string;

  concept: string;

  explanations: {
    explorer: string;
    investigator: string;
    architect: string;
  };

  formula?: string;

  computationOperation?: string;

  animationId?: string;

  challengeIds: string[];
}
```

## 15.5 Acceptance Criteria

- All ten missions are accessible through the lesson API.
- Learning depth changes the explanation, not the mathematical operation.
- Every lesson references valid challenges.
- Lesson content is independent of application UI.

---

# 16. Challenge APIs

## 16.1 Get Challenge

### Function

`getChallenge(challengeId)`

### Response

```ts
interface ChallengeDefinition {
  challengeId: string;

  missionId: string;

  type:
    | "multiple_choice"
    | "drag_drop"
    | "prediction"
    | "numerical"
    | "debugging";

  question: string;

  options?: unknown[];

  hints: string[];

  correctAnswer: unknown;

  explanation: string;

  maxScore: number;
}
```

The correct answer must remain in the evaluation layer and must not be exposed to the client before submission in any future server-backed challenge system.

For the local MVP, challenge content and evaluation run locally.

## 16.2 Submit Answer

### Function

`submitAnswer(challengeId, answer)`

### Request

```ts
interface ChallengeSubmission {
  challengeId: string;

  missionId: string;

  answer: unknown;

  hintsUsed: number;

  timeTakenMs: number;
}
```

### Response

```ts
interface ChallengeResult {
  attemptId: string;

  isCorrect: boolean;

  score: number;

  feedback: string;

  explanation: string;

  masteryUpdated: boolean;

  xpAwarded: number;
}
```

## 16.3 Request Hint

### Function

`getHint(challengeId, hintIndex)`

### Response

```ts
interface HintResponse {
  hint: string;

  hintIndex: number;

  totalHints: number;
}
```

## 16.4 Business Rules

- Every submission is recorded.
- Incorrect answers receive educational feedback.
- Hints must be provided in order unless the lesson specifies otherwise.
- Rewards must not be duplicated.
- Challenge evaluation must be deterministic for a given challenge definition and answer.

---

# 17. Progress APIs

## 17.1 Get Learning Progress

### Function

`getLearningProgress()`

### Response

```ts
interface LearningProgress {
  totalXP: number;

  completedMissions: number;

  totalMissions: number;

  currentMission: string | null;

  achievements: string[];

  missions: MissionProgress[];
}
```

## 17.2 Update Mission Progress

### Function

`updateMissionProgress(missionId, update)`

### Request

```ts
interface MissionProgressUpdate {
  status?: MissionStatus;

  mastery?: number;

  xpEarned?: number;

  completedChallenges?: number;

  currentLearningLevel?: LearningLevel;
}
```

### Acceptance Criteria

- Mastery remains between 0 and 100.
- Mission status transitions are validated.
- XP rewards cannot be duplicated.
- Completion state persists after refresh.

## 17.3 Unlock Next Mission

### Function

`unlockNextMission(completedMissionId)`

### Behavior

1. Validate current mission completion.
2. Identify the next mission.
3. Validate prerequisites.
4. Update its availability.
5. Persist the result.

---

# 18. Database Repository APIs

All persistence operations must pass through repository interfaces.

React components must not directly access IndexedDB.

## 18.1 Profile Repository

```ts
interface ProfileRepository {
  getProfile(): Promise<Result<LearnerProfile>>;

  createProfile(): Promise<Result<LearnerProfile>>;

  updateProfile(
    update: Partial<LearnerProfile>
  ): Promise<Result<LearnerProfile>>;

  resetProfile(): Promise<Result<void>>;
}
```

## 18.2 Mission Repository

```ts
interface MissionRepository {
  getAll(): Promise<Result<MissionProgress[]>>;

  getById(
    missionId: string
  ): Promise<Result<MissionProgress | null>>;

  update(
    missionId: string,
    update: MissionProgressUpdate
  ): Promise<Result<MissionProgress>>;
}
```

## 18.3 Challenge Repository

```ts
interface ChallengeRepository {
  createAttempt(
    attempt: ChallengeAttempt
  ): Promise<Result<ChallengeAttempt>>;

  getByMission(
    missionId: string
  ): Promise<Result<ChallengeAttempt[]>>;

  getByChallenge(
    challengeId: string
  ): Promise<Result<ChallengeAttempt[]>>;
}
```

## 18.4 Session Repository

```ts
interface SessionRepository {
  create(
    session: ActiveSession
  ): Promise<Result<ActiveSession>>;

  getLatest(
    missionId: string
  ): Promise<Result<ActiveSession | null>>;

  update(
    sessionId: string,
    update: Partial<ActiveSession>
  ): Promise<Result<ActiveSession>>;

  delete(
    sessionId: string
  ): Promise<Result<void>>;
}
```

## 18.5 Experiment Repository

```ts
interface ExperimentRepository {
  create(
    experiment: SavedExperiment
  ): Promise<Result<SavedExperiment>>;

  getById(
    experimentId: string
  ): Promise<Result<SavedExperiment | null>>;

  getByMission(
    missionId: string
  ): Promise<Result<SavedExperiment[]>>;

  update(
    experimentId: string,
    update: Partial<SavedExperiment>
  ): Promise<Result<SavedExperiment>>;

  delete(
    experimentId: string
  ): Promise<Result<void>>;
}
```

## 18.6 Achievement Repository

```ts
interface AchievementRepository {
  getAll(): Promise<Result<Achievement[]>>;

  unlock(
    achievementId: string
  ): Promise<Result<Achievement>>;

  isUnlocked(
    achievementId: string
  ): Promise<Result<boolean>>;
}
```

## 18.7 Database Initialization API

```ts
interface DatabaseService {
  initialize(): Promise<Result<void>>;

  migrate(
    oldVersion: number,
    newVersion: number
  ): Promise<Result<void>>;

  clearLearningData(): Promise<Result<void>>;

  close(): void;
}
```

### Database Consistency Note

Application preferences are stored in localStorage, as established in the storage strategy.

The DBD's `app_settings` IndexedDB object store is therefore removed from the final MVP schema to avoid maintaining two competing sources of truth.

The MVP IndexedDB database contains six object stores:

1. learner_profile
2. mission_progress
3. challenge_attempts
4. achievements
5. active_sessions
6. saved_experiments

---

# 19. Application State APIs

Zustand manages the shared application state.

## 19.1 Mission Store

```ts
interface MissionStore {
  currentMission: string | null;

  setCurrentMission(
    missionId: string
  ): void;

  resetMission(): void;
}
```

## 19.2 Learning Store

```ts
interface LearningStore {
  learningLevel: LearningLevel;

  setLearningLevel(
    level: LearningLevel
  ): void;
}
```

## 19.3 Visualization Store

```ts
interface VisualizationStore {
  selectedTokenIndex: number | null;

  selectedHeadIndex: number;

  setSelectedToken(index: number | null): void;

  setSelectedHead(index: number): void;
}
```

## 19.4 Animation Store

```ts
interface AnimationStore {
  status: AnimationStatus;

  currentStep: number;

  speed: number;

  play(): void;

  pause(): void;

  restart(): void;

  nextStep(): void;

  previousStep(): void;
}
```

Application state must not become the authoritative storage location for model parameters or computation outputs.

---

# 20. Error Codes

All modules use a shared error vocabulary.

| Error Code | Description |
|---|---|
| INVALID_INPUT | Invalid request data |
| INVALID_CONFIG | Invalid model configuration |
| TOKEN_NOT_FOUND | Unknown vocabulary token |
| INVALID_TOKEN_ID | Token ID does not exist |
| SEQUENCE_TOO_LONG | Context limit exceeded |
| MATRIX_DIMENSION_MISMATCH | Invalid matrix dimensions |
| INVALID_ATTENTION_MASK | Invalid causal mask |
| NUMERICAL_ERROR | NaN or infinite result |
| MODEL_NOT_INITIALIZED | Model unavailable |
| OPERATION_NOT_FOUND | Trace operation not found |
| SESSION_NOT_FOUND | Session unavailable |
| CHALLENGE_NOT_FOUND | Challenge unavailable |
| MISSION_LOCKED | Mission cannot be started |
| STORAGE_UNAVAILABLE | Persistent storage unavailable |
| STORAGE_QUOTA_EXCEEDED | Browser storage limit exceeded |
| WORKER_ERROR | Worker execution failure |
| STALE_RESPONSE | Response belongs to an outdated session |
| UNSUPPORTED_OPERATION | Operation is not implemented |

Errors must contain clear messages and appropriate recovery guidance.

---

# 21. API Security and Validation

Although the MVP has no external API server, internal APIs still require validation.

Requirements:

- Validate all user inputs.
- Validate token IDs.
- Validate matrix dimensions.
- Validate experiment configurations.
- Limit sequence lengths.
- Limit generation length.
- Reject non-finite numerical values.
- Validate saved database records.
- Do not execute arbitrary experiment code.
- Do not trust persisted data without validation.
- Keep user input local.

The computation engine must reject invalid operations before executing expensive numerical work.

---

# 22. Future External API Design

External APIs are not part of the MVP.

However, the application should be prepared for future extensions.

## 22.1 Future Authentication API

Possible endpoints:

POST /api/v1/auth/register

POST /api/v1/auth/login

POST /api/v1/auth/logout

## 22.2 Future Learning Progress API

GET /api/v1/progress

GET /api/v1/missions/{missionId}/progress

PUT /api/v1/missions/{missionId}/progress

## 22.3 Future Experiment API

POST /api/v1/experiments

GET /api/v1/experiments

GET /api/v1/experiments/{experimentId}

DELETE /api/v1/experiments/{experimentId}

## 22.4 Future Model Integration API

The application may introduce an adapter interface for pretrained models.

```ts
interface ModelAdapter {
  initialize(): Promise<Result<ModelMetadata>>;

  tokenize(text: string): Promise<Result<TokenizerOutput>>;

  forward(
    tokenIds: number[]
  ): Promise<Result<ForwardPassOutput>>;

  generate(
    options: GenerationOptions
  ): Promise<Result<GenerationOutput>>;

  inspect(
    operationId: string
  ): Promise<Result<OperationInspection>>;
}
```

Different model implementations can provide different capabilities.

For example, some pretrained models may expose attention weights, while others may not expose all intermediate computations.

The interface must explicitly communicate unsupported inspection capabilities rather than fabricating values.

---

# 23. API Testing Strategy

## 23.1 Unit Tests

Test each API independently.

Examples:

- Tokenizer API.
- Embedding API.
- Position API.
- QKV API.
- Attention score API.
- Causal mask API.
- Softmax API.
- Transformer block API.
- Generation API.

## 23.2 Contract Tests

Verify:

- Request types.
- Response types.
- Required fields.
- Error structures.
- Identifier consistency.
- Tensor dimensions.

## 23.3 Integration Tests

Test the complete communication flow:

React UI → Worker → Computation Engine → Trace → Visualization Adapter → UI.

## 23.4 Repository Tests

Test:

- Create.
- Read.
- Update.
- Delete.
- Transaction rollback.
- Duplicate prevention.
- Database migration.
- Invalid records.

## 23.5 Numerical API Tests

Compare API outputs against independently calculated reference values.

Particular attention must be given to:

- Q, K, V projections.
- Attention scores.
- Masking.
- Softmax.
- Weighted Value aggregation.
- Transformer block outputs.
- Vocabulary probabilities.

---

# 24. API Acceptance Criteria

The API implementation is ready when:

1. Every module has a documented interface.
2. Requests and responses are strongly typed.
3. Worker messages follow a consistent contract.
4. All Transformer calculations can be executed independently.
5. Computation traces are available for inspection.
6. Visualization consumes actual computation outputs.
7. Learning APIs are independent of model calculations.
8. Repository APIs manage all persistent data.
9. Errors follow a common structure.
10. Invalid operations are rejected safely.
11. Asynchronous responses are associated with the correct session.
12. All API contracts pass automated tests.
13. The system does not require external HTTP endpoints for the MVP.

---

# 25. Final API Architecture Summary

Inside the Transformer uses modular, client-side APIs rather than a traditional REST backend.

The Transformer computation engine exposes the numerical operations.

The Web Worker provides asynchronous execution.

The computation trace provides the bridge between numerical results and visualization.

The learning APIs manage lessons, challenges and progression.

The repository APIs manage persistent learner data.

The architecture remains extensible for future cloud services and pretrained model integrations.

**Core API principle: Every module communicates through an explicit contract, and every displayed technical result originates from the actual computation engine.**