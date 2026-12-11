import {
  BookmarkPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Gamepad2,
  Lock,
  PanelRightOpen,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LearningDepthSelector } from "../components/controls/LearningDepthSelector";
import { TechnicalInspector } from "../components/inspector/TechnicalInspector";
import { InteractiveMissionChallenge } from "../components/learning/InteractiveMissionChallenge";
import { MissionCompletionPanel } from "../components/learning/MissionCompletionPanel";
import { OptionalKnowledgeCheck } from "../components/learning/OptionalKnowledgeCheck";
import { EXAMPLE_SENTENCES, getMissionById, MISSIONS } from "../modules/learning/data/missions";
import { labAudio } from "../modules/shared/audioEngine";
import { MissionId } from "../modules/shared/types";
import { validateSentenceInput } from "../modules/shared/validation";
import { useAppStore } from "../modules/state/appStore";
import { AttentionArenaWorkspace } from "../modules/visualization/attention/AttentionArenaWorkspace";
import { CausalMaskingRoom } from "../modules/visualization/rooms/CausalMaskingRoom";
import { EmbeddingUniverseRoom } from "../modules/visualization/rooms/EmbeddingUniverseRoom";
import { FeedForwardRoom } from "../modules/visualization/rooms/FeedForwardRoom";
import { GenerationSimulatorRoom } from "../modules/visualization/rooms/GenerationSimulatorRoom";
import { MultiHeadRoom } from "../modules/visualization/rooms/MultiHeadRoom";
import { PositionLabRoom } from "../modules/visualization/rooms/PositionLabRoom";
import { PredictionTerminalRoom } from "../modules/visualization/rooms/PredictionTerminalRoom";
import { TokenFactoryRoom } from "../modules/visualization/rooms/TokenFactoryRoom";
import { TransformerBlockRoom } from "../modules/visualization/rooms/TransformerBlockRoom";

function renderLiveChamber(missionId: MissionId) {
  switch (missionId) {
    case "M01":
      return <TokenFactoryRoom />;
    case "M02":
      return <EmbeddingUniverseRoom />;
    case "M03":
      return <PositionLabRoom />;
    case "M04":
      return <AttentionArenaWorkspace />;
    case "M05":
      return <CausalMaskingRoom />;
    case "M06":
      return <MultiHeadRoom />;
    case "M07":
      return <TransformerBlockRoom />;
    case "M08":
      return <FeedForwardRoom />;
    case "M09":
      return <PredictionTerminalRoom />;
    case "M10":
      return <GenerationSimulatorRoom />;
  }
}

export function LaboratoryScreen() {
  const currentMissionId = useAppStore((s) => s.currentMissionId);
  const missionsProgress = useAppStore((s) => s.missions);
  const learningLevel = useAppStore((s) => s.learningLevel);
  const preferences = useAppStore((s) => s.preferences);
  const sentence = useAppStore((s) => s.sentence);
  const modelConfig = useAppStore((s) => s.modelConfig);
  const currentStep = useAppStore((s) => s.currentStep);
  const inspectorOpen = useAppStore((s) => s.inspectorOpen);
  const computing = useAppStore((s) => s.computing);
  const activeQuizMissionId = useAppStore((s) => s.activeQuizMissionId);
  const lastCompletionFeedback = useAppStore((s) => s.lastCompletionFeedback);
  const completedInteractiveChallenges = useAppStore((s) => s.completedInteractiveChallenges);

  const setSentence = useAppStore((s) => s.setSentence);
  const openMission = useAppStore((s) => s.openMission);
  const completeMission = useAppStore((s) => s.completeMission);
  const openOptionalQuiz = useAppStore((s) => s.openOptionalQuiz);
  const closeOptionalQuiz = useAppStore((s) => s.closeOptionalQuiz);
  const clearCompletionFeedback = useAppStore((s) => s.clearCompletionFeedback);
  const navigate = useAppStore((s) => s.navigate);
  const setAnimationStatus = useAppStore((s) => s.setAnimationStatus);
  const toggleInspector = useAppStore((s) => s.toggleInspector);
  const saveExperimentSnapshot = useAppStore((s) => s.saveExperimentSnapshot);
  const updatePreferences = useAppStore((s) => s.updatePreferences);

  const mission = getMissionById(currentMissionId);
  const missionIdx = MISSIONS.findIndex((m) => m.missionId === mission.missionId);
  const prevMission = missionIdx > 0 ? MISSIONS[missionIdx - 1] : null;
  const nextMission = missionIdx < MISSIONS.length - 1 ? MISSIONS[missionIdx + 1] : null;

  const progressMap = new Map(missionsProgress.map((p) => [p.missionId, p]));
  const activeMissionProgress = progressMap.get(mission.missionId);
  const isCompleted = activeMissionProgress?.status === "completed";
  const isInteractiveSolved = completedInteractiveChallenges.includes(mission.missionId);
  const quizOpenForCurrent = activeQuizMissionId === mission.missionId;
  const showCompletionPanel = lastCompletionFeedback?.missionId === mission.missionId;

  const [draftSentence, setDraftSentence] = useState(sentence);
  const [inputError, setInputError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [challengeOpen, setChallengeOpen] = useState(true);
  const saveNoticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setDraftSentence(sentence);
  }, [sentence]);

  useEffect(() => {
    return () => {
      if (saveNoticeTimerRef.current !== null) {
        window.clearTimeout(saveNoticeTimerRef.current);
      }
    };
  }, []);

  const handleApplySentence = () => {
    const check = validateSentenceInput(draftSentence, modelConfig.maximumSequenceLength);
    if (!check.valid) {
      setInputError(check.reason ?? "Invalid sentence.");
      return;
    }
    setInputError(null);
    setSentence(draftSentence.trim());
    setAnimationStatus("idle");
  };

  const handleSaveExperiment = async () => {
    const saved = await saveExperimentSnapshot(
      `${mission.title} Snapshot`,
      `Input "${sentence}" with seed ${modelConfig.seed} (${learningLevel} mode).`
    );
    setSaveMessage(
      saved ? "Experiment configuration saved to IndexedDB." : "Could not save experiment."
    );
    if (saveNoticeTimerRef.current !== null) {
      window.clearTimeout(saveNoticeTimerRef.current);
    }
    saveNoticeTimerRef.current = window.setTimeout(() => {
      setSaveMessage(null);
      saveNoticeTimerRef.current = null;
    }, 3000);
  };

  return (
    <div
      className={`mx-auto grid min-h-[calc(100vh-4rem)] max-w-[1440px] grid-cols-1 pb-16 md:pb-0 lg:grid-cols-[240px_1fr] ${
        inspectorOpen ? "xl:grid-cols-[240px_1fr_360px]" : "xl:grid-cols-[240px_1fr]"
      }`}
    >
      {/* Left Navigation Sidebar: 10 Missions */}
      <aside
        aria-label="Mission sequence"
        className="hidden border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:flex lg:flex-col"
      >
        <p className="px-2 text-xs font-semibold text-[var(--text-muted)]">
          Laboratory Chambers
        </p>
        <nav className="mt-3 flex-1 space-y-1">
          {MISSIONS.map((item) => {
            const active = item.missionId === mission.missionId;
            const prog = progressMap.get(item.missionId);
            const completed = prog?.status === "completed";
            const locked = prog?.status === "locked";

            return (
              <button
                key={item.missionId}
                type="button"
                onClick={() => void openMission(item.missionId)}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                  active
                    ? "bg-[var(--bg-elevated)] font-semibold text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/60 hover:text-[var(--text-primary)]"
                }`}
              >
                <span className="truncate">
                  <span className="mr-2 font-mono text-[var(--text-muted)]">
                    {item.missionId}
                  </span>
                  {item.shortTitle}
                </span>
                {completed ? (
                  <CheckCircle2
                    className="h-3.5 w-3.5 shrink-0 text-[var(--accent-green)]"
                    aria-label="Completed"
                  />
                ) : locked ? (
                  <Lock
                    className="h-3 w-3 shrink-0 text-[var(--text-muted)] opacity-60"
                    aria-label="Prerequisite pending"
                  />
                ) : null}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Center Interactive Laboratory Canvas */}
      <main className="flex min-w-0 flex-col">
        {/* Mission Header Bar (subtle emerald completion border when chamber is completed) */}
        <div
          className={`flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] px-4 py-4 transition-colors sm:px-6 ${
            isCompleted
              ? "border-t-2 border-t-[var(--accent-green)]/75 bg-[var(--accent-green)]/[0.03]"
              : ""
          }`}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-mono text-xs text-[var(--accent-cyan)]">
                {mission.missionId} · {mission.tensorFlow.inputShape} →{" "}
                {mission.tensorFlow.outputShape}
              </p>
              {isCompleted && (
                <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[var(--accent-green)]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Chamber Completed
                </span>
              )}
            </div>
            <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              {mission.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Mobile / Tablet Chamber Switcher */}
            <label className="sr-only" htmlFor="mobile-chamber-select">
              Select laboratory chamber
            </label>
            <select
              id="mobile-chamber-select"
              value={mission.missionId}
              onChange={(e) => void openMission(e.target.value as MissionId)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] lg:hidden"
            >
              {MISSIONS.map((m) => (
                <option key={m.missionId} value={m.missionId}>
                  {m.missionId} · {m.title}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                labAudio.play("select");
                setChallengeOpen((v) => !v);
              }}
              aria-pressed={challengeOpen}
              className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                challengeOpen
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
              }`}
            >
              <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
              Lab Challenge
              {isInteractiveSolved && (
                <CheckCircle2
                  className="h-3.5 w-3.5 text-[var(--accent-green)]"
                  aria-label="Solved"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                labAudio.play("select");
                if (quizOpenForCurrent) {
                  closeOptionalQuiz();
                } else {
                  void openOptionalQuiz(mission.missionId);
                }
              }}
              aria-pressed={quizOpenForCurrent}
              className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                quizOpenForCurrent
                  ? "border-[var(--accent-cyan)] bg-[var(--accent-cyan)]/14 text-[var(--accent-cyan)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
              }`}
            >
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {activeMissionProgress &&
              activeMissionProgress.assessmentStatus !== "not_attempted"
                ? `Quiz · ${activeMissionProgress.completedChallenges}/${mission.totalChallenges}`
                : "Quiz (Optional)"}
            </button>

            <button
              type="button"
              onClick={() => {
                const nextSound = !preferences.soundEnabled;
                void updatePreferences({ soundEnabled: nextSound });
                if (nextSound) {
                  labAudio.setEnabled(true);
                  labAudio.play("select");
                }
              }}
              aria-pressed={preferences.soundEnabled}
              aria-label={
                preferences.soundEnabled ? "Mute sound effects" : "Enable sound effects"
              }
              title={preferences.soundEnabled ? "Sound effects on" : "Sound effects muted"}
              className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              {preferences.soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-[var(--accent-cyan)]" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            <LearningDepthSelector compact />
            {!inspectorOpen && (
              <button
                type="button"
                onClick={toggleInspector}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
              >
                <PanelRightOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Inspector
              </button>
            )}
          </div>
        </div>

        {/* Main Laboratory Content Area */}
        <div className="flex-1 space-y-5 p-6">
          {/* Mission Completion Feedback (Two independent paths: Explore vs Optional Quiz) */}
          {showCompletionPanel && lastCompletionFeedback && (
            <MissionCompletionPanel
              mission={mission}
              nextMission={nextMission}
              xpAwarded={lastCompletionFeedback.xpAwarded}
              alreadyCompleted={lastCompletionFeedback.alreadyCompleted}
              unlockedMissions={lastCompletionFeedback.unlockedMissions}
              unlockedAchievements={lastCompletionFeedback.unlockedAchievements}
              onContinueNext={() => {
                clearCompletionFeedback();
                if (nextMission) {
                  void openMission(nextMission.missionId);
                } else {
                  navigate("progress");
                }
              }}
              onStartOptionalQuiz={() => {
                clearCompletionFeedback();
                void openOptionalQuiz(mission.missionId);
              }}
              onDismiss={clearCompletionFeedback}
            />
          )}

          {/* Voluntary Optional Knowledge Check (Only opened on explicit learner request) */}
          {quizOpenForCurrent && <OptionalKnowledgeCheck missionId={mission.missionId} />}

          {/* Active Sentence Control Strip */}
          <section
            aria-label="Sentence input"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label
                htmlFor="lab-sentence-input"
                className="text-xs font-semibold text-[var(--text-muted)]"
              >
                Active Input Sentence
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {EXAMPLE_SENTENCES.slice(0, 3).map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => {
                      setDraftSentence(ex);
                      setSentence(ex);
                      setInputError(null);
                    }}
                    className="cursor-pointer rounded px-2 py-0.5 font-mono text-[11px] text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleApplySentence();
              }}
              className="mt-2.5 flex flex-col gap-2 sm:flex-row"
            >
              <input
                id="lab-sentence-input"
                type="text"
                value={draftSentence}
                onChange={(e) => {
                  setDraftSentence(e.target.value);
                  if (inputError) setInputError(null);
                }}
                className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={computing}
                className="cursor-pointer whitespace-nowrap rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
              >
                {computing ? "Computing…" : "Run Forward Pass"}
              </button>
              <button
                type="button"
                onClick={() => void handleSaveExperiment()}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
              >
                <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Save Experiment
              </button>
            </form>
            {inputError && (
              <p role="alert" className="mt-2 text-xs text-[var(--accent-red)]">
                {inputError}
              </p>
            )}
            {saveMessage && (
              <p className="mt-2 text-xs text-[var(--accent-green)]">{saveMessage}</p>
            )}
          </section>

          {/* Optional Hands-On Interactive Lab Challenge (Active Gameplay for M01–M10) */}
          {challengeOpen && (
            <InteractiveMissionChallenge
              missionId={mission.missionId}
              onClose={() => setChallengeOpen(false)}
            />
          )}

          {/* All 10 Live Interactive Transformer Chambers (M01–M10) */}
          {renderLiveChamber(mission.missionId)}

          {/* Responsive Technical Inspector Panel below content on screens narrower than xl */}
          {inspectorOpen && (
            <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] xl:hidden">
              <TechnicalInspector mission={mission} stepIndex={currentStep} />
            </div>
          )}
        </div>

        {/* Bottom Chamber Navigation & Completion Bar */}
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-3.5">
          <p className="text-xs text-[var(--text-muted)]">
            All values computed live from the miniature Transformer Web Worker (Seed{" "}
            {modelConfig.seed}, untrained deterministic weights).
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {prevMission && (
              <button
                type="button"
                onClick={() => void openMission(prevMission.missionId)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                {prevMission.missionId}
              </button>
            )}

            <button
              type="button"
              onClick={() => void completeMission(mission.missionId)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                isCompleted
                  ? "border border-[var(--accent-green)]/45 bg-[var(--accent-green)]/12 text-[var(--accent-green)] hover:bg-[var(--accent-green)]/20"
                  : "bg-[var(--accent-green)] text-slate-950 hover:opacity-90"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {isCompleted ? "Mission Completed" : `Complete ${mission.missionId}`}
            </button>

            {nextMission && (
              <button
                type="button"
                onClick={() => void openMission(nextMission.missionId)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
              >
                Next: {nextMission.missionId}
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </footer>
      </main>

      {/* Right Technical Inspector (Desktop xl+) */}
      {inspectorOpen && (
        <div className="hidden xl:block">
          <TechnicalInspector mission={mission} stepIndex={currentStep} />
        </div>
      )}
    </div>
  );
}
