import { ChallengeDefinition, ChallengeId, MissionId } from "../../shared/types";

/**
 * 50 Concept-Authentic Optional Knowledge Check Questions (5 per mission, M01–M10).
 * Each question carries equal weight (20 XP; 100 XP total per mission), making
 * 4/5 = 80% the exact Demonstrated Knowledge Mastery boundary (3/5 = 60% Practiced).
 * Covers: multiple_choice, multiple_select, drag_drop, numerical, prediction,
 * matrix_inspection, and debugging — validated against live computation results where applicable.
 */
export const CHALLENGES: ChallengeDefinition[] = [
  // ==========================================================================
  // M01 — Token Factory
  // ==========================================================================
  {
    challengeId: "M01_Q1",
    missionId: "M01",
    concept: "Subword BPE Tokenization",
    type: "multiple_choice",
    question:
      "Why do modern decoder-only Transformers split text into subword BPE tokens instead of whole words?",
    options: [
      "To balance vocabulary size while representing rare or unseen words from smaller pieces",
      "Because Transformers can only process one word per layer",
      "To remove spaces and punctuation before computing embeddings",
      "Because BPE automatically translates all languages into English",
    ],
    hints: [
      "Think about what happens if a word-level vocabulary encounters a new or misspelled word.",
      "Subword merges keep common chunks whole while still decomposing unfamiliar text.",
    ],
    correctAnswer: 0,
    explanation:
      "Subword BPE keeps vocabulary size compact (128 entries in this educational model) while composing uncommon words from reusable subword pieces instead of collapsing everything to <UNK>.",
    maxScore: 20,
  },
  {
    challengeId: "M01_Q2",
    missionId: "M01",
    concept: "Live Token Count Verification",
    type: "numerical",
    computationCheckKey: "M01_TOKEN_COUNT",
    numericTolerance: 0,
    numericUnit: "tokens",
    question:
      "Inspect your active sentence in Token Factory. How many educational BPE tokens (S) did the tokenizer produce for the current input?",
    hints: [
      "Look at the 'Tokens: S / 16' readout at the top of Token Factory.",
      "For the default sentence 'The pizza is delicious.', count each token card including punctuation.",
    ],
    correctAnswer: 5,
    explanation:
      "The educational BPE tokenizer (edu-bpe-1.0) deterministically merges character pairs into a sequence of S token IDs (e.g., 5 tokens for 'The pizza is delicious.').",
    maxScore: 20,
  },
  {
    challengeId: "M01_Q3",
    missionId: "M01",
    concept: "Tokenizer Invariants & Special Tokens",
    type: "multiple_select",
    question:
      "Select ALL true statements about this model's educational BPE tokenizer (edu-bpe-1.0):",
    options: [
      "Leading spaces are preserved inside subword tokens (e.g., ' pizza')",
      "Exact UTF-16 character offsets [start, end) map every token back to the source string",
      "Vocabulary IDs 0–3 are reserved for PAD, UNK, BOS, and EOS",
      "It uses the exact same 50,257-token merge table as production GPT-2",
    ],
    hints: [
      "Check the 128-entry Educational Vocabulary browser in Token Factory.",
      "Remember the explicit educational disclaimer about production GPT tokenizers.",
    ],
    correctAnswer: [0, 1, 2],
    explanation:
      "edu-bpe-1.0 preserves leading spaces, tracks exact UTF-16 offsets, and reserves IDs 0–3 for PAD/UNK/BOS/EOS. It intentionally uses a transparent 128-entry educational table—not a production GPT tokenizer.",
    maxScore: 20,
  },
  {
    challengeId: "M01_Q4",
    missionId: "M01",
    concept: "BPE Merge Pipeline Order",
    type: "drag_drop",
    question:
      "Arrange the educational BPE tokenization pipeline in the exact order executed by the engine:",
    orderItems: [
      "Map final subword strings to vocabulary IDs (0–127)",
      "Apply highest-priority deterministic merge rules iteratively",
      "Split raw input string into initial character symbols",
      "Attach UTF-16 [startOffset, endOffset) spans to each token",
    ],
    hints: [
      "Tokenization always starts from raw characters before any merges happen.",
      "IDs and final spans are produced after merges finish.",
    ],
    correctAnswer: [
      "Split raw input string into initial character symbols",
      "Apply highest-priority deterministic merge rules iteratively",
      "Map final subword strings to vocabulary IDs (0–127)",
      "Attach UTF-16 [startOffset, endOffset) spans to each token",
    ],
    explanation:
      "BPE starts from individual characters, repeatedly applies ranked merge rules until no rule matches, then maps the merged symbols to vocabulary IDs with exact UTF-16 offsets.",
    maxScore: 20,
  },
  {
    challengeId: "M01_Q5",
    missionId: "M01",
    concept: "Unknown Character Handling (<UNK>)",
    type: "debugging",
    question:
      "What happens when the educational BPE tokenizer (edu-bpe-1.0) encounters a character outside its 128-entry vocabulary, such as an emoji?",
    options: [
      "It maps the unseen character to <UNK> (ID 1) and increments unknownTokenCount without crashing",
      "It deletes the entire sentence and returns an empty token list",
      "It dynamically expands the vocabulary to 129 entries at runtime",
      "It silently replaces the character with <EOS> (ID 3)",
    ],
    hints: [
      "Check the special token reservations (IDs 0–3) in Token Factory.",
      "ID 1 is reserved specifically for unknown symbols.",
    ],
    correctAnswer: 0,
    explanation:
      "Unrecognized symbols map cleanly to <UNK> (ID 1) and increment unknownTokenCount while keeping the vocabulary fixed at V = 128 entries.",
    maxScore: 20,
  },

  // ==========================================================================
  // M02 — Embedding Universe
  // ==========================================================================
  {
    challengeId: "M02_Q1",
    missionId: "M02",
    concept: "Embedding Matrix Lookup",
    type: "multiple_choice",
    question:
      "How does the model obtain the 8-dimensional token embedding vector for token ID 89 (' pizza')?",
    options: [
      "By selecting row 89 from the 128 × 8 token embedding matrix E_token",
      "By multiplying the integer 89 by a single scalar weight",
      "By running softmax across all 128 vocabulary strings",
      "By hashing the ASCII letters of 'pizza' into 8 random bits",
    ],
    hints: [
      "Look at the Embedding Matrix Row Lookup panel in Embedding Universe.",
      "Each vocabulary ID indexes one row of E_token ∈ R^(128×8).",
    ],
    correctAnswer: 0,
    explanation:
      "Token embedding lookup is an exact row-index operation: token ID t selects row E_token[t] ∈ R^8 from the [128, 8] embedding table.",
    maxScore: 20,
  },
  {
    challengeId: "M02_Q2",
    missionId: "M02",
    concept: "Embedding Vector Dimensionality",
    type: "numerical",
    computationCheckKey: "M02_EMBEDDING_DIM",
    numericTolerance: 0,
    numericUnit: "dimensions",
    question:
      "How many numerical dimensions (D) does each token embedding vector have in this miniature Transformer?",
    hints: [
      "Count the bars (d0, d1, ...) in the Token Embedding Row panel.",
    ],
    correctAnswer: 8,
    explanation:
      "Every token representation in this miniature Transformer has model dimension D = 8 (d0 through d7).",
    maxScore: 20,
  },
  {
    challengeId: "M02_Q3",
    missionId: "M02",
    concept: "Untrained Cosine Similarity Interpretation",
    type: "debugging",
    question:
      "A learner sees a positive cosine similarity between two tokens in this Seed-42 model and claims: 'That proves this model already learned their dictionary meanings.' What is wrong with that claim?",
    options: [
      "The model weights are untrained (randomly initialized with Seed 42), so cosine similarity reflects only geometric alignment of random numerical vectors",
      "Cosine similarity cannot be computed on 8-dimensional vectors",
      "Cosine similarity is always 0 unless tokens are adjacent",
      "Token embeddings are discarded before attention begins",
    ],
    hints: [
      "Check whether this educational model has been trained on a language corpus.",
      "Randomly initialized vectors still have valid, non-zero geometric angles.",
    ],
    correctAnswer: 0,
    explanation:
      "Cosine similarity is mathematically exact for these 8D vectors, but because the weights are untrained (initialized deterministically with Seed 42), it measures numerical vector alignment rather than learned semantics.",
    maxScore: 20,
  },
  {
    challengeId: "M02_Q4",
    missionId: "M02",
    concept: "3D Projection & Cosine Matrix Properties",
    type: "matrix_inspection",
    question:
      "Inspect the 8D Cosine Similarity Matrix in Embedding Universe. What exact value appears on every diagonal cell (comparing any non-zero token vector with itself)?",
    numericTolerance: 0.01,
    numericUnit: "cosine similarity",
    hints: [
      "Look along the top-left to bottom-right diagonal of the Cosine Similarity Matrix.",
      "What is cos(0°) when two vectors point in the exact same direction?",
    ],
    correctAnswer: 1.0,
    explanation:
      "Any non-zero vector compared to itself has angle 0°, so its cosine similarity is exactly +1.00.",
    maxScore: 20,
  },
  {
    challengeId: "M02_Q5",
    missionId: "M02",
    concept: "Embedding Table Parameter Count",
    type: "multiple_choice",
    question:
      "With vocabulary size V = 128 and embedding dimension D = 8, how many scalar parameters belong to the token embedding matrix E_token?",
    options: [
      "1,024 parameters (128 rows × 8 features per token)",
      "136 parameters (128 + 8)",
      "128 parameters (one scalar per vocabulary token)",
      "64 parameters (8 × 8)",
    ],
    hints: [
      "Multiply the number of rows (V = 128) by the width of each row (D = 8).",
    ],
    correctAnswer: 0,
    explanation:
      "E_token has shape [128, 8], containing 128 × 8 = 1,024 Float32 parameters out of the model's 4,064 total parameters.",
    maxScore: 20,
  },

  // ==========================================================================
  // M03 — Position Laboratory
  // ==========================================================================
  {
    challengeId: "M03_Q1",
    missionId: "M03",
    concept: "Why Positional Embeddings Exist",
    type: "multiple_choice",
    question:
      "Without positional embeddings, what would self-attention miss about a sequence of token embeddings?",
    options: [
      "The ordering of tokens—attention is permutation-equivariant without position signals",
      "The vocabulary size of the tokenizer",
      "The floating-point precision of matrix multiplication",
      "The number of neurons in the Feed-Forward layer",
    ],
    hints: [
      "Think about comparing 'The dog chased the cat' vs 'The cat chased the dog'.",
    ],
    correctAnswer: 0,
    explanation:
      "Dot-product attention compares vectors as a set without knowing which came first. Adding learned positional embeddings E_pos[i] injects explicit order information at each index i.",
    maxScore: 20,
  },
  {
    challengeId: "M03_Q2",
    missionId: "M03",
    concept: "Element-Wise Addition vs Concatenation",
    type: "debugging",
    question:
      "A student writes that combining an 8D token embedding and an 8D positional embedding creates a 16D vector. Why is that incorrect in this GPT-style Transformer?",
    options: [
      "They are added element-wise (X0[i] = E_token[t_i] + E_pos[i]), keeping the dimension fixed at D = 8",
      "Positional embeddings are 1-dimensional scalars, so the output is 9D",
      "Positional embeddings replace token embeddings completely",
      "Only the first token receives a positional embedding",
    ],
    hints: [
      "Inspect the element-wise addition table in Position Laboratory.",
    ],
    correctAnswer: 0,
    explanation:
      "Element-wise addition sums matching coordinates (d0..d7), preserving tensor shape [S, 8] rather than concatenating to 16 dimensions.",
    maxScore: 20,
  },
  {
    challengeId: "M03_Q3",
    missionId: "M03",
    concept: "Live Element-Wise Embedding Addition",
    type: "numerical",
    computationCheckKey: "M03_POSITION_SUM_D0",
    numericTolerance: 0.01,
    numericUnit: "(d0 value)",
    question:
      "From the current forward pass, what is dimension d0 of the combined embedding X₀[0] = E_token[t₀] + E_pos[0] (rounded to 2–4 decimals)?",
    hints: [
      "Select token #0 in Position Laboratory and read the '= X₀' value for row d0.",
      "Add E_token d0 and E_pos d0 for position #0.",
    ],
    correctAnswer: 0,
    explanation:
      "Each coordinate of X₀[0] is the exact sum of token #0's embedding coordinate and learned position #0's coordinate.",
    maxScore: 20,
  },
  {
    challengeId: "M03_Q4",
    missionId: "M03",
    concept: "Token Rearrangement Effect",
    type: "prediction",
    question:
      "If you swap token #1 and token #2 in Position Laboratory and recompute, what happens to token #1's token embedding E_token vs. its combined embedding X₀?",
    options: [
      "The token keeps the same E_token row, but gets a different E_pos row—so its combined vector X₀ and downstream outputs change",
      "Both E_token and E_pos stay identical, so logits never change",
      "The tokenizer changes the token's vocabulary ID to match its new index",
      "Swapping tokens only changes Block 1, never Block 0",
    ],
    hints: [
      "Try clicking 'Swap adjacent tokens' in Position Laboratory and watch the L2 shift.",
    ],
    correctAnswer: 0,
    explanation:
      "Moving a token to a new index pairs its unchanged E_token row with a new E_pos[i] row, altering X₀ and cascading through attention and final logits.",
    maxScore: 20,
  },
  {
    challengeId: "M03_Q5",
    missionId: "M03",
    concept: "Context Window Bound From E_position",
    type: "multiple_choice",
    question:
      "Why does this miniature Transformer enforce a strict maximum sequence length of 16 tokens?",
    options: [
      "The learned absolute positional embedding table E_position only has 16 rows ([16, 8]), one for each index 0–15",
      "JavaScript arrays cannot hold more than 16 numbers",
      "The tokenizer can only output at most 16 distinct vocabulary IDs",
      "Attention scores become negative after position 15",
    ],
    hints: [
      "Look at the shape of E_position in Position Laboratory: [16, 8].",
    ],
    correctAnswer: 0,
    explanation:
      "Learned absolute positional embeddings allocate one row per sequence position (indices 0 through 15), fixing the hard context window limit at maxS = 16.",
    maxScore: 20,
  },

  // ==========================================================================
  // M04 — Attention Arena
  // ==========================================================================
  {
    challengeId: "M04_Q1",
    missionId: "M04",
    concept: "Attention Score Scaling (1 / √d_h)",
    type: "multiple_choice",
    question:
      "Why do we divide attention dot-product scores by √d_h (here √4 = 2) before softmax?",
    options: [
      "To stabilize the scale of dot products so softmax does not saturate into extreme near-one-hot weights",
      "To increase the embedding dimension from 8 to 16",
      "To zero out future tokens in the causal mask",
      "To normalize Value vectors to unit length",
    ],
    hints: [
      "Large positive or negative logits push exp() to extreme ratios in softmax.",
    ],
    correctAnswer: 0,
    explanation:
      "Dot products grow in variance proportionally to head dimension d_h. Dividing by √d_h keeps scores well-scaled before softmax.",
    maxScore: 20,
  },
  {
    challengeId: "M04_Q2",
    missionId: "M04",
    concept: "Live Attention Weight Inspection",
    type: "matrix_inspection",
    computationCheckKey: "M04_PIZZA_WEIGHT_POS0",
    numericTolerance: 0.02,
    numericUnit: "(probability 0–1)",
    question:
      "Inspect Block 0, Head 0 attention weights for token #1 (e.g., ' pizza' in 'The pizza is delicious.'). What attention weight (0 to 1) does token #1 assign to token #0?",
    hints: [
      "Open M04 Attention Arena on Block 0, Head 0, select token #1, and read column #0 in the Softmax row.",
      "For 'The pizza is delicious.', token #1 assigns approximately 0.6766 (67.7%) to 'The'.",
    ],
    correctAnswer: 0.6766,
    explanation:
      "In causal attention, token #1 can attend only to positions 0 and 1. Softmax over the two unmasked scaled scores produces the exact live weight on position #0.",
    maxScore: 20,
  },
  {
    challengeId: "M04_Q3",
    missionId: "M04",
    concept: "Self-Attention Pipeline Sequence",
    type: "drag_drop",
    question:
      "Order the core stages of single-head causal self-attention from input projection to head output:",
    orderItems: [
      "Apply softmax to obtain attention weights summing to 1",
      "Project normalized input into Query, Key, and Value",
      "Compute weighted sum of Value vectors",
      "Compute Q·K^T / √d_h and add causal mask",
    ],
    hints: [
      "Q, K, and V must be projected first; Value aggregation happens last.",
    ],
    correctAnswer: [
      "Project normalized input into Query, Key, and Value",
      "Compute Q·K^T / √d_h and add causal mask",
      "Apply softmax to obtain attention weights summing to 1",
      "Compute weighted sum of Value vectors",
    ],
    explanation:
      "Self-attention projects Q/K/V, computes scaled dot-product compatibility scores with causal masking, normalizes via softmax, and aggregates Value vectors using those weights.",
    maxScore: 20,
  },
  {
    challengeId: "M04_Q4",
    missionId: "M04",
    concept: "Query Scaling Sensitivity",
    type: "prediction",
    question:
      "In Attention Arena Experiment Mode, if you scale W_Q upward (e.g., 2×) while keeping W_K fixed, what happens to the unmasked attention distribution?",
    options: [
      "Scaled Q·K scores grow in magnitude, sharpening softmax weights toward the highest-scoring visible key",
      "Future masked tokens become visible with non-zero weights",
      "All weights become uniform (50% / 50%)",
      "Baseline model weights are permanently overwritten",
    ],
    hints: [
      "Scaling Q multiplies Q·K scores just like lowering softmax temperature.",
    ],
    correctAnswer: 0,
    explanation:
      "Increasing Query scale amplifies differences between unmasked Q·K scores, sharpening the softmax distribution while future positions remain strictly 0 and baseline parameters stay isolated.",
    maxScore: 20,
  },
  {
    challengeId: "M04_Q5",
    missionId: "M04",
    concept: "Query, Key, and Value Roles",
    type: "multiple_choice",
    question:
      "Inside single-head self-attention, which projected vectors actually supply the content blended together using the softmax attention weights?",
    options: [
      "The Value (V) vectors—softmax weights act as mixing coefficients over V",
      "Only the Query (Q) vectors",
      "Only the raw integer token IDs",
      "The causal mask matrix M",
    ],
    hints: [
      "Look at the final multiplication in Attention(Q, K, V) = softmax(Q K^T / √d_h + M) · V.",
    ],
    correctAnswer: 0,
    explanation:
      "Queries and Keys compute compatibility weights via softmax, while the weighted sum A · V blends the Value vectors to produce the contextual head output.",
    maxScore: 20,
  },

  // ==========================================================================
  // M05 — Causal Masking Chamber
  // ==========================================================================
  {
    challengeId: "M05_Q1",
    missionId: "M05",
    concept: "Why −∞ Instead of 0",
    type: "debugging",
    question:
      "A buggy implementation sets future attention scores (j > i) to 0.0 instead of −∞ before softmax. Why does that leak future token information?",
    options: [
      "Because exp(0) = 1 > 0, so future positions still receive positive attention probability after softmax",
      "Because 0.0 causes division by zero in softmax",
      "Because 0.0 is larger than +∞ in Float32",
      "Because causal masking is supposed to happen after Value aggregation",
    ],
    hints: [
      "Evaluate exp(0) versus exp(−∞).",
    ],
    correctAnswer: 0,
    explanation:
      "exp(0) = 1, giving future keys positive weight! Only −∞ evaluates to exp(−∞) = 0, guaranteeing zero attention weight and zero future-token leakage.",
    maxScore: 20,
  },
  {
    challengeId: "M05_Q2",
    missionId: "M05",
    concept: "Blocked Future Token Count",
    type: "matrix_inspection",
    computationCheckKey: "M05_BLOCKED_FUTURE_COUNT",
    numericTolerance: 0,
    numericUnit: "blocked tokens",
    question:
      "For the current sentence of length S, how many future token positions (j > 1) are blocked with −∞ when inspecting query row i = 1?",
    hints: [
      "For query index i = 1, visible positions are j = 0 and j = 1 (2 tokens), so blocked count = S − 2.",
      "Look at the 'Blocked Future Positions' card in Causal Masking Chamber with token #1 selected.",
    ],
    correctAnswer: 3,
    explanation:
      "At query index i = 1, positions 0 and 1 are allowed (mask 0) and all remaining S − 2 future positions receive −∞ (3 blocked tokens for a 5-token sentence).",
    maxScore: 20,
  },
  {
    challengeId: "M05_Q3",
    missionId: "M05",
    concept: "Causal Mask Matrix Structure",
    type: "multiple_select",
    question:
      "Select ALL properties that hold for a valid decoder-only causal attention mask M ∈ {0, −∞}^(S×S):",
    options: [
      "All diagonal entries (j = i) are 0 so every token can attend to itself",
      "All upper-triangular entries (j > i) are −∞ so future tokens are blocked",
      "Row 0 (the first token) always places 100% of its attention weight on position 0",
      "The final token (i = S − 1) is completely masked out",
    ],
    hints: [
      "Inspect row #0 and the last row of the S×S mask table in Causal Masking Chamber.",
    ],
    correctAnswer: [0, 1, 2],
    explanation:
      "Lower-triangular + diagonal entries (j ≤ i) are 0, strict upper-triangular entries (j > i) are −∞, and row 0 has only one unmasked entry so its weight on j = 0 is always 1.0.",
    maxScore: 20,
  },
  {
    challengeId: "M05_Q4",
    missionId: "M05",
    concept: "Future-Token Invariance",
    type: "prediction",
    question:
      "Suppose you append extra words to the end of 'The pizza' to form 'The pizza is delicious.'. How do the hidden representations of 'The' and ' pizza' change?",
    options: [
      "They remain bit-for-bit identical (zero difference) because causal masking prevents earlier tokens from seeing later ones",
      "They shift slightly because final softmax normalizes over the whole sentence",
      "Only token #0 stays identical while token #1 changes",
      "Both vectors double in magnitude because sequence length grew",
    ],
    hints: [
      "Can token #0 or #1 ever attend to positions 2, 3, or 4?",
    ],
    correctAnswer: 0,
    explanation:
      "Causal masking guarantees prefix invariance: appending future tokens cannot change any earlier token's representations in a decoder-only Transformer.",
    maxScore: 20,
  },
  {
    challengeId: "M05_Q5",
    missionId: "M05",
    concept: "Softmax Row Normalization Under Masking",
    type: "multiple_choice",
    question:
      "After applying the causal mask and row-wise softmax to query row i, what must the sum of attention weights across all visible positions j ≤ i equal?",
    options: [
      "Exactly 1.0, because all future positions j > i become 0 and softmax normalizes the remaining visible scores",
      "It shrinks below 1.0 whenever future tokens are masked",
      "It equals i + 1 for query row i",
      "It equals 0.5 because half the matrix is masked",
    ],
    hints: [
      "Remember that exp(−∞) = 0 contributes nothing to the softmax denominator.",
    ],
    correctAnswer: 0,
    explanation:
      "Masked future entries evaluate to exp(−∞) = 0, so softmax distributes 100% of probability mass (sum = 1.0) exclusively across visible positions j ≤ i.",
    maxScore: 20,
  },

  // ==========================================================================
  // M06 — Multi-Head Control Room
  // ==========================================================================
  {
    challengeId: "M06_Q1",
    missionId: "M06",
    concept: "Head Splitting Dimensions",
    type: "multiple_choice",
    question:
      "With model dimension D = 8 and H = 2 attention heads, what is the shape of each individual head's Query, Key, and Value matrices for a sequence of length S?",
    options: [
      "[S, 4] because d_h = D / H = 8 / 2 = 4",
      "[S, 8] because both heads operate on the full 8D vector",
      "[S, 16] because heads double the embedding size",
      "[2, 8] independent of sequence length S",
    ],
    hints: [
      "Head 0 uses dimensions d0–d3 and Head 1 uses dimensions d4–d7.",
    ],
    correctAnswer: 0,
    explanation:
      "Splitting D = 8 across H = 2 heads gives head dimension d_h = 4, so each head operates on [S, 4] matrices.",
    maxScore: 20,
  },
  {
    challengeId: "M06_Q2",
    missionId: "M06",
    concept: "Concatenated Multi-Head Dimension",
    type: "numerical",
    computationCheckKey: "M06_CONCAT_DIM",
    numericTolerance: 0,
    numericUnit: "dimensions",
    question:
      "After Head 0 produces O^(0) ∈ R^4 and Head 1 produces O^(1) ∈ R^4 for a token, what is the dimension of Concat(O^(0), O^(1))?",
    hints: [
      "Concatenation stacks Head 0's 4 numbers next to Head 1's 4 numbers.",
    ],
    correctAnswer: 8,
    explanation:
      "Concatenating H = 2 heads of width d_h = 4 restores the full model dimension D = 8.",
    maxScore: 20,
  },
  {
    challengeId: "M06_Q3",
    missionId: "M06",
    concept: "Role of Output Projection W_O",
    type: "multiple_choice",
    question:
      "Why does Multi-Head Attention apply a learned linear projection W_O + b_O after concatenating Head 0 and Head 1?",
    options: [
      "Concatenation merely places head slices side-by-side; W_O linearly mixes information across both heads into a unified 8D update",
      "W_O removes the causal mask from Head 1",
      "W_O converts the 8D vector directly into 128 vocabulary probabilities",
      "W_O is only used during training and skipped during inference",
    ],
    hints: [
      "Compare the Concat vector and the Projected Attention Output vector in M06.",
    ],
    correctAnswer: 0,
    explanation:
      "Without W_O, dimensions d0–d3 and d4–d7 would never interact inside attention. W_O ∈ R^(8×8) combines signals across all heads.",
    maxScore: 20,
  },
  {
    challengeId: "M06_Q4",
    missionId: "M06",
    concept: "Interpreting Untrained Multi-Head Patterns",
    type: "debugging",
    question:
      "Inspecting Head 0 and Head 1 heatmaps in this untrained Seed-42 model shows different attention weights. Which conclusion is scientifically accurate?",
    options: [
      "Each head uses distinct weight slices producing different numerical patterns, though untrained weights do not yet encode learned grammar vs. semantics",
      "Head 0 is hardcoded for syntax and Head 1 is hardcoded for meaning",
      "Different weights indicate a bug because both heads must always be identical",
      "Head 1 ignores causal masking so it can focus on future tokens",
    ],
    hints: [
      "Remember that this miniature model uses deterministic untrained weights (Seed 42).",
    ],
    correctAnswer: 0,
    explanation:
      "Separate projection slices naturally yield distinct numerical attention patterns per head, while linguistic specialization only emerges after training on data.",
    maxScore: 20,
  },
  {
    challengeId: "M06_Q5",
    missionId: "M06",
    concept: "Head Ablation Impact",
    type: "prediction",
    question:
      "In Multi-Head Control Room, if you ablate (zero out) Head 0 while keeping Head 1 active, what happens to the concatenated vector and output projection W_O?",
    options: [
      "Head 0's 4D slice (d0–d3) becomes zeros while Head 1 (d4–d7) still flows through W_O, shifting the final 8D attention output",
      "Both heads become zeros and the entire Transformer crashes with NaN",
      "Head 1 automatically expands from 4D to 8D to replace Head 0",
      "The final 8D attention output stays bit-for-bit identical",
    ],
    hints: [
      "Try clicking 'Ablate Head 0' in M06 Multi-Head Control Room and watch the L2 delta.",
    ],
    correctAnswer: 0,
    explanation:
      "Zeroing Head 0 removes its 4D contribution from Concat(O^(0), O^(1)); W_O still projects Head 1's active slice into 8D, producing a measurable shift from baseline.",
    maxScore: 20,
  },

  // ==========================================================================
  // M07 — Transformer Block Laboratory
  // ==========================================================================
  {
    challengeId: "M07_Q1",
    missionId: "M07",
    concept: "Pre-LayerNorm Block Pipeline",
    type: "drag_drop",
    question:
      "Arrange the exact execution sequence of a Pre-LayerNorm Transformer Block (Block 0 or Block 1):",
    orderItems: [
      "Residual 2: X₂ = X₁ + FFN(LN2(X₁))",
      "LN1(X) → Causal Multi-Head Attention",
      "Residual 1: X₁ = X + MHA(LN1(X))",
      "LN2(X₁) → Position-Wise Feed-Forward Network",
    ],
    hints: [
      "Attention + Residual 1 happens before the Feed-Forward sub-layer + Residual 2.",
    ],
    correctAnswer: [
      "LN1(X) → Causal Multi-Head Attention",
      "Residual 1: X₁ = X + MHA(LN1(X))",
      "LN2(X₁) → Position-Wise Feed-Forward Network",
      "Residual 2: X₂ = X₁ + FFN(LN2(X₁))",
    ],
    explanation:
      "Pre-LN normalizes before each sub-layer and adds each sub-layer's output directly onto the clean residual stream: X → X₁ → X₂.",
    maxScore: 20,
  },
  {
    challengeId: "M07_Q2",
    missionId: "M07",
    concept: "Live Residual 1 Verification",
    type: "numerical",
    computationCheckKey: "M07_RESIDUAL1_D0",
    numericTolerance: 0.01,
    numericUnit: "(d0 value)",
    question:
      "In Block 0 for token #0, what is dimension d0 of Residual 1 (X₁[0][d0] = X[0][d0] + MHA[0][d0]) in the active forward pass?",
    hints: [
      "Open M07 Transformer Block Lab on Block 0, select token #0, and click stage '4. Residual 1'.",
    ],
    correctAnswer: 0,
    explanation:
      "Residual 1 adds the unnormalized block input X directly to the Multi-Head Attention output coordinate-by-coordinate.",
    maxScore: 20,
  },
  {
    challengeId: "M07_Q3",
    missionId: "M07",
    concept: "Pre-LayerNorm & Residual Benefits",
    type: "multiple_select",
    question:
      "Select ALL accurate facts about Pre-LayerNorm and residual skip connections in this architecture:",
    options: [
      "LayerNorm normalizes across each token's 8 features independently using population variance and ε = 1e-5",
      "Residual skip connections preserve an identity pathway so sub-layers compute incremental updates",
      "Block 1's input tensor is the exact final residual output X₂ of Block 0",
      "LayerNorm averages across different tokens in the sequence, mixing future tokens into past ones",
    ],
    hints: [
      "Does LayerNorm normalize across features (D=8) or across sequence positions (S)?",
    ],
    correctAnswer: [0, 1, 2],
    explanation:
      "LayerNorm operates strictly per token across its D = 8 features (never mixing across tokens), residuals preserve the identity path, and blocks stack sequentially.",
    maxScore: 20,
  },
  {
    challengeId: "M07_Q4",
    missionId: "M07",
    concept: "LayerNorm Scope Debugging",
    type: "debugging",
    question:
      "Why would normalizing across the sequence dimension (Batch/Sequence Norm) instead of across each token's feature dimension break a causal decoder?",
    options: [
      "Normalizing across sequence positions would use future tokens' statistics to alter earlier tokens, violating causality",
      "Because Float32 cannot compute averages over more than 8 numbers",
      "Because sequence normalization removes positional embeddings",
      "It would not affect causality at all",
    ],
    hints: [
      "If token #0's mean depended on token #4, token #0 would change when token #4 changes.",
    ],
    correctAnswer: 0,
    explanation:
      "LayerNorm computes μ and σ² strictly inside each individual token's 8D feature vector, preserving 100% future-token invariance.",
    maxScore: 20,
  },
  {
    challengeId: "M07_Q5",
    missionId: "M07",
    concept: "Independent Block Weights Across Layers",
    type: "multiple_choice",
    question:
      "Do Transformer Block 0 and Transformer Block 1 share the same LayerNorm, Attention, and Feed-Forward weights in this architecture?",
    options: [
      "No—each of the 2 Transformer blocks has its own independent set of weights (872 parameters per block)",
      "Yes—Block 1 reuses Block 0's exact weights to save memory",
      "Only the FFN weights are shared while Attention weights differ",
      "Block 1 has no weights and only copies Block 0's output",
    ],
    hints: [
      "Recall that the two Transformer blocks account for 1,744 = 2 × 872 distinct parameters.",
    ],
    correctAnswer: 0,
    explanation:
      "Each Transformer layer maintains its own independent LayerNorm, Q/K/V/O attention, and FFN parameters (872 per block × 2 blocks = 1,744 parameters).",
    maxScore: 20,
  },

  // ==========================================================================
  // M08 — Feed-Forward Processing Room
  // ==========================================================================
  {
    challengeId: "M08_Q1",
    missionId: "M08",
    concept: "FFN Hidden Expansion Width",
    type: "numerical",
    computationCheckKey: "M08_FFN_HIDDEN_DIM",
    numericTolerance: 0,
    numericUnit: "neurons",
    question:
      "In this miniature Transformer (D = 8), how many hidden neurons (F = 4 × D) does the Feed-Forward network expand each token vector into before applying GELU?",
    hints: [
      "Count the neurons (n0..n31) in the Feed-Forward Processing Room.",
    ],
    correctAnswer: 32,
    explanation:
      "The standard 4× Transformer FFN expansion projects each 8D token vector to F = 32 hidden neurons via W₁ ∈ R^(8×32) + b₁, applies GELU, and compresses back to 8D via W₂ ∈ R^(32×8) + b₂.",
    maxScore: 20,
  },
  {
    challengeId: "M08_Q2",
    missionId: "M08",
    concept: "Position-Wise Independence",
    type: "multiple_choice",
    question:
      "Does the Feed-Forward Network mix information between different token positions in the sentence?",
    options: [
      "No—it applies the exact same W₁, b₁, GELU, W₂, b₂ transformation independently to each token vector",
      "Yes—each of the 32 neurons attends to all previous tokens",
      "Only in Block 1, not in Block 0",
      "Only when temperature is greater than 1.0",
    ],
    hints: [
      "In a Transformer block, which sub-layer mixes across tokens vs. within each token?",
    ],
    correctAnswer: 0,
    explanation:
      "Self-attention is the only layer that mixes across sequence positions; the FFN is strictly position-wise, transforming each token's 8D vector independently.",
    maxScore: 20,
  },
  {
    challengeId: "M08_Q3",
    missionId: "M08",
    concept: "GELU Non-Linearity Behavior",
    type: "multiple_choice",
    question:
      "How does GELU behave on slightly negative pre-activation values (for example, h = −0.5) compared to ReLU?",
    options: [
      "GELU smoothly dampens small negative values near zero (allowing a slight negative dip) instead of hard-clamping at 0",
      "GELU flips all negative values to large positive numbers",
      "GELU acts identically to a linear identity function GELU(h) = h",
      "GELU turns negative values into −∞",
    ],
    hints: [
      "Look at the SVG GELU curve in M08 Feed-Forward Room just left of h = 0.",
    ],
    correctAnswer: 0,
    explanation:
      "Unlike ReLU's sharp corner at 0, GELU weights inputs smoothly by their Gaussian cumulative probability, gently suppressing negative values without a hard cutoff.",
    maxScore: 20,
  },
  {
    challengeId: "M08_Q4",
    missionId: "M08",
    concept: "Why Non-Linearity Is Required",
    type: "prediction",
    question:
      "If you removed GELU between W₁ and W₂ (leaving only (x W₁) W₂), what would happen mathematically to the two-layer Feed-Forward network?",
    options: [
      "The two matrix multiplications would collapse into a single linear matrix W = W₁ W₂, losing non-linear expressivity",
      "The output dimension would stay stuck at 32",
      "The network would violate causal masking",
      "All output values would become NaN",
    ],
    hints: [
      "Matrix multiplication is associative: (x W₁) W₂ = x (W₁ W₂).",
    ],
    correctAnswer: 0,
    explanation:
      "Without a non-linear activation like GELU, stacked linear layers collapse into a single linear map and cannot represent non-linear feature interactions.",
    maxScore: 20,
  },
  {
    challengeId: "M08_Q5",
    missionId: "M08",
    concept: "FFN Matrix Shapes",
    type: "multiple_choice",
    question:
      "In this model's Feed-Forward Network (D = 8, F = 32), what are the exact weight matrix shapes of the expansion layer W₁ and projection layer W₂?",
    options: [
      "W₁ has shape [8, 32] and W₂ has shape [32, 8]",
      "W₁ has shape [32, 32] and W₂ has shape [8, 8]",
      "W₁ has shape [8, 128] and W₂ has shape [128, 8]",
      "W₁ has shape [16, 8] and W₂ has shape [8, 16]",
    ],
    hints: [
      "Multiplying [S, 8] by W₁ must yield [S, 32], and multiplying [S, 32] by W₂ must return [S, 8].",
    ],
    correctAnswer: 0,
    explanation:
      "Matrix dimensions match inner axes: [S, 8] · [8, 32] → [S, 32] for hidden expansion, followed by [S, 32] · [32, 8] → [S, 8] back to model dimension D = 8.",
    maxScore: 20,
  },

  // ==========================================================================
  // M09 — Prediction Terminal
  // ==========================================================================
  {
    challengeId: "M09_Q1",
    missionId: "M09",
    concept: "Logits vs. Softmax Probabilities",
    type: "multiple_choice",
    question:
      "What is the fundamental difference between raw logits (z) and softmax probabilities (P) over the 128-token vocabulary?",
    options: [
      "Logits are unbounded real scores (negative or positive); softmax converts them into non-negative probabilities in [0, 1] that sum to 1",
      "Logits are always integers from 0 to 127; probabilities are raw text strings",
      "Logits sum to 1; probabilities are unbounded",
      "There is no difference—they are two names for the same vector",
    ],
    hints: [
      "Compare the 'Raw Logit z[v]' and 'Softmax P(v)' columns in Prediction Terminal.",
    ],
    correctAnswer: 0,
    explanation:
      "Vocabulary projection outputs unbounded real-valued logits z ∈ R^128. Softmax exponentiates and normalizes them into a valid probability distribution summing to 1.0.",
    maxScore: 20,
  },
  {
    challengeId: "M09_Q2",
    missionId: "M09",
    concept: "Vocabulary Probability Conservation",
    type: "numerical",
    computationCheckKey: "M09_PROBABILITY_SUM",
    numericTolerance: 0.005,
    numericUnit: "(sum over 128 tokens)",
    question:
      "Across all 128 tokens in the educational vocabulary, what exact value must the sum of softmax probabilities Σ P(v) equal?",
    hints: [
      "Check the 'Σ P(v) =' readout in the Top-10 table header of Prediction Terminal.",
    ],
    correctAnswer: 1.0,
    explanation:
      "By definition of softmax, probabilities across all V = 128 vocabulary entries are non-negative and sum to exactly 1.000000.",
    maxScore: 20,
  },
  {
    challengeId: "M09_Q3",
    missionId: "M09",
    concept: "Temperature Scaling Effect",
    type: "prediction",
    question:
      "In Prediction Terminal, if you lower Softmax Temperature from T = 1.50 down to T = 0.25, what happens to the probability distribution and its entropy?",
    options: [
      "The distribution sharpens around the highest-logit token and entropy (in bits) decreases",
      "The distribution flattens toward uniform 1/128 and entropy increases",
      "The raw logits z themselves change because the Transformer blocks rerun",
      "The greedy argmax token changes to a different vocabulary ID",
    ],
    hints: [
      "Move the Temperature slider in M09 from 1.50 to 0.25 and observe the Entropy readout.",
    ],
    correctAnswer: 0,
    explanation:
      "Dividing logits by a smaller T < 1 magnifies gaps between logits, concentrating probability mass onto the top candidates and reducing entropy—without changing raw logits or the argmax rank order.",
    maxScore: 20,
  },
  {
    challengeId: "M09_Q4",
    missionId: "M09",
    concept: "Final-Position Projection",
    type: "multiple_choice",
    question:
      "Which token position's Final LayerNorm hidden state is projected through W_vocab [8 × 128] to predict the next token after the prompt?",
    options: [
      "Only the final sequence position (index S − 1), because causal attention lets it summarize all preceding tokens",
      "Only position 0 (the first token)",
      "The element-wise product of all S positions",
      "A randomly chosen position controlled by the sampling seed",
    ],
    hints: [
      "Look at the 'Final LayerNorm State h_last = FinalLN(H)[#S-1]' card in M09.",
    ],
    correctAnswer: 0,
    explanation:
      "Because of causal masking, only the last token position (S − 1) has attended to the entire prompt, so h_last = FinalLN(H)[S − 1] produces the next-token logits.",
    maxScore: 20,
  },
  {
    challengeId: "M09_Q5",
    missionId: "M09",
    concept: "Untrained Prediction Honesty",
    type: "debugging",
    question:
      "Why might this Seed-42 model assign a higher next-token probability to punctuation or an unexpected word after 'The pizza is delicious.'?",
    options: [
      "Its 4,064 parameters are deterministically initialized and untrained, so logits demonstrate exact Transformer math rather than trained language statistics",
      "The softmax equation is inverted in Prediction Terminal",
      "The model ignores the final LayerNorm output",
      "Vocabulary projection randomly shuffles token IDs on every run",
    ],
    hints: [
      "Remember the model transparency notice: trained = false, Seed = 42.",
    ],
    correctAnswer: 0,
    explanation:
      "This miniature Transformer uses deterministic, untrained Seed-42 weights so every numerical step is reproducible and inspectable—fluency requires training on a corpus.",
    maxScore: 20,
  },

  // ==========================================================================
  // M10 — Generation Simulator
  // ==========================================================================
  {
    challengeId: "M10_Q1",
    missionId: "M10",
    concept: "Autoregressive Loop Mechanics",
    type: "drag_drop",
    question:
      "Order the steps of one autoregressive generation cycle in Generation Simulator (without KV caching):",
    orderItems: [
      "Append the selected token ID to the sequence and repeat",
      "Run a full causal forward pass over the current token sequence",
      "Select next token via greedy argmax or temperature sampling",
      "Check stopping conditions (EOS, maxNewTokens, or context limit 16)",
    ],
    hints: [
      "Each step begins with a forward pass and ends by checking whether to stop.",
    ],
    correctAnswer: [
      "Run a full causal forward pass over the current token sequence",
      "Select next token via greedy argmax or temperature sampling",
      "Append the selected token ID to the sequence and repeat",
      "Check stopping conditions (EOS, maxNewTokens, or context limit 16)",
    ],
    explanation:
      "Autoregressive generation feeds the growing token list through a full forward pass, picks one next token, appends it, and stops on EOS, maxNewTokens, or the 16-token context boundary.",
    maxScore: 20,
  },
  {
    challengeId: "M10_Q2",
    missionId: "M10",
    concept: "Maximum Context Window Limit",
    type: "numerical",
    computationCheckKey: "M10_MAX_CONTEXT_LEN",
    numericTolerance: 0,
    numericUnit: "tokens",
    question:
      "What is the maximum total sequence length (context window) supported by this miniature Transformer before generation must terminate with 'context_limit'?",
    hints: [
      "Look at the 'Context Window: S / 16' progress meter in Generation Simulator.",
    ],
    correctAnswer: 16,
    explanation:
      "Because the learned positional embedding matrix has shape [16, 8], the model supports at most 16 tokens total and terminates safely with 'context_limit' when that boundary is reached.",
    maxScore: 20,
  },
  {
    challengeId: "M10_Q3",
    missionId: "M10",
    concept: "Stopping Conditions",
    type: "multiple_select",
    question:
      "Select ALL valid stopping conditions implemented in Generation Simulator:",
    options: [
      "The model emits the End-of-Sequence token <EOS> (ID 3)",
      "The requested maxNewTokens budget has been generated",
      "The total sequence reaches the 16-token context window limit",
      "A 30-second countdown timer expires",
    ],
    hints: [
      "Check the finish-reason states in Generation Simulator.",
    ],
    correctAnswer: [0, 1, 2],
    explanation:
      "Generation stops cleanly on 'eos', 'max_tokens', or 'context_limit' (16 tokens)—never on an arbitrary countdown timer.",
    maxScore: 20,
  },
  {
    challengeId: "M10_Q4",
    missionId: "M10",
    concept: "Full Forward Pass Without KV Cache",
    type: "debugging",
    question:
      "In this educational Generation Simulator (no KV cache), a prompt has 5 tokens and generates 3 new tokens. How many full forward passes execute and what are their input lengths?",
    options: [
      "3 full forward passes with input lengths 5, 6, and 7",
      "1 single forward pass that outputs all 3 tokens simultaneously",
      "3 forward passes that each feed only 1 token (length 1, 1, 1)",
      "8 forward passes (one per embedding dimension)",
    ],
    hints: [
      "Click through Steps #1, #2, and #3 in the Generation Timeline Replay and check 'Input S ='.",
    ],
    correctAnswer: 0,
    explanation:
      "Without a KV cache, every generated token requires a full causal forward pass over the growing sequence: length 5 → predicts token #6; length 6 → predicts token #7; length 7 → predicts token #8.",
    maxScore: 20,
  },
  {
    challengeId: "M10_Q5",
    missionId: "M10",
    concept: "Greedy Decoding vs. Seeded Sampling",
    type: "multiple_choice",
    question:
      "How does greedy decoding differ from temperature sampling when selecting the next token at each generation step?",
    options: [
      "Greedy decoding always picks the highest-probability token (breaking ties by lowest ID), whereas sampling draws stochastically using the seeded PRNG over softmax(logits / T)",
      "Greedy decoding skips the Transformer blocks and picks token ID 0",
      "Sampling ignores the softmax probabilities and chooses uniformly from 0–127",
      "Greedy decoding requires a KV cache while sampling does not",
    ],
    hints: [
      "Compare switching between 'Greedy (argmax)' and 'Seeded Sampling' in M10 Generation Simulator.",
    ],
    correctAnswer: 0,
    explanation:
      "Greedy decoding deterministically selects argmax_v P(v) (lowest ID on ties), while seeded sampling draws from the temperature-scaled softmax distribution using Mulberry32.",
    maxScore: 20,
  },
];

export function getChallengesForMission(missionId: MissionId): ChallengeDefinition[] {
  return CHALLENGES.filter((c) => c.missionId === missionId);
}

export function getChallengeById(challengeId: ChallengeId): ChallengeDefinition | undefined {
  return CHALLENGES.find((c) => c.challengeId === challengeId);
}
