# SYSTEM DESIGN DOCUMENT (SDD)

# Inside the Transformer

**Version:** 1.0  
**Status:** Proposed Architecture  
**Based on:** Approved Product Requirements Document  
**Architecture:** GPT-style Decoder-only Transformer  
**System Type:** Interactive Client-side Educational Platform

---

# 1. Introduction

## 1.1 Purpose

This document defines the technical architecture and internal design of Inside the Transformer.

It explains how the application will implement an interactive learning environment backed by a real miniature Transformer computation engine.

The document covers:

- High-level system architecture.
- Application architecture.
- Computation engine.
- Visualization engine.
- Learning engine.
- State management.
- Data flow.
- Internal interfaces.
- Numerical computation.
- Persistence.
- Error handling.
- Performance.
- Security.
- Testing strategy.
- Deployment architecture.

## 1.2 System Objective

Build an interactive educational platform where every visualized Transformer operation corresponds to an actual mathematical computation.

The system must allow learners to:

1. Enter a sentence.
2. Tokenize the sentence.
3. Inspect token embeddings.
4. Explore positional information.
5. Execute self-attention.
6. Understand causal masking.
7. Explore multi-head attention.
8. Inspect Transformer blocks.
9. Understand next-token prediction.
10. Simulate autoregressive generation.

## 1.3 Architectural Principle

**Computation is the source of truth. Visualization is a representation of computation.**

The visualization engine must never independently invent numerical results.

---

# 2. Architecture Decisions

The following decisions are established for the MVP.

| Area | Decision |
|---|---|
| Model architecture | Decoder-only Transformer |
| Positional encoding | Learned absolute positional embeddings |
| Normalization | Pre-LayerNorm |
| Attention | Causal multi-head self-attention |
| Number of blocks | 2 |
| Embedding dimension | 8 |
| Attention heads | 2 |
| Head dimension | 4 |
| FFN dimension | 32 |
| Context length | 16 tokens |
| Activation | GELU |
| Parameter initialization | Deterministic seeded initialization |
| Computation | Custom TypeScript implementation |
| Execution environment | Web Worker |
| Visualization | Three.js + SVG |
| Storage | IndexedDB / local storage |

These are initial educational model defaults, not requirements for every future model configuration.

## 2.1 Important Architectural Constraints

1. No production-scale LLM is required.
2. The educational model must perform real forward-pass calculations.
3. The model must not be represented as trained unless actual training has occurred.
4. Every intermediate calculation must be inspectable.
5. Visualization must consume actual engine outputs.
6. Changing a learning explanation must not modify model parameters.
7. Experimental parameter changes must not silently overwrite the baseline model.
8. The architecture must be extensible to future pretrained model integrations.

---

# 3. High-Level System Architecture

The application is divided into five primary subsystems.

1. Presentation and Experience Layer.
2. Learning and Game Layer.
3. Transformer Computation Layer.
4. Visualization Layer.
5. Persistence Layer.

## 3.1 System Architecture Diagram

```mermaid
flowchart TB
    USER[User]

    subgraph APP[Presentation Layer]
        UI[Next.js Application]
        NAV[Navigation and Mission Hub]
        LAB[Interactive Laboratory UI]
        INSPECTOR[Technical Inspector]
    end

    subgraph LEARN[Learning Engine]
        LESSON[Lesson Engine]
        CHALLENGE[Challenge Engine]
        PROGRESS[Progress and Achievement Engine]
    end

    subgraph CORE[Transformer Computation Layer]
        COORD[Computation Coordinator]
        TOKENIZER[Tokenizer]
        EMBED[Embedding Engine]
        ATTENTION[Attention Engine]
        BLOCK[Transformer Block Engine]
        PREDICT[Prediction Engine]
    end

    subgraph WORKER[Execution Layer]
        WW[Web Worker]
        ENGINE[Transformer Runtime]
        TRACE[Computation Trace]
    end

    subgraph VIS[Visualization Layer]
        WORLD[3D Laboratory]
        DIAGRAM[2D Architecture Diagrams]
        HEATMAP[Attention Heatmaps]
        MATRIX[Matrix Visualizer]
        ANIMATION[Animation Controller]
    end

    subgraph STORAGE[Persistence Layer]
        LOCAL[Local Storage]
        DB[IndexedDB]
    end

    USER --> UI
    UI --> NAV
    UI --> LAB
    LAB --> INSPECTOR

    UI --> LEARN
    LEARN --> CORE

    CORE --> COORD
    COORD --> WW
    WW --> ENGINE

    ENGINE --> TOKENIZER
    ENGINE --> EMBED
    ENGINE --> ATTENTION
    ENGINE --> BLOCK
    ENGINE --> PREDICT

    ENGINE --> TRACE
    TRACE --> VIS

    VIS --> WORLD
    VIS --> DIAGRAM
    VIS --> HEATMAP
    VIS --> MATRIX
    VIS --> ANIMATION

    LEARN --> STORAGE
    STORAGE --> LOCAL
    STORAGE --> DB
```

## 3.2 Architecture Explanation

### Presentation Layer

Responsible for the complete user-facing experience.

It manages:

- Navigation.
- Mission selection.
- Laboratory interface.
- User interactions.
- Technical inspector.
- Learning depth selection.

### Learning Layer

Responsible for educational progression.

It manages:

- Lesson definitions.
- Learning stages.
- Challenge evaluation.
- Hints.
- XP.
- Achievement tracking.
- Completion states.

### Computation Layer

Responsible for actual Transformer operations.

It manages:

- Tokenization.
- Embedding lookup.
- Positional information.
- Attention.
- Causal masking.
- Multi-head computation.
- Transformer blocks.
- Prediction.
- Generation.

### Visualization Layer

Responsible for representing computation outputs.

It manages:

- 3D laboratory environment.
- Token animations.
- Attention connections.
- Attention heatmaps.
- Matrix visualizations.
- Numerical displays.
- Playback controls.

### Persistence Layer

Responsible for storing:

- Learning progress.
- Completed missions.
- User preferences.
- Achievement states.
- Saved experiments.

---

# 4. Frontend Architecture

## 4.1 Technology Stack

| Technology | Responsibility |
|---|---|
| Next.js | Application framework |
| React | UI components |
| TypeScript | Type safety |
| Three.js | 3D environment |
| Framer Motion | UI animations |
| SVG | 2D interactive diagrams |
| KaTeX | Mathematical equations |
| Zustand | Shared application state |
| IndexedDB | Persistent learning data |
| Web Workers | Background computation |

## 4.2 Frontend Modules

### Application Shell

Responsible for:

- Global navigation.
- Routing.
- Application layout.
- Theme.
- Responsive behavior.

### Mission Hub

Responsible for:

- Displaying all learning levels.
- Mission availability.
- Completion status.
- Progress.
- Navigation between rooms.

### Laboratory Interface

Responsible for:

- Displaying the current learning environment.
- Managing animation controls.
- Displaying technical panels.
- Handling user interactions.

### Technical Inspector

Responsible for displaying:

- Input tensors.
- Output tensors.
- Matrix dimensions.
- Intermediate values.
- Mathematical formulas.
- Parameter information.

### Learning Controls

Responsible for:

- Explorer mode.
- Investigator mode.
- Architect mode.
- Hints.
- Challenges.
- Lesson progression.

---

# 5. Computation Engine Architecture

This is the most important subsystem.

The computation engine is independent of React and Three.js.

It must work without the visual interface.

## 5.1 Design Principles

- Pure computational functions wherever practical.
- Deterministic initialization.
- Explicit input and output types.
- No UI dependencies.
- No animation dependencies.
- Reusable mathematical operations.
- Independently testable modules.

## 5.2 Computation Engine Modules

### A. Tokenizer Module

Responsibilities:

- Accept input text.
- Normalize supported input according to tokenizer rules.
- Split text into tokens.
- Map tokens to vocabulary IDs.
- Return token metadata.

Input:

```ts
interface TokenizerInput {
  text: string;
}
```

Output:

```ts
interface TokenizerOutput {
  tokens: string[];
  tokenIds: number[];
  tokenCount: number;
}
```

The MVP uses a deterministic educational BPE-style tokenizer with a documented vocabulary.

Unknown tokens must be handled explicitly.

### B. Embedding Module

Responsibilities:

- Maintain token embedding matrix.
- Maintain positional embedding matrix.
- Retrieve embedding vectors.
- Combine token and positional embeddings.

Model parameters:

```ts
interface EmbeddingParameters {
  tokenEmbeddings: Matrix;
  positionEmbeddings: Matrix;
}
```

Operation:

```text
Token IDs
    |
    v
Token Embedding Lookup
    |
    v
Position Embedding Lookup
    |
    v
Element-wise Addition
    |
    v
Input Representation
```

Mathematical operation:

X = E_token + E_position

Output shape:

[S, D]

Where:

- S = sequence length.
- D = embedding dimension.

### C. Normalization Module

Responsibilities:

- Calculate mean.
- Calculate variance.
- Apply normalization epsilon.
- Apply learned scale and bias.

LayerNorm:

LN(x) = gamma * ((x - mean) / sqrt(variance + epsilon)) + beta

Normalization is applied independently to each token representation over its feature dimension.

### D. Attention Module

Responsibilities:

- Calculate Q.
- Calculate K.
- Calculate V.
- Calculate attention scores.
- Apply scaling.
- Apply causal mask.
- Apply softmax.
- Calculate weighted Value outputs.

Projection:

Q = XW_Q + b_Q

K = XW_K + b_K

V = XW_V + b_V

Attention scores:

Scores = QK^T / sqrt(d_head)

Attention weights:

A = softmax(Scores + Mask)

Attention output:

O = AV

The module must support multiple heads and return inspectable intermediate values.

### E. Causal Mask Module

Responsibilities:

- Generate causal attention masks.
- Prevent access to future token positions.
- Validate mask dimensions.

For each query position i:

- Keys at positions j <= i are permitted.
- Keys at positions j > i are blocked.

Masked positions receive negative infinity before softmax.

The resulting attention probability at blocked positions must be zero.

### F. Multi-Head Attention Module

Responsibilities:

- Calculate projections.
- Split projected representations into heads.
- Execute independent attention operations.
- Concatenate head outputs.
- Apply output projection.

For the MVP:

- Model dimension = 8.
- Head count = 2.
- Head dimension = 4.

The output shape must remain:

[S, 8]

### G. Feed-Forward Module

Responsibilities:

- Expand representation dimensions.
- Apply GELU.
- Project back to model dimension.

For the MVP:

Input dimension = 8.

Hidden dimension = 32.

Output dimension = 8.

Operation:

FFN(x) = W2(GELU(W1x + b1)) + b2

### H. Transformer Block Module

Responsibilities:

- Apply normalization.
- Execute attention.
- Add residual connections.
- Apply feed-forward network.
- Add residual connections.
- Return intermediate representations.

The MVP uses Pre-LayerNorm.

Operation sequence:

```text
Input
  |
  v
LayerNorm 1
  |
  v
Masked Multi-Head Attention
  |
  v
Residual Addition
  |
  v
LayerNorm 2
  |
  v
Feed-Forward Network
  |
  v
Residual Addition
  |
  v
Output
```

Mathematical definition:

X1 = X + Attention(LN1(X))

X2 = X1 + FFN(LN2(X1))

### I. Prediction Module

Responsibilities:

- Apply final normalization.
- Select final sequence position.
- Project hidden representation into vocabulary logits.
- Apply softmax.
- Return candidate tokens and probabilities.

For row-vector convention:

Logits = h_last * W_vocab + b_vocab

Probabilities = softmax(Logits)

### J. Generation Module

Responsibilities:

- Accept initial token sequence.
- Execute forward pass.
- Generate next token.
- Append token to sequence.
- Repeat until termination.

Supported strategies:

- Greedy decoding.
- Temperature-based sampling.

MVP generation recalculates the complete forward pass at every step.

KV caching is a future extension.

---

# 6. Transformer Model Configuration

## 6.1 Default Model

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

Default configuration:

```ts
const defaultConfig: TransformerConfig = {
  vocabSize: 128,
  embeddingDimension: 8,
  numberOfHeads: 2,
  numberOfLayers: 2,
  feedForwardDimension: 32,
  maximumSequenceLength: 16,
  normalizationEpsilon: 1e-5,
  seed: 42
};
```

The vocabulary size represents the configured educational vocabulary, not a complete production LLM vocabulary.

## 6.2 Parameter Initialization

All trainable parameter tensors must be initialized deterministically.

The model initialization must:

- Use a seeded random generator.
- Use documented initialization rules.
- Initialize biases consistently.
- Initialize normalization scales and biases appropriately.
- Validate all tensor shapes.

The model does not undergo training in the MVP.

## 6.3 Parameter Management

The system maintains two parameter states:

**Baseline Parameters**

The original initialized model parameters.

**Experimental Parameters**

A temporary copy used for interactive experiments.

Changes in experimental parameters must never silently modify the baseline.

The user can reset an experiment to baseline.

---

# 7. Tensor and Matrix Design

The engine uses a consistent row-major tensor convention.

## 7.1 Core Tensor Shapes

Let:

- B = batch size.
- S = sequence length.
- D = model dimension.
- H = number of heads.
- Dh = head dimension.
- F = feed-forward dimension.
- V = vocabulary size.

For the initial single-sequence experience:

B = 1.

| Operation | Tensor Shape |
|---|---|
| Token IDs | [S] |
| Token embeddings | [S, D] |
| Position embeddings | [S, D] |
| Input representation | [S, D] |
| Q projection | [S, D] |
| K projection | [S, D] |
| V projection | [S, D] |
| Reshaped Q/K/V | [H, S, Dh] |
| Attention scores | [H, S, S] |
| Attention weights | [H, S, S] |
| Head outputs | [H, S, Dh] |
| Concatenated heads | [S, D] |
| Attention output | [S, D] |
| FFN hidden state | [S, F] |
| FFN output | [S, D] |
| Final hidden state | [S, D] |
| Final-position hidden state | [D] |
| Logits | [V] |
| Probabilities | [V] |

The computation engine must validate these dimensions at runtime in development and testing environments.

---

# 8. Computation Trace Architecture

The computation trace is the bridge between the Transformer engine and the visualization engine.

It is essential to the product.

## 8.1 Purpose

Every significant computation must produce an inspectable trace.

The trace records:

- Operation identifier.
- Operation type.
- Input references.
- Output references.
- Tensor dimensions.
- Relevant intermediate values.
- Numerical metadata.
- Execution order.

## 8.2 Trace Structure

```ts
interface ComputationTrace {
  sessionId: string;
  operationId: string;
  operationType: string;
  sequence: number;

  inputShapes: number[][];
  outputShapes: number[][];

  inputReferences: string[];
  outputReference: string;

  durationMs: number;
}
```

Numerical tensor data is stored separately from the lightweight trace metadata.

## 8.3 Trace Examples

Tokenization:

```text
Operation: TOKENIZE

Input:
"The pizza is delicious."

Output:
["The", " pizza", " is", " delicious."]
```

Attention:

```text
Operation: SELF_ATTENTION

Input:
Q, K, V

Output:
Attention Weights
Attention Output

Shapes:
Scores: [2, 4, 4]
Output: [4, 8]
```

## 8.4 Important Rule

The trace must contain the actual results produced by the computation engine.

The visualization layer must consume the trace rather than calculate a second version of the operation.

---

# 9. Visualization Engine Architecture

The visualization engine transforms computation outputs into an understandable visual experience.

It is separated from the numerical engine.

## 9.1 Visualization Components

### 3D Laboratory World

Responsibilities:

- Render the immersive environment.
- Render mission locations.
- Support navigation.
- Display interactive objects.
- Provide transitions between rooms.

Technology: Three.js.

### Token Visualization

Responsibilities:

- Render token blocks.
- Animate token movement.
- Display token IDs.
- Show relationships between tokens.

### Embedding Visualization

Responsibilities:

- Render vector representations.
- Display vector values.
- Support projection into 2D or 3D.
- Highlight selected vectors.

### Attention Visualization

Responsibilities:

- Display token connections.
- Represent attention weights through visual intensity.
- Support token selection.
- Highlight attention relationships.

### Matrix Visualization

Responsibilities:

- Render numerical matrices.
- Display row and column labels.
- Highlight selected cells.
- Show dimensions.

### Architecture Visualization

Responsibilities:

- Render the complete Transformer.
- Highlight current processing stage.
- Display repeated blocks.
- Show input and output paths.

## 9.2 Visualization Data Flow

```mermaid
flowchart TD
    ENGINE[Transformer Engine]
    TRACE[Computation Trace]
    ADAPTER[Visualization Data Adapter]

    WORLD[3D Environment]
    TOKENS[Token Visualization]
    HEATMAP[Attention Heatmap]
    MATRIX[Matrix Inspector]
    ARCH[Architecture Diagram]

    ENGINE --> TRACE
    TRACE --> ADAPTER

    ADAPTER --> WORLD
    ADAPTER --> TOKENS
    ADAPTER --> HEATMAP
    ADAPTER --> MATRIX
    ADAPTER --> ARCH
```

## 9.3 Visualization Adapter

The adapter converts computation trace data into visualization-friendly structures.

It may:

- Normalize display ranges.
- Format tensor values.
- Generate connection geometry.
- Map attention weights to opacity.
- Generate matrix cell metadata.
- Prepare labels.

It must not modify the underlying numerical computation.

---

# 10. Animation Architecture

Animation is treated as a separate presentation concern.

It does not control the model's mathematical execution.

## 10.1 Animation States

```ts
type AnimationStatus =
  | "idle"
  | "playing"
  | "paused"
  | "completed"
  | "error";
```

## 10.2 Animation Controller

Responsibilities:

- Play.
- Pause.
- Resume.
- Restart.
- Step forward.
- Step backward.
- Control animation speed.

## 10.3 Animation Timeline

Each lesson contains predefined visual events.

Example:

```text
1. Sentence enters laboratory.
2. Sentence separates into tokens.
3. Token IDs appear.
4. Tokens travel to embedding lookup.
5. Embedding vectors appear.
6. Positional information is added.
```

Each event references computation results or educational presentation metadata.

## 10.4 Synchronization Rule

Animations should consume completed computation results.

The numerical engine may calculate an entire operation before the corresponding visual sequence is played.

This allows:

- Pausing without recalculating.
- Replaying animations.
- Inspecting completed operations.
- Stepping through computation traces.

---

# 11. Learning Engine Architecture

The learning engine controls the educational experience independently of the numerical computation.

## 11.1 Lesson Module

Stores:

- Lesson metadata.
- Learning objectives.
- Explanations.
- Analogies.
- Mathematical formulas.
- Animation references.
- Challenges.
- Completion criteria.

## 11.2 Learning Depth Module

Supported levels:

- Explorer.
- Investigator.
- Architect.

The lesson engine retrieves the corresponding explanation layer.

The same computation remains available across all levels.

## 11.3 Challenge Engine

Responsibilities:

- Load challenges.
- Validate answers.
- Provide hints.
- Explain incorrect answers.
- Record results.

Challenge types:

- Multiple choice.
- Drag and drop.
- Matrix inspection.
- Prediction.
- Numerical calculation.
- Debugging.

## 11.4 Progress Engine

Responsibilities:

- Track completed missions.
- Record challenge results.
- Calculate mastery.
- Award XP.
- Unlock achievements.

---

# 12. Application State Management

Zustand manages shared application state.

The computation engine maintains its own execution state inside the Web Worker.

These responsibilities must remain separate.

## 12.1 Application State

```ts
interface AppState {
  currentMission: number;
  learningLevel: string;
  selectedToken: number | null;
  selectedAttentionHead: number;
  animationStatus: string;
  currentStep: number;
}
```

## 12.2 Model Session State

```ts
interface ModelSession {
  sessionId: string;
  config: TransformerConfig;
  tokenIds: number[];
  currentSequence: number[];
  generationStep: number;
  status: string;
}
```

## 12.3 Learning State

```ts
interface LearningState {
  completedMissions: number[];
  unlockedMissions: number[];
  totalXP: number;
  achievements: string[];
  masteryByMission: Record<string, number>;
}
```

## 12.4 State Ownership

| State | Owner |
|---|---|
| Current screen | Application |
| Current mission | Learning engine |
| Selected token | Visualization UI |
| Animation playback | Animation controller |
| Model parameters | Computation engine |
| Computation results | Computation engine |
| Computation trace | Computation engine |
| Challenge results | Learning engine |
| Progress | Progress engine |
| Persistent preferences | Storage layer |

---

# 13. Web Worker Architecture

Numerical computation must not unnecessarily block the main browser thread.

## 13.1 Why Web Workers?

The main thread handles:

- React rendering.
- User interactions.
- Animation.
- 3D rendering.
- Navigation.

The Web Worker handles:

- Matrix operations.
- Attention calculations.
- Transformer forward passes.
- Generation steps.
- Computation trace creation.

## 13.2 Worker Communication

The main thread sends commands to the worker.

The worker executes computations and returns results.

Example command types:

```ts
type WorkerRequest =
  | { type: "INITIALIZE_MODEL"; config: TransformerConfig }
  | { type: "TOKENIZE"; text: string }
  | { type: "FORWARD_PASS"; tokenIds: number[] }
  | { type: "GENERATE"; options: GenerationOptions }
  | { type: "INSPECT_OPERATION"; operationId: string }
  | { type: "RESET_EXPERIMENT" };
```

Responses must include:

- Request ID.
- Session ID.
- Result status.
- Result payload or error.
- Trace reference where applicable.

## 13.3 Worker Lifecycle

```mermaid
sequenceDiagram
    participant UI as React UI
    participant Worker as Web Worker
    participant Engine as Transformer Engine
    participant Visual as Visualization

    UI->>Worker: Initialize model
    Worker->>Engine: Create model
    Engine-->>Worker: Model ready
    Worker-->>UI: Initialization result

    UI->>Worker: Run forward pass
    Worker->>Engine: Execute computation
    Engine-->>Worker: Outputs and traces
    Worker-->>UI: Computation result

    UI->>Visual: Render trace
    Visual-->>UI: Animation completed
```

## 13.4 Worker Failure Handling

- Return structured errors.
- Reject stale session responses.
- Allow the UI to retry supported operations.
- Preserve the last valid model snapshot.
- Do not silently replace failed calculations with fabricated values.

---

# 14. Internal Data Flow

## 14.1 Complete Sentence Processing Flow

```mermaid
flowchart TD
    INPUT[User Sentence]
    TOKENIZER[Tokenizer]
    IDS[Token IDs]
    EMBED[Token Embeddings]
    POS[Position Embeddings]
    ADD[Embedding Addition]

    BLOCK1[Transformer Block 1]
    BLOCK2[Transformer Block 2]

    FINAL[Final LayerNorm]
    LAST[Last Position Hidden State]
    LOGITS[Vocabulary Projection]
    SOFTMAX[Softmax]
    NEXT[Next Token]

    INPUT --> TOKENIZER
    TOKENIZER --> IDS
    IDS --> EMBED
    EMBED --> ADD
    POS --> ADD
    ADD --> BLOCK1
    BLOCK1 --> BLOCK2
    BLOCK2 --> FINAL
    FINAL --> LAST
    LAST --> LOGITS
    LOGITS --> SOFTMAX
    SOFTMAX --> NEXT
```

## 14.2 Detailed Transformer Block Flow

```mermaid
flowchart TD
    X[Input X]
    LN1[LayerNorm 1]
    QKV[Q K V Projections]
    MASK[Scaled Causal Attention]
    PROJ[Output Projection]
    RES1[Residual Addition]
    LN2[LayerNorm 2]
    FFN[Feed Forward Network]
    RES2[Residual Addition]
    OUT[Block Output]

    X --> LN1
    LN1 --> QKV
    QKV --> MASK
    MASK --> PROJ
    X --> RES1
    PROJ --> RES1
    RES1 --> LN2
    LN2 --> FFN
    RES1 --> RES2
    FFN --> RES2
    RES2 --> OUT
```

The same Transformer block implementation is reused for both configured layers, with separate parameter sets.

---

# 15. Autoregressive Generation Architecture

Generation is a repeated forward-pass process.

## 15.1 Generation Flow

```mermaid
flowchart TD
    INPUT[Initial Token Sequence]
    FORWARD[Transformer Forward Pass]
    LOGITS[Final Position Logits]
    DECODE[Decoding Strategy]
    TOKEN[Selected Next Token]
    CHECK{EOS or Max Length?}
    APPEND[Append Token]
    END[Generation Complete]

    INPUT --> FORWARD
    FORWARD --> LOGITS
    LOGITS --> DECODE
    DECODE --> TOKEN
    TOKEN --> CHECK
    CHECK -->|No| APPEND
    APPEND --> FORWARD
    CHECK -->|Yes| END
```

## 15.2 Generation Strategies

### Greedy Decoding

Select the highest-probability token.

### Temperature Sampling

Adjust the probability distribution before sampling.

The sampling implementation must use a deterministic seed when reproducibility is requested.

## 15.3 KV Cache

Not included in the MVP execution engine.

It will be introduced later as an advanced visualization showing how previous Key and Value computations can be reused during autoregressive generation.

---

# 16. Persistence Architecture

The MVP is designed to work without a backend.

## 16.1 Storage Responsibilities

Local storage:

- User preferences.
- Selected learning level.
- Theme.
- Lightweight settings.

IndexedDB:

- Mission progress.
- Challenge history.
- Achievement records.
- Saved experiments.
- Optional computation snapshots.

## 16.2 Persistence Rules

- Do not persist large intermediate tensors unnecessarily.
- Persist configuration and parameter seeds.
- Store experiment parameters only when the user saves an experiment.
- Support progress reset.
- Handle storage failures gracefully.

## 16.3 Example Learning Record

```ts
interface MissionProgress {
  missionId: string;
  status: "locked" | "available" | "in_progress" | "completed";
  mastery: number;
  xpEarned: number;
  completedAt?: string;
}
```

---

# 17. Error Handling Architecture

Errors are categorized by subsystem.

| Category | Example | Handling |
|---|---|---|
| Input | Empty sentence | Input validation |
| Tokenization | Unknown token | Explicit unknown-token result |
| Computation | Matrix dimension mismatch | Reject operation |
| Numerical | NaN or infinity | Abort and report |
| Attention | Invalid mask | Reject mask configuration |
| Worker | Worker crash | Restore last valid state where possible |
| Visualization | WebGL unavailable | 2D fallback |
| Storage | IndexedDB unavailable | Session-only mode |
| Animation | Missing visual event | Stop animation and report |

## 17.1 Error Contract

All internal errors should use a consistent structure.

```ts
interface EngineError {
  code: string;
  subsystem: string;
  message: string;
  operationId?: string;
  recoverable: boolean;
}
```

Technical details can be exposed in Architect mode.

Beginner-facing messages should explain what happened in simple language.

---

# 18. Security and Privacy

The MVP does not require a user account or server-side processing.

## Requirements

- User sentences are processed locally.
- Do not transmit input text to external services.
- No external AI API is required.
- No secrets or API keys are embedded in the client.
- Validate user inputs.
- Restrict computation dimensions and sequence lengths.
- Avoid untrusted dynamic code execution.
- Store only the information needed for learning progress.
- Provide a clear option to reset local progress.

Future analytics or external model integration must require an explicit privacy design review.

---

# 19. Performance Architecture

## 19.1 Rendering

Three.js should render the laboratory environment.

SVG should handle:

- Attention maps.
- Matrix diagrams.
- Small architecture visualizations.

Do not use 3D for every technical explanation.

## 19.2 Computation

- Execute numerical work in Web Workers.
- Avoid unnecessary matrix copying.
- Reuse immutable computation results.
- Cache appropriate intermediate results.
- Avoid rerunning computations just to replay animations.

## 19.3 Optimization

- Lazy-load 3D environments.
- Load mission assets only when needed.
- Use instancing for repeated 3D objects.
- Limit visual complexity on mobile.
- Provide a simplified mode for devices without suitable WebGL support.

---

# 20. Suggested Source Code Organization

The following is a proposed logical structure, not an implementation.

```text
src/
|
|-- app/
|   |-- page
|   |-- missions/
|   |-- architecture/
|   |-- progress/
|
|-- components/
|   |-- layout/
|   |-- navigation/
|   |-- laboratory/
|   |-- inspector/
|   |-- controls/
|
|-- modules/
|   |
|   |-- transformer/
|   |   |-- tokenizer/
|   |   |-- embeddings/
|   |   |-- normalization/
|   |   |-- attention/
|   |   |-- masking/
|   |   |-- feed-forward/
|   |   |-- blocks/
|   |   |-- prediction/
|   |   |-- generation/
|   |   |-- parameters/
|   |   |-- trace/
|   |
|   |-- visualization/
|   |   |-- world/
|   |   |-- tokens/
|   |   |-- embeddings/
|   |   |-- attention/
|   |   |-- matrices/
|   |   |-- architecture/
|   |   |-- animation/
|   |
|   |-- learning/
|   |   |-- lessons/
|   |   |-- challenges/
|   |   |-- progression/
|   |   |-- achievements/
|   |
|   |-- worker/
|   |-- storage/
|   |-- state/
|   |-- shared/
|
|-- tests/
    |-- unit/
    |-- integration/
    |-- numerical/
    |-- visualization/
    |-- e2e/
```

---

# 21. Testing Architecture

## 21.1 Computation Unit Tests

Each mathematical operation must be independently tested.

Examples:

- Matrix multiplication.
- Vector addition.
- Layer normalization.
- GELU.
- Softmax.
- Causal masking.
- Attention.
- Residual addition.
- Logit projection.

## 21.2 Numerical Reference Tests

For small, manually constructed inputs, calculate expected results independently.

Verify:

- Q, K, V projections.
- Attention scores.
- Softmax probabilities.
- Weighted Value aggregation.
- Final block output.

Use tolerances appropriate to floating-point arithmetic.

## 21.3 Integration Tests

Verify the complete flow:

Text → Tokens → Embeddings → Transformer Blocks → Logits → Probabilities.

## 21.4 Visualization Tests

Verify that:

- Attention heatmaps match actual attention weights.
- Token positions match input indices.
- Matrix values match computation traces.
- Masked positions display zero attention probability.
- Animation replay does not trigger duplicate computations.

## 21.5 End-to-End Tests

Test:

1. Enter a sentence.
2. Start the first mission.
3. Complete tokenization.
4. Inspect embeddings.
5. Complete attention calculations.
6. Navigate through all Transformer components.
7. Generate the next token.
8. Complete the mission.
9. Refresh the page.
10. Verify progress persistence.

---

# 22. Deployment Architecture

## MVP Deployment

The application can be deployed as a client-focused web application.

Recommended deployment:

- Next.js hosting platform.
- Static assets delivered through a CDN.
- Browser-side Transformer computation.
- Browser-side persistence.
- No required application database.
- No required model inference server.

## Deployment Considerations

- Optimize 3D assets.
- Split application bundles.
- Lazy-load mission environments.
- Test Web Worker loading in production.
- Configure appropriate content security policies.
- Test browser compatibility.
- Provide a fallback when WebGL is unavailable.

---

# 23. Future Architecture Extensions

The architecture should support the following without requiring a complete redesign.

## Extension 1 — Pretrained LLM Integration

Add a model adapter that connects external pretrained model implementations to the existing visualization interface.

Responsibilities:

- Model loading.
- Tokenizer integration.
- Parameter metadata.
- Intermediate state extraction.
- Inference execution.

## Extension 2 — KV Cache

Introduce caching for autoregressive inference.

Expose:

- Cached Keys.
- Cached Values.
- Cache growth.
- Reused previous computations.

## Extension 3 — Additional Positional Methods

Support:

- RoPE.
- Alternative positional encodings.

## Extension 4 — Architecture Comparisons

Add:

- Encoder-only Transformer.
- Encoder-decoder Transformer.
- BERT.
- T5.
- Other GPT-style configurations.

## Extension 5 — Remote Learning Accounts

If accounts become necessary, introduce:

- Authentication.
- Cloud progress synchronization.
- User profiles.
- Shared experiments.
- Learning analytics.

These features are not part of the MVP.

---

# 24. Key Architectural Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Visualizations show incorrect values | High | Computation trace as source of truth |
| Main thread becomes blocked | High | Web Worker execution |
| 3D environment becomes too heavy | Medium | 2D fallback and lazy loading |
| Numerical implementation errors | High | Independent reference tests |
| Educational tokenizer limitations | Medium | Document vocabulary and unknown-token behavior |
| Too many responsibilities in UI | High | Separate computation and visualization modules |
| State synchronization issues | Medium | Explicit session and operation IDs |
| Future pretrained integration becomes difficult | Medium | Model adapter interface |
| Model output appears misleading | High | Clearly label untrained educational model |

---

# 25. Definition of Technical Completion

The system architecture is correctly implemented when:

1. The computation engine operates independently of the UI.
2. The Transformer executes a complete forward pass.
3. The model uses deterministic parameters.
4. All important intermediate tensors are inspectable.
5. The computation trace is the visualization source of truth.
6. The Web Worker executes computational tasks.
7. The visualization engine can replay computation results.
8. The learning engine is independent of the model engine.
9. Progress is persisted locally.
10. The complete architecture is testable without depending on 3D rendering.
11. The application gracefully handles unsupported rendering capabilities.
12. All mathematical operations pass reference tests.

---

# 26. Final Architecture Summary

Inside the Transformer is a client-side educational platform built around a transparent miniature GPT-style Decoder-only Transformer.

The application separates educational content, numerical computation, visualization, animation, and persistence into independent subsystems.

The Transformer engine is the source of numerical truth.

The computation trace connects that engine to the visual experience.

The learning engine turns the technical process into progressive missions and challenges.

The 3D laboratory makes the architecture approachable, while 2D technical panels preserve precision.

The architecture is intentionally modular so that future versions can introduce pretrained models, KV caching, alternative positional methods, and additional Transformer architectures.

**Core architectural rule: Never let the visual representation become more authoritative than the actual computation.**