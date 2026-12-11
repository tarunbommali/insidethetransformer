import { ArrowDown, ArrowRight, ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";
import { LearningDepthSelector } from "../components/controls/LearningDepthSelector";
import { EquationDisplay } from "../components/technical/EquationDisplay";
import {
  ARCHITECTURE_NODES,
  ArchitectureNode,
} from "../modules/learning/data/architectureNodes";
import { getMissionById } from "../modules/learning/data/missions";
import { useAppStore } from "../modules/state/appStore";

export function ArchitectureExplorerScreen() {
  const learningLevel = useAppStore((s) => s.learningLevel);
  const selectedId = useAppStore((s) => s.selectedArchitectureNodeId);
  const setSelectedId = useAppStore((s) => s.setSelectedArchitectureNodeId);
  const openMission = useAppStore((s) => s.openMission);
  const modelConfig = useAppStore((s) => s.modelConfig);

  const [expandedBlocks, setExpandedBlocks] = useState<Record<string, boolean>>({
    block_1: true,
    block_2: false,
  });

  const selectedNode: ArchitectureNode =
    ARCHITECTURE_NODES.find((n) => n.id === selectedId) ?? ARCHITECTURE_NODES[0];
  const targetMission = getMissionById(selectedNode.missionId);

  const toggleBlock = (id: string) => {
    setExpandedBlocks((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <main className="mx-auto max-w-[1280px] px-6 pb-24 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
        <div className="max-w-2xl space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Transformer Architecture Explorer
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Interactive map of the miniature GPT-style Decoder-only forward pass. Select
            any stage to inspect its tensor shapes, equations, and jump directly to its
            laboratory chamber.
          </p>
        </div>
        <LearningDepthSelector compact />
      </div>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-12">
        {/* Interactive Vertical Architecture Pipeline */}
        <section
          aria-label="Transformer pipeline diagram"
          className="space-y-2 lg:col-span-7"
        >
          {ARCHITECTURE_NODES.map((node, index) => {
            const active = node.id === selectedNode.id;
            const expanded = Boolean(expandedBlocks[node.id]);

            return (
              <div key={node.id}>
                <div
                  className={`rounded-xl border transition-colors ${
                    active
                      ? "border-[var(--accent-primary)] bg-[var(--bg-elevated)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 p-4">
                    <button
                      type="button"
                      onClick={() => setSelectedId(node.id)}
                      className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-4 text-left"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-xs text-[var(--text-muted)]">
                          {node.missionId} · {node.inputShape} → {node.outputShape}
                        </p>
                        <h2 className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                          {node.label}
                        </h2>
                      </div>
                      <span className="shrink-0 font-mono text-xs text-[var(--accent-cyan)]">
                        {node.outputShape}
                      </span>
                    </button>

                    {node.isBlockContainer && (
                      <button
                        type="button"
                        onClick={() => toggleBlock(node.id)}
                        aria-expanded={expanded}
                        aria-label={`Toggle internal stages of ${node.label}`}
                        className="cursor-pointer rounded-md border border-[var(--border-subtle)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        {expanded ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Expanded Pre-LayerNorm Block Internals */}
                  {node.isBlockContainer && expanded && node.subStages && (
                    <div className="border-t border-[var(--border-subtle)] px-4 pb-4 pt-3">
                      <p className="mb-2.5 text-xs text-[var(--text-muted)]">
                        Pre-LayerNorm Sub-Operations (Independent Layer {Number(node.blockIndex) + 1} Weights)
                      </p>
                      <div className="space-y-2">
                        {node.subStages.map((sub) => (
                          <div
                            key={sub.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-[var(--text-primary)]">
                                {sub.label}
                              </p>
                              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                                {sub.note}
                              </p>
                            </div>
                            <span className="shrink-0 font-mono text-[11px] text-[var(--text-secondary)]">
                              {sub.shape}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {index < ARCHITECTURE_NODES.length - 1 && (
                  <div className="flex justify-center py-1 text-[var(--text-muted)]">
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                )}
              </div>
            );
          })}
        </section>

        {/* Sticky Detail Inspector */}
        <aside className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 lg:sticky lg:top-24 lg:col-span-5">
          <p className="font-mono text-xs text-[var(--accent-cyan)]">
            {selectedNode.missionId} · {targetMission.title}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
            {selectedNode.label}
          </h2>

          <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
            {selectedNode.summary[learningLevel]}
          </p>

          <dl className="mt-6 grid grid-cols-2 gap-y-2.5 border-y border-[var(--border-subtle)] py-4 text-xs tabular-nums">
            <dt className="text-[var(--text-muted)]">Input Tensor</dt>
            <dd className="text-right font-mono text-[var(--text-primary)]">
              {selectedNode.inputShape}
            </dd>
            <dt className="text-[var(--text-muted)]">Output Tensor</dt>
            <dd className="text-right font-mono text-[var(--text-primary)]">
              {selectedNode.outputShape}
            </dd>
            <dt className="text-[var(--text-muted)]">Model Dimensions</dt>
            <dd className="text-right font-mono text-[var(--text-secondary)]">
              D={modelConfig.embeddingDimension}, H={modelConfig.numberOfHeads}, F={modelConfig.feedForwardDimension}
            </dd>
          </dl>

          {selectedNode.formula && (
            <div className="mt-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <p className="mb-2 text-xs text-[var(--text-muted)]">Operation Formula</p>
              <EquationDisplay latex={selectedNode.formula} displayMode />
            </div>
          )}

          <button
            type="button"
            onClick={() => void openMission(selectedNode.missionId)}
            className="mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            Open {targetMission.title}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </aside>
      </div>
    </main>
  );
}
