# PRODUCT REQUIREMENTS DOCUMENT (PRD)

# Inside the Transformer
### An Interactive, Game-Based Transformer Learning Experience

**Version:** 1.0  
**Status:** Product Definition  
**Product Type:** Interactive Educational Web Application  
**Architecture:** GPT-style Decoder-only Transformer  
**Experience:** Immersive 3D Laboratory + 2D Technical Simulation  
**Computation:** Transparent Miniature Transformer

---

# 1. Executive Summary

## 1.1 Product Overview

Inside the Transformer is an interactive educational platform designed to help people understand how Large Language Models process information and generate text.

Instead of presenting Transformer architecture through static diagrams, lengthy documentation, or traditional video lessons, the platform turns the learning experience into an interactive game.

Users enter an immersive AI laboratory and follow a sentence through the internal components of a GPT-style Transformer.

They explore tokenization, embeddings, positional information, self-attention, causal masking, multi-head attention, residual connections, normalization, feed-forward networks, and next-token prediction.

Every learning stage combines:

- Interactive animations.
- Game-based challenges.
- Real numerical computations.
- Mathematical explanations.
- Technical architecture diagrams.
- Progressive learning difficulty.

The platform must make complicated concepts approachable without compromising their technical accuracy.

## 1.2 Product Vision

Make Transformer architecture understandable through experience rather than memorization.

A learner should not merely know what Query, Key, and Value mean. They should be able to interact with them, calculate attention scores, inspect intermediate matrices, and understand how the output is produced.

## 1.3 Core Product Philosophy

**Every animation must be backed by a real computation, and every computation must be understandable through an animation.**

This principle governs the entire product.

---

# 2. Problem Statement

Understanding Transformer architecture is difficult for learners because existing educational approaches often have one or more limitations.

### Problem 1: Too much theory

Learners encounter terminology such as embeddings, attention, positional encoding, softmax, and residual connections before understanding why these operations exist.

### Problem 2: Static visualizations

Architecture diagrams explain component relationships but rarely allow learners to experiment with actual values.

### Problem 3: Missing connection between concepts

Learners understand individual components but struggle to understand how information moves from input tokens to the final prediction.

### Problem 4: Mathematical complexity

Attention formulas and matrix operations can become overwhelming when introduced without visual context.

### Problem 5: No experimentation

Most learning experiences show what happens but do not allow learners to change parameters and observe how the results change.

## Our solution

Create a connected learning environment where users can:

1. Enter a sentence.
2. Follow its journey through the Transformer.
3. Interact with each component.
4. Experiment with numerical values.
5. Inspect actual calculations.
6. Complete challenges.
7. Build a complete understanding of the architecture.

---

# 3. Product Goals

## 3.1 Primary Goals

1. Teach complete GPT-style Decoder-only Transformer architecture.
2. Make complex technical concepts understandable through interactive visualization.
3. Demonstrate actual mathematical computations.
4. Connect every architectural component into one continuous learning journey.
5. Support beginner, intermediate, and advanced learners.
6. Encourage experimentation rather than passive consumption.

## 3.2 Success Metrics

| Metric | Target |
|---|---|
| Complete first learning journey | At least 70% of learners who start |
| Complete individual learning levels | At least 75% |
| Understand core attention concepts | At least 80% pass rate in assessment |
| Successful computation demonstrations | 100% of validated test cases |
| Core experience on mobile | All P0 learning activities accessible |
| Critical mathematical errors | Zero |
| Animation responsiveness | Target 60 FPS on supported desktop hardware |

These are initial product targets, not measured results.

## 3.3 Non-Goals for Version 1

- Training production-scale LLMs.
- Building a ChatGPT replacement.
- Hosting large language models.
- Building a social learning network.
- Multiplayer gameplay.
- User-generated lessons.
- Cloud-based model inference.
- Teaching every Transformer architecture simultaneously.

---

# 4. Target Audience

The product should support three learning profiles.

## 4.1 Explorer — Beginner

**Who:** People without previous AI or machine learning experience.

Learning objectives:

- Understand what an LLM does.
- Understand tokens and embeddings.
- Understand the purpose of attention.
- Understand how a model predicts the next token.

Experience:

- Simple English.
- Analogies.
- Guided animations.
- Minimal mathematical notation initially.

## 4.2 Investigator — Intermediate

**Who:** Students and developers familiar with basic programming and AI terminology.

Learning objectives:

- Understand the relationships between Transformer components.
- Follow information through the architecture.
- Understand attention scores and probability distributions.
- Understand tensor dimensions.

Experience:

- Interactive matrices.
- Numerical examples.
- Architecture diagrams.
- Guided calculations.

## 4.3 Architect — Advanced

**Who:** Developers, ML engineers, and advanced learners.

Learning objectives:

- Understand actual forward-pass computations.
- Inspect learned parameters and intermediate representations.
- Understand tensor shapes.
- Debug incorrect calculations.
- Understand the complete autoregressive generation process.

Experience:

- Equations.
- Matrix operations.
- Tensor inspection.
- Technical implementation details.
- Advanced challenges.

**Requirement:** Users can change learning depth at any point without losing their progress.

---

# 5. Core Product Experience

## 5.1 Central Story

The user enters a futuristic AI research laboratory.

The laboratory contains multiple interconnected rooms. Each room represents one stage of the Transformer.

The user receives a mission:

"Understand how a machine processes a sentence and predicts what comes next."

Example input:

"The pizza is delicious."

The user launches the mission and follows the sentence through the architecture.

## 5.2 Core Learning Loop

1. Discover a concept.
2. Understand the problem it solves.
3. Watch an animation.
4. Interact with the component.
5. Inspect actual calculations.
6. Complete a challenge.
7. Unlock the next stage.

## 5.3 Learning Modes

Every concept has four progressively deeper presentation layers.

**Layer 1 — Story**

Explain the concept in simple English and with an analogy.

**Layer 2 — Visual**

Animate the actual information flow.

**Layer 3 — Computation**

Show numerical operations, equations, and intermediate outputs.

**Layer 4 — Architecture**

Expose technical details, tensor dimensions, parameters, and implementation.

The learner can move between layers at any time.

---

# 6. Information Architecture

The application contains the following main areas.

1. Landing Page
2. Onboarding
3. Learning Profile
4. Mission Hub
5. AI Laboratory World
6. Sentence Input
7. Token Factory
8. Embedding Universe
9. Position Laboratory
10. Attention Arena
11. Causal Masking Chamber
12. Multi-Head Control Room
13. Transformer Block Laboratory
14. Prediction Terminal
15. Generation Simulator
16. Architecture Explorer
17. Challenge Center
18. Learning Progress
19. Settings and Glossary

The ten learning levels are presented as connected missions inside the laboratory.

---

# 7. Screen-by-Screen Requirements

## Screen 01 — Landing Page

### Purpose

Introduce the product and encourage users to begin learning.

### Main content

- Product name and tagline.
- Interactive Transformer-inspired background.
- Short explanation of the learning experience.
- Start Learning CTA.
- Explore Architecture CTA.
- Preview of the learning journey.
- Explanation of the three learning levels.

### Interactions

- Start Learning opens onboarding or resumes the previous session.
- Explore Architecture opens the architecture overview.
- Hovering over architecture components reveals short descriptions.
- Background animation responds subtly to user interaction.

### Acceptance Criteria

- The product purpose is understandable without scrolling.
- Primary CTA is clearly visible.
- Landing page works on desktop and mobile.
- Animations do not block navigation.
- Reduced-motion settings are respected.

---

## Screen 02 — Onboarding

### Purpose

Introduce the game and establish the learner's starting level.

### Steps

1. Welcome to the AI laboratory.
2. Explain the mission.
3. Ask about previous Transformer knowledge.
4. Let the user choose a learning level.
5. Introduce navigation and interaction controls.

### Interactions

- Choose Explorer, Investigator, or Architect.
- Preview how an interactive lesson works.
- Skip introductory animations.
- Start the first mission.

### Acceptance Criteria

- Onboarding can be skipped.
- Learning level can be changed later.
- No account is required for the initial experience.
- The user's selected level controls the initial explanation depth, not access to technical content.

---

## Screen 03 — Mission Hub

### Purpose

Provide a complete overview of the learning journey.

### Visual design

A 3D laboratory world with ten interconnected mission locations.

Each location represents one technical component.

### Mission locations

1. Token Factory
2. Embedding Universe
3. Position Laboratory
4. Attention Arena
5. Causal Masking Chamber
6. Multi-Head Control Room
7. Transformer Block Laboratory
8. Feed-Forward Processing Room
9. Prediction Terminal
10. Generation Simulator

### Interactions

- Select a mission.
- View completion status.
- View mission prerequisites.
- Resume the last incomplete mission.
- Enter the architecture explorer.

### Acceptance Criteria

- All ten missions are visible.
- Locked and unlocked states are distinguishable.
- Users can revisit completed missions.
- Completing a mission updates progress immediately.
- The 3D world has an accessible 2D navigation alternative.

---

## Screen 04 — Sentence Input

### Purpose

Allow users to provide the sentence that travels through the Transformer.

### Default sentence

"The pizza is delicious."

### Features

- Editable text input.
- Example sentence suggestions.
- Token count preview.
- Input validation.
- Start Mission button.

### Interactions

Users can:

- Enter their own sentence.
- Select a predefined example.
- Change the input before starting.
- Preview the tokenization.

### Validation

- Empty input is rejected.
- Input exceeding the configured context length is rejected with an explanation.
- Unsupported tokens are clearly identified.
- Special tokens are handled explicitly.
- Input is normalized according to the tokenizer's documented rules.

### Acceptance Criteria

- Valid input starts the mission.
- The same input and tokenizer configuration produce identical tokenization.
- The original sentence remains available throughout the journey.
- Users can restart using a different sentence.

---

# 8. Detailed Learning Curriculum

## LEVEL 01 — Token Factory

### Learning objective

Understand how natural language is converted into tokens and token IDs.

### Concepts

- Tokenization.
- Vocabulary.
- Tokens versus words.
- Subword tokenization.
- Byte Pair Encoding.
- Token IDs.

### Story

The sentence enters a digital factory.

The factory breaks the sentence into smaller units that the model can process.

### Visual experience

- Sentence appears as a complete text.
- Text separates into token blocks.
- Token blocks receive individual IDs.
- Vocabulary lookup is visualized.
- Token count is displayed.

### Interactions

- Split sentence into tokens.
- Inspect individual token IDs.
- Compare different sentences.
- Experiment with punctuation and whitespace.
- Try examples where one word becomes multiple tokens.

### Technical inspector

Show:

- Original text.
- Token sequence.
- Token IDs.
- Vocabulary entries.
- Tokenizer merge steps for supported examples.

### Challenges

- Predict the number of tokens.
- Identify why a word was split.
- Match token IDs to tokens.

### Acceptance Criteria

- Token IDs match the configured tokenizer.
- Repeated identical inputs produce identical results.
- The interface distinguishes words from tokens.
- Unsupported input is never silently misrepresented.
- The tokenizer is clearly labelled as an educational BPE-inspired tokenizer, not a production GPT tokenizer.

---

## LEVEL 02 — Embedding Universe

### Learning objective

Understand how token IDs retrieve numerical vector representations.

### Concepts

- Embedding matrix.
- Embedding lookup.
- Vector dimensions.
- Semantic representation.
- Cosine similarity.

### Story

Every token enters a universe of numerical coordinates.

The model uses an embedding matrix to retrieve its vector representation.

### Visual experience

- Tokens appear as objects.
- Each token connects to an embedding row.
- Numerical vector values appear.
- Tokens are projected into a simplified 2D or 3D representation.

### Interactions

- Select a token.
- Inspect its vector.
- Compare two vectors.
- Rotate the vector visualization.
- Calculate cosine similarity.
- Change vector values in an experimental sandbox.

### Technical inspector

Show:

- Embedding matrix.
- Selected token ID.
- Retrieved vector.
- Embedding dimension.
- Vector comparison.

### Challenges

- Identify the correct embedding row.
- Match token IDs to vector representations.
- Compare two vectors.

### Acceptance Criteria

- Embedding lookup returns the correct matrix row.
- Displayed dimensions match the model configuration.
- Changing a token changes the selected embedding.
- Reduced-dimensional visualizations are explicitly identified as projections, not the full embedding space.

---

## LEVEL 03 — Position Laboratory

### Learning objective

Understand why token order matters.

### Concepts

- Positional information.
- Learned positional embeddings.
- Position indices.
- Combined token representations.

### Story

The model knows which tokens are present, but it also needs information about where they occur.

### Visual experience

Display:

"The dog bites the man."

"The man bites the dog."

Show how token order changes the input representation.

### Interactions

- Rearrange token positions.
- Compare position indices.
- Inspect positional vectors.
- Observe changes in combined representations.

### Technical inspector

For the MVP, use learned absolute positional embeddings.

Show:

- Token embedding.
- Position embedding.
- Combined representation.

\[
X = E_{token} + E_{position}
\]

### Challenges

- Identify the position of a token.
- Compare two differently ordered sequences.
- Explain why position information matters.

### Acceptance Criteria

- Position indices are assigned correctly.
- Position embeddings are added to token embeddings.
- Reordering tokens updates the corresponding representations.
- The MVP clearly identifies learned absolute positional embeddings as its chosen implementation, rather than implying all Transformers use this method.

---

## LEVEL 04 — Attention Arena

### Learning objective

Understand how tokens calculate relationships with other tokens through self-attention.

### Concepts

- Query.
- Key.
- Value.
- Linear projections.
- Dot product.
- Scaling.
- Softmax.
- Weighted sum.

### Story

Each token uses information from other tokens to build a context-aware representation.

### Visual experience

- Tokens become connected nodes.
- Select one token.
- Show its Query vector.
- Compare it with other tokens' Key vectors.
- Visualize attention scores.
- Apply softmax.
- Show the resulting weighted combination of Value vectors.

### Interactions

- Select a token.
- Inspect its Q, K, and V.
- Highlight individual attention connections.
- Change a sandbox parameter.
- Recalculate scores.
- Inspect attention distributions.

### Technical inspector

\[
Q=XW_Q
\]

\[
K=XW_K
\]

\[
V=XW_V
\]

\[
Scores=\frac{QK^T}{\sqrt{d_k}}
\]

\[
Weights=softmax(Scores)
\]

\[
Output=WeightsV
\]

### Challenges

- Identify Query, Key, and Value.
- Calculate a simple dot product.
- Predict which attention score is higher.
- Calculate a softmax distribution.
- Identify the weighted output.

### Acceptance Criteria

- Q, K, and V are calculated from the actual model parameters.
- Scores match independent reference calculations.
- Softmax values sum to approximately 1 along the attention dimension.
- Attention weights correspond to the displayed connections.
- Changes in the sandbox trigger recalculation.
- The user can inspect individual intermediate values.

---

## LEVEL 05 — Causal Masking Chamber

### Learning objective

Understand why a decoder-only Transformer cannot attend to future tokens during autoregressive prediction.

### Concepts

- Causal masking.
- Attention masks.
- Autoregressive generation.
- Future-token restrictions.

### Story

The model must predict what comes next without seeing future tokens.

### Visual experience

Display a triangular attention matrix.

Allowed connections remain visible.

Future-token connections are blocked.

### Interactions

- Select a token position.
- Try connecting it to future positions.
- Observe the blocked connections.
- Reveal tokens sequentially.
- Compare masked and unmasked attention.

### Technical inspector

\[
Scores_{masked}=Scores+Mask
\]

Where future positions receive negative infinity before softmax.

For query position \(i\), only key positions \(j \leq i\) are visible.

### Challenges

- Identify invalid attention connections.
- Complete a causal mask matrix.
- Predict which tokens are visible at a particular position.

### Acceptance Criteria

- No future token contributes to a previous position's attention output.
- Masking occurs before softmax.
- Masked positions receive zero probability.
- The interface explains why the mask is required.
- Changing sequence length updates the mask correctly.

---

## LEVEL 06 — Multi-Head Control Room

### Learning objective

Understand how multiple attention heads operate in parallel.

### Concepts

- Attention heads.
- Head dimensions.
- Parallel computation.
- Concatenation.
- Output projection.

### Story

Instead of using a single attention operation, the model processes multiple attention heads in parallel.

### Visual experience

- Split the representation into multiple attention heads.
- Animate each head independently.
- Display individual attention maps.
- Combine head outputs.
- Visualize the final output projection.

### Interactions

- Select an attention head.
- Compare attention patterns.
- Inspect head-specific Q, K, and V.
- Toggle head visibility.
- Inspect concatenation.

### Technical inspector

\[
d_{head}=\frac{d_{model}}{h}
\]

\[
MultiHead(Q,K,V)=Concat(head_1,\ldots,head_h)W_O
\]

### Challenges

- Identify head dimensions.
- Match outputs to their heads.
- Predict the concatenated dimension.
- Identify the output projection.

### Acceptance Criteria

- All heads use the configured dimensions.
- Each head performs its own attention calculation.
- Concatenation preserves the expected total dimension.
- Output projection produces the configured model dimension.
- Head visualizations correspond to actual computed values.

---

## LEVEL 07 — Transformer Block Laboratory

### Learning objective

Understand how attention, residual connections, and normalization work together inside a Transformer block.

### Concepts

- Transformer blocks.
- Layer Normalization.
- Residual connections.
- Pre-LayerNorm architecture.
- Final normalization.

### Story

The information passes through a processing block where its representation is repeatedly updated.

### Visual experience

Show the complete block:

Input → LayerNorm → Self-Attention → Residual Addition → LayerNorm → Feed-Forward Network → Residual Addition → Output.

### Interactions

- Follow a token representation.
- Inspect the residual path.
- Compare inputs and outputs.
- Toggle the normalization inspector.
- Inspect intermediate representations.

### Technical inspector

For the chosen pre-LayerNorm architecture:

\[
x_1=x+Attention(LN(x))
\]

\[
x_2=x_1+FFN(LN(x_1))
\]

A final LayerNorm is applied after the final Transformer block.

### Challenges

- Identify the residual path.
- Identify where normalization occurs.
- Compare input and output representations.
- Identify the correct operation order.

### Acceptance Criteria

- Residual additions use matching tensor dimensions.
- Normalization is applied at the correct positions.
- Intermediate values are inspectable.
- The architecture diagram accurately reflects the selected pre-LN implementation.
- Multiple Transformer blocks are displayed as repeated structures.

---

## LEVEL 08 — Feed-Forward Processing Room

### Learning objective

Understand how the feed-forward network transforms each token representation.

### Concepts

- Multi-layer perceptron.
- Linear transformations.
- Hidden dimensions.
- GELU activation.
- Output projection.

### Story

After attention gathers contextual information, each token representation passes through a neural network that transforms its features.

### Visual experience

- Input representation enters the network.
- Dimensions expand.
- Activation function transforms values.
- Dimensions project back to the model dimension.

### Interactions

- Inspect intermediate dimensions.
- Change a sandbox input.
- Visualize activation outputs.
- Compare pre-activation and post-activation values.

### Technical inspector

\[
FFN(x)=W_2GELU(W_1x+b_1)+b_2
\]

For the MVP, the hidden dimension is four times the model dimension.

### Challenges

- Identify the expansion stage.
- Identify the activation function.
- Determine the output dimension.
- Compare input and output.

### Acceptance Criteria

- Matrix dimensions are correct.
- GELU is applied at the correct location.
- Output dimension matches the model dimension.
- Displayed intermediate values match the computation engine.

---

## LEVEL 09 — Prediction Terminal

### Learning objective

Understand how the Transformer produces a probability distribution over the vocabulary.

### Concepts

- Final hidden state.
- Vocabulary projection.
- Logits.
- Softmax.
- Probability distribution.
- Greedy selection.
- Sampling.

### Story

The model has processed the sentence. It must now calculate which token could come next.

### Visual experience

Display:

"The pizza is ____"

Show:

- Final hidden representation.
- Vocabulary projection.
- Logit values.
- Softmax probabilities.
- Ranked candidate tokens.

### Interactions

- Inspect individual logits.
- Compare probability values.
- Switch between greedy and sampling modes.
- Change temperature.
- Observe changes in the probability distribution.

### Technical inspector

\[
Logits=h_{final}W_{vocab}^T
\]

\[
P(token)=softmax(Logits)
\]

For temperature-based sampling:

\[
P(token)=softmax(Logits/T)
\]

### Challenges

- Identify logits versus probabilities.
- Select the highest-probability token.
- Compare probability distributions.
- Understand the effect of temperature.

### Acceptance Criteria

- Logits are displayed before softmax.
- Probability values are non-negative and sum to approximately 1.
- Greedy decoding selects the highest-probability token.
- Sampling is reproducible when using the same random seed.
- Temperature changes the distribution as expected.

---

## LEVEL 10 — Generation Simulator

### Learning objective

Understand how an LLM generates text one token at a time.

### Concepts

- Autoregressive generation.
- Next-token prediction.
- Repeated forward passes.
- Context window.
- End-of-sequence token.
- KV cache (advanced extension).

### Story

The first token has been predicted. Now the model must add it to the sequence and process the updated input again.

### Visual experience

Animate:

Input → Transformer → Prediction → Append Token → Transformer Again.

### Interactions

- Start generation.
- Pause generation.
- Step through one token at a time.
- Inspect each prediction.
- Change the decoding strategy.
- Restart generation.

### Technical inspector

Display the complete sequence after every generation step.

Show the input sequence, final-position logits, selected token, and updated sequence.

The MVP recalculates the complete forward pass after every generated token.

KV caching is introduced as an optional advanced concept and is not required for the first computation engine.

### Challenges

- Predict the next generation step.
- Identify when the model should stop.
- Understand how the sequence grows.
- Compare greedy and sampling generation.

### Acceptance Criteria

- Generated tokens are appended correctly.
- Every generation step uses the updated sequence.
- EOS stops generation.
- Maximum generation length is respected.
- Repeated deterministic generation produces the same result.
- The user can inspect each generation step.

---

# 9. Architecture Explorer

## Purpose

Provide a global view of the complete Transformer.

This screen must not be treated as another lesson. It is the central reference map for the architecture.

### Required architecture diagram

Input Text
↓
Tokenizer
↓
Token IDs
↓
Token Embeddings + Position Embeddings
↓
Repeated Transformer Blocks
- LayerNorm
- Masked Multi-Head Self-Attention
- Residual Addition
- LayerNorm
- Feed-Forward Network
- Residual Addition
↓
Final LayerNorm
↓
Vocabulary Projection
↓
Logits
↓
Softmax
↓
Next-Token Selection

### Interactions

- Select a component.
- View its purpose.
- Open its corresponding learning level.
- Inspect its input and output.
- Highlight information flow.
- Expand repeated Transformer blocks.

### Acceptance Criteria

- Every major component is represented.
- The diagram reflects the actual MVP architecture.
- Selecting a component opens the correct explanation.
- The diagram distinguishes repeated blocks from operations performed outside them.

---

# 10. Global Interaction Requirements

These interactions are available across relevant learning screens.

## 10.1 Playback Controls

- Play.
- Pause.
- Resume.
- Restart.
- Step Forward.
- Step Backward.
- Animation Speed.

Animations must never run faster than the user can reasonably inspect important information.

## 10.2 Technical Inspector

A persistent expandable panel provides:

- Current operation.
- Input values.
- Output values.
- Tensor dimensions.
- Mathematical formula.
- Intermediate results.
- Parameter information.

## 10.3 Learning Depth

A persistent learning-depth selector:

- Explorer.
- Investigator.
- Architect.

Changing levels changes the presentation detail without changing the underlying computation.

## 10.4 Challenge Controls

- Submit answer.
- Request hint.
- Retry.
- View explanation.
- Continue.

A wrong answer should produce an educational explanation rather than simply displaying an error.

## 10.5 Navigation

- Return to mission hub.
- Restart current mission.
- Open architecture explorer.
- Change sentence.
- View progress.

---

# 11. Game and Progression System

## 11.1 XP

Users earn experience points by:

- Completing missions.
- Solving challenges.
- Completing advanced experiments.
- Correctly explaining concepts.

## 11.2 Achievements

Initial badges:

- Token Explorer.
- Vector Discoverer.
- Position Master.
- Attention Investigator.
- Mask Guardian.
- Multi-Head Operator.
- Transformer Architect.
- Next-Token Predictor.
- Generation Master.

## 11.3 Mastery

Each level has three mastery states:

- Discovered.
- Practiced.
- Mastered.

Mastery should depend on successful learning assessments, not merely watching animations.

## 11.4 Progress Persistence

Version 1 should save progress locally in the browser.

Users should be able to:

- Resume unfinished missions.
- Revisit completed levels.
- Reset their learning progress.
- Continue without an account.

---

# 12. Computation Engine Requirements

This is the most important engineering subsystem.

The visualization must not calculate fake values independently from the actual Transformer operations.

## 12.1 Reference Architecture

The first engine uses the following explicit configuration:

| Parameter | MVP configuration |
|---|---|
| Architecture | Decoder-only |
| Vocabulary | Small educational vocabulary |
| Embedding dimension | 8 |
| Attention heads | 2 |
| Head dimension | 4 |
| Transformer blocks | 2 |
| FFN hidden dimension | 32 |
| Context length | 16 tokens |
| Positional method | Learned absolute embeddings |
| Normalization | Pre-LayerNorm |
| Activation | GELU |
| Attention | Causal multi-head self-attention |
| Output | Vocabulary logits and probabilities |

These values are configurable in the educational sandbox where supported.

## 12.2 Computation Requirements

The engine must implement:

1. Tokenization.
2. Embedding lookup.
3. Positional embedding lookup.
4. Embedding addition.
5. Layer normalization.
6. Query projection.
7. Key projection.
8. Value projection.
9. Attention score calculation.
10. Scaling.
11. Causal masking.
12. Softmax.
13. Weighted value aggregation.
14. Head concatenation.
15. Output projection.
16. Residual addition.
17. Feed-forward network.
18. Final normalization.
19. Vocabulary projection.
20. Next-token prediction.

## 12.3 Weight Initialization

The MVP uses deterministic, seeded parameter initialization.

The weights are visible and inspectable.

They are not presented as trained language-model weights.

The initial model is intended to demonstrate the forward pass and mathematical relationships, not to produce meaningful conversational text.

## 12.4 Numerical Accuracy

- Use floating-point numerical operations.
- Apply stable softmax.
- Prevent invalid numerical values.
- Validate matrix dimensions.
- Handle normalization epsilon.
- Make computations deterministic for fixed inputs and parameters.

## 12.5 Computation and Visualization Synchronization

Every animation must consume the corresponding computation result.

For example:

When attention weights are calculated, the animation reads those weights to determine connection intensity.

When a residual addition happens, the visual representation displays the corresponding input and output.

The animation layer must never invent numerical results.

---

# 13. Technical Requirements

## Frontend

- Next.js.
- React.
- TypeScript.

## Visualization

- Three.js for the immersive laboratory.
- SVG for attention maps and matrix diagrams.
- Framer Motion for transitions.
- React-based interactive controls.

## Computation

- Independent TypeScript computation module.
- Linear algebra operations.
- Deterministic parameter initialization.
- Dedicated numerical validation tests.
- Web Worker support for computationally intensive operations.

## Mathematical Rendering

- KaTeX.

## State Management

- Zustand.

## Storage

- Browser local storage or IndexedDB for learning progress and preferences.

## Backend

No backend is required for the first release.

---

# 14. Non-Functional Requirements

## Performance

- Target 60 FPS on supported desktop hardware.
- Avoid blocking the UI during calculations.
- Lazy-load 3D environments.
- Provide a simplified 2D experience on low-performance devices.

## Accessibility

- Keyboard navigation.
- Readable contrast.
- Screen-reader-friendly explanations.
- Reduced-motion mode.
- Accessible alternatives for 3D interactions.
- Do not rely on color alone to convey technical information.

## Responsiveness

Support:

- Desktop.
- Laptop.
- Tablet.
- Mobile.

Mobile must prioritize accessible learning and technical inspection over immersive 3D complexity.

## Reliability

- Deterministic computation.
- Recoverable animation states.
- Clear error messages.
- No loss of current mission state after an animation restart.
- Input and computation validation.

---

# 15. Edge Cases and Error Handling

| ID | Scenario | Expected behavior |
|---|---|---|
| EC-01 | Empty sentence | Prevent mission start |
| EC-02 | Input exceeds context length | Display maximum length and explain the limit |
| EC-03 | Unsupported token | Display unknown-token handling explicitly |
| EC-04 | Invalid token ID | Reject embedding lookup and report error |
| EC-05 | Invalid matrix dimensions | Prevent computation and show diagnostic |
| EC-06 | Division by zero or invalid values | Protect numerical operations |
| EC-07 | Softmax overflow | Use numerically stable softmax |
| EC-08 | All attention positions masked | Reject invalid mask configuration |
| EC-09 | Sequence length is one | Handle causal attention correctly |
| EC-10 | User changes input mid-mission | Confirm restart and reset dependent state |
| EC-11 | User navigates away during animation | Preserve the last valid computation state |
| EC-12 | User rapidly clicks controls | Prevent duplicate or conflicting operations |
| EC-13 | 3D rendering unsupported | Switch to simplified 2D mode |
| EC-14 | Browser storage unavailable | Continue the session without persistent progress |
| EC-15 | User resets progress | Ask for confirmation |
| EC-16 | User switches learning depth | Preserve current lesson and calculation |
| EC-17 | Generated EOS token | Stop generation |
| EC-18 | Maximum generation length reached | Stop safely and explain the limit |
| EC-19 | Invalid sampling temperature | Reject or request a valid positive value |
| EC-20 | Floating-point display rounding | Preserve full internal precision; round only for presentation |

---

# 16. Learning Content Standards

All educational content must follow the same structure.

Each concept requires:

1. What problem does this concept solve?
2. Simple explanation.
3. Real-world analogy.
4. Visual demonstration.
5. Technical definition.
6. Mathematical formula.
7. Actual numerical example.
8. Interactive experiment.
9. Common misconception.
10. Knowledge check.

### Example: Query, Key, and Value

**Simple explanation**

Query: What information am I looking for?

Key: What information can I match against?

Value: What information can I contribute?

**Technical explanation**

Q, K, and V are learned linear projections of the input representations.

**Formula**

Q = XWQ

K = XWK

V = XWV

**Common misconception**

Query, Key, and Value are not three separate databases or three independent meanings assigned to a word. They are projected numerical representations used in attention.

This content standard applies to every learning level.

---

# 17. Testing and Quality Assurance

## 17.1 Unit Testing

Test:

- Tokenizer.
- Embedding lookup.
- Position lookup.
- Matrix multiplication.
- Layer normalization.
- Softmax.
- Attention scores.
- Causal masking.
- Residual addition.
- GELU.
- Feed-forward network.
- Logits.
- Sampling.

## 17.2 Integration Testing

Verify:

- Token IDs correctly reach embedding lookup.
- Embeddings and positional information are combined.
- Transformer blocks consume the correct representations.
- Attention outputs flow into residual connections.
- Feed-forward outputs reach subsequent blocks.
- Final representations produce correct logits.
- Generation correctly updates the input sequence.

## 17.3 Visualization Testing

Verify:

- Visual values match computation outputs.
- Attention maps reflect actual attention weights.
- Masked positions are not visualized as valid connections.
- Matrix dimensions match the inspector.
- Animation restart does not modify model calculations.
- Changing an input updates all dependent visualizations.

## 17.4 User Acceptance Testing

Test three different learner profiles:

**Beginner**

Can someone without AI knowledge understand the purpose of each component?

**Intermediate**

Can a developer explain the relationships between attention, embeddings, and Transformer blocks?

**Advanced**

Can an ML learner inspect and validate the actual computations?

---

# 18. Acceptance Criteria for Version 1

The product is ready for its first release when:

- All ten missions are available.
- The entire journey works from a user-provided sentence.
- The immersive 3D world is navigable.
- Every important learning activity has a 2D alternative.
- All concepts have progressive explanations.
- The miniature Transformer performs actual computations.
- Attention calculations are mathematically correct.
- Causal masking is implemented correctly.
- Multi-head attention works with the configured dimensions.
- Residual connections and normalization follow the selected architecture.
- Feed-forward calculations are correct.
- Logits and probabilities are distinguishable.
- Autoregressive generation works.
- The technical inspector displays real intermediate values.
- Users can complete challenges and receive explanations.
- Learning progress persists locally.
- Core desktop and mobile workflows pass QA.
- No critical mathematical inaccuracies remain.

---

# 19. Development Phases

## Phase 0 — Product and Learning Design

Deliverables:

- Approved PRD.
- UX documentation.
- Visual direction.
- Learning journey map.
- Architecture diagram.
- Interaction specifications.
- Technical computation specification.

## Phase 1 — Computation Foundation

Deliverables:

- Tokenizer.
- Embedding system.
- Positional embeddings.
- Attention engine.
- Causal mask.
- Multi-head attention.
- Transformer blocks.
- Feed-forward network.
- Prediction engine.
- Numerical test suite.

## Phase 2 — Core Learning Experience

Deliverables:

- Landing page.
- Onboarding.
- Mission hub.
- Sentence input.
- Shared learning interface.
- Technical inspector.
- Learning-depth selector.

## Phase 3 — Laboratory and Visualizations

Deliverables:

- 3D AI laboratory.
- Token Factory.
- Embedding Universe.
- Position Laboratory.
- Attention Arena.
- Causal Masking Chamber.
- Multi-Head Control Room.
- Transformer Block Laboratory.
- Feed-Forward Processing Room.
- Prediction Terminal.
- Generation Simulator.

## Phase 4 — Game Mechanics

Deliverables:

- Challenges.
- Hints.
- XP.
- Achievements.
- Progress tracking.
- Mission completion states.

## Phase 5 — QA and Release

Deliverables:

- Unit testing.
- Integration testing.
- Numerical validation.
- Accessibility testing.
- Responsive testing.
- Performance testing.
- Final content review.
- Version 1 release.

---

# 20. Future Roadmap

After Version 1, possible expansions include:

### Version 1.1 — Advanced Transformer Explorer

- Rotary Positional Embeddings (RoPE).
- Alternative normalization methods.
- KV caching.
- Different attention implementations.
- Configurable Transformer dimensions.

### Version 2 — Real LLM Integration

- Pretrained open-source model.
- Real tokenizer integration.
- Model weight inspection.
- Real inference.
- Hidden-state visualization.
- Comparison between the educational model and a pretrained model.

### Version 3 — Transformer Architecture Universe

- Encoder-only Transformers.
- Encoder-decoder Transformers.
- BERT.
- T5.
- GPT architecture comparisons.
- Advanced attention mechanisms.

### Version 4 — Learning Community

- Custom learning missions.
- Shareable experiments.
- Learning challenges.
- Classroom mode.
- Instructor-led learning.

---

# 21. Final Product Definition

Inside the Transformer is not intended to be another AI documentation website.

It is an interactive learning environment that makes the internal operations of a Transformer explorable.

Its value comes from combining three things:

1. An immersive environment that makes the architecture approachable.
2. An interactive game that encourages experimentation.
3. A transparent computation engine that preserves mathematical correctness.

**The final learning outcome:**

A beginner should be able to explain the journey of a token through a Transformer.

A developer should be able to understand how the components work together.

An advanced learner should be able to inspect and validate the actual calculations.

The product succeeds when users don't just recognize Transformer terminology. They understand what happens, why it happens, and how it happens.