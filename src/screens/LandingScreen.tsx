import { ArrowRight, Layers } from "lucide-react";
import { MISSIONS } from "../modules/learning/data/missions";
import { LearningLevel } from "../modules/shared/types";
import { useAppStore } from "../modules/state/appStore";

const DEPTH_CARDS: {
  level: LearningLevel;
  title: string;
  audience: string;
  summary: string;
}[] = [
  {
    level: "explorer",
    title: "Explorer",
    audience: "No AI background required",
    summary:
      "Plain-English explanations, clear analogies, and guided animations that trace how a sentence becomes a prediction.",
  },
  {
    level: "investigator",
    title: "Investigator",
    audience: "Students and developers",
    summary:
      "Interactive matrices, Query-Key-Value scores, probability distributions, and exact tensor shapes at every stage.",
  },
  {
    level: "architect",
    title: "Architect",
    audience: "Engineers and ML builders",
    summary:
      "Full equations, Pre-LayerNorm residuals, Float32 parameter inspection, Mulberry32 initialization, and computation traces.",
  },
];

const PIPELINE_PREVIEW = [
  { id: "01", label: "Tokenize", shape: "[S]", color: "var(--accent-cyan)" },
  { id: "02", label: "Embed + Pos", shape: "[S, 8]", color: "var(--accent-purple)" },
  { id: "03", label: "Causal MHA", shape: "[2, S, 4]", color: "var(--accent-amber)" },
  { id: "04", label: "Blocks × 2", shape: "[S, 32] → [S, 8]", color: "var(--accent-primary)" },
  { id: "05", label: "Softmax", shape: "[128]", color: "var(--accent-green)" },
];

export function LandingScreen() {
  const navigate = useAppStore((s) => s.navigate);
  const profile = useAppStore((s) => s.profile);
  const setLearningLevel = useAppStore((s) => s.setLearningLevel);
  const openMission = useAppStore((s) => s.openMission);
  const modelConfig = useAppStore((s) => s.modelConfig);
  const modelMetadata = useAppStore((s) => s.modelMetadata);

  const handleEnterLaboratory = () => {
    if (profile && !profile.onboardingCompleted) {
      navigate("onboarding");
    } else {
      navigate("hub");
    }
  };

  return (
    <main className="mx-auto max-w-[1200px] px-6 pb-24 pt-12 md:pb-20 md:pt-16">
      {/* Hero Section: Balanced 2-column split */}
      <section className="grid items-stretch gap-12 lg:grid-cols-12">
        <div className="flex flex-col justify-between lg:col-span-7">
          <div className="space-y-6">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              GPT-Style Decoder-Only Laboratory
              <span className="mx-2" aria-hidden="true">
                ·
              </span>
              Client-Side Computation Engine
            </p>

            <h1 className="max-w-xl text-4xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl lg:text-[56px] lg:leading-[1.08]">
              Step inside the Transformer.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              Explore how machines turn words into numerical representations, connect
              information through causal self-attention, and predict what comes next.
              Every animation is backed by a real miniature Transformer running in your
              browser.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={handleEnterLaboratory}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                Enter the Laboratory
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => navigate("architecture")}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)]"
              >
                <Layers className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
                Explore the Architecture
              </button>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[var(--border-subtle)] pt-5 text-xs text-[var(--text-muted)] tabular-nums">
            <span>10 Connected Missions</span>
            <span aria-hidden="true">·</span>
            <span>D = {modelConfig.embeddingDimension}</span>
            <span aria-hidden="true">·</span>
            <span>{modelConfig.numberOfHeads} Attention Heads</span>
            <span aria-hidden="true">·</span>
            <span>{modelConfig.numberOfLayers} Pre-LN Blocks</span>
            <span aria-hidden="true">·</span>
            <span>
              {modelMetadata
                ? `${modelMetadata.parameterCount.toLocaleString()} Deterministic Parameters`
                : "Deterministic Seeded Weights"}
            </span>
          </div>
        </div>

        {/* Hero Visual: Interactive SVG Transformer Pipeline Preview */}
        <div className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 lg:col-span-5">
          <div className="flex items-baseline justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
            <div>
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Forward-Pass Signal Flow
              </p>
              <p className="mt-1 font-mono text-sm text-[var(--text-primary)]">
                &ldquo;The pizza is delicious.&rdquo;
              </p>
            </div>
            <span className="font-mono text-xs text-[var(--text-muted)]">
              max S = {modelConfig.maximumSequenceLength}
            </span>
          </div>

          <div className="my-6 space-y-3">
            {PIPELINE_PREVIEW.map((stage, i) => (
              <div key={stage.id} className="relative">
                <div className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="font-mono text-xs font-semibold"
                      style={{ color: stage.color }}
                    >
                      {stage.id}
                    </span>
                    <span className="text-sm font-medium text-[var(--text-primary)]">
                      {stage.label}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-[var(--text-secondary)]">
                    {stage.shape}
                  </span>
                </div>
                {i < PIPELINE_PREVIEW.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="mx-auto h-3 w-px bg-[var(--border-subtle)]"
                  />
                )}
              </div>
            ))}
          </div>

          <p className="text-xs leading-relaxed text-[var(--text-muted)]">
            Zero accounts required. Sentences and progress remain local to your browser
            using IndexedDB and a dedicated computation Web Worker.
          </p>
        </div>
      </section>

      {/* Section 2: Three Learning Depths */}
      <section className="mt-20 border-t border-[var(--border-subtle)] pt-14">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            One Computation Engine, Three Depths of Explanation
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Switch between beginner analogies and full mathematical inspection at any time
            without resetting your sentence or altering the underlying calculations.
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {DEPTH_CARDS.map((card) => (
            <button
              key={card.level}
              type="button"
              onClick={async () => {
                await setLearningLevel(card.level);
                navigate("hub");
              }}
              className="group flex cursor-pointer flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-left transition-colors hover:border-[var(--accent-primary)]"
            >
              <div>
                <p className="text-xs text-[var(--text-muted)]">{card.audience}</p>
                <h3 className="mt-1.5 text-lg font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)]">
                  {card.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {card.summary}
                </p>
              </div>
              <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)]">
                Start as {card.title}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Section 3: Ten-Mission Curriculum Preview */}
      <section className="mt-20 border-t border-[var(--border-subtle)] pt-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Ten Missions Across the Complete Architecture
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              Follow a single sentence from subword tokenization all the way through
              autoregressive next-token generation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("hub")}
            className="cursor-pointer whitespace-nowrap text-sm font-semibold text-[var(--accent-primary)] hover:underline"
          >
            Open 3D Mission Hub
          </button>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {MISSIONS.map((mission) => (
            <button
              key={mission.missionId}
              type="button"
              onClick={() => void openMission(mission.missionId)}
              className="flex cursor-pointer flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-left transition-colors hover:border-[var(--border-strong)]"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span className="font-mono font-medium text-[var(--text-secondary)]">
                    {mission.missionId}
                  </span>
                  <span className="font-mono">{mission.tensorFlow.outputShape.split(" ").pop()}</span>
                </div>
                <h3 className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                  {mission.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {mission.subtitle}
                </p>
              </div>
              <p className="mt-4 text-xs text-[var(--text-muted)] tabular-nums">
                {mission.xpReward} XP · {mission.totalChallenges} challenges
              </p>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
