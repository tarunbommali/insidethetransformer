import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { DEFAULT_SENTENCE, EXAMPLE_SENTENCES } from "../modules/learning/data/missions";
import { LearningLevel } from "../modules/shared/types";
import { validateSentenceInput } from "../modules/shared/validation";
import { useAppStore } from "../modules/state/appStore";

const LEVEL_OPTIONS: {
  value: LearningLevel;
  title: string;
  description: string;
}[] = [
  {
    value: "explorer",
    title: "Explorer",
    description: "Clear plain-English analogies and guided visuals before heavy notation.",
  },
  {
    value: "investigator",
    title: "Investigator",
    description: "Interactive matrices, Q/K/V scores, tensor shapes, and guided formulas.",
  },
  {
    value: "architect",
    title: "Architect",
    description: "Full equations, parameter inspection, Float32 precision, and trace logs.",
  },
];

export function OnboardingScreen() {
  const initialLevel = useAppStore((s) => s.learningLevel);
  const initialSentence = useAppStore((s) => s.sentence);
  const maxSeqLen = useAppStore((s) => s.modelConfig.maximumSequenceLength);
  const completeOnboarding = useAppStore((s) => s.completeOnboarding);
  const navigate = useAppStore((s) => s.navigate);

  const [step, setStep] = useState<1 | 2>(1);
  const [selectedLevel, setSelectedLevel] = useState<LearningLevel>(initialLevel);
  const [draftSentence, setDraftSentence] = useState(initialSentence || DEFAULT_SENTENCE);
  const [error, setError] = useState<string | null>(null);

  const handleFinish = async () => {
    const check = validateSentenceInput(draftSentence, maxSeqLen);
    if (!check.valid) {
      setError(check.reason ?? "Enter a valid sentence.");
      return;
    }
    setError(null);
    await completeOnboarding(selectedLevel, draftSentence);
  };

  return (
    <main className="mx-auto max-w-[780px] px-6 pb-24 pt-12">
      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
        <span>Laboratory Setup · Step {step} of 2</span>
        <button
          type="button"
          onClick={() => void completeOnboarding(selectedLevel, DEFAULT_SENTENCE)}
          className="cursor-pointer font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          Skip setup
        </button>
      </div>

      {step === 1 ? (
        <section className="mt-8 space-y-8">
          <div className="space-y-3">
            <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              Choose your starting depth
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              Your depth controls how explanations and technical panels are presented.
              All three depths run the exact same miniature Transformer, and you can
              switch at any point without losing progress.
            </p>
          </div>

          <div className="space-y-3">
            {LEVEL_OPTIONS.map((option) => {
              const active = selectedLevel === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setSelectedLevel(option.value)}
                  className={`flex w-full cursor-pointer items-start justify-between gap-4 rounded-xl border p-5 text-left transition-colors ${
                    active
                      ? "border-[var(--accent-primary)] bg-[var(--bg-elevated)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div>
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">
                      {option.title}
                    </h2>
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">
                      {option.description}
                    </p>
                  </div>
                  <span className="mt-0.5 shrink-0 font-mono text-xs text-[var(--accent-primary)]">
                    {active ? "Selected" : "Choose"}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-6">
            <button
              type="button"
              onClick={() => navigate("landing")}
              className="cursor-pointer text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            >
              Continue
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      ) : (
        <section className="mt-8 space-y-8">
          <div className="space-y-3">
            <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              Choose your first sentence
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              This sentence travels with you across all ten chambers—from tokenization
              to attention maps and next-token prediction. Your text stays strictly
              inside your browser.
            </p>
          </div>

          <div className="space-y-3">
            <label
              htmlFor="onboarding-sentence"
              className="block text-xs font-semibold text-[var(--text-muted)]"
            >
              Input sentence (up to {maxSeqLen} tokens)
            </label>
            <input
              id="onboarding-sentence"
              type="text"
              value={draftSentence}
              onChange={(e) => {
                setDraftSentence(e.target.value);
                if (error) setError(null);
              }}
              placeholder={DEFAULT_SENTENCE}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 font-mono text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
            {error && (
              <p role="alert" className="text-xs font-medium text-[var(--accent-red)]">
                {error}
              </p>
            )}

            <div className="pt-2">
              <p className="text-xs text-[var(--text-muted)]">Example sentences</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {EXAMPLE_SENTENCES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => {
                      setDraftSentence(example);
                      setError(null);
                    }}
                    className="cursor-pointer rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-6">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="cursor-pointer text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => void handleFinish()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            >
              Enter Mission Hub
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
