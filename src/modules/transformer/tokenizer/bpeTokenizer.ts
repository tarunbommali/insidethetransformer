import { Result, TokenInfo, TokenizerOutput } from "../../shared/types";
import { err, ok } from "../../shared/validation";
import {
  BPEMergeRule,
  EDUCATIONAL_VOCAB,
  isSpecialTokenId,
  MERGE_PAIR_TO_RULE,
  SPECIAL_TOKENS,
  TOKEN_TO_ID,
  TOKENIZER_VERSION,
} from "./vocab";

export interface BPEMergeStepTrace {
  step: number;
  rule: BPEMergeRule;
  mergedAtIndex: number;
  tokensAfter: string[];
}

export interface DetailedTokenizerOutput extends TokenizerOutput {
  mergeSteps: BPEMergeStepTrace[];
}

interface WorkingSymbol {
  text: string;
  startOffset: number;
  endOffset: number;
  isUnknown: boolean;
}

/**
 * Deterministic educational BPE tokenizer (TCS §4.3-4.7).
 * - Preserves original whitespace, punctuation, and exact UTF-16 character offsets.
 * - Maps unsupported characters explicitly to <UNK> (ID 1) without discarding input.
 * - Applies lowest-rank BPE merge rules iteratively with deterministic left-to-right tie-breaking.
 * - Enforces maximum sequence length without silent truncation.
 */
export function tokenizeText(
  text: string,
  maxSequenceLength = 16
): Result<DetailedTokenizerOutput> {
  if (typeof text !== "string" || text.length === 0 || text.trim().length === 0) {
    return err("INVALID_INPUT", "tokenizer", "Input sentence cannot be empty.");
  }

  // Split into code points while maintaining exact UTF-16 string offsets
  const symbols: WorkingSymbol[] = [];
  let offset = 0;
  for (const ch of text) {
    const endOffset = offset + ch.length;
    const known = TOKEN_TO_ID.has(ch) && !isSpecialTokenId(TOKEN_TO_ID.get(ch)!);
    symbols.push({
      text: known ? ch : SPECIAL_TOKENS.UNK.text,
      startOffset: offset,
      endOffset,
      isUnknown: !known,
    });
    offset = endOffset;
  }

  // Iteratively apply the lowest-rank valid BPE merge rule (leftmost tie-break)
  const mergeSteps: BPEMergeStepTrace[] = [];
  let stepCounter = 0;

  while (symbols.length > 1) {
    let bestRank = Number.POSITIVE_INFINITY;
    let bestIdx = -1;
    let bestRule: BPEMergeRule | null = null;

    for (let i = 0; i < symbols.length - 1; i++) {
      if (symbols[i].isUnknown || symbols[i + 1].isUnknown) continue;
      const key = `${symbols[i].text}\u0000${symbols[i + 1].text}`;
      const rule = MERGE_PAIR_TO_RULE.get(key);
      if (rule && rule.rank < bestRank) {
        bestRank = rule.rank;
        bestIdx = i;
        bestRule = rule;
      }
    }

    if (!bestRule || bestIdx === -1) {
      break;
    }

    const left = symbols[bestIdx];
    const right = symbols[bestIdx + 1];
    const merged: WorkingSymbol = {
      text: bestRule.merged,
      startOffset: left.startOffset,
      endOffset: right.endOffset,
      isUnknown: false,
    };

    symbols.splice(bestIdx, 2, merged);
    stepCounter += 1;
    mergeSteps.push({
      step: stepCounter,
      rule: bestRule,
      mergedAtIndex: bestIdx,
      tokensAfter: symbols.map((s) => s.text),
    });
  }

  if (symbols.length > maxSequenceLength) {
    return err(
      "SEQUENCE_TOO_LONG",
      "tokenizer",
      `Tokenized sequence has ${symbols.length} tokens, exceeding the maximum context length of ${maxSequenceLength} tokens.`,
      true,
      { tokenCount: symbols.length, maxSequenceLength }
    );
  }

  let unknownTokenCount = 0;
  const tokens: TokenInfo[] = symbols.map((sym) => {
    const id = sym.isUnknown
      ? SPECIAL_TOKENS.UNK.id
      : (TOKEN_TO_ID.get(sym.text) ?? SPECIAL_TOKENS.UNK.id);
    if (id === SPECIAL_TOKENS.UNK.id) {
      unknownTokenCount += 1;
    }
    return {
      text: sym.isUnknown ? text.slice(sym.startOffset, sym.endOffset) : sym.text,
      id,
      startOffset: sym.startOffset,
      endOffset: sym.endOffset,
      isSpecialToken: isSpecialTokenId(id),
    };
  });

  return ok({
    originalText: text,
    tokens,
    tokenIds: tokens.map((t) => t.id),
    tokenCount: tokens.length,
    unknownTokenCount,
    tokenizerVersion: TOKENIZER_VERSION,
    mergeSteps,
  });
}

export function decodeTokenId(tokenId: number): Result<string> {
  if (!Number.isInteger(tokenId) || tokenId < 0 || tokenId >= EDUCATIONAL_VOCAB.length) {
    return err(
      "INVALID_TOKEN_ID",
      "tokenizer",
      `Token ID ${tokenId} is out of vocabulary bounds [0, ${EDUCATIONAL_VOCAB.length - 1}].`
    );
  }
  return ok(EDUCATIONAL_VOCAB[tokenId]);
}

export function decodeTokenIds(tokenIds: number[]): Result<string> {
  const parts: string[] = [];
  for (const id of tokenIds) {
    const decoded = decodeTokenId(id);
    if (!decoded.success) return decoded;
    parts.push(decoded.data);
  }
  return ok(parts.join(""));
}
