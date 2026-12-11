import { useEffect, useRef, useState } from "react";
import { LearningDepthSelector } from "../components/controls/LearningDepthSelector";
import { AppPreferences } from "../modules/shared/types";
import { useAppStore } from "../modules/state/appStore";

const SPEEDS: AppPreferences["animationSpeed"][] = [0.5, 1, 1.5, 2];

export function SettingsScreen() {
  const preferences = useAppStore((s) => s.preferences);
  const updatePreferences = useAppStore((s) => s.updatePreferences);
  const resetPreferences = useAppStore((s) => s.resetPreferences);
  const clearSavedExperiments = useAppStore((s) => s.clearSavedExperiments);
  const resetAllProgress = useAppStore((s) => s.resetAllProgress);
  const savedExperimentsCount = useAppStore((s) => s.savedExperiments.length);

  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClearExp, setConfirmClearExp] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const showNotice = (msg: string) => {
    setFeedback(msg);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
      feedbackTimerRef.current = null;
    }, 3000);
  };

  return (
    <main className="mx-auto max-w-[820px] px-6 pb-24 pt-8">
      <div className="border-b border-[var(--border-subtle)] pb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Settings & Local Data
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Preferences are stored in localStorage. Learning progress and saved experiments
          live in IndexedDB and never leave your browser.
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className="mt-6 rounded-lg border border-[var(--accent-green)]/40 bg-[var(--bg-surface)] px-4 py-3 text-xs font-medium text-[var(--accent-green)]"
        >
          {feedback}
        </div>
      )}

      <div className="mt-8 space-y-8">
        {/* Display & Accessibility */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Display & Accessibility
          </h2>

          <div className="mt-5 divide-y divide-[var(--border-subtle)]">
            {/* Theme */}
            <div className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">Theme</p>
                <p className="text-xs text-[var(--text-muted)]">
                  Dark research laboratory is the default; switch to light mode anytime.
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1">
                {(["dark", "light"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => updatePreferences({ theme: t })}
                    aria-pressed={preferences.theme === t}
                    className={`cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-medium capitalize transition-colors ${
                      preferences.theme === t
                        ? "bg-[var(--accent-primary)] text-white"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Learning Depth */}
            <div className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Learning Depth
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Controls explanation detail without modifying Transformer computations.
                </p>
              </div>
              <LearningDepthSelector compact />
            </div>

            {/* Animation Speed */}
            <div className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Animation Speed
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Adjust pacing for step-by-step forward-pass animations.
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 font-mono">
                {SPEEDS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => updatePreferences({ animationSpeed: spd })}
                    aria-pressed={preferences.animationSpeed === spd}
                    className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      preferences.animationSpeed === spd
                        ? "bg-[var(--accent-primary)] text-white"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {spd}×
                  </button>
                ))}
              </div>
            </div>

            {/* Reduced Motion */}
            <div className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Reduced Motion
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Disable decorative movement and camera damping while keeping all state transitions.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.reducedMotion}
                onClick={() =>
                  updatePreferences({ reducedMotion: !preferences.reducedMotion })
                }
                className={`cursor-pointer rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  preferences.reducedMotion
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                }`}
              >
                {preferences.reducedMotion ? "Enabled" : "Off"}
              </button>
            </div>

            {/* Optional Sound Effects */}
            <div className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Optional Sound Effects
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Subtle synthesized audio cues on interactions and milestones. Audio is never
                  required to understand any lesson.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.soundEnabled}
                onClick={() =>
                  updatePreferences({ soundEnabled: !preferences.soundEnabled })
                }
                className={`cursor-pointer rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  preferences.soundEnabled
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                }`}
              >
                {preferences.soundEnabled ? "On" : "Muted"}
              </button>
            </div>

            {/* Technical Inspector Default */}
            <div className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Show Technical Inspector by Default
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Keep the right-side tensor and formula panel open inside laboratory rooms.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.showTechnicalInspector}
                onClick={() =>
                  updatePreferences({
                    showTechnicalInspector: !preferences.showTechnicalInspector,
                  })
                }
                className={`cursor-pointer rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  preferences.showTechnicalInspector
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                }`}
              >
                {preferences.showTechnicalInspector ? "Visible" : "Collapsed"}
              </button>
            </div>

            {/* 2D Hub Fallback Preference */}
            <div className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Prefer 2D Mission Hub
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Use the lightweight 2D grid map instead of the WebGL 3D laboratory.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.prefer2DHub}
                onClick={() =>
                  updatePreferences({ prefer2DHub: !preferences.prefer2DHub })
                }
                className={`cursor-pointer rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  preferences.prefer2DHub
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                }`}
              >
                {preferences.prefer2DHub ? "2D Map" : "3D Lab"}
              </button>
            </div>
          </div>

          <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={() => {
                resetPreferences();
                showNotice("Display preferences reset to defaults.");
              }}
              className="cursor-pointer text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Reset preferences to defaults
            </button>
          </div>
        </section>

        {/* Local Data Management */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Local Storage Controls
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Clear saved experiments independently or reset all IndexedDB learning records.
          </p>

          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Clear Saved Experiments ({savedExperimentsCount})
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Removes custom experiment snapshots while preserving mission progress and XP.
                </p>
              </div>
              {!confirmClearExp ? (
                <button
                  type="button"
                  disabled={savedExperimentsCount === 0}
                  onClick={() => setConfirmClearExp(true)}
                  className="cursor-pointer rounded-lg border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Clear Experiments
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClearExp(false)}
                    className="cursor-pointer rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await clearSavedExperiments();
                      setConfirmClearExp(false);
                      showNotice("Saved experiments cleared.");
                    }}
                    className="cursor-pointer rounded-lg bg-[var(--accent-red)] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Confirm Clear
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Reset All Learning Progress
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Deletes local profile XP, mission completion, challenge history, sessions, and achievements.
                </p>
              </div>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="cursor-pointer rounded-lg border border-[var(--accent-red)]/60 px-3.5 py-2 text-xs font-semibold text-[var(--accent-red)] hover:bg-[var(--accent-red)]/10"
                >
                  Reset Progress
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="cursor-pointer rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await resetAllProgress();
                      setConfirmReset(false);
                      showNotice("All local learning data has been reset.");
                    }}
                    className="cursor-pointer rounded-lg bg-[var(--accent-red)] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Confirm Reset
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
