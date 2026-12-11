import { PanelRightClose } from "lucide-react";
import { useMemo } from "react";
import {
  GenerationOutput,
  LearningLevel,
  MissionDefinition,
  OperationId,
  OperationInspection,
} from "../../modules/shared/types";
import { useAppStore } from "../../modules/state/appStore";
import { DetailedForwardPassOutput } from "../../modules/transformer/engine";
import { DetailedTokenizerOutput } from "../../modules/transformer/tokenizer/bpeTokenizer";
import { EDUCATIONAL_VOCAB } from "../../modules/transformer/tokenizer/vocab";
import {
  ATTENTION_ARENA_STAGES,
  buildAttentionArenaViewModel,
  extractTensorRow2D,
  formatVisibleToken,
  getStageExplanation,
} from "../../modules/visualization/attention/attentionArenaModel";
import { EquationDisplay } from "../technical/EquationDisplay";

interface TechnicalInspectorProps {
  mission: MissionDefinition;
  stepIndex: number;
}

/**
 * Adaptive Technical Inspector supporting Explorer, Investigator, and Architect modes.
 * Connected to live Attention Arena computation traces & worker OperationInspection.
 * Switching learning levels reads existing store state without rerunning the model.
 */
export function TechnicalInspector({ mission, stepIndex }: TechnicalInspectorProps) {
  const learningLevel = useAppStore((s) => s.learningLevel);
  const modelConfig = useAppStore((s) => s.modelConfig);
  const modelMetadata = useAppStore((s) => s.modelMetadata);
  const sentence = useAppStore((s) => s.sentence);
  const tokenizerOutput = useAppStore((s) => s.tokenizerOutput);
  const baselineForward = useAppStore((s) => s.baselineForward);
  const activeForward = useAppStore((s) => s.activeForward);
  const selectedTokenIndex = useAppStore((s) => s.selectedTokenIndex);
  const selectedBlockIndex = useAppStore((s) => s.selectedBlockIndex);
  const selectedHeadIndex = useAppStore((s) => s.selectedHeadIndex);
  const selectedKeyIndex = useAppStore((s) => s.selectedKeyIndex);
  const experimentOverrides = useAppStore((s) => s.experimentOverrides);
  const activeOperationInspection = useAppStore((s) => s.activeOperationInspection);
  const inspectingOperationId = useAppStore((s) => s.inspectingOperationId);
  const generationOutput = useAppStore((s) => s.generationOutput);
  const inspectTraceOperation = useAppStore((s) => s.inspectTraceOperation);
  const toggleInspector = useAppStore((s) => s.toggleInspector);

  const isAttentionArena = mission.missionId === "M04";
  const stageIndex = Math.min(Math.max(0, stepIndex), ATTENTION_ARENA_STAGES.length - 1);
  const arenaStage = ATTENTION_ARENA_STAGES[stageIndex];
  const fallbackStep = mission.steps[stepIndex] ?? mission.steps[0];
  const headDim = modelConfig.embeddingDimension / modelConfig.numberOfHeads;

  const vm = useMemo(() => {
    if (!isAttentionArena || !tokenizerOutput || !activeForward) return null;
    return buildAttentionArenaViewModel({
      tokenizerOutput,
      activeForward,
      baselineForward,
      blockIndex: selectedBlockIndex,
      headIndex: selectedHeadIndex,
      selectedTokenIndex: selectedTokenIndex ?? 0,
      comparedKeyIndex: selectedKeyIndex,
      experimentEnabled: experimentOverrides.enabled,
    });
  }, [
    isAttentionArena,
    tokenizerOutput,
    activeForward,
    baselineForward,
    selectedBlockIndex,
    selectedHeadIndex,
    selectedTokenIndex,
    selectedKeyIndex,
    experimentOverrides.enabled,
  ]);

  const activeOpTrace = useMemo(() => {
    if (!vm) return null;
    const opId = inspectingOperationId ?? vm.stageOperationIds[arenaStage.id];
    if (!opId) return null;
    return vm.allForwardTraces.find((t) => t.operationId === opId) ?? null;
  }, [vm, inspectingOperationId, arenaStage.id]);

  return (
    <aside
      aria-label="Technical inspector"
      className="flex h-full flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Technical Inspector
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {learningLevel === "explorer"
              ? "Explorer · Simple English & visual summary"
              : learningLevel === "investigator"
                ? "Investigator · Live matrices & dimensions"
                : "Architect · Full tensors, equations & trace"}
          </p>
        </div>
        <button
          type="button"
          onClick={toggleInspector}
          aria-label="Collapse technical inspector"
          className="cursor-pointer rounded-md p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
        >
          <PanelRightClose className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-5 text-sm">
        {/* Live Attention Arena Inspector */}
        {vm ? (
          <>
            {/* 1. Active Operation & Level-Tailored Explanation */}
            <section className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                  Current Operation
                </h3>
                <span className="font-mono text-[11px] text-[var(--accent-cyan)]">
                  {arenaStage.primaryOp}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {getStageExplanation(arenaStage, learningLevel, vm)}
              </p>
            </section>

            {/* Explorer Mode: Plain-English Visual Summary */}
            {learningLevel === "explorer" && (
              <>
                <hr className="border-[var(--border-subtle)]" />
                <section className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                    Live Snapshot for &ldquo;{formatVisibleToken(vm.selectedToken.text)}&rdquo;
                  </h3>
                  <dl className="grid grid-cols-2 gap-y-2 text-xs tabular-nums">
                    <dt className="text-[var(--text-muted)]">Token Position</dt>
                    <dd className="text-right font-mono text-[var(--text-primary)]">
                      #{vm.selectedTokenIndex} of {vm.sequenceLength}
                    </dd>
                    <dt className="text-[var(--text-muted)]">Visible Earlier Tokens</dt>
                    <dd className="text-right font-mono text-[var(--accent-green)]">
                      {vm.visibleCount} allowed
                    </dd>
                    <dt className="text-[var(--text-muted)]">Blocked Future Tokens</dt>
                    <dd className="text-right font-mono text-[var(--accent-red)]">
                      {vm.blockedCount} masked
                    </dd>
                    <dt className="text-[var(--text-muted)]">Top Attention Focus</dt>
                    <dd className="text-right font-mono text-[var(--accent-cyan)]">
                      &ldquo;{formatVisibleToken(vm.tokens[vm.strongestAttendedIndex].text)}&rdquo; (
                      {(vm.strongestAttendedWeight * 100).toFixed(1)}%)
                    </dd>
                  </dl>
                </section>
              </>
            )}

            {/* Investigator & Architect: Real Tensor Shapes + Compact Attention Matrix */}
            {learningLevel !== "explorer" && (
              <>
                <hr className="border-[var(--border-subtle)]" />
                <section className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                    Live Tensor Dimensions
                  </h3>
                  <dl className="grid grid-cols-2 gap-y-1.5 text-xs tabular-nums">
                    <dt className="text-[var(--text-muted)]">Sequence Length (S)</dt>
                    <dd className="text-right font-mono text-[var(--text-primary)]">
                      {vm.sequenceLength} / {modelConfig.maximumSequenceLength}
                    </dd>
                    <dt className="text-[var(--text-muted)]">Q / K / V Matrix</dt>
                    <dd className="text-right font-mono text-[var(--text-primary)]">
                      [{vm.sequenceLength}, {vm.embeddingDimension}]
                    </dd>
                    <dt className="text-[var(--text-muted)]">Head-Split Tensor</dt>
                    <dd className="text-right font-mono text-[var(--text-primary)]">
                      [{vm.numberOfHeads}, {vm.sequenceLength}, {vm.headDimension}]
                    </dd>
                    <dt className="text-[var(--text-muted)]">Score / Weight Matrix</dt>
                    <dd className="text-right font-mono text-[var(--text-primary)]">
                      [{vm.numberOfHeads}, {vm.sequenceLength}, {vm.sequenceLength}]
                    </dd>
                    {activeOpTrace && (
                      <>
                        <dt className="text-[var(--text-muted)]">Trace Duration</dt>
                        <dd className="text-right font-mono text-[var(--accent-cyan)]">
                          {activeOpTrace.durationMs.toFixed(3)} ms
                        </dd>
                      </>
                    )}
                  </dl>
                </section>

                <hr className="border-[var(--border-subtle)]" />
                <section className="space-y-2">
                  <div className="flex items-baseline justify-between">
                    <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                      Attention Weights (Block {vm.blockIndex}, Head {vm.headIndex})
                    </h3>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      row #{vm.selectedTokenIndex}
                    </span>
                  </div>
                  <div className="space-y-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono text-[11px] tabular-nums">
                    {vm.tokens.map((tok, j) => (
                      <div key={`insp_w_${j}`} className="flex items-center justify-between">
                        <span className="truncate text-[var(--text-secondary)]">
                          #{j} {formatVisibleToken(tok.text)}
                        </span>
                        <span
                          className={
                            j > vm.selectedTokenIndex
                              ? "text-[var(--accent-red)]"
                              : "text-[var(--text-primary)]"
                          }
                        >
                          {j > vm.selectedTokenIndex
                            ? "0.0000 (masked)"
                            : vm.selectedWeights[j].toFixed(4)}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                <hr className="border-[var(--border-subtle)]" />
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                    Mathematical Equation
                  </h3>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                    <EquationDisplay latex={arenaStage.latex} displayMode />
                  </div>
                </section>
              </>
            )}

            {/* Architect Mode: Exact Q/K/V Values, Live OperationInspection & Clickable Computation Trace */}
            {learningLevel === "architect" && (
              <>
                <hr className="border-[var(--border-subtle)]" />
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                    Head {vm.headIndex} Q / K / V Vectors · &ldquo;
                    {formatVisibleToken(vm.selectedToken.text)}&rdquo;
                  </h3>
                  <div className="space-y-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono text-[11px] tabular-nums">
                    <div>
                      <span className="text-[var(--accent-primary)]">Q:</span> [
                      {vm.selectedHeadQuery.map((v) => v.toFixed(4)).join(", ")}]
                    </div>
                    <div>
                      <span className="text-[var(--accent-cyan)]">K:</span> [
                      {vm.selectedHeadKey.map((v) => v.toFixed(4)).join(", ")}]
                    </div>
                    <div>
                      <span className="text-[var(--accent-green)]">V:</span> [
                      {vm.selectedHeadValue.map((v) => v.toFixed(4)).join(", ")}]
                    </div>
                    <div className="border-t border-[var(--border-subtle)] pt-1.5">
                      <span className="text-[var(--text-muted)]">O_h:</span> [
                      {vm.selectedHeadOutput.map((v) => v.toFixed(4)).join(", ")}]
                    </div>
                  </div>
                </section>

                {/* Live Worker OperationInspection Payload */}
                {activeOperationInspection && (
                  <>
                    <hr className="border-[var(--border-subtle)]" />
                    <section className="space-y-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                          Inspected Tensor Output
                        </h3>
                        <span className="font-mono text-[11px] text-[var(--accent-cyan)]">
                          [{activeOperationInspection.output.shape.join(", ")}]
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-[var(--text-muted)]">
                        {activeOperationInspection.operation.operationId} →{" "}
                        {activeOperationInspection.operation.outputReference}
                      </p>
                      <div className="max-h-28 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 font-mono text-[10px] leading-relaxed text-[var(--text-secondary)] tabular-nums">
                        [
                        {Array.from(activeOperationInspection.output.data)
                          .slice(0, 24)
                          .map((v) => (Number.isFinite(v) ? v.toFixed(4) : "−∞"))
                          .join(", ")}
                        {activeOperationInspection.output.data.length > 24
                          ? `, … (${activeOperationInspection.output.data.length} floats)`
                          : ""}
                        ]
                      </div>
                    </section>
                  </>
                )}

                {/* Clickable Forward-Pass Computation Trace */}
                <hr className="border-[var(--border-subtle)]" />
                <section className="space-y-2">
                  <div className="flex items-baseline justify-between">
                    <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                      Computation Trace ({vm.allForwardTraces.length} ops)
                    </h3>
                    <span className="text-[11px] text-[var(--text-muted)]">Click to inspect</span>
                  </div>
                  <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
                    {vm.allForwardTraces.map((tr) => {
                      const selected =
                        activeOperationInspection?.operation.operationId === tr.operationId;
                      return (
                        <button
                          key={tr.operationId}
                          type="button"
                          onClick={() => void inspectTraceOperation(tr.operationId)}
                          className={`flex w-full cursor-pointer items-center justify-between rounded px-2 py-1 text-left font-mono text-[11px] transition-colors ${
                            selected
                              ? "bg-[var(--accent-primary)]/18 text-[var(--text-primary)]"
                              : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                          }`}
                        >
                          <span className="truncate">
                            #{String(tr.sequence).padStart(2, "0")} {tr.operationType}
                          </span>
                          <span className="ml-2 shrink-0 text-[10px] text-[var(--text-muted)]">
                            [{tr.outputShapes[0]?.join("×")}]
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </>
            )}

            {/* Common Misconception */}
            <hr className="border-[var(--border-subtle)]" />
            <section className="space-y-1.5">
              <h3 className="text-xs font-semibold text-[var(--accent-amber)]">
                Common Misconception
              </h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {arenaStage.misconception}
              </p>
            </section>
          </>
        ) : (
          /* Live Mission-Aware Inspector for M01–M03 & M05–M10 */
          <LiveMissionInspectorBody
            mission={mission}
            fallbackStep={fallbackStep}
            learningLevel={learningLevel}
            sentence={sentence}
            maxSeqLen={modelConfig.maximumSequenceLength}
            tokenizerOutput={tokenizerOutput}
            activeForward={activeForward}
            generationOutput={generationOutput}
            selectedTokenIndex={selectedTokenIndex ?? 0}
            selectedBlockIndex={selectedBlockIndex}
            selectedHeadIndex={selectedHeadIndex}
            activeOperationInspection={activeOperationInspection}
            inspectTraceOperation={inspectTraceOperation}
          />
        )}

        {/* Model Spec (Investigator & Architect) */}
        {learningLevel !== "explorer" && (
          <>
            <hr className="border-[var(--border-subtle)]" />
            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                Miniature Transformer Spec
              </h3>
              <dl className="grid grid-cols-2 gap-y-1.5 text-xs tabular-nums">
                <dt className="text-[var(--text-muted)]">Architecture</dt>
                <dd className="text-right font-mono text-[var(--text-primary)]">
                  Decoder-only
                </dd>
                <dt className="text-[var(--text-muted)]">Vocabulary (V)</dt>
                <dd className="text-right font-mono text-[var(--text-primary)]">
                  {modelConfig.vocabSize}
                </dd>
                <dt className="text-[var(--text-muted)]">Model Dim (D)</dt>
                <dd className="text-right font-mono text-[var(--text-primary)]">
                  {modelConfig.embeddingDimension}
                </dd>
                <dt className="text-[var(--text-muted)]">Heads × Head Dim</dt>
                <dd className="text-right font-mono text-[var(--text-primary)]">
                  {modelConfig.numberOfHeads} × {headDim}
                </dd>
                <dt className="text-[var(--text-muted)]">Blocks / FFN</dt>
                <dd className="text-right font-mono text-[var(--text-primary)]">
                  {modelConfig.numberOfLayers} / {modelConfig.feedForwardDimension}
                </dd>
                <dt className="text-[var(--text-muted)]">Max Context (S)</dt>
                <dd className="text-right font-mono text-[var(--text-primary)]">
                  {modelConfig.maximumSequenceLength} tokens
                </dd>
                {learningLevel === "architect" && (
                  <>
                    <dt className="text-[var(--text-muted)]">PRNG Seed</dt>
                    <dd className="text-right font-mono text-[var(--text-primary)]">
                      Mulberry32 ({modelConfig.seed})
                    </dd>
                    <dt className="text-[var(--text-muted)]">LayerNorm ε</dt>
                    <dd className="text-right font-mono text-[var(--text-primary)]">
                      {modelConfig.normalizationEpsilon}
                    </dd>
                    <dt className="text-[var(--text-muted)]">Parameters</dt>
                    <dd className="text-right font-mono text-[var(--text-primary)]">
                      {modelMetadata ? modelMetadata.parameterCount.toLocaleString() : "—"}
                    </dd>
                    <dt className="text-[var(--text-muted)]">Weights</dt>
                    <dd className="text-right font-mono text-[var(--accent-amber)]">
                      Untrained (deterministic)
                    </dd>
                  </>
                )}
              </dl>
            </section>
          </>
        )}
      </div>
    </aside>
  );
}

export interface LiveMissionInspectorBodyProps {
  mission: MissionDefinition;
  fallbackStep: MissionDefinition["steps"][number];
  learningLevel: LearningLevel;
  sentence: string;
  maxSeqLen: number;
  tokenizerOutput: DetailedTokenizerOutput | null;
  activeForward: DetailedForwardPassOutput | null;
  generationOutput: GenerationOutput | null;
  selectedTokenIndex: number;
  selectedBlockIndex: number;
  selectedHeadIndex: number;
  activeOperationInspection: OperationInspection | null;
  inspectTraceOperation: (operationId: OperationId) => Promise<void>;
}

/**
 * Live computation inspector for M01–M03 and M05–M10 across Explorer, Investigator, and Architect levels.
 * Reads cached worker state directly — switching learning depth never triggers a model rerun.
 */
export function LiveMissionInspectorBody({
  mission,
  fallbackStep,
  learningLevel,
  sentence,
  maxSeqLen,
  tokenizerOutput,
  activeForward,
  generationOutput,
  selectedTokenIndex,
  selectedBlockIndex,
  selectedHeadIndex,
  activeOperationInspection,
  inspectTraceOperation,
}: LiveMissionInspectorBodyProps) {
  const S = tokenizerOutput?.tokenCount ?? 0;
  const safeTokIdx = S > 0 ? Math.min(Math.max(0, selectedTokenIndex), S - 1) : 0;
  const tok = tokenizerOutput?.tokens[safeTokIdx] ?? null;
  const tokLabel = tok ? formatVisibleToken(tok.text) : "—";
  const bIdx = activeForward
    ? Math.min(Math.max(0, selectedBlockIndex), activeForward.blockDetails.length - 1)
    : 0;
  const block = activeForward?.blockDetails[bIdx] ?? null;

  // Mission-specific live summary metrics & vector preview
  const liveFacts: { label: string; value: string }[] = [];
  let liveVectorLabel: string | null = null;
  let liveVectorValues: number[] | null = null;

  if (tokenizerOutput && tok) {
    switch (mission.missionId) {
      case "M01":
        liveFacts.push(
          { label: "Token Count (S)", value: `${S} / ${maxSeqLen}` },
          { label: "Selected Token", value: `"${tokLabel}" (ID ${tok.id})` },
          { label: "UTF-16 Span", value: `[${tok.startOffset}, ${tok.endOffset})` },
          { label: "BPE Merges Applied", value: `${tokenizerOutput.mergeSteps.length}` }
        );
        break;
      case "M02":
        liveFacts.push(
          { label: "Selected Token", value: `"${tokLabel}" (row ${tok.id})` },
          { label: "Embedding Table", value: "[128, 8] Float32" },
          { label: "Combined Shape", value: `[${S}, 8]` }
        );
        if (activeForward) {
          liveVectorLabel = `E_token[${tok.id}]`;
          liveVectorValues = activeForward.tokenEmbeddings[safeTokIdx];
        }
        break;
      case "M03":
        liveFacts.push(
          { label: "Position Index", value: `#${safeTokIdx} of ${S}` },
          { label: "Position Table", value: "[16, 8] Learned" },
          { label: "Output Shape", value: `[${S}, 8]` }
        );
        if (activeForward) {
          liveVectorLabel = `E_pos[${safeTokIdx}]`;
          liveVectorValues = activeForward.positionEmbeddings[safeTokIdx];
        }
        break;
      case "M05":
        liveFacts.push(
          { label: "Query Row (i)", value: `#${safeTokIdx} ("${tokLabel}")` },
          { label: "Allowed Keys (j ≤ i)", value: `${safeTokIdx + 1} (mask 0)` },
          { label: "Blocked Future (j > i)", value: `${Math.max(0, S - 1 - safeTokIdx)} (mask −∞)` },
          { label: "Active Block / Head", value: `B${bIdx} / H${selectedHeadIndex}` }
        );
        break;
      case "M06":
        liveFacts.push(
          { label: "Heads × Head Dim", value: "2 × 4 = 8" },
          { label: "Concat Tensor", value: `[${S}, 8]` },
          { label: "Active Block", value: `Block ${bIdx}` }
        );
        if (block) {
          liveVectorLabel = `MHA Output[#${safeTokIdx}]`;
          liveVectorValues = block.attentionOutput[safeTokIdx];
        }
        break;
      case "M07":
        liveFacts.push(
          { label: "Normalization Order", value: "Pre-LayerNorm" },
          { label: "Active Block", value: `Block ${bIdx} of 2` },
          { label: "Residual Tensor", value: `[${S}, 8]` }
        );
        if (block) {
          liveVectorLabel = `Block ${bIdx} Output[#${safeTokIdx}]`;
          liveVectorValues = block.finalOutput[safeTokIdx];
        }
        break;
      case "M08":
        liveFacts.push(
          { label: "FFN Width", value: "8 → 32 → 8 (4×)" },
          { label: "Activation", value: "GELU (tanh approx)" },
          { label: "Active Block", value: `Block ${bIdx}` }
        );
        if (block) {
          liveVectorLabel = `FFN Output[#${safeTokIdx}]`;
          liveVectorValues = block.feedForwardOutput[safeTokIdx];
        }
        break;
      case "M09": {
        const predId = activeForward?.predictedTokenId ?? 0;
        const predText = formatVisibleToken(EDUCATIONAL_VOCAB[predId] ?? `<ID:${predId}>`);
        const predProb = activeForward?.probabilities[predId] ?? 0;
        liveFacts.push(
          { label: "Final Position", value: `#${S - 1} ("${formatVisibleToken(tokenizerOutput.tokens[S - 1].text)}")` },
          { label: "Logits Tensor", value: "[128] ∈ ℝ" },
          { label: "Top Prediction", value: `"${predText}" (${(predProb * 100).toFixed(2)}%)` }
        );
        if (activeForward) {
          liveVectorLabel = `FinalLN(H)[#${S - 1}]`;
          liveVectorValues = extractTensorRow2D(activeForward.finalNormalizedState, S - 1);
        }
        break;
      }
      case "M10":
        liveFacts.push(
          { label: "KV Cache", value: "Disabled (full pass/step)" },
          { label: "Prompt Length", value: `${S} / ${maxSeqLen}` },
          {
            label: "Generated Steps",
            value: generationOutput ? `${generationOutput.steps.length}` : "0",
          },
          {
            label: "Stop Reason",
            value: generationOutput ? generationOutput.finishReason : "pending",
          }
        );
        break;
    }
  }

  return (
    <>
      <section className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-xs font-semibold text-[var(--text-muted)]">Active Operation</h3>
          <span className="font-mono text-[11px] text-[var(--accent-cyan)]">
            {fallbackStep.computationOperation ?? "FORWARD_STAGE"}
          </span>
        </div>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
          {fallbackStep.explanations[learningLevel]}
        </p>
      </section>

      <hr className="border-[var(--border-subtle)]" />

      <section className="space-y-2.5">
        <h3 className="text-xs font-semibold text-[var(--text-muted)]">
          Live Computation Snapshot
        </h3>
        <dl className="grid grid-cols-2 gap-y-1.5 text-xs tabular-nums">
          {liveFacts.map((fact) => (
            <div key={fact.label} className="contents">
              <dt className="text-[var(--text-muted)]">{fact.label}</dt>
              <dd className="truncate text-right font-mono text-[var(--text-primary)]">
                {fact.value}
              </dd>
            </div>
          ))}
          <dt className="text-[var(--text-muted)]">Active Input</dt>
          <dd
            className="truncate text-right font-mono text-[var(--text-secondary)]"
            title={sentence}
          >
            &ldquo;{sentence}&rdquo;
          </dd>
        </dl>
      </section>

      {learningLevel !== "explorer" && (
        <>
          <hr className="border-[var(--border-subtle)]" />
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-[var(--text-muted)]">Tensor Contract</h3>
            <dl className="grid grid-cols-2 gap-y-1.5 text-xs tabular-nums">
              <dt className="text-[var(--text-muted)]">Input Shape</dt>
              <dd className="text-right font-mono text-[var(--text-primary)]">
                {fallbackStep.inputShape ?? mission.tensorFlow.inputShape}
              </dd>
              <dt className="text-[var(--text-muted)]">Output Shape</dt>
              <dd className="text-right font-mono text-[var(--text-primary)]">
                {fallbackStep.outputShape ?? mission.tensorFlow.outputShape}
              </dd>
              {activeForward && (
                <>
                  <dt className="text-[var(--text-muted)]">Recorded Trace Ops</dt>
                  <dd className="text-right font-mono text-[var(--accent-cyan)]">
                    {activeForward.trace.length} ops
                  </dd>
                </>
              )}
            </dl>
          </section>

          {(fallbackStep.formula || mission.primaryFormula) && (
            <>
              <hr className="border-[var(--border-subtle)]" />
              <section className="space-y-2">
                <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                  Mathematical Equation
                </h3>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <EquationDisplay
                    latex={fallbackStep.formula ?? mission.primaryFormula}
                    displayMode
                  />
                </div>
              </section>
            </>
          )}
        </>
      )}

      {learningLevel === "architect" && (
        <>
          {liveVectorLabel && liveVectorValues && (
            <>
              <hr className="border-[var(--border-subtle)]" />
              <section className="space-y-2">
                <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                  Live Vector · {liveVectorLabel}
                </h3>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono text-[11px] leading-relaxed text-[var(--text-secondary)] tabular-nums">
                  [{liveVectorValues.map((v) => v.toFixed(4)).join(", ")}]
                </div>
              </section>
            </>
          )}

          {activeOperationInspection && (
            <>
              <hr className="border-[var(--border-subtle)]" />
              <section className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                    Inspected Tensor Output
                  </h3>
                  <span className="font-mono text-[11px] text-[var(--accent-cyan)]">
                    [{activeOperationInspection.output.shape.join(", ")}]
                  </span>
                </div>
                <p className="font-mono text-[11px] text-[var(--text-muted)]">
                  {activeOperationInspection.operation.operationId} →{" "}
                  {activeOperationInspection.operation.outputReference}
                </p>
                <div className="max-h-28 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 font-mono text-[10px] leading-relaxed text-[var(--text-secondary)] tabular-nums">
                  [
                  {Array.from(activeOperationInspection.output.data)
                    .slice(0, 24)
                    .map((v) => (Number.isFinite(v) ? v.toFixed(4) : "−∞"))
                    .join(", ")}
                  {activeOperationInspection.output.data.length > 24
                    ? `, … (${activeOperationInspection.output.data.length} floats)`
                    : ""}
                  ]
                </div>
              </section>
            </>
          )}

          {activeForward && activeForward.trace.length > 0 && (
            <>
              <hr className="border-[var(--border-subtle)]" />
              <section className="space-y-2">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                    Computation Trace ({activeForward.trace.length} ops)
                  </h3>
                  <span className="text-[11px] text-[var(--text-muted)]">Click to inspect</span>
                </div>
                <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
                  {activeForward.trace.map((tr) => {
                    const selected =
                      activeOperationInspection?.operation.operationId === tr.operationId;
                    return (
                      <button
                        key={tr.operationId}
                        type="button"
                        onClick={() => void inspectTraceOperation(tr.operationId)}
                        className={`flex w-full cursor-pointer items-center justify-between rounded px-2 py-1 text-left font-mono text-[11px] transition-colors ${
                          selected
                            ? "bg-[var(--accent-primary)]/18 text-[var(--text-primary)]"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                        }`}
                      >
                        <span className="truncate">
                          #{String(tr.sequence).padStart(2, "0")} {tr.operationType}
                        </span>
                        <span className="ml-2 shrink-0 text-[10px] text-[var(--text-muted)]">
                          [{tr.outputShapes[0]?.join("×")}]
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          )}
        </>
      )}

      <hr className="border-[var(--border-subtle)]" />
      <section className="space-y-1.5">
        <h3 className="text-xs font-semibold text-[var(--accent-amber)]">Common Misconception</h3>
        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
          {fallbackStep.misconception}
        </p>
      </section>
    </>
  );
}
