import { MissionAccent, MissionId } from "../../shared/types";

export interface ArchitectureNode {
  id: string;
  label: string;
  category: "input" | "embedding" | "block" | "output";
  missionId: MissionId;
  accent: MissionAccent;
  inputShape: string;
  outputShape: string;
  formula?: string;
  summary: {
    explorer: string;
    investigator: string;
    architect: string;
  };
  isBlockContainer?: boolean;
  blockIndex?: number;
  subStages?: {
    id: string;
    label: string;
    missionId: MissionId;
    shape: string;
    formula: string;
    note: string;
  }[];
}

export const ARCHITECTURE_NODES: ArchitectureNode[] = [
  {
    id: "input_text",
    label: "Input Sentence",
    category: "input",
    missionId: "M01",
    accent: "cyan",
    inputShape: "raw string",
    outputShape: "raw string",
    summary: {
      explorer: "The user's sentence enters the Transformer laboratory locally in the browser.",
      investigator: "Validated text up to the 16-token context window, preserving punctuation and spaces.",
      architect: "Local-only UTF-16 string input; validated before tokenization with explicit UNK reporting.",
    },
  },
  {
    id: "tokenizer",
    label: "Educational BPE Tokenizer",
    category: "input",
    missionId: "M01",
    accent: "cyan",
    inputShape: "raw string",
    outputShape: "Token IDs [S]",
    formula: "T = \\text{BPE}(\\text{text}) \\in [0, 127]^{S}",
    summary: {
      explorer: "Splits the sentence into pieces called tokens and assigns each piece a number.",
      investigator: "Applies deterministic BPE merge ranks over a 128-entry educational vocabulary.",
      architect: "Produces TokenInfo[] with character offsets, unknownTokenCount, and integer IDs (PAD=0, UNK=1, BOS=2, EOS=3).",
    },
  },
  {
    id: "embeddings",
    label: "Token + Position Embeddings",
    category: "embedding",
    missionId: "M02",
    accent: "purple",
    inputShape: "Token IDs [S]",
    outputShape: "X₀ [S, 8]",
    formula: "X_0 = E_{\\text{token}}[T] + E_{\\text{position}}[0:S]",
    summary: {
      explorer: "Turns each token ID into 8 numerical coordinates and adds its position in the sentence.",
      investigator: "Looks up rows in E_token [128, 8] and adds learned absolute rows from E_position [16, 8].",
      architect: "Element-wise Float32 addition yielding X₀ ∈ R^(S×8); both tables initialized via Mulberry32 U(-0.1, 0.1).",
    },
  },
  {
    id: "block_1",
    label: "Transformer Block 1",
    category: "block",
    missionId: "M07",
    accent: "primary",
    inputShape: "X₀ [S, 8]",
    outputShape: "X₁ [S, 8]",
    formula: "X_1 = \\text{Block}_1(X_0)",
    isBlockContainer: true,
    blockIndex: 0,
    summary: {
      explorer: "First full processing chamber where tokens share context through attention and refine their features.",
      investigator: "Pre-LayerNorm block: LN1 -> Masked 2-Head Attention -> Residual -> LN2 -> 32D GELU FFN -> Residual.",
      architect: "Independent parameter set for Layer 0 (WQ, WK, WV, WO ∈ R^(8×8), W1 ∈ R^(8×32), W2 ∈ R^(32×8), LN1/LN2 γ,β).",
    },
    subStages: [
      {
        id: "b1_ln1",
        label: "LayerNorm 1",
        missionId: "M07",
        shape: "[S, 8] → [S, 8]",
        formula: "\\text{LN}_1(X_0)",
        note: "Normalizes each token's 8 features with population variance and ε = 1e-5.",
      },
      {
        id: "b1_mha",
        label: "Masked Multi-Head Self-Attention (2 heads × 4D)",
        missionId: "M04",
        shape: "[S, 8] → [2, S, 4] → [S, 8]",
        formula: "\\text{Concat}(\\text{head}_1, \\text{head}_2)W_O + b_O",
        note: "Causal mask sets future positions j > i to -∞ before numerically stable softmax.",
      },
      {
        id: "b1_res1",
        label: "Residual Addition 1",
        missionId: "M07",
        shape: "[S, 8] + [S, 8] → [S, 8]",
        formula: "X_{0.5} = X_0 + \\text{MHA}(\\text{LN}_1(X_0))",
        note: "Adds attention output directly back to the untouched block input.",
      },
      {
        id: "b1_ln2",
        label: "LayerNorm 2",
        missionId: "M07",
        shape: "[S, 8] → [S, 8]",
        formula: "\\text{LN}_2(X_{0.5})",
        note: "Stabilizes feature distribution prior to the feed-forward network.",
      },
      {
        id: "b1_ffn",
        label: "Feed-Forward Network (8 → 32 → 8, GELU)",
        missionId: "M08",
        shape: "[S, 8] → [S, 32] → [S, 8]",
        formula: "\\text{GELU}(xW_1 + b_1)W_2 + b_2",
        note: "Position-wise 4× expansion with tanh-approximated GELU activation.",
      },
      {
        id: "b1_res2",
        label: "Residual Addition 2",
        missionId: "M07",
        shape: "[S, 8] + [S, 8] → [S, 8]",
        formula: "X_1 = X_{0.5} + \\text{FFN}(\\text{LN}_2(X_{0.5}))",
        note: "Produces the updated sequence representation entering Block 2.",
      },
    ],
  },
  {
    id: "block_2",
    label: "Transformer Block 2",
    category: "block",
    missionId: "M07",
    accent: "primary",
    inputShape: "X₁ [S, 8]",
    outputShape: "X₂ [S, 8]",
    formula: "X_2 = \\text{Block}_2(X_1)",
    isBlockContainer: true,
    blockIndex: 1,
    summary: {
      explorer: "Second processing chamber with its own independent weights, building deeper context across tokens.",
      investigator: "Identical Pre-LayerNorm structure to Block 1, parameterized by a separate set of initialized matrices.",
      architect: "Independent Layer 1 weights (not weight-tied to Block 1), preserving [S, 8] residual stream geometry.",
    },
    subStages: [
      {
        id: "b2_ln1",
        label: "LayerNorm 1",
        missionId: "M07",
        shape: "[S, 8] → [S, 8]",
        formula: "\\text{LN}_1(X_1)",
        note: "Feature normalization before Layer 2 attention.",
      },
      {
        id: "b2_mha",
        label: "Masked Multi-Head Self-Attention (2 heads × 4D)",
        missionId: "M06",
        shape: "[S, 8] → [2, S, 4] → [S, 8]",
        formula: "\\text{Concat}(\\text{head}_1, \\text{head}_2)W_O + b_O",
        note: "Second layer of causal multi-head self-attention.",
      },
      {
        id: "b2_res1",
        label: "Residual Addition 1",
        missionId: "M07",
        shape: "[S, 8] + [S, 8] → [S, 8]",
        formula: "X_{1.5} = X_1 + \\text{MHA}(\\text{LN}_1(X_1))",
        note: "Preserves Block 1 stream alongside Layer 2 attention updates.",
      },
      {
        id: "b2_ln2",
        label: "LayerNorm 2",
        missionId: "M07",
        shape: "[S, 8] → [S, 8]",
        formula: "\\text{LN}_2(X_{1.5})",
        note: "Normalizes before Layer 2 FFN.",
      },
      {
        id: "b2_ffn",
        label: "Feed-Forward Network (8 → 32 → 8, GELU)",
        missionId: "M08",
        shape: "[S, 8] → [S, 32] → [S, 8]",
        formula: "\\text{GELU}(xW_1 + b_1)W_2 + b_2",
        note: "Independent 32D hidden expansion and GELU projection.",
      },
      {
        id: "b2_res2",
        label: "Residual Addition 2",
        missionId: "M07",
        shape: "[S, 8] + [S, 8] → [S, 8]",
        formula: "X_2 = X_{1.5} + \\text{FFN}(\\text{LN}_2(X_{1.5}))",
        note: "Final Transformer stack output.",
      },
    ],
  },
  {
    id: "final_ln",
    label: "Final LayerNorm & Last Position",
    category: "output",
    missionId: "M09",
    accent: "green",
    inputShape: "X₂ [S, 8]",
    outputShape: "h_last [8]",
    formula: "h_{\\text{last}} = \\text{LN}_{\\text{final}}(X_2)[S - 1]",
    summary: {
      explorer: "Balances the final representations and extracts the last token's state to predict what comes next.",
      investigator: "Applies final LayerNorm across [S, 8] and slices position S - 1 to obtain vector h_last [8].",
      architect: "Required in Pre-LayerNorm GPT architectures because the residual stream leaves Block 2 unnormalized.",
    },
  },
  {
    id: "vocab_proj",
    label: "Vocabulary Projection (Logits)",
    category: "output",
    missionId: "M09",
    accent: "green",
    inputShape: "h_last [8]",
    outputShape: "Logits [128]",
    formula: "\\text{Logits} = h_{\\text{last}}W_{\\text{vocab}} + b_{\\text{vocab}}",
    summary: {
      explorer: "Scores every one of the 128 possible next tokens in the model's vocabulary.",
      investigator: "Multiplies h_last [8] by untied matrix W_vocab [8, 128] plus bias b_vocab [128].",
      architect: "Untied output projection initialized with Xavier uniform weights; produces raw unbounded real-valued logits.",
    },
  },
  {
    id: "softmax_decode",
    label: "Softmax & Next-Token Selection",
    category: "output",
    missionId: "M10",
    accent: "green",
    inputShape: "Logits [128]",
    outputShape: "Probabilities [128] → Token ID",
    formula: "P = \\text{softmax}(\\text{Logits} / T)",
    summary: {
      explorer: "Converts scores into probabilities totaling 100%, picks the next token, and loops back to keep generating.",
      investigator: "Numerically stable softmax with temperature T; supports greedy argmax or seeded sampling until EOS or 16 tokens.",
      architect: "Max-shifted softmax over V=128; greedy breaks ties by lowest token ID; autoregressive loop re-executes full forward pass.",
    },
  },
];
