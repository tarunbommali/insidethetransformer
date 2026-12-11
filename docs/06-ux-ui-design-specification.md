# UX/UI DESIGN SPECIFICATION

# Inside the Transformer

**Version:** 1.0  
**Status:** Proposed Design Specification  
**Product:** Inside the Transformer  
**Based on:** PRD v1.0, SDD v1.0, DBD v1.0, API-D v1.0, TCS v1.0

---

# 1. Design Overview

## 1.1 Purpose

This document defines the complete user experience and interface design requirements for Inside the Transformer.

It establishes:

- Visual identity.
- Design system.
- Typography.
- Colors.
- Layout.
- Navigation.
- Information hierarchy.
- Interaction patterns.
- 3D environment.
- 2D technical panels.
- Animation behavior.
- Responsive layouts.
- Accessibility.
- Screen-by-screen specifications.
- Component behavior.
- User flows.
- Interaction states.
- UX acceptance criteria.

## 1.2 Product Experience

Inside the Transformer should feel like entering an advanced AI research facility.

Users should be able to explore the architecture, enter different laboratories, interact with technical components, and discover how information moves through a Transformer.

The environment must feel immersive without becoming visually overwhelming.

## 1.3 Core Design Philosophy

**Explore visually. Understand intuitively. Inspect technically.**

The design must support three simultaneous objectives:

1. Make complex AI concepts approachable.
2. Encourage experimentation through game mechanics.
3. Preserve mathematical and technical accuracy.

## 1.4 Experience Principles

### Principle 1 — No information overload

Introduce technical concepts progressively.

Do not display every equation, matrix and tensor simultaneously.

### Principle 2 — Interaction over passive viewing

Every important concept should have at least one meaningful interaction.

### Principle 3 — Visual consistency

The same type of operation should look and behave consistently throughout the application.

### Principle 4 — Technical transparency

Users must be able to inspect actual numerical results whenever they want.

### Principle 5 — Purposeful animation

Animations must communicate information, not simply decorate the interface.

### Principle 6 — Accessible complexity

Beginners and advanced learners must use the same application without requiring separate experiences.

---

# 2. Visual Direction

## 2.1 Visual Identity

The product should look like a premium futuristic research laboratory.

Design references:

- Scientific visualization environments.
- Modern developer tools.
- Interactive simulation software.
- Premium educational platforms.
- Futuristic research interfaces.

Avoid:

- Cartoon-style educational graphics.
- Excessive neon colors.
- Overly playful game interfaces.
- Excessive glassmorphism.
- Heavy drop shadows.
- Unnecessary gradients.
- Constant particle animations.

## 2.2 Visual Mood

The intended visual mood:

- Intelligent.
- Calm.
- Technical.
- Immersive.
- Precise.
- Curious.
- Experimental.

## 2.3 Visual References

These are inspiration references for the intended direction, not final UI designs.

### 3D laboratory environment

An immersive digital research environment with interconnected rooms and glowing architectural structures.

### Scientific visualization

Precise diagrams, mathematical representations, attention maps and interactive matrices.

### Developer interface

Minimal technical panels with monospace metadata, clear labels and readable numerical values.

---

# 3. Design System

## 3.1 Color Palette

The application uses a dark-first visual system.

### Base colors

| Token | Color | Usage |
|---|---|---|
| Background | #090B10 | Main background |
| Surface | #11151D | Panels |
| Surface Elevated | #191F2A | Cards and overlays |
| Border | #293241 | Panel boundaries |
| Primary Text | #F4F6FA | Main text |
| Secondary Text | #A0AAB8 | Supporting text |
| Muted Text | #6F7A8A | Metadata |

### Accent colors

| Token | Color | Usage |
|---|---|---|
| Primary Accent | #7C8CFF | Primary interactions |
| Cyan | #42D6E8 | Data movement |
| Purple | #A78BFA | Embeddings and vectors |
| Green | #48D597 | Successful operations |
| Amber | #F4B860 | Attention and warnings |
| Red | #F16C78 | Errors and blocked operations |

### Semantic usage

Colors must have consistent meanings.

For example:

- Cyan represents information flow.
- Purple represents vector and embedding operations.
- Amber highlights attention calculations.
- Green represents successful completion.
- Red represents errors or blocked connections.

Never use color as the only way to communicate a state.

## 3.2 Typography

Use a combination of readable sans-serif typography and monospace technical typography.

### Primary typography

Recommended: Inter.

Usage:

- Headings.
- Navigation.
- Explanations.
- Buttons.
- Lesson content.

### Technical typography

Recommended: JetBrains Mono.

Usage:

- Token IDs.
- Tensor dimensions.
- Numerical matrices.
- Equations.
- Operation names.
- Model configuration.

### Typography hierarchy

| Element | Suggested size |
|---|---:|
| Hero heading | 48–64px |
| Page heading | 32px |
| Section heading | 22–24px |
| Card heading | 16–18px |
| Body | 14–16px |
| Supporting text | 12–13px |
| Technical metadata | 11–13px |

Use fluid typography on smaller screens.

## 3.3 Spacing System

Use a consistent 4px spacing scale.

| Token | Size |
|---|---:|
| XS | 4px |
| SM | 8px |
| MD | 12px |
| LG | 16px |
| XL | 24px |
| 2XL | 32px |
| 3XL | 48px |
| 4XL | 64px |

## 3.4 Borders and Surfaces

- Prefer subtle one-pixel borders.
- Use slightly different surface colors to distinguish panels.
- Use rounded corners between 8px and 16px.
- Avoid unnecessary shadows.
- Reserve stronger borders for selected and focused states.

## 3.5 Iconography

Use a consistent Lucide-style icon system.

Icons should be:

- Minimal.
- Understandable.
- Consistent.
- Supported by labels where necessary.

Avoid using unexplained icons for important technical actions.

---

# 4. Layout System

## 4.1 Desktop Layout

The desktop experience is the primary design target.

Use a three-area layout for interactive laboratories.

1. Left navigation and mission information.
2. Central visualization canvas.
3. Right technical inspector.

### Suggested layout

| Area | Width |
|---|---:|
| Navigation | 220–250px |
| Main canvas | Flexible |
| Inspector | 320–380px |

The layout should adapt to available screen width.

## 4.2 Tablet Layout

- Collapsible left navigation.
- Central canvas receives priority.
- Inspector becomes a slide-over panel.
- 3D world uses simplified navigation.

## 4.3 Mobile Layout

Mobile is a 2D-first learning experience.

Do not force desktop 3D layouts into a small screen.

Use:

- Full-width visualization.
- Bottom navigation.
- Expandable technical inspector.
- Horizontal token strips.
- Scrollable matrix panels.
- Touch-friendly controls.

3D navigation remains optional where supported, with an equivalent accessible 2D alternative.

---

# 5. Global Navigation

## 5.1 Primary Navigation

The application has the following primary destinations:

- Home.
- Mission Hub.
- Architecture Explorer.
- Challenges.
- My Progress.
- Settings.

## 5.2 Laboratory Navigation

Inside a learning mission, display:

- Current mission.
- Current learning step.
- Previous step.
- Next step.
- Mission overview.
- Technical inspector.
- Learning depth selector.

## 5.3 Navigation Behavior

- Users can revisit completed missions.
- Users can resume unfinished missions.
- Users can return to the mission hub at any time.
- Changing missions must not silently discard unsaved experiments.
- Current lesson state must be preserved when switching panels.

---

# 6. Learning Experience Design

## 6.1 Three Learning Levels

The application supports three progressive learning experiences.

### Explorer

Purpose: Understand the concept.

Display:

- Simple explanations.
- Analogies.
- Animated diagrams.
- Minimal technical terminology.

### Investigator

Purpose: Understand how the concept works.

Display:

- Technical terminology.
- Numerical examples.
- Interactive matrices.
- Intermediate computations.

### Architect

Purpose: Inspect the actual implementation.

Display:

- Full equations.
- Tensor values.
- Matrix dimensions.
- Parameter values.
- Operation traces.
- Numerical validation.

## 6.2 Learning Depth Selector

The selector should be accessible throughout learning.

Changing the level must:

- Update explanatory content.
- Reveal or hide technical panels.
- Preserve current lesson state.
- Preserve computation results.
- Avoid restarting animations unnecessarily.

It must never change the underlying model calculations.

---

# 7. Screen-by-Screen Design Specification

# SCREEN 01 — Landing Page

## Purpose

Introduce the product and encourage users to enter the Transformer laboratory.

## Layout

### Hero section

Main heading:

"Step inside the Transformer."

Supporting text:

"Explore how machines turn words into numerical representations, connect information, and predict what comes next."

Primary CTA:

"Enter the Laboratory"

Secondary CTA:

"Explore the Architecture"

### Visual area

Display an animated Transformer-inspired environment.

Show:

- Floating token blocks.
- Connecting nodes.
- Subtle data movement.
- An architectural structure in the background.

The background animation must remain subtle and must not distract from the primary CTA.

### Additional sections

1. How the experience works.
2. Explore the learning journey.
3. Beginner-to-advanced learning.
4. Why interactive computation matters.
5. Start learning CTA.

## Interactions

- Enter the Laboratory starts onboarding or resumes learning.
- Explore Architecture opens the architecture explorer.
- Mission previews display short descriptions.
- Animations respect reduced-motion preferences.

## Acceptance Criteria

- Product purpose is understandable immediately.
- Primary CTA is visible without scrolling.
- The experience works without an account.
- Responsive layouts are supported.

---

# SCREEN 02 — Onboarding

## Purpose

Introduce users to the learning experience.

## Layout

A simple step-based introduction.

### Step 1: Welcome

"Welcome to the world inside a Transformer."

### Step 2: Your learning experience

Explain that users can explore, interact and inspect technical computations.

### Step 3: Choose your learning level

- Explorer.
- Investigator.
- Architect.

### Step 4: Enter the laboratory

Show a short preview of the mission environment.

## Interactions

- Select learning level.
- Preview an interaction.
- Skip onboarding.
- Continue to mission hub.

## Acceptance Criteria

- Onboarding is optional.
- Selection persists locally.
- Users can change the learning level later.

---

# SCREEN 03 — Mission Hub

## Purpose

Display the complete Transformer learning journey.

## Visual Direction

An immersive 3D laboratory world containing interconnected mission locations.

Each location represents a Transformer component.

## Mission Locations

| Mission | Location |
|---|---|
| M01 | Token Factory |
| M02 | Embedding Universe |
| M03 | Position Laboratory |
| M04 | Attention Arena |
| M05 | Causal Masking Chamber |
| M06 | Multi-Head Control Room |
| M07 | Transformer Block Laboratory |
| M08 | Feed-Forward Processing Room |
| M09 | Prediction Terminal |
| M10 | Generation Simulator |

## Layout

Top:

- Product logo.
- Learning level.
- XP.
- Profile/progress shortcut.

Center:

- 3D environment.
- Mission structures.
- Connections between rooms.
- Selected mission information.

Bottom:

- Mission progress.
- Resume mission.
- Explore architecture.

## Mission States

- Locked.
- Available.
- In progress.
- Completed.

## Interactions

- Hovering over a mission displays its name.
- Selecting a mission opens its information panel.
- Starting a mission enters the corresponding room.
- Completed missions remain accessible.
- Mission connections show progression.

## Fallback

If WebGL is unavailable, display an interactive 2D mission map.

## Acceptance Criteria

- All ten missions are represented.
- Mission status is clear.
- The world is navigable using keyboard and mouse.
- An equivalent 2D experience exists.

---

# SCREEN 04 — Sentence Input

## Purpose

Allow the learner to choose the input sentence that travels through the Transformer.

## Layout

Central input card.

Heading:

"Choose your first sentence."

Default input:

"The pizza is delicious."

Supporting text:

"Watch how the Transformer processes every token."

Additional options:

- Use example.
- Enter custom sentence.
- Preview tokens.
- Start mission.

## Interactions

- Edit sentence.
- Select predefined examples.
- Preview tokenization.
- Start the learning journey.

## Validation

- Empty sentence is rejected.
- Maximum token length is validated.
- Unsupported characters are identified.
- Tokenizer output is previewed before continuing.

## Acceptance Criteria

- Valid input starts the mission.
- Original sentence remains available throughout the journey.
- Input can be changed by restarting the mission.

---

# SCREEN 05 — Token Factory

## Purpose

Visually demonstrate tokenization.

## Environment

A digital processing factory.

The input sentence enters a processing chamber and separates into token blocks.

## Main Canvas

Display the original sentence at the top.

Below it, show token blocks appearing one by one.

Each token block contains:

- Token text.
- Token ID.
- Position.
- Special-token indicator, when applicable.

## Side Inspector

Explorer:

- What is a token?
- Why do words split?
- Token count.

Investigator:

- Token IDs.
- BPE merge steps.
- Vocabulary lookup.

Architect:

- Tokenizer vocabulary.
- Merge ranks.
- Original offsets.
- Tokenizer output structure.

## Interactions

- Play tokenization.
- Pause.
- Select individual tokens.
- Inspect token IDs.
- Step through BPE merges.
- Compare different inputs.

## Animation Sequence

1. Sentence enters factory.
2. Text separates into initial symbols.
3. BPE merges occur.
4. Token blocks appear.
5. Token IDs are revealed.
6. Completed sequence moves toward the embedding universe.

## Acceptance Criteria

- Visual tokens match actual tokenizer output.
- Token IDs are correct.
- Animation uses actual token boundaries.
- Animation replay does not change tokenization.

---

# SCREEN 06 — Embedding Universe

## Purpose

Explain how token IDs retrieve numerical vectors.

## Environment

An abstract vector universe with floating numerical representations.

## Main Canvas

Display:

- Token blocks.
- Embedding lookup matrix.
- Selected embedding vector.
- Simplified 2D/3D vector-space projection.

## Side Inspector

Explorer:

"Each token has a numerical representation that the model can process."

Investigator:

- Embedding dimensions.
- Vector values.
- Similarity comparison.

Architect:

- Full embedding row.
- Embedding matrix.
- Token ID lookup.
- Tensor shape.

## Interactions

- Select a token.
- Highlight its embedding row.
- Inspect vector values.
- Compare two embeddings.
- Rotate the vector environment.
- Calculate cosine similarity.

## Important Design Rule

The 3D vector visualization is a projection of the full vector space.

It must not imply that the original eight-dimensional representation is actually three-dimensional.

## Acceptance Criteria

- Selected token matches the embedding lookup.
- Displayed numerical values match computation output.
- Dimension labels are accurate.
- Projection is clearly distinguished from actual tensor dimensions.

---

# SCREEN 07 — Position Laboratory

## Purpose

Demonstrate why token position matters.

## Main Canvas

Show two sentences:

"The dog bites the man."

"The man bites the dog."

Display tokens as movable blocks.

Show their position indices and positional representations.

## Interactions

- Rearrange tokens.
- Inspect position indices.
- Compare token embeddings.
- Compare positional embeddings.
- Inspect combined representations.

## Technical Inspector

Display:

- Token embedding.
- Position embedding.
- Combined vector.
- Tensor dimensions.

Formula:

X = E_token + E_position

## Acceptance Criteria

- Token positions update correctly.
- Combined representations use actual numerical values.
- Position changes are reflected immediately.
- The selected learned absolute positional embedding approach is explained.

---

# SCREEN 08 — Attention Arena

This is the most important learning environment in Version 1.

## Purpose

Make self-attention understandable through direct interaction and actual computation.

## Environment

A central attention laboratory containing token nodes, connection paths, numerical panels and an attention matrix.

The room should feel like an interactive scientific simulation, not a generic dashboard.

## 8.1 Layout

### Left Panel — Input Sequence

Display all tokens.

Example:

"The pizza is delicious."

Each token is individually selectable.

The selected token is highlighted.

### Center — Attention Visualization

Display:

- Selected token.
- Query vector.
- Key representations.
- Value representations.
- Attention connections.
- Attention matrix.

The center canvas changes depending on the current learning step.

### Right Panel — Learning Inspector

Contains:

- Simple explanation.
- Technical explanation.
- Current mathematical operation.
- Numerical values.
- Tensor dimensions.

### Bottom — Learning Controls

- Previous.
- Play.
- Pause.
- Next.
- Experiment.
- Challenge.

## 8.2 Attention Learning Sequence

### Stage 1 — Discover Self-Attention

Display the complete sentence.

Ask:

"Which other tokens should this token gather information from?"

Explain that self-attention allows each token to use information from other positions in the sequence.

User action:

Select a token.

Expected response:

The selected token becomes the focus of the simulation.

### Stage 2 — Query

Highlight the selected token.

Display its Query vector.

Explorer:

"What information is this token looking for?"

Investigator:

"The Query is a learned projection of the token representation."

Architect:

Display:

Q = XWQ + bQ

Show:

- Input representation.
- Weight matrix.
- Bias.
- Query output.
- Dimensions.

User action:

Select a Query feature to inspect its numerical value.

### Stage 3 — Key

Display the Key representation for every token.

Explorer:

"Keys help the model calculate how relevant each token is to the current Query."

Investigator:

"Compare the Query with each Key using a dot product."

Architect:

Display:

QKᵀ

User action:

Select individual token pairs.

Expected response:

Show their dot product.

### Stage 4 — Attention Scores

Display the calculated score matrix.

Explain that higher scores indicate stronger compatibility before normalization.

Technical formula:

Scores = QKᵀ / √d_head

User action:

Select an individual score.

Expected response:

Show the actual dot product and scaling calculation.

### Stage 5 — Causal Masking

Display future positions as blocked.

Explorer:

"The model cannot look into the future when predicting the next token."

Investigator:

"Future positions receive negative infinity before softmax."

Architect:

Display the actual causal mask matrix.

User action:

Attempt to select a future connection.

Expected response:

The connection remains blocked and an explanation appears.

### Stage 6 — Softmax

Transform attention scores into probabilities.

Display:

- Original scores.
- Masked scores.
- Exponentials.
- Probability distribution.

Formula:

Weights = softmax(Masked Scores)

User action:

Select a probability.

Expected response:

Show the actual calculation and normalized result.

### Stage 7 — Value

Explain how Value vectors carry information into the final attention output.

Display:

- Value vectors.
- Attention weights.
- Weighted contributions.

User action:

Select a token's contribution.

Expected response:

Highlight its Value vector and corresponding weighted contribution.

### Stage 8 — Attention Output

Display the weighted sum.

Formula:

Output = Attention Weights × Values

Show the resulting vector.

### Stage 9 — Complete Attention Flow

Combine all operations into one complete animation:

Input → Q/K/V → Scores → Mask → Softmax → Weighted Values → Attention Output.

## 8.3 Attention Inspector

The technical inspector must support three display levels.

Explorer:

- Simple explanation.
- Highlighted relationships.
- Short numerical summary.

Investigator:

- Q, K, V.
- Attention scores.
- Attention heatmap.
- Probabilities.
- Output vectors.

Architect:

- Complete matrices.
- Tensor dimensions.
- Individual dot products.
- Scaling calculations.
- Mask values.
- Softmax calculations.
- Weighted Value aggregation.

## 8.4 Experiment Mode

Users can experiment with:

- Query values.
- Key values.
- Value vectors.
- Attention parameters.
- Input sentence.

Changes must be made in an isolated experiment environment.

The baseline model remains unchanged.

The experiment must recalculate affected results before updating the visualization.

## 8.5 Attention Challenge

Example:

"Which token receives the highest attention probability from the selected query?"

User selects an answer.

The system evaluates the answer using the actual computed attention weights.

Feedback explains why the answer is correct or incorrect.

## 8.6 Acceptance Criteria

- Q, K and V values match computation output.
- Attention scores are actual calculated values.
- Masked positions cannot receive probability.
- Heatmap reflects actual attention weights.
- Weighted Value output is correct.
- All numerical values are inspectable.
- Experiment mode does not modify baseline parameters.
- Animation replay uses cached computation results.

---

# SCREEN 09 — Causal Masking Chamber

## Purpose

Make autoregressive restrictions understandable.

## Visual Environment

A chamber containing a triangular attention matrix.

Allowed connections appear as active paths.

Future connections appear blocked.

## Interactions

- Select token position.
- Inspect accessible positions.
- Attempt future-token access.
- Compare masked and unmasked scores.
- Reveal the sentence sequentially.

## Technical Inspector

Display:

- Causal mask.
- Attention scores before masking.
- Scores after masking.
- Probabilities after softmax.

## Acceptance Criteria

- Future positions remain inaccessible.
- Masking occurs before softmax.
- Masked probabilities are zero.
- Matrix changes correctly with sequence length.

---

# SCREEN 10 — Multi-Head Control Room

## Purpose

Explain how multiple attention heads work in parallel.

## Visual Environment

A central processing room containing two independent attention units.

## Main Canvas

Display:

- Head 1.
- Head 2.
- Individual attention maps.
- Combined output.

## Interactions

- Select individual head.
- Compare attention patterns.
- Toggle head visibility.
- Inspect head dimensions.
- Watch outputs concatenate.

## Technical Inspector

Display:

- Head dimension.
- Q/K/V projections.
- Attention matrices.
- Head outputs.
- Concatenated output.
- Output projection.

## Acceptance Criteria

- Two heads operate independently.
- Each head has four features.
- Concatenation returns eight features.
- Displayed outputs match actual computations.

---

# SCREEN 11 — Transformer Block Laboratory

## Purpose

Explain how attention, residual connections, normalization and FFN work together.

## Visual Environment

A transparent processing chamber with a visible data-flow pipeline.

## Main Canvas

Display:

Input → LayerNorm → Attention → Residual → LayerNorm → FFN → Residual → Output.

## Interactions

- Follow a token representation.
- Highlight residual paths.
- Inspect normalization.
- Expand individual operations.
- Compare input and output representations.

## Technical Inspector

Display:

- LayerNorm inputs and outputs.
- Attention output.
- Residual addition.
- FFN intermediate state.
- Final block output.

## Acceptance Criteria

- Actual computation order is displayed.
- Residual paths are distinguishable.
- Tensor dimensions remain accurate.
- Each stage can be inspected independently.

---

# SCREEN 12 — Feed-Forward Processing Room

## Purpose

Demonstrate how token representations are transformed through an MLP.

## Visual Environment

A neural processing chamber containing input, hidden and output layers.

## Main Canvas

Display:

Input features → 32-dimensional hidden representation → GELU → Output projection.

## Interactions

- Inspect individual features.
- Expand hidden dimensions.
- View activation values.
- Compare input and output.

## Technical Inspector

Display:

- W1.
- b1.
- Pre-activation values.
- GELU outputs.
- W2.
- b2.
- Final output.

## Acceptance Criteria

- Input dimension is eight.
- Hidden dimension is 32.
- Output dimension is eight.
- All displayed values match the computation engine.

---

# SCREEN 13 — Prediction Terminal

## Purpose

Explain how the model produces vocabulary probabilities.

## Visual Environment

A prediction terminal displaying the model's candidate next tokens.

## Main Canvas

Display the original sentence with an empty next-token position.

Below it, show candidate tokens and probability bars.

## Interactions

- Select candidate token.
- Compare logits and probabilities.
- Change temperature.
- Switch between greedy and sampling.
- Inspect the final hidden representation.

## Technical Inspector

Display:

- Final hidden state.
- Vocabulary projection.
- Logits.
- Softmax.
- Probability distribution.
- Selected token.

## Acceptance Criteria

- Logits and probabilities are visibly distinct.
- Probability bars match actual values.
- Greedy selection is correct.
- Temperature updates the probability distribution.

---

# SCREEN 14 — Generation Simulator

## Purpose

Demonstrate autoregressive generation.

## Visual Environment

A generation chamber showing the sequence growing one token at a time.

## Main Canvas

Display:

Original sequence → Transformer → Predicted token → Updated sequence.

## Interactions

- Start generation.
- Pause.
- Resume.
- Step forward.
- Inspect individual generation steps.
- Change decoding strategy.
- Restart.

## Technical Inspector

Display:

- Input sequence at each step.
- Final-position logits.
- Probability distribution.
- Selected token.
- Updated sequence.

## Acceptance Criteria

- Generated tokens are appended correctly.
- Every step uses the updated sequence.
- EOS stops generation.
- Maximum length is respected.
- Generation can be inspected step by step.

---

# SCREEN 15 — Architecture Explorer

## Purpose

Provide a complete visual reference for the architecture.

## Layout

A 2D interactive architecture diagram.

Display:

Input → Embeddings → Transformer Blocks → Final LayerNorm → Vocabulary Projection → Softmax.

Each Transformer block can be expanded.

## Interactions

- Select components.
- Highlight information flow.
- Inspect tensor dimensions.
- Open corresponding lessons.
- Compare block inputs and outputs.

## Acceptance Criteria

- Diagram reflects the actual MVP architecture.
- All major components are represented.
- Selecting a component reveals accurate explanations.
- Repeated blocks are clearly distinguished.

---

# SCREEN 16 — Challenge Center

## Purpose

Allow learners to test their understanding.

## Challenge Types

- Multiple choice.
- Drag and drop.
- Prediction.
- Matrix inspection.
- Numerical calculations.
- Debugging.

## Layout

- Challenge question.
- Interactive workspace.
- Hints.
- Submit answer.
- Feedback.
- Explanation.

## Feedback States

Correct:

Display success and explain why the answer is correct.

Incorrect:

Explain the misconception and allow another attempt.

Hint:

Reveal progressive guidance without exposing the answer immediately.

## Acceptance Criteria

- Answers are validated against actual challenge definitions.
- Incorrect answers provide educational feedback.
- Attempts are recorded.
- Rewards are not duplicated.

---

# SCREEN 17 — Learning Progress

## Purpose

Show the learner's progress through the architecture.

## Display

- Completed missions.
- Current mission.
- XP.
- Mastery percentage.
- Achievements.
- Challenge history.
- Saved experiments.

## Mastery States

- Discovered.
- Practiced.
- Mastered.

## Interactions

- Resume learning.
- Revisit missions.
- Review mistakes.
- Open achievements.
- Load saved experiments.

## Acceptance Criteria

- Progress matches stored records.
- Mastery calculations are consistent.
- Replaying missions does not duplicate rewards.
- Data remains available after refresh.

---

# SCREEN 18 — Settings

## Purpose

Allow users to configure their learning experience.

## Settings

- Theme.
- Animation speed.
- Reduced motion.
- Learning depth.
- Technical inspector visibility.
- Reset progress.
- Clear saved experiments.

## Acceptance Criteria

- Settings persist locally.
- Invalid settings revert to defaults.
- Reset requires confirmation.
- Clearing experiments does not delete unrelated progress.

---

# 8. Reusable UI Components

The following components should be designed once and reused across the platform.

## 8.1 Application Components

- AppHeader.
- SidebarNavigation.
- BottomNavigation.
- MissionCard.
- MissionProgress.
- LearningLevelSelector.
- XPIndicator.
- AchievementBadge.

## 8.2 Laboratory Components

- LaboratoryCanvas.
- SceneNavigation.
- MissionHeader.
- TokenBlock.
- TokenSequence.
- ProcessingNode.
- DataConnection.
- OperationTimeline.
- AnimationControls.

## 8.3 Technical Components

- TechnicalInspector.
- EquationPanel.
- MatrixViewer.
- TensorInspector.
- AttentionHeatmap.
- ProbabilityChart.
- VectorViewer.
- OperationDetails.
- ShapeIndicator.

## 8.4 Learning Components

- ConceptExplanation.
- AnalogyCard.
- LearningStep.
- ChallengePanel.
- HintPanel.
- FeedbackPanel.
- MasteryIndicator.

## 8.5 Component State Standards

Every interactive component must define:

- Default state.
- Hover state.
- Selected state.
- Focus state.
- Disabled state.
- Loading state.
- Error state.
- Completed state, where applicable.

---

# 9. Animation and Motion Specification

## 9.1 Animation Philosophy

Animations must communicate the movement and transformation of information.

They should not exist only to make the product look futuristic.

## 9.2 Animation Categories

### Environmental Animation

Examples:

- Subtle ambient movement.
- Floating laboratory objects.
- Light movement.
- Background data particles.

### Data Animation

Examples:

- Tokens moving between stages.
- Embeddings appearing.
- Attention connections activating.
- Matrix cells highlighting.
- Data moving through Transformer blocks.

### Interaction Animation

Examples:

- Token selection.
- Panel expansion.
- Mission selection.
- Inspector transitions.
- Challenge feedback.

## 9.3 Motion Timing

| Interaction | Suggested duration |
|---|---:|
| Button feedback | 100–160ms |
| Panel transition | 180–250ms |
| Token selection | 180–300ms |
| Token movement | 400–700ms |
| Attention connection | 250–500ms |
| Room transition | 500–900ms |
| Major mission introduction | 700–1200ms |

These are initial design targets and should be adjusted during prototyping.

## 9.4 Animation Controls

Every major learning animation must support:

- Play.
- Pause.
- Resume.
- Restart.
- Previous step.
- Next step.
- Speed control.

## 9.5 Reduced Motion

When reduced motion is enabled:

- Replace unnecessary movement with state transitions.
- Disable decorative particles.
- Avoid camera movement.
- Preserve essential information.
- Keep interactive functionality intact.

---

# 10. Interaction Design Rules

## 10.1 Token Selection

Selecting a token must:

- Highlight the token.
- Display its metadata.
- Update the technical inspector.
- Update relevant attention visualization.

## 10.2 Matrix Selection

Selecting a matrix cell must:

- Highlight the cell.
- Display row and column indices.
- Display the exact numerical value.
- Explain the associated operation when relevant.

## 10.3 Attention Selection

Selecting an attention connection must:

- Highlight the source token.
- Highlight the destination token.
- Display the attention weight.
- Identify the attention head.
- Explain whether the connection is permitted.

## 10.4 Parameter Experimentation

Changing a parameter must:

1. Validate the input.
2. Update experimental state.
3. Trigger the relevant computation.
4. Update computation trace.
5. Refresh dependent visualizations.
6. Display the changed numerical result.

The baseline model remains unchanged.

## 10.5 Navigation During Computation

If the user navigates away during a computation:

- Preserve the last valid session.
- Cancel or ignore obsolete work where appropriate.
- Reject stale worker responses.
- Avoid displaying results from an older input.

---

# 11. Responsive Design

## 11.1 Desktop

Primary target:

- 1440px and above.

Experience:

- Full 3D laboratory.
- Persistent navigation.
- Central visualization.
- Technical inspector.
- Advanced matrix inspection.

## 11.2 Laptop

Target:

- 1024px–1439px.

Experience:

- Reduced-width navigation.
- Flexible visualization.
- Collapsible technical inspector.
- Optimized 3D assets.

## 11.3 Tablet

Target:

- 768px–1023px.

Experience:

- Collapsible navigation.
- Central visualization.
- Slide-over inspector.
- Reduced 3D detail.

## 11.4 Mobile

Target:

- Below 768px.

Experience:

- 2D-first.
- Full-width lesson content.
- Bottom navigation.
- Expandable inspector.
- Horizontal token sequences.
- Scrollable matrices.
- Touch-friendly controls.

## 11.5 Mobile Matrix Inspection

Matrices must not become unreadably compressed.

Use:

- Horizontal scrolling.
- Cell selection.
- Expanded selected-cell details.
- Clear row and column labels.

---

# 12. Accessibility Requirements

- Keyboard navigation.
- Visible focus indicators.
- Accessible button labels.
- Semantic headings.
- Screen-reader-friendly explanations.
- Sufficient text contrast.
- Reduced-motion support.
- Non-color-based state indicators.
- Accessible 2D alternatives for 3D interactions.
- Touch targets with comfortable spacing.

The educational content must remain understandable without relying on visual animation alone.

---

# 13. UX Error and Empty States

| Scenario | UI Behavior |
|---|---|
| Empty input | Show validation message |
| Too many tokens | Explain context limit |
| Unsupported characters | Identify unknown-token handling |
| Model initialization failure | Show retry action |
| Worker error | Preserve last valid state |
| WebGL unavailable | Switch to 2D environment |
| Missing computation trace | Display inspection unavailable |
| Invalid experiment | Explain the parameter constraint |
| Storage unavailable | Warn that progress may not persist |
| Empty challenge history | Show a first-challenge prompt |
| No saved experiments | Show an empty state with an experiment CTA |
| Mission completed | Show completion state and next mission |

---

# 14. UX Content and Microcopy Standards

## 14.1 Writing Style

Use:

- Simple English.
- Short sentences.
- Clear technical explanations.
- Consistent terminology.
- Progressive explanations.

Avoid:

- Unexplained jargon.
- Long paragraphs.
- Excessive metaphors.
- Childish language.
- Misleading analogies.

## 14.2 Technical Accuracy

Analogies must always be followed by the actual technical definition.

For example:

Query: "What information am I looking for?"

Technical definition: A learned linear projection of the input representation used to calculate attention compatibility with Keys.

The analogy must never replace the mathematical explanation.

## 14.3 Terminology Consistency

Use the same terminology throughout:

- Token.
- Token ID.
- Embedding.
- Position embedding.
- Query.
- Key.
- Value.
- Attention score.
- Attention weight.
- Causal mask.
- Attention head.
- Residual connection.
- LayerNorm.
- Feed-forward network.
- Logit.
- Probability.
- Next token.

---

# 15. UX Performance Requirements

- Avoid unnecessary 3D rendering.
- Lazy-load laboratory environments.
- Keep matrix interactions responsive.
- Avoid blocking the main thread.
- Animate cached computation results.
- Provide a simplified environment for lower-performance devices.
- Avoid loading all mission assets simultaneously.
- Keep navigation responsive during computation.

---

# 16. Design Deliverables

Before development, the design team must produce:

## 16.1 Design System

- Color tokens.
- Typography.
- Spacing.
- Buttons.
- Cards.
- Panels.
- Inputs.
- Icons.
- Component states.

## 16.2 Information Architecture

- Sitemap.
- Mission navigation.
- Learning journey.
- Navigation hierarchy.

## 16.3 Wireframes

- Landing page.
- Onboarding.
- Mission hub.
- Sentence input.
- All ten learning rooms.
- Architecture explorer.
- Challenge center.
- Progress.
- Settings.

## 16.4 High-Fidelity Screens

Create detailed designs for all primary screens.

## 16.5 Interaction Prototypes

At minimum:

- Mission hub navigation.
- Sentence input flow.
- Token selection.
- Attention Arena.
- Attention matrix inspection.
- Technical inspector.
- Experiment interaction.
- Generation flow.

## 16.6 Responsive Designs

Provide desktop, tablet and mobile variants.

## 16.7 Motion Specifications

Document:

- Animation sequence.
- Timing.
- Trigger.
- Completion state.
- Reduced-motion alternative.

---

# 17. UX Acceptance Criteria

The design is ready for implementation when:

1. All primary screens have defined layouts.
2. Navigation is consistent.
3. All ten missions have interaction specifications.
4. Attention Arena has a complete interaction prototype.
5. Technical inspector behavior is defined.
6. Learning depth switching is defined.
7. Animation sequences are documented.
8. All interactive components have states.
9. Desktop and mobile experiences are specified.
10. Accessibility requirements are covered.
11. Error and empty states are documented.
12. All displayed technical concepts agree with the Transformer Computation Specification.
13. The design can be translated into reusable components.
14. The complete learning journey can be navigated without confusion.

---

# 18. Final Design Principle

Inside the Transformer should feel like an immersive scientific environment rather than a conventional educational website.

The 3D environment creates curiosity and helps users navigate the architecture.

The 2D visualizations explain technical relationships precisely.

The numerical inspector reveals the actual computations.

The learning system connects everything through progressive explanations and interactive challenges.

The interface must remain visually restrained, technically accurate and easy to understand.

**The ultimate UX goal: Users should feel as though they are exploring the inside of a Transformer, not reading documentation about one.**