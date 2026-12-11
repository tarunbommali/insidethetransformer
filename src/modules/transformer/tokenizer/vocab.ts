/**
 * Fixed 128-entry Educational BPE Vocabulary & Ranked Merge Rules (TCS §4.2).
 * Clearly labelled as an educational BPE-inspired tokenizer, NOT a production GPT tokenizer.
 */

export const TOKENIZER_VERSION = "edu-bpe-1.0";

export const SPECIAL_TOKENS = {
  PAD: { text: "<PAD>", id: 0 },
  UNK: { text: "<UNK>", id: 1 },
  BOS: { text: "<BOS>", id: 2 },
  EOS: { text: "<EOS>", id: 3 },
} as const;

export interface BPEMergeRule {
  rank: number;
  left: string;
  right: string;
  merged: string;
  tokenId: number;
}

const BASE_SPECIAL: string[] = [
  SPECIAL_TOKENS.PAD.text,
  SPECIAL_TOKENS.UNK.text,
  SPECIAL_TOKENS.BOS.text,
  SPECIAL_TOKENS.EOS.text,
];

const LOWERCASE: string[] = "abcdefghijklmnopqrstuvwxyz".split("");
const UPPERCASE: string[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const DIGITS: string[] = "0123456789".split("");
const PUNCT_AND_SPACE: string[] = [
  " ",
  ".",
  ",",
  "!",
  "?",
  "'",
  "\"",
  "-",
  ":",
  ";",
  "(",
  ")",
];

// 50 bottom-up BPE merge pairs -> IDs 78..127 (total vocabulary size = 128)
const RAW_MERGE_PAIRS: readonly [string, string][] = [
  ["T", "h"],         // 78: "Th"
  ["Th", "e"],        // 79: "The"
  ["t", "h"],         // 80: "th"
  ["th", "e"],        // 81: "the"
  [" ", "the"],       // 82: " the"
  [" ", "i"],         // 83: " i"
  [" i", "s"],        // 84: " is"
  ["p", "i"],         // 85: "pi"
  ["z", "z"],         // 86: "zz"
  ["zz", "a"],        // 87: "zza"
  ["pi", "zza"],      // 88: "pizza"
  [" ", "pizza"],     // 89: " pizza"
  ["d", "e"],         // 90: "de"
  ["l", "i"],         // 91: "li"
  ["c", "i"],         // 92: "ci"
  ["o", "u"],         // 93: "ou"
  ["ou", "s"],        // 94: "ous"
  ["de", "li"],       // 95: "deli"
  ["ci", "ous"],      // 96: "cious"
  [" ", "deli"],      // 97: " deli"
  [" deli", "cious"], // 98: " delicious"
  ["d", "o"],         // 99: "do"
  ["do", "g"],        // 100: "dog"
  [" ", "dog"],       // 101: " dog"
  ["m", "a"],         // 102: "ma"
  ["ma", "n"],        // 103: "man"
  [" ", "man"],       // 104: " man"
  ["b", "i"],         // 105: "bi"
  ["t", "e"],         // 106: "te"
  ["te", "s"],        // 107: "tes"
  ["bi", "tes"],      // 108: "bites"
  [" ", "bites"],     // 109: " bites"
  ["c", "a"],         // 110: "ca"
  ["ca", "t"],        // 111: "cat"
  [" ", "cat"],       // 112: " cat"
  ["s", "a"],         // 113: "sa"
  ["sa", "t"],        // 114: "sat"
  [" ", "sat"],       // 115: " sat"
  [" ", "o"],         // 116: " o"
  [" o", "n"],        // 117: " on"
  ["ma", "t"],        // 118: "mat"
  [" ", "mat"],       // 119: " mat"
  ["H", "e"],         // 120: "He"
  ["l", "l"],         // 121: "ll"
  ["He", "ll"],       // 122: "Hell"
  ["Hell", "o"],      // 123: "Hello"
  ["w", "o"],         // 124: "wo"
  ["r", "l"],         // 125: "rl"
  ["rl", "d"],        // 126: "rld"
  ["wo", "rld"],      // 127: "world"
];

const BASE_VOCAB: string[] = [
  ...BASE_SPECIAL,
  ...LOWERCASE,
  ...UPPERCASE,
  ...DIGITS,
  ...PUNCT_AND_SPACE,
];

export const BPE_MERGE_RULES: readonly BPEMergeRule[] = RAW_MERGE_PAIRS.map(
  ([left, right], rank) => ({
    rank,
    left,
    right,
    merged: `${left}${right}`,
    tokenId: BASE_VOCAB.length + rank,
  })
);

export const EDUCATIONAL_VOCAB: readonly string[] = [
  ...BASE_VOCAB,
  ...BPE_MERGE_RULES.map((r) => r.merged),
];

export const TOKEN_TO_ID: ReadonlyMap<string, number> = new Map(
  EDUCATIONAL_VOCAB.map((tok, id) => [tok, id])
);

export const MERGE_PAIR_TO_RULE: ReadonlyMap<string, BPEMergeRule> = new Map(
  BPE_MERGE_RULES.map((rule) => [`${rule.left}\u0000${rule.right}`, rule])
);

export function isSpecialTokenId(id: number): boolean {
  return id >= 0 && id <= 3;
}
