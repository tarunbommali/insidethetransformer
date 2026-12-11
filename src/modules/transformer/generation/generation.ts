import {
  ForwardPassOutput,
  GenerationOptions,
  GenerationOutput,
  GenerationStep,
  Result,
} from "../../shared/types";
import { err, ok } from "../../shared/validation";
import { createMulberry32 } from "../parameters/prng";
import {
  calculateProbabilities,
  selectNextTokenGreedy,
  selectNextTokenSampling,
} from "../prediction/prediction";
import { decodeTokenId } from "../tokenizer/bpeTokenizer";
import { SPECIAL_TOKENS } from "../tokenizer/vocab";

/**
 * Autoregressive Next-Token Generation Loop (TCS §14, API-D §10).
 * Recalculates the complete forward pass at every step (no KV cache in MVP).
 * Stops cleanly on EOS token, maxNewTokens reached, or maximumSequenceLength reached.
 */
export function runAutoregressiveGeneration(
  options: GenerationOptions,
  maxSequenceLength: number,
  runForwardPass: (tokenIds: number[]) => Result<ForwardPassOutput>
): Result<GenerationOutput> {
  if (!Array.isArray(options.inputTokenIds) || options.inputTokenIds.length === 0) {
    return err("INVALID_INPUT", "generation", "Initial token sequence cannot be empty.");
  }
  if (options.inputTokenIds.length > maxSequenceLength) {
    return err(
      "SEQUENCE_TOO_LONG",
      "generation",
      `Initial sequence length (${options.inputTokenIds.length}) exceeds maximum context length (${maxSequenceLength}).`
    );
  }
  if (!Number.isInteger(options.maxNewTokens) || options.maxNewTokens < 1) {
    return err("INVALID_INPUT", "generation", "maxNewTokens must be a positive integer.");
  }
  if (options.strategy === "sampling") {
    if (!Number.isFinite(options.temperature) || options.temperature <= 0) {
      return err(
        "INVALID_INPUT",
        "generation",
        "Sampling temperature must be a positive finite number."
      );
    }
    if (!Number.isInteger(options.seed)) {
      return err("INVALID_INPUT", "generation", "Sampling seed must be an integer.");
    }
  }

  const initialTokenIds = [...options.inputTokenIds];
  const currentSequence = [...options.inputTokenIds];
  const generatedTokenIds: number[] = [];
  const steps: GenerationStep[] = [];
  const rng = createMulberry32(options.seed);

  let finishReason: GenerationOutput["finishReason"] = "max_tokens";

  for (let stepIdx = 0; stepIdx < options.maxNewTokens; stepIdx++) {
    if (currentSequence.length >= maxSequenceLength) {
      finishReason = "context_limit";
      break;
    }

    const inputSnapshot = [...currentSequence];
    const forwardRes = runForwardPass(inputSnapshot);
    if (!forwardRes.success) return forwardRes;

    const { logits } = forwardRes.data;

    // Greedy decoding ignores temperature (TCS §14.5)
    const temp = options.strategy === "greedy" ? 1.0 : options.temperature;
    const probsRes = calculateProbabilities(logits, temp);
    if (!probsRes.success) return probsRes;

    const selectedRes =
      options.strategy === "greedy"
        ? selectNextTokenGreedy(probsRes.data.probabilities)
        : selectNextTokenSampling(probsRes.data.probabilities, rng);
    if (!selectedRes.success) return selectedRes;

    const selectedTokenId = selectedRes.data;
    const decodedRes = decodeTokenId(selectedTokenId);
    if (!decodedRes.success) return decodedRes;

    steps.push({
      step: stepIdx + 1,
      inputTokenIds: inputSnapshot,
      logits: [...logits],
      probabilities: [...probsRes.data.probabilities],
      selectedTokenId,
      selectedToken: decodedRes.data,
    });

    generatedTokenIds.push(selectedTokenId);
    currentSequence.push(selectedTokenId);

    if (selectedTokenId === SPECIAL_TOKENS.EOS.id) {
      finishReason = "eos";
      break;
    }

    if (
      currentSequence.length >= maxSequenceLength &&
      stepIdx < options.maxNewTokens - 1
    ) {
      finishReason = "context_limit";
      break;
    }
  }

  return ok({
    initialTokenIds,
    generatedTokenIds,
    finalSequence: currentSequence,
    steps,
    finishReason,
  });
}
