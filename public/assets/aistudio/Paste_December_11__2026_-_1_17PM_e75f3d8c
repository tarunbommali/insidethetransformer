# TRANSFORMER COMPUTATION SPECIFICATION (TCS)

# Inside the Transformer

**Version:** 1.0  
**Status:** Proposed — Technical Baseline  
**Architecture:** GPT-style Decoder-only Transformer  
**Computation:** Transparent Miniature Transformer  
**Numerical Precision:** Float32 storage with JavaScript Number accumulation  
**Execution:** TypeScript + Web Worker  
**Dependencies:** PRD v1.0, SDD v1.0, DBD v1.0, API-D v1.0

---

# 1. Purpose

## 1.1 Overview

This document defines the exact mathematical and computational behavior of the miniature Transformer used by Inside the Transformer.

It establishes:

- Model configuration.
- Vocabulary and tokenization behavior.
- Parameter initialization.
- Tensor conventions.
- Embedding calculations.
- Positional embeddings.
- Layer normalization.
- Query, Key and Value projections.
- Scaled dot-product attention.
- Causal masking.
- Multi-head attention.
- Residual connections.
- Feed-forward networks.
- Transformer block execution.
- Final normalization.
- Logit calculation.
- Softmax and sampling.
- Autoregressive generation.
- Computation trace requirements.
- Numerical reference tests.

## 1.2 Primary Objective

Every mathematical operation must be implemented correctly and produce inspectable numerical outputs.

The visualization engine must consume these outputs without independently recalculating them.

## 1.3 Computational Principle

**The computation engine is the single source of truth.**

For example, when a learner selects an attention connection:

1. The computation engine calculates the attention score.
2. The engine applies scaling and masking.
3. Softmax produces the attention probability.
4. The computation trace records the result.
5. The visualization adapter receives the result.
6. The animation displays the corresponding connection intensity.
7. The technical inspector displays the actual numerical value.

No separate calculation is allowed inside the animation.

---

# 2. Model Architecture

## 2.1 Architecture Selection

The MVP implements a GPT-style Decoder-only Transformer.

It uses:

- Token embeddings.
- Learned absolute positional embeddings.
- Two Transformer blocks.
- Causal multi-head self-attention.
- Pre-LayerNorm.
- Residual connections.
- Feed-forward neural networks.
- GELU activation.
- Final LayerNorm.
- Vocabulary projection.
- Softmax probability calculation.

## 2.2 Architecture Diagram

```mermaid
flowchart TD
    A[Input Sentence]
    B[Educational Tokenizer]
    C[Token IDs]
    D[Token Embeddings]
    E[Position Embeddings]
    F[Embedding Addition]

    subgraph T1[Transformer Block 1]
        G[LayerNorm]
        H[Masked Multi-Head Attention]
        I[Residual Addition]
        J[LayerNorm]
        K[Feed-Forward Network]
        L[Residual Addition]
    end

    subgraph T2[Transformer Block 2]
        M[LayerNorm]
        N[Masked Multi-Head Attention]
        O[Residual Addition]
        P[LayerNorm]
        Q[Feed-Forward Network]
        R[Residual Addition]
    end

    S[Final LayerNorm]
    T[Final Position Hidden State]
    U[Vocabulary Projection]
    V[Logits]
    W[Softmax]
    X[Next Token]

    A --> B --> C --> D
    E --> F
    D --> F
    F --> G --> H --> I --> J --> K --> L
    L --> M --> N --> O --> P --> Q --> R
    R --> S --> T --> U --> V --> W --> X
```

## 2.3 Model Configuration

| Parameter | Value |
|---|---:|
| Vocabulary size | 128 |
| Embedding dimension | 8 |
| Number of attention heads | 2 |
| Head dimension | 4 |
| Transformer blocks | 2 |
| FFN hidden dimension | 32 |
| Maximum context length | 16 |
| Positional embedding | Learned absolute |
| Normalization | Pre-LayerNorm |
| Activation | GELU |
| Attention | Causal self-attention |
| Dropout | Disabled |
| Parameter initialization | Seeded deterministic |
| Weight training | Not included |

## 2.4 Configuration Contract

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

Default:

```ts
const DEFAULT_CONFIG: TransformerConfig = {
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

---

# 3. Mathematical Conventions

All implementation modules must follow the same conventions.

## 3.1 Matrix Convention

The system uses row-major matrices.

A sequence of S tokens with embedding dimension D is represented as:

\[
X \in \mathbb{R}^{S \times D}
\]

Each row represents one token.

Each column represents one embedding feature.

## 3.2 Matrix Multiplication Convention

For an input matrix:

\[
X \in \mathbb{R}^{S \times D}
\]

And a projection matrix:

\[
W \in \mathbb{R}^{D \times F}
\]

The result is:

\[
Y=XW
\]

Where:

\[
Y \in \mathbb{R}^{S \times F}
\]

Bias vectors are broadcast across sequence positions.

## 3.3 Tensor Layout

The system uses:

- Float32 storage.
- Row-major layout.
- Explicit tensor shapes.
- JavaScript Number arithmetic for accumulation.
- Float32 rounding when storing operation outputs.

For a tensor:

\[
T \in \mathbb{R}^{2 \times 3}
\]

Its flattened row-major representation is:

```text
[a00, a01, a02, a10, a11, a12]
```

## 3.4 Precision Policy

- Model parameters use Float32 storage.
- Intermediate accumulations use JavaScript Number arithmetic.
- Operation outputs are written to Float32 storage.
- Softmax uses numerically stable calculations.
- Display rounding never modifies underlying numerical values.

Numerical tests use documented tolerances rather than exact equality where floating-point rounding applies.

---

# 4. Tokenizer Specification

## 4.1 Purpose

Convert natural language input into token IDs that the Transformer can process.

The MVP uses a small deterministic educational BPE tokenizer.

It is not intended to reproduce the tokenizer used by GPT-4 or other production LLMs.

## 4.2 Vocabulary Structure

The vocabulary contains 128 entries.

Reserved special tokens:

| Token | ID | Purpose |
|---|---:|---|
| PAD | 0 | Padding / reserved |
| UNK | 1 | Unknown token |
| BOS | 2 | Beginning of sequence |
| EOS | 3 | End of sequence |

The remaining entries contain supported text symbols and BPE merge results.

The vocabulary and merge rules are version-controlled static application assets.

## 4.3 Tokenization Process

Input:

"The pizza is delicious."

Processing:

1. Accept original text.
2. Preserve original whitespace and punctuation.
3. Identify supported characters.
4. Split into initial tokenizer symbols.
5. Apply BPE merge rules in rank order.
6. Map resulting pieces to vocabulary IDs.
7. Return token metadata and offsets.

## 4.4 BPE Merge Behavior

At every iteration:

1. Identify adjacent token pairs.
2. Check whether a pair has a valid merge rule.
3. Select the pair with the lowest merge rank.
4. Merge the selected pair.
5. Repeat until no valid merges remain.

The tokenizer must use deterministic tie-breaking.

## 4.5 Unknown Characters

Characters outside the supported vocabulary must be represented explicitly using UNK handling.

The tokenizer must preserve their original offsets and report that unknown-character substitution occurred.

It must never silently discard input.

## 4.6 Special Token Behavior

- BOS is reserved but is not automatically prepended to ordinary user prompts.
- EOS is available for generation termination.
- PAD is not used in the single-sequence MVP.
- UNK represents unsupported text.

## 4.7 Tokenizer Output

```ts
interface TokenizerOutput {
  originalText: string;

  tokens: {
    text: string;
    id: number;
    startOffset: number;
    endOffset: number;
    isSpecialToken: boolean;
  }[];

  tokenIds: number[];

  tokenCount: number;

  unknownTokenCount: number;

  tokenizerVersion: string;
}
```

## 4.8 Acceptance Criteria

- Identical input and tokenizer version produce identical tokenization.
- Token IDs correspond to vocabulary entries.
- Whitespace and punctuation are preserved.
- Token offsets match the original text.
- Unknown characters are explicitly identified.
- Sequence length is validated against the model context limit.

---

# 5. Parameter Initialization

## 5.1 Purpose

Initialize model parameters deterministically.

Since the MVP does not train the model, its parameters must be generated using a documented initialization strategy.

## 5.2 Random Number Generator

Use a seeded deterministic pseudo-random number generator.

Recommended implementation: Mulberry32.

The seed is supplied through model configuration.

The same seed and configuration must generate the same parameter values within the supported runtime.

## 5.3 Embedding Initialization

Token embedding matrix:

\[
E_{token} \in \mathbb{R}^{128 \times 8}
\]

Position embedding matrix:

\[
E_{position} \in \mathbb{R}^{16 \times 8}
\]

Initialize their values using a uniform distribution:

\[
U(-0.1,0.1)
\]

## 5.4 Linear Weight Initialization

For linear projection matrices, use Xavier uniform initialization.

\[
W \sim U(-a,a)
\]

Where:

\[
a=\sqrt{\frac{6}{fan_{in}+fan_{out}}}
\]

Apply this to:

- Query projection.
- Key projection.
- Value projection.
- Attention output projection.
- FFN input projection.
- FFN output projection.
- Vocabulary projection.

## 5.5 Bias Initialization

All linear projection biases are initialized to zero.

## 5.6 LayerNorm Initialization

For every LayerNorm:

\[
\gamma=1
\]

\[
\beta=0
\]

## 5.7 Parameter Initialization Order

To ensure reproducibility, initialize parameters in this order:

1. Token embeddings.
2. Position embeddings.
3. Transformer block 1.
4. Transformer block 2.
5. Final LayerNorm.
6. Vocabulary projection.

Within each block:

1. Attention WQ.
2. Attention WK.
3. Attention WV.
4. Attention output WO.
5. FFN W1.
6. FFN W2.

Initialize associated bias arrays as zeros.

## 5.8 Baseline and Experimental Parameters

Maintain two separate parameter sets.

**Baseline:**

The original deterministic model.

**Experimental:**

A temporary copy for learner-controlled experiments.

Changes to experimental parameters must not overwrite the baseline.

## 5.9 Important Constraint

The initialized parameters are not learned language-model weights.

The system must clearly label its outputs as educational model predictions.

It must not imply that the miniature model has acquired semantic understanding or produces reliable English.

---

# 6. Embedding Computation

## 6.1 Token Embedding Lookup

The embedding matrix contains a vector for each vocabulary ID.

\[
E_{token}\in\mathbb{R}^{V\times D}
\]

For token ID \(t_i\):

\[
x_i=E_{token}[t_i]
\]

For a sequence of S tokens:

\[
X_{token}\in\mathbb{R}^{S\times D}
\]

## 6.2 Positional Embedding Lookup

The positional embedding matrix contains a vector for every supported sequence position.

\[
E_{position}\in\mathbb{R}^{16\times8}
\]

For position i:

\[
p_i=E_{position}[i]
\]

## 6.3 Embedding Addition

The token and positional vectors are added element-wise.

\[
x_i^{combined}=x_i^{token}+p_i
\]

For the entire sequence:

\[
X=E_{token}[tokenIds]+E_{position}[positions]
\]

Output shape:

\[
[S,8]
\]

## 6.4 Computation Trace

Record:

- Token IDs.
- Token embedding matrix rows.
- Position indices.
- Positional vectors.
- Combined representations.
- Tensor dimensions.

## 6.5 Acceptance Criteria

- Every token ID retrieves the correct embedding.
- Position lookup uses the correct sequence index.
- Addition is element-wise.
- Output dimensions are preserved.
- Reordering tokens updates the appropriate positional representations.

---

# 7. Layer Normalization

## 7.1 Purpose

Normalize each token's feature representation.

LayerNorm operates independently across the embedding dimension for each token.

It does not normalize across the complete sequence.

## 7.2 Mathematical Definition

For token representation:

\[
x\in\mathbb{R}^{D}
\]

Calculate mean:

\[
\mu=\frac{1}{D}\sum_{i=1}^{D}x_i
\]

Calculate population variance:

\[
\sigma^2=\frac{1}{D}\sum_{i=1}^{D}(x_i-\mu)^2
\]

Normalize:

\[
\hat{x}_i=
\frac{x_i-\mu}{\sqrt{\sigma^2+\epsilon}}
\]

Apply learned scale and bias:

\[
y_i=\gamma_i\hat{x}_i+\beta_i
\]

## 7.3 MVP Parameters

- Epsilon: \(10^{-5}\)
- Gamma initialization: 1.
- Beta initialization: 0.
- Normalization dimension: 8.

## 7.4 Input and Output

Input:

\[
[S,8]
\]

Output:

\[
[S,8]
\]

## 7.5 Technical Inspector

Display:

- Input vector.
- Mean.
- Variance.
- Standard deviation.
- Normalized vector.
- Gamma.
- Beta.
- Final output.

## 7.6 Acceptance Criteria

- Mean is calculated across features for each token.
- Population variance is used.
- Epsilon is added before square root.
- Gamma and beta are applied correctly.
- Output shape remains unchanged.

---

# 8. Self-Attention Computation

This is the central computation of the product.

## 8.1 Purpose

Self-attention allows each token representation to gather contextual information from permitted positions in the sequence.

Each token produces Query, Key, and Value representations.

The model calculates how strongly each query should attend to each permitted key.

The resulting attention weights determine how Value vectors are combined.

## 8.2 Input

After LayerNorm:

\[
X\in\mathbb{R}^{S\times8}
\]

## 8.3 Query Projection

\[
Q=XW_Q+b_Q
\]

Where:

\[
W_Q\in\mathbb{R}^{8\times8}
\]

\[
Q\in\mathbb{R}^{S\times8}
\]

## 8.4 Key Projection

\[
K=XW_K+b_K
\]

Where:

\[
W_K\in\mathbb{R}^{8\times8}
\]

## 8.5 Value Projection

\[
V=XW_V+b_V
\]

Where:

\[
W_V\in\mathbb{R}^{8\times8}
\]

## 8.6 Q, K, V Interpretation

**Query**

Represents what a token is looking for.

**Key**

Represents information used to calculate how relevant another token is to a query.

**Value**

Contains the representation that contributes to the attention output.

The system must also explain that these are learned linear projections of numerical representations, not literal questions or separate databases.

## 8.7 Attention Head Splitting

Model dimension:

\[
D=8
\]

Number of heads:

\[
H=2
\]

Head dimension:

\[
D_h=\frac{D}{H}=4
\]

Reshape:

\[
Q,K,V\in\mathbb{R}^{S\times8}
\]

Into:

\[
Q,K,V\in\mathbb{R}^{2\times S\times4}
\]

The implementation uses head-major layout:

\[
[H,S,D_h]
\]

## 8.8 Attention Score Calculation

For each head:

\[
Scores_h=Q_hK_h^T
\]

Shape:

\[
[S,S]
\]

Scale:

\[
Scores_h^{scaled}
=
\frac{Q_hK_h^T}{\sqrt{D_h}}
\]

For the MVP:

\[
\sqrt{D_h}=\sqrt{4}=2
\]

## 8.9 Causal Masking

The model must not allow future-token access.

For query position i and key position j:

\[
M_{ij}=
\begin{cases}
0 & j\leq i\\
-\infty & j>i
\end{cases}
\]

Apply the mask:

\[
Scores^{masked}=Scores^{scaled}+M
\]

This must happen before softmax.

## 8.10 Softmax

For every attention row:

\[
A_{ij}=
\frac{e^{s_{ij}}}
{\sum_k e^{s_{ik}}}
\]

The implementation must use numerically stable softmax.

For each row:

1. Find the maximum unmasked score.
2. Subtract it from every unmasked score.
3. Calculate exponentials.
4. Calculate their sum.
5. Divide each exponential by the sum.
6. Assign zero to masked positions.

## 8.11 Weighted Value Aggregation

\[
O_h=A_hV_h
\]

Where:

- \(A_h\) represents attention weights.
- \(V_h\) represents Value vectors.
- \(O_h\) represents the head output.

Output shape:

\[
[S,4]
\]

## 8.12 Acceptance Criteria

- Q, K and V have correct dimensions.
- Scaling uses the head dimension.
- Causal masking happens before softmax.
- Future positions have zero probability.
- Every valid attention row sums to approximately 1.
- Weighted Value aggregation is correct.
- All intermediate values are inspectable.

---

# 9. Multi-Head Attention

## 9.1 Purpose

Multiple attention heads perform attention calculations independently.

Each head uses its own learned projections and produces its own output.

## 9.2 Head Computation

For each head h:

\[
Head_h=Attention(Q_h,K_h,V_h)
\]

For the MVP:

\[
Head_1\in\mathbb{R}^{S\times4}
\]

\[
Head_2\in\mathbb{R}^{S\times4}
\]

## 9.3 Concatenation

Concatenate along the feature dimension:

\[
O_{concat}=Concat(Head_1,Head_2)
\]

Output shape:

\[
[S,8]
\]

## 9.4 Output Projection

\[
O=O_{concat}W_O+b_O
\]

Where:

\[
W_O\in\mathbb{R}^{8\times8}
\]

Output:

\[
O\in\mathbb{R}^{S\times8}
\]

## 9.5 Acceptance Criteria

- Heads execute independently.
- Each head has dimension 4.
- Concatenation produces dimension 8.
- Output projection returns dimension 8.
- Individual head outputs can be inspected.
- Combined output matches the independently calculated reference.

---

# 10. Residual Connections

## 10.1 Purpose

Residual connections allow the original representation to be combined with the output of a transformation.

## 10.2 Attention Residual

\[
X_1=X+Attention(LN(X))
\]

Both tensors must have matching dimensions.

## 10.3 FFN Residual

\[
X_2=X_1+FFN(LN(X_1))
\]

The result must preserve the model dimension.

## 10.4 Acceptance Criteria

- Addition is element-wise.
- Input and output dimensions match.
- Original representations are not overwritten.
- Intermediate residual outputs are inspectable.

---

# 11. Feed-Forward Network

## 11.1 Purpose

The feed-forward network transforms each token representation independently after attention.

Unlike self-attention, this operation does not mix information between sequence positions.

## 11.2 Dimensions

Input dimension:

\[
D=8
\]

Hidden dimension:

\[
F=32
\]

Output dimension:

\[
D=8
\]

## 11.3 First Linear Projection

\[
Z_1=XW_1+b_1
\]

Where:

\[
W_1\in\mathbb{R}^{8\times32}
\]

Output:

\[
Z_1\in\mathbb{R}^{S\times32}
\]

## 11.4 GELU Activation

The MVP uses the tanh approximation of GELU:

\[
GELU(x)=
\frac{x}{2}
\left[
1+\tanh
\left(
\sqrt{\frac{2}{\pi}}
(x+0.044715x^3)
\right)
\right]
\]

Apply element-wise.

## 11.5 Second Linear Projection

\[
FFN(X)=GELU(Z_1)W_2+b_2
\]

Where:

\[
W_2\in\mathbb{R}^{32\times8}
\]

Output:

\[
[S,8]
\]

## 11.6 Acceptance Criteria

- First projection expands dimension from 8 to 32.
- GELU is applied element-wise.
- Second projection reduces dimension from 32 to 8.
- Output matches reference calculations.
- Each sequence position is processed independently.

---

# 12. Complete Transformer Block

## 12.1 Architecture

The MVP uses a Pre-LayerNorm Transformer block.

Operation order:

1. LayerNorm.
2. Masked multi-head self-attention.
3. Residual addition.
4. LayerNorm.
5. Feed-forward network.
6. Residual addition.

## 12.2 Mathematical Definition

Given input:

\[
X\in\mathbb{R}^{S\times8}
\]

Attention sublayer:

\[
X_1=X+MHA(LN_1(X))
\]

Feed-forward sublayer:

\[
X_2=X_1+FFN(LN_2(X_1))
\]

Final block output:

\[
Output=X_2
\]

## 12.3 Block Configuration

The model contains two blocks.

Each block has independent:

- LayerNorm parameters.
- Attention projection matrices.
- Attention biases.
- FFN projection matrices.
- FFN biases.

Weights are not shared between blocks.

## 12.4 Acceptance Criteria

- Correct operation order.
- Correct causal attention.
- Independent block parameters.
- Correct residual operations.
- Correct output dimensions.
- Full intermediate trace.

---

# 13. Complete Model Forward Pass

## 13.1 Input

The model receives token IDs:

\[
T=[t_1,t_2,\ldots,t_S]
\]

Where:

\[
1\leq S\leq16
\]

## 13.2 Step 1: Embedding

Retrieve token embeddings:

\[
E_T=E_{token}[T]
\]

Retrieve positional embeddings:

\[
E_P=E_{position}[0:S]
\]

Combine:

\[
X_0=E_T+E_P
\]

## 13.3 Step 2: Transformer Block 1

\[
X_1=Block_1(X_0)
\]

## 13.4 Step 3: Transformer Block 2

\[
X_2=Block_2(X_1)
\]

## 13.5 Step 4: Final LayerNorm

\[
H=LN_{final}(X_2)
\]

## 13.6 Step 5: Select Final Position

The model predicts the token following the supplied sequence.

Select:

\[
h_{last}=H[S-1]
\]

Shape:

\[
[8]
\]

## 13.7 Step 6: Vocabulary Projection

The vocabulary projection is untied from the token embedding matrix in the MVP.

\[
Logits=h_{last}W_{vocab}+b_{vocab}
\]

Where:

\[
W_{vocab}\in\mathbb{R}^{8\times128}
\]

Output:

\[
[128]
\]

## 13.8 Step 7: Softmax

\[
P=softmax(Logits)
\]

The output is a probability distribution over the educational vocabulary.

## 13.9 Complete Forward-Pass Output

The engine must return:

- Original token IDs.
- Token embeddings.
- Positional embeddings.
- Combined embeddings.
- Block 1 output.
- Block 2 output.
- Final normalized hidden states.
- Final-position hidden state.
- Logits.
- Probabilities.
- Ranked token candidates.
- Computation trace.

## 13.10 Acceptance Criteria

- All stages execute in the defined order.
- Tensor dimensions remain valid.
- Final logits have vocabulary dimension 128.
- Probabilities sum to approximately 1.
- Predicted token is selected from the actual vocabulary.
- Results are reproducible for fixed input and parameters.

---

# 14. Autoregressive Generation

## 14.1 Purpose

Demonstrate how a decoder-only Transformer generates text one token at a time.

## 14.2 Generation Process

Initial input:

"The pizza is"

Execution:

1. Tokenize the input.
2. Run the complete forward pass.
3. Calculate final-position logits.
4. Convert logits to probabilities.
5. Select a next token.
6. Append the token to the input sequence.
7. Run the forward pass again.
8. Repeat until termination.

## 14.3 Greedy Decoding

Select:

\[
t_{next}=\arg\max_i P_i
\]

If probabilities tie, select the lowest token ID for deterministic tie-breaking.

## 14.4 Temperature Sampling

Apply temperature to logits:

\[
P_i=softmax\left(\frac{Logits_i}{T}\right)
\]

Where:

\[
T>0
\]

Interpretation:

- Lower temperature makes the distribution more concentrated.
- Higher temperature makes the distribution flatter.
- Temperature equal to 1 preserves the original softmax distribution.

## 14.5 Sampling Requirements

- Use a seeded deterministic random generator.
- Sample from the complete valid probability distribution.
- Keep generation results reproducible for identical model state and seed.
- Greedy decoding does not use temperature.

## 14.6 Termination

Stop generation when:

- EOS is generated.
- Maximum new-token count is reached.
- Maximum context length prevents another generation step.
- The user manually stops generation.

## 14.7 Context Limit

The initial prompt must not exceed 16 tokens.

The system must not silently truncate the original input.

When the generated sequence reaches the context limit, generation stops with an explicit context-limit result.

## 14.8 KV Cache

KV caching is not implemented in the MVP.

Every generation step recalculates the complete forward pass.

KV cache will be introduced as a future advanced lesson.

---

# 15. Tensor Shape Reference

The following table defines the required tensor dimensions.

Let:

- S = sequence length.
- D = 8.
- H = 2.
- Dh = 4.
- F = 32.
- V = 128.

| Operation | Expected Shape |
|---|---|
| Token IDs | [S] |
| Token embeddings | [S, 8] |
| Position embeddings | [S, 8] |
| Combined embeddings | [S, 8] |
| Q | [S, 8] |
| K | [S, 8] |
| V | [S, 8] |
| Reshaped Q/K/V | [2, S, 4] |
| Attention scores | [2, S, S] |
| Masked scores | [2, S, S] |
| Attention weights | [2, S, S] |
| Head outputs | [2, S, 4] |
| Concatenated heads | [S, 8] |
| Attention projection | [S, 8] |
| First FFN projection | [S, 32] |
| GELU output | [S, 32] |
| FFN output | [S, 8] |
| Transformer block output | [S, 8] |
| Final hidden states | [S, 8] |
| Final-position hidden state | [8] |
| Logits | [128] |
| Probabilities | [128] |

Any mismatch must result in a computation error rather than silent reshaping or truncation.

---

# 16. Computation Trace Specification

## 16.1 Purpose

The computation trace allows the visualization engine and technical inspector to understand exactly what happened during each operation.

## 16.2 Trace Requirements

Every important operation records:

- Operation ID.
- Operation type.
- Execution sequence.
- Input tensor references.
- Output tensor reference.
- Input shapes.
- Output shapes.
- Computation duration.
- Numerical metadata.

## 16.3 Required Trace Stages

1. TOKENIZE.
2. TOKEN_EMBEDDING_LOOKUP.
3. POSITION_EMBEDDING_LOOKUP.
4. EMBEDDING_ADDITION.
5. LAYER_NORM.
6. QUERY_PROJECTION.
7. KEY_PROJECTION.
8. VALUE_PROJECTION.
9. HEAD_SPLIT.
10. ATTENTION_SCORE.
11. ATTENTION_SCALE.
12. CAUSAL_MASK.
13. SOFTMAX.
14. VALUE_AGGREGATION.
15. HEAD_CONCATENATION.
16. OUTPUT_PROJECTION.
17. RESIDUAL_ADDITION.
18. FFN_EXPANSION.
19. GELU.
20. FFN_PROJECTION.
21. FINAL_LAYER_NORM.
22. VOCABULARY_PROJECTION.
23. NEXT_TOKEN_SELECTION.

## 16.4 Numerical Data Storage

- Tensor values are held in runtime memory.
- Trace metadata references the tensors.
- Small MVP tensors can be transferred to the main thread when needed.
- The visualization adapter must not modify tensor data.
- Values displayed to users can be rounded.
- Full precision remains available in the inspector.

## 16.5 Replay

Replaying an animation must reuse its original computation results.

Animation replay must not rerun numerical calculations unless the learner explicitly changes an input or parameter.

---

# 17. Numerical Reference Tests

These test vectors are mandatory.

They validate the underlying mathematical operations independently of the user interface.

## 17.1 Matrix Multiplication

Input:

\[
A=
\begin{bmatrix}
1&2\\
3&4
\end{bmatrix}
\]

\[
B=
\begin{bmatrix}
5&6\\
7&8
\end{bmatrix}
\]

Expected:

\[
AB=
\begin{bmatrix}
19&22\\
43&50
\end{bmatrix}
\]

## 17.2 Softmax

Input:

\[
x=[0,0]
\]

Expected:

\[
softmax(x)=[0.5,0.5]
\]

## 17.3 Causal Masking

Consider a sequence of three positions.

Before masking, all scores are zero.

After causal masking:

\[
M=
\begin{bmatrix}
0&-\infty&-\infty\\
0&0&-\infty\\
0&0&0
\end{bmatrix}
\]

Expected attention probabilities:

\[
A=
\begin{bmatrix}
1&0&0\\
0.5&0.5&0\\
0.3333&0.3333&0.3333
\end{bmatrix}
\]

This test confirms that no future token can be accessed.

## 17.4 Scaled Attention Example

Use a simplified two-dimensional attention example.

Query:

\[
Q=[1,0]
\]

Keys:

\[
K=
\begin{bmatrix}
1&0\\
0&1
\end{bmatrix}
\]

Values:

\[
V=
\begin{bmatrix}
2&0\\
0&4
\end{bmatrix}
\]

Head dimension:

\[
d_h=2
\]

Raw scores:

\[
QK^T=[1,0]
\]

Scaled scores:

\[
\left[\frac{1}{\sqrt2},0\right]
\]

Approximate softmax:

\[
[0.669762,0.330238]
\]

Weighted Value output:

\[
O\approx[1.339523,1.320954]
\]

This example is an isolated mathematical test, not the complete configured model.

## 17.5 LayerNorm Example

Input:

\[
x=[1,2,3]
\]

Parameters:

\[
\gamma=[1,1,1]
\]

\[
\beta=[0,0,0]
\]

Epsilon:

\[
10^{-5}
\]

Mean:

\[
\mu=2
\]

Population variance:

\[
\sigma^2=\frac23
\]

Expected normalized result:

\[
y\approx[-1.224735,0,1.224735]
\]

## 17.6 Residual Addition

Input:

\[
x=[1,2]
\]

Transformation output:

\[
f(x)=[3,4]
\]

Expected:

\[
x+f(x)=[4,6]
\]

## 17.7 Numerical Tolerances

| Test | Absolute tolerance |
|---|---:|
| Matrix multiplication | 1e-6 |
| Softmax | 1e-6 |
| Attention calculation | 1e-5 |
| LayerNorm | 1e-5 |
| Complete forward pass | 1e-4 |

Tolerance values may be adjusted after independent cross-runtime verification, but they must be documented and justified.

---

# 18. Numerical Stability Requirements

## 18.1 Stable Softmax

Never calculate softmax directly using unshifted large logits.

Use:

\[
softmax(x_i)=
\frac{e^{x_i-m}}
{\sum_j e^{x_j-m}}
\]

Where:

\[
m=\max_j x_j
\]

Only valid, unmasked entries participate.

## 18.2 Invalid Values

Reject:

- NaN.
- Positive infinity.
- Invalid tensor dimensions.
- Empty sequence inputs.
- Invalid model parameters.
- Invalid probability distributions.

Negative infinity is permitted in masked attention scores before softmax.

## 18.3 Division by Zero

Validate all denominators.

For normalization, epsilon must be positive.

For attention scaling, head dimension must be positive.

## 18.4 Softmax Masking

Every valid query position must have at least one accessible key position.

The causal mask must never mask an entire attention row.

---

# 19. Educational Computation Modes

The platform supports three presentation levels.

## Explorer

Show:

- Token movement.
- Attention connections.
- Simple explanations.
- Probability bars.
- Visual representation of residual connections.

Do not initially overwhelm learners with complete matrices.

## Investigator

Show:

- Q, K and V.
- Attention scores.
- Attention heatmaps.
- Matrix dimensions.
- Intermediate representations.
- Softmax probabilities.

## Architect

Show:

- Complete tensor values.
- Weight matrices.
- Bias vectors.
- Intermediate computations.
- Equations.
- Numerical precision.
- Operation traces.
- Parameter initialization.

The same underlying computation must power all three modes.

---

# 20. Performance Requirements

The educational model is intentionally small.

Nevertheless:

- Run computations inside a Web Worker.
- Avoid unnecessary tensor copying.
- Avoid recalculating operations for animation replay.
- Cache valid intermediate results for inspection.
- Use lazy computation where possible.
- Keep numerical calculations independent from Three.js rendering.
- Keep the main browser thread responsive.
- Release temporary tensor memory when a session is disposed.

The system should prioritize correctness over premature optimization.

---

# 21. Error Handling

| Error | Expected Behavior |
|---|---|
| Unknown token | Return explicit UNK information |
| Invalid token ID | Reject embedding lookup |
| Sequence exceeds 16 | Reject input with explanation |
| Invalid matrix dimensions | Abort operation |
| Invalid attention mask | Reject computation |
| Invalid softmax values | Return numerical error |
| Invalid temperature | Reject sampling request |
| Invalid model configuration | Reject initialization |
| Worker termination | Preserve last valid session state |
| Missing trace tensor | Report inspection error |
| Invalid generation state | Stop generation safely |

No failed computation may be replaced with invented numerical values.

---

# 22. Testing Strategy

## 22.1 Unit Tests

Every mathematical operation must have independent tests.

Required modules:

- Tokenizer.
- Embedding lookup.
- Positional lookup.
- Matrix multiplication.
- LayerNorm.
- Query projection.
- Key projection.
- Value projection.
- Attention scaling.
- Causal masking.
- Softmax.
- Value aggregation.
- Head concatenation.
- Output projection.
- Residual addition.
- GELU.
- FFN.
- Vocabulary projection.
- Sampling.

## 22.2 Integration Tests

Verify:

Text → Tokens → Embeddings → Transformer Block 1 → Transformer Block 2 → Final Normalization → Logits → Probabilities.

## 22.3 Property-Based Tests

Verify important invariants:

1. Token IDs always belong to the vocabulary.
2. Embedding lookup always returns the configured dimension.
3. Attention probabilities are non-negative.
4. Valid attention rows sum to approximately 1.
5. Future attention probabilities are zero.
6. Residual output dimensions match input dimensions.
7. FFN output dimension equals model dimension.
8. Logit dimension equals vocabulary size.
9. Probability distribution sums to approximately 1.
10. Deterministic initialization produces repeatable parameters.

## 22.4 Regression Tests

Maintain fixed model configurations and numerical test fixtures.

Changes to:

- Initialization.
- Matrix multiplication.
- Attention.
- Masking.
- LayerNorm.
- GELU.
- Generation.

must not silently change previously validated numerical behavior.

If behavior intentionally changes, update the specification and test fixtures together.

---

# 23. Definition of Done

The computation engine is considered complete when:

- [ ] Tokenizer returns valid token IDs.
- [ ] Embedding lookup is correct.
- [ ] Positional embeddings are correct.
- [ ] Embedding addition is correct.
- [ ] LayerNorm passes numerical tests.
- [ ] Q, K and V projections are correct.
- [ ] Attention scores are correctly scaled.
- [ ] Causal masking is correct.
- [ ] Softmax is numerically stable.
- [ ] Weighted Value aggregation is correct.
- [ ] Multi-head attention is correct.
- [ ] Residual connections are correct.
- [ ] GELU is correct.
- [ ] Feed-forward network is correct.
- [ ] Both Transformer blocks execute correctly.
- [ ] Final LayerNorm is correct.
- [ ] Vocabulary projection is correct.
- [ ] Logits and probabilities are distinguishable.
- [ ] Greedy decoding works.
- [ ] Sampling is reproducible.
- [ ] EOS and context limits work.
- [ ] Computation traces are available.
- [ ] Visualization consumes actual computation outputs.
- [ ] All numerical reference tests pass.

---

# 24. Final Technical Contract

The MVP implements a deterministic, untrained, GPT-style Decoder-only Transformer with:

- 128 vocabulary entries.
- 8-dimensional token representations.
- 2 attention heads.
- 4-dimensional head representations.
- 2 independent Transformer blocks.
- 32-dimensional feed-forward hidden layers.
- 16-token context.
- Learned absolute positional embeddings.
- Pre-LayerNorm.
- Causal self-attention.
- GELU activation.
- Final vocabulary projection.
- Softmax probability calculation.
- Autoregressive generation.

Every mathematical operation has a defined input, output, dimension and validation requirement.

The model parameters are initialized deterministically and are not trained.

The output is intended for educational inspection, not production language generation.

**Final principle: The system must never show a mathematical operation that its computation engine cannot actually perform and verify.**