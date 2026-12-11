import { MissionDefinition, MissionId } from "../../shared/types";

export const DEFAULT_SENTENCE = "The pizza is delicious.";

export const EXAMPLE_SENTENCES = [
  "The pizza is delicious.",
  "The dog bites the man.",
  "The man bites the dog.",
  "Hello, world!",
  "The cat sat on the mat.",
] as const;

export const MISSIONS: MissionDefinition[] = [
  {
    missionId: "M01",
    order: 1,
    title: "Token Factory",
    shortTitle: "Tokens",
    subtitle: "Convert raw text into subword tokens and vocabulary IDs",
    description:
      "Follow a sentence as an educational BPE-inspired tokenizer splits text into subword units and assigns deterministic vocabulary IDs.",
    accent: "cyan",
    prerequisites: [],
    achievementId: "A01",
    xpReward: 100,
    totalChallenges: 4,
    learningObjectives: [
      "Distinguish human words from subword tokens",
      "Trace deterministic BPE merge steps and vocabulary lookup",
      "Understand special tokens (PAD, UNK, BOS, EOS) and context limits",
    ],
    primaryFormula: "\\text{Text} \\xrightarrow{\\text{BPE}} [t_0, t_1, \\dots, t_{S-1}], \\quad t_i \\in [0, 127]",
    tensorFlow: {
      inputShape: "string (raw text)",
      outputShape: "Token IDs [S]",
    },
    steps: [
      {
        stepId: "M01_S01",
        title: "Splitting Text Into Units",
        concept: "Tokenization",
        problemSolved:
          "Neural networks only operate on numbers, so text must be broken into discrete symbols before any math can happen.",
        analogy:
          "Like breaking a Lego model into standard cataloged bricks before sorting them into numbered bins.",
        misconception:
          "Tokens are not always whole words—punctuation, leading spaces, and rare words can become separate subword tokens.",
        explanations: {
          explorer:
            "A Transformer cannot read letters directly. First, the Token Factory chops your sentence into compact pieces called tokens and looks up an ID number for each piece.",
          investigator:
            "Our educational BPE tokenizer splits text into initial symbols, merges frequent adjacent pairs by rank order, and maps each resulting piece to an integer index in a 128-entry vocabulary.",
          architect:
            "Deterministic byte/character-level BPE over V = 128 entries (PAD=0, UNK=1, BOS=2, EOS=3). Preserves exact character startOffset/endOffset spans and enforces 1 <= S <= 16 without silent truncation.",
        },
        formula: "T = \\text{Tokenize}(\\text{text}) \\in \\{0, \\dots, V-1\\}^{S}",
        inputShape: "string",
        outputShape: "[S]",
        computationOperation: "TOKENIZE",
      },
    ],
  },
  {
    missionId: "M02",
    order: 2,
    title: "Embedding Universe",
    shortTitle: "Embeddings",
    subtitle: "Map discrete token IDs to continuous 8D vectors",
    description:
      "Inspect how each token ID retrieves a dense numerical row from the embedding matrix and compare vectors with cosine similarity.",
    accent: "purple",
    prerequisites: ["M01"],
    achievementId: "A02",
    xpReward: 120,
    totalChallenges: 4,
    learningObjectives: [
      "Perform matrix row lookup from token IDs",
      "Inspect 8-dimensional embedding vectors and their shape [S, 8]",
      "Distinguish 2D/3D visual projections from full embedding space",
    ],
    primaryFormula: "X_{\\text{token}}[i] = E_{\\text{token}}[t_i] \\in \\mathbb{R}^{8}",
    tensorFlow: {
      inputShape: "Token IDs [S]",
      outputShape: "Token Embeddings [S, 8]",
    },
    steps: [
      {
        stepId: "M02_S01",
        title: "Embedding Matrix Lookup",
        concept: "Token Embeddings",
        problemSolved:
          "Arbitrary integer IDs carry no notion of similarity or continuous features for matrix multiplication.",
        analogy:
          "Like looking up a city's coordinates on a map instead of treating its postal code as a physical quantity.",
        misconception:
          "A 3D scatter plot is only a low-dimensional projection—our miniature model actually uses 8 dimensions per token.",
        explanations: {
          explorer:
            "Every token ID unlocks a unique list of 8 numbers called a vector. These numbers give each token coordinates inside a mathematical space.",
          investigator:
            "The embedding matrix E_token has shape [128, 8]. Indexing row t_i produces an 8-feature vector, yielding an [S, 8] matrix for the sequence.",
          architect:
            "Row-major Float32 lookup E_token ∈ R^(128×8), initialized deterministically via Mulberry32 U(-0.1, 0.1). Cosine similarity measures angular alignment between token vectors.",
        },
        formula: "X_{\\text{token}} = E_{\\text{token}}[T] \\in \\mathbb{R}^{S \\times 8}",
        inputShape: "[S]",
        outputShape: "[S, 8]",
        computationOperation: "TOKEN_EMBEDDING_LOOKUP",
      },
    ],
  },
  {
    missionId: "M03",
    order: 3,
    title: "Position Laboratory",
    shortTitle: "Positions",
    subtitle: "Inject sequence order with learned positional embeddings",
    description:
      "Compare reordered sentences like 'The dog bites the man' versus 'The man bites the dog' to see how positional vectors distinguish order.",
    accent: "purple",
    prerequisites: ["M02"],
    achievementId: "A03",
    xpReward: 120,
    totalChallenges: 4,
    learningObjectives: [
      "Explain why self-attention alone is order-agnostic",
      "Add learned absolute positional embeddings element-wise",
      "Verify how swapping two tokens changes combined vectors",
    ],
    primaryFormula: "X_0 = E_{\\text{token}}[T] + E_{\\text{position}}[0:S]",
    tensorFlow: {
      inputShape: "Token [S, 8] + Position [S, 8]",
      outputShape: "Combined Input X₀ [S, 8]",
    },
    steps: [
      {
        stepId: "M03_S01",
        title: "Adding Positional Information",
        concept: "Learned Absolute Positional Embeddings",
        problemSolved:
          "Transformers process tokens in parallel, so without positional signals a sentence behaves like an unordered bag of tokens.",
        analogy:
          "Like stamping each musical note with its beat number so the same notes played in a different order form a different melody.",
        misconception:
          "Not all Transformers use learned absolute embeddings—modern models may use RoPE or ALiBi; this lab explicitly implements GPT-style learned absolute embeddings.",
        explanations: {
          explorer:
            "Word order changes meaning completely. The model adds a position vector to every token vector so it knows which token came first, second, and third.",
          investigator:
            "For each index i in 0..S-1, row i of E_position [16, 8] is added element-wise to the token embedding to form X_0 of shape [S, 8].",
          architect:
            "X_0[i, d] = E_token[t_i, d] + E_position[i, d] for 0 <= i < S <= 16, 0 <= d < 8. E_position ∈ R^(16×8) initialized with U(-0.1, 0.1).",
        },
        formula: "X_0 = E_{\\text{token}} + E_{\\text{position}} \\in \\mathbb{R}^{S \\times 8}",
        inputShape: "[S, 8] + [S, 8]",
        outputShape: "[S, 8]",
        computationOperation: "EMBEDDING_ADDITION",
      },
    ],
  },
  {
    missionId: "M04",
    order: 4,
    title: "Attention Arena",
    shortTitle: "Attention",
    subtitle: "Project Query, Key, and Value to compute contextual weights",
    description:
      "Step through Q, K, V linear projections, scaled dot-product compatibility scores, softmax probabilities, and weighted Value aggregation.",
    accent: "amber",
    prerequisites: ["M03"],
    achievementId: "A04",
    xpReward: 180,
    totalChallenges: 4,
    learningObjectives: [
      "Compute Query, Key, and Value projections from input representations",
      "Calculate scaled dot-product scores divided by sqrt(d_head)",
      "Trace softmax normalization and weighted Value summation",
    ],
    primaryFormula: "\\text{Attention}(Q, K, V) = \\text{softmax}\\!\\left(\\frac{QK^T}{\\sqrt{d_h}} + M\\right)V",
    tensorFlow: {
      inputShape: "Normalized X [S, 8]",
      outputShape: "Attention Output [S, 8]",
    },
    steps: [
      {
        stepId: "M04_S01",
        title: "Query, Key, and Value Projections",
        concept: "Self-Attention",
        problemSolved:
          "Each token needs a flexible way to pull relevant context from earlier tokens in the sentence.",
        analogy:
          "Query is what a token is searching for, Key is the index label each token advertises, and Value is the payload contributed when matched.",
        misconception:
          "Q, K, and V are not three separate databases—they are learned linear matrix projections of the same normalized token representations.",
        explanations: {
          explorer:
            "Every token compares itself against other tokens to decide which ones matter most right now, then blends their information together.",
          investigator:
            "Three linear layers project X into Q, K, and V. Scaled dot products QK^T / sqrt(d_h) measure compatibility, softmax turns scores into weights summing to 1, and AV aggregates Values.",
          architect:
            "Q = XW_Q + b_Q, K = XW_K + b_K, V = XW_V + b_V with W ∈ R^(8×8) (Xavier uniform) and zero biases. Scaled by 1/sqrt(4) = 0.5 per head before causal masking and numerically stable softmax.",
        },
        formula: "Q = XW_Q + b_Q, \\quad K = XW_K + b_K, \\quad V = XW_V + b_V",
        inputShape: "[S, 8]",
        outputShape: "Q, K, V [S, 8]",
        computationOperation: "QUERY_PROJECTION",
      },
    ],
  },
  {
    missionId: "M05",
    order: 5,
    title: "Causal Masking Chamber",
    shortTitle: "Masking",
    subtitle: "Block future token visibility for autoregressive prediction",
    description:
      "Inspect the lower-triangular causal mask matrix that sets future attention scores to negative infinity before softmax.",
    accent: "red",
    prerequisites: ["M04"],
    achievementId: "A05",
    xpReward: 140,
    totalChallenges: 4,
    learningObjectives: [
      "Explain why decoder-only models cannot attend to future positions",
      "Verify that masking happens strictly before softmax",
      "Confirm zero attention probability for every j > i",
    ],
    primaryFormula: "M_{ij} = \\begin{cases} 0 & j \\le i \\\\ -\\infty & j > i \\end{cases}",
    tensorFlow: {
      inputShape: "Scaled Scores [2, S, S]",
      outputShape: "Masked Weights [2, S, S]",
    },
    steps: [
      {
        stepId: "M05_S01",
        title: "Enforcing the Arrow of Time",
        concept: "Causal Attention Mask",
        problemSolved:
          "If a next-token predictor could peek at future tokens, it would leak the answer it is supposed to predict.",
        analogy:
          "Like sliding an opaque bookmark down a page so you can only read up to the current word.",
        misconception:
          "Setting scores to 0 does not block them—exp(0) = 1. Future positions must receive -Infinity before softmax so exp(-Infinity) = 0.",
        explanations: {
          explorer:
            "When guessing the next word, the model is only allowed to look backward at earlier tokens—never ahead into the future.",
          investigator:
            "Adding -Infinity to upper-triangular positions (j > i) before softmax guarantees that blocked connections receive exact probability 0.",
          architect:
            "For every query index i, key indices j > i receive M_ij = -Infinity prior to row-wise max-shifted stable softmax; changing token k > i produces zero delta on hidden state i.",
        },
        formula: "A = \\text{softmax}(\\text{Scores}_{\\text{scaled}} + M)",
        inputShape: "[2, S, S]",
        outputShape: "[2, S, S]",
        computationOperation: "CAUSAL_MASK",
      },
    ],
  },
  {
    missionId: "M06",
    order: 6,
    title: "Multi-Head Control Room",
    shortTitle: "Multi-Head",
    subtitle: "Run 2 parallel 4D attention heads and project back to 8D",
    description:
      "Split the 8-dimensional sequence into 2 independent 4-dimensional attention heads, compare their maps, concatenate, and project via W_O.",
    accent: "amber",
    prerequisites: ["M05"],
    achievementId: "A06",
    xpReward: 150,
    totalChallenges: 4,
    learningObjectives: [
      "Split [S, 8] projections into head-major [2, S, 4] tensors",
      "Compare distinct attention distributions across Head 1 and Head 2",
      "Trace concatenation back to [S, 8] and output projection W_O",
    ],
    primaryFormula: "\\text{MultiHead}(Q,K,V) = \\text{Concat}(\\text{head}_1, \\text{head}_2)W_O + b_O",
    tensorFlow: {
      inputShape: "Split [2, S, 4]",
      outputShape: "Projected [S, 8]",
    },
    steps: [
      {
        stepId: "M06_S01",
        title: "Parallel Attention Perspectives",
        concept: "Multi-Head Self-Attention",
        problemSolved:
          "A single attention map must average all relationships together; multiple heads let the model track different patterns simultaneously.",
        analogy:
          "Like two editors reviewing the same paragraph at once—one checking grammar links and another tracking subject references.",
        misconception:
          "Splitting into heads does not multiply the embedding size; each head operates on a smaller slice d_head = D / H = 4.",
        explanations: {
          explorer:
            "Instead of one spotlight, the Transformer splits into two parallel attention heads that inspect the sentence side by side, then merges their findings.",
          investigator:
            "With D = 8 and H = 2, each head uses d_head = 4. Independent attention outputs [2, S, 4] concatenate to [S, 8] and pass through W_O.",
          architect:
            "Head-major reshape [S, 8] -> [2, S, 4], independent causal attention per head h ∈ {0,1}, feature concatenation [S, 8], and linear projection O = O_concat W_O + b_O.",
        },
        formula: "d_h = \\frac{D}{H} = \\frac{8}{2} = 4",
        inputShape: "[2, S, 4]",
        outputShape: "[S, 8]",
        computationOperation: "HEAD_CONCATENATION",
      },
    ],
  },
  {
    missionId: "M07",
    order: 7,
    title: "Transformer Block Laboratory",
    shortTitle: "Blocks",
    subtitle: "Combine Pre-LayerNorm, Attention, Residuals, and FFN across 2 layers",
    description:
      "Trace the full Pre-LayerNorm Transformer block pipeline and inspect how residual skip paths preserve and refine token vectors.",
    accent: "primary",
    prerequisites: ["M06"],
    achievementId: "A07",
    xpReward: 160,
    totalChallenges: 4,
    learningObjectives: [
      "Trace Pre-LayerNorm order: LN -> Sublayer -> Residual Addition",
      "Verify population variance and epsilon in LayerNorm",
      "Distinguish independent weights across Block 1 and Block 2",
    ],
    primaryFormula: "X_1 = X + \\text{MHA}(\\text{LN}_1(X)), \\quad X_2 = X_1 + \\text{FFN}(\\text{LN}_2(X_1))",
    tensorFlow: {
      inputShape: "Block Input [S, 8]",
      outputShape: "Block Output [S, 8]",
    },
    steps: [
      {
        stepId: "M07_S01",
        title: "Pre-LayerNorm and Residual Paths",
        concept: "Transformer Block Architecture",
        problemSolved:
          "Deep stacks of transformations can destabilize vector magnitudes or erase earlier token information without normalization and residual highways.",
        analogy:
          "Like editing a document using tracked changes—each layer adds refinements onto the original draft instead of rewriting it from scratch.",
        misconception:
          "LayerNorm normalizes across each token's 8 features independently, not across different tokens in the sequence.",
        explanations: {
          explorer:
            "Inside each block, vectors are balanced by LayerNorm, updated by Attention, added back to the original signal, and refined again through a neural network.",
          investigator:
            "Our GPT-style block uses Pre-LayerNorm: LN1 -> Causal MHA -> Residual Add -> LN2 -> FFN -> Residual Add. The model stacks two blocks with independent parameters.",
          architect:
            "LN(x) = γ·(x − μ)/√(σ² + 1e-5) + β with population variance across D=8. Residual additions require matching [S, 8] shapes and never mutate the original tensor.",
        },
        formula: "\\text{LN}(x) = \\gamma \\frac{x - \\mu}{\\sqrt{\\sigma^2 + \\epsilon}} + \\beta",
        inputShape: "[S, 8]",
        outputShape: "[S, 8]",
        computationOperation: "LAYER_NORM",
      },
    ],
  },
  {
    missionId: "M08",
    order: 8,
    title: "Feed-Forward Processing Room",
    shortTitle: "Feed-Forward",
    subtitle: "Expand 8D features to 32D with GELU and project back to 8D",
    description:
      "Inspect the position-wise multilayer perceptron that expands each token representation 4×, applies tanh-approximated GELU, and compresses back.",
    accent: "cyan",
    prerequisites: ["M07"],
    xpReward: 140,
    totalChallenges: 4,
    learningObjectives: [
      "Verify 4x expansion from [S, 8] to [S, 32] and projection back to [S, 8]",
      "Inspect non-linear GELU activation on pre-activation values",
      "Understand why FFN processes every sequence position independently",
    ],
    primaryFormula: "\\text{FFN}(x) = \\text{GELU}(xW_1 + b_1)W_2 + b_2",
    tensorFlow: {
      inputShape: "Normalized [S, 8]",
      outputShape: "FFN Output [S, 8] (Hidden [S, 32])",
    },
    steps: [
      {
        stepId: "M08_S01",
        title: "Expand, Activate, Project",
        concept: "Position-Wise Feed-Forward Network",
        problemSolved:
          "Attention mixes information across tokens, but each token also needs a non-linear transformation to process the gathered features.",
        analogy:
          "Like spreading notes across a wider workbench (32 slots), highlighting the useful parts (GELU), and filing a concise 8-slot summary.",
        misconception:
          "The FFN never mixes tokens across positions—position i depends strictly on its own 8D vector.",
        explanations: {
          explorer:
            "After attention gathers clues from other words, each token passes through its own mini neural network that expands its features, applies a smooth filter, and packs the result back down.",
          investigator:
            "W1 expands [S, 8] to [S, 32], the tanh GELU activation introduces smooth non-linearity, and W2 projects [S, 32] back to [S, 8].",
          architect:
            "W1 ∈ R^(8×32), W2 ∈ R^(32×8). Uses the tanh GELU approximation: 0.5x(1 + tanh(√(2/π)(x + 0.044715x³))) applied element-wise.",
        },
        formula: "\\text{GELU}(x) = \\frac{x}{2}\\left[1 + \\tanh\\left(\\sqrt{\\frac{2}{\\pi}}(x + 0.044715x^3)\\right)\\right]",
        inputShape: "[S, 8]",
        outputShape: "[S, 8]",
        computationOperation: "GELU",
      },
    ],
  },
  {
    missionId: "M09",
    order: 9,
    title: "Prediction Terminal",
    shortTitle: "Prediction",
    subtitle: "Project final hidden state into 128 logits and softmax probabilities",
    description:
      "Take the final-position hidden state after Final LayerNorm, compute untied vocabulary logits, adjust temperature, and inspect ranked next-token probabilities.",
    accent: "green",
    prerequisites: ["M08"],
    achievementId: "A08",
    xpReward: 160,
    totalChallenges: 4,
    learningObjectives: [
      "Distinguish unbounded raw logits from normalized softmax probabilities",
      "Inspect untied vocabulary projection h_last * W_vocab + b_vocab",
      "Observe how temperature T reshapes the probability distribution",
    ],
    primaryFormula: "P(\\text{token}) = \\text{softmax}\\!\\left(\\frac{h_{\\text{last}}W_{\\text{vocab}} + b_{\\text{vocab}}}{T}\\right)",
    tensorFlow: {
      inputShape: "Final State h_last [8]",
      outputShape: "Probabilities [128]",
    },
    steps: [
      {
        stepId: "M09_S01",
        title: "From Hidden State to Probabilities",
        concept: "Vocabulary Projection & Softmax",
        problemSolved:
          "An 8-dimensional internal hidden vector must be translated into a concrete score and probability for every token in the vocabulary.",
        analogy:
          "Like turning a judge's detailed notes into raw scores for 128 contestants, then converting those scores into percentage odds that total 100%.",
        misconception:
          "Logits are not probabilities—they can be negative or larger than 1. Only after softmax do they become non-negative values summing to 1.",
        explanations: {
          explorer:
            "At the end of the pipeline, the model looks at the last token's state and scores all 128 tokens in its vocabulary, turning scores into probabilities.",
          investigator:
            "After Final LayerNorm, h_last [8] is multiplied by W_vocab [8, 128] to produce 128 logits. Softmax(logits / T) creates a valid distribution summing to 1.",
          architect:
            "Untied linear head W_vocab ∈ R^(8×128), b_vocab ∈ R^(128). Note: weights are deterministically initialized and untrained, demonstrating exact math rather than semantic fluency.",
        },
        formula: "\\text{Logits} = h_{\\text{last}}W_{\\text{vocab}} + b_{\\text{vocab}} \\in \\mathbb{R}^{128}",
        inputShape: "[8]",
        outputShape: "[128]",
        computationOperation: "VOCABULARY_PROJECTION",
      },
    ],
  },
  {
    missionId: "M10",
    order: 10,
    title: "Generation Simulator",
    shortTitle: "Generation",
    subtitle: "Append predicted tokens in an autoregressive forward-pass loop",
    description:
      "Run step-by-step autoregressive generation using greedy decoding or seeded temperature sampling until EOS or the 16-token context limit.",
    accent: "green",
    prerequisites: ["M09"],
    achievementId: "A09",
    xpReward: 200,
    totalChallenges: 4,
    learningObjectives: [
      "Trace the autoregressive loop: forward pass -> select token -> append -> repeat",
      "Compare deterministic greedy decoding against seeded temperature sampling",
      "Verify clean termination on EOS token or 16-token context boundary",
    ],
    primaryFormula: "T_{k+1} = [T_k,\\; t_{\\text{next}}], \\quad t_{\\text{next}} \\sim P(\\cdot \\mid T_k)",
    tensorFlow: {
      inputShape: "Sequence [S]",
      outputShape: "Extended Sequence [S + k <= 16]",
    },
    steps: [
      {
        stepId: "M10_S01",
        title: "The Autoregressive Loop",
        concept: "Autoregressive Text Generation",
        problemSolved:
          "A single forward pass only predicts one next token—generating multiple tokens requires feeding each prediction back into the model.",
        analogy:
          "Like writing a sentence one word at a time while re-reading everything you have written so far before choosing the next word.",
        misconception:
          "In this educational MVP, every generation step runs a full forward pass from scratch; KV caching is an optimization rather than a different mathematical result.",
        explanations: {
          explorer:
            "Once the model picks the next token, it attaches that token to the end of the sentence and sends the whole growing sequence back through the Transformer.",
          investigator:
            "Each step executes a complete forward pass over the updated token IDs, selects t_next via greedy argmax or seeded sampling, and stops on EOS or max length (16).",
          architect:
            "Deterministic full-pass autoregressive loop without KV cache. Greedy decoding breaks ties by lowest token ID; sampling uses Mulberry32 PRNG over softmax(logits / T).",
        },
        formula: "t_{\\text{next}} = \\arg\\max_i P_i \\quad (\\text{greedy})",
        inputShape: "[S]",
        outputShape: "[S + 1]",
        computationOperation: "NEXT_TOKEN_SELECTION",
      },
    ],
  },
];

export function getMissionById(missionId: MissionId): MissionDefinition {
  const found = MISSIONS.find((m) => m.missionId === missionId);
  return found ?? MISSIONS[0];
}
