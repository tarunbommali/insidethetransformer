import {
  ArrowRight,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Grid2X2,
  Lock,
  Play,
} from "lucide-react";
import { useState } from "react";
import { LearningDepthSelector } from "../components/controls/LearningDepthSelector";
import { getMissionById, MISSIONS } from "../modules/learning/data/missions";
import { computeLearnerLevel } from "../modules/learning/engine/learningEngine";
import { MissionId, MissionStatus } from "../modules/shared/types";
import { useAppStore } from "../modules/state/appStore";
import { MissionHub3D } from "../modules/visualization/world/MissionHub3D";

const STATUS_LABELS: Record<MissionStatus, string> = {
  locked: "Locked",
  available: "Available",
  in_progress: "In Progress",
  completed: "Completed",
};

export function MissionHubScreen() {
  const missionsProgress = useAppStore((s) => s.missions);
  const currentMissionId = useAppStore((s) => s.currentMissionId);
  const profile = useAppStore((s) => s.profile);
  const activeSessions = useAppStore((s) => s.activeSessions);
  const preferences = useAppStore((s) => s.preferences);
  const sentence = useAppStore((s) => s.sentence);
  const updatePreferences = useAppStore((s) => s.updatePreferences);
  const openMission = useAppStore((s) => s.openMission);
  const resumeActiveSession = useAppStore((s) => s.resumeActiveSession);
  const navigate = useAppStore((s) => s.navigate);

  const [selectedId, setSelectedId] = useState<MissionId>(currentMissionId);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const selectedMission = getMissionById(selectedId);
  const progressById = new Map(missionsProgress.map((p) => [p.missionId, p]));
  const selectedProgress = progressById.get(selectedId);
  const completedCount = missionsProgress.filter((m) => m.status === "completed").length;
  const levelInfo = computeLearnerLevel(profile?.totalXP ?? 0);

  const latestResumable = [...activeSessions]
    .filter((s) => s.status !== "completed")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];

  const is2D = preferences.prefer2DHub;

  return (
    <main className="mx-auto max-w-[1440px] px-6 pb-24 pt-6 md:pb-10">
      {/* Compact Workspace Toolbar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            AI Laboratory Mission Hub
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
            {completedCount} of {MISSIONS.length} completed
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            Level {levelInfo.level} ({levelInfo.title}) · {profile?.totalXP ?? 0} XP
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            Active sentence:{" "}
            <span className="font-mono text-[var(--text-secondary)]">&ldquo;{sentence}&rdquo;</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {latestResumable && (
            <button
              type="button"
              onClick={() => void resumeActiveSession(latestResumable.sessionId)}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--accent-cyan)]/50 bg-[var(--accent-cyan)]/10 px-3 py-1.5 text-xs font-semibold text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/20"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Resume {latestResumable.missionId}
            </button>
          )}

          <LearningDepthSelector compact />

          <div
            role="group"
            aria-label="Mission hub view mode"
            className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1"
          >
            <button
              type="button"
              onClick={() => updatePreferences({ prefer2DHub: false })}
              aria-pressed={!is2D}
              className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                !is2D
                  ? "bg-[var(--accent-primary)] text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Box className="h-3.5 w-3.5" aria-hidden="true" />
              3D Lab
            </button>
            <button
              type="button"
              onClick={() => updatePreferences({ prefer2DHub: true })}
              aria-pressed={is2D}
              className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                is2D
                  ? "bg-[var(--accent-primary)] text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Grid2X2 className="h-3.5 w-3.5" aria-hidden="true" />
              2D Map
            </button>
          </div>
        </div>
      </div>

      {/* Main Stage: 3D Lab (with collapsible bottom dock, zero side overlays) OR Accessible 2D Map */}
      {!is2D ? (
        <div className="relative h-[560px] w-full">
          <MissionHub3D
            missionsProgress={missionsProgress}
            selectedMissionId={selectedId}
            reducedMotion={preferences.reducedMotion}
            onSelectMission={setSelectedId}
            onFallbackTo2D={() => updatePreferences({ prefer2DHub: true })}
          />

          {/* Collapsible Bottom Control Dock (solid surface, no backdrop-blur over WebGL) */}
          <div className="pointer-events-none absolute inset-x-0 bottom-4 flex flex-col items-center px-4">
            <button
              type="button"
              onClick={() => setDockCollapsed((v) => !v)}
              className="pointer-events-auto mb-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#293241] bg-[#11151d] px-3 py-1 text-xs font-medium text-[#a0aab8] hover:text-[#f4f6fa]"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  Show Mission Controls
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  Hide Controls
                </>
              )}
            </button>

            {!dockCollapsed && (
              <div className="pointer-events-auto w-full max-w-[940px] rounded-xl border border-[#293241] bg-[#11151d] p-4 text-[#f4f6fa]">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-[#a0aab8] tabular-nums">
                      <span className="font-mono font-semibold text-[#42d6e8]">
                        {selectedMission.missionId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{STATUS_LABELS[selectedProgress?.status ?? "available"]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{selectedMission.tensorFlow.outputShape}</span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedMission.xpReward} XP</span>
                    </div>
                    <h2 className="mt-1 truncate text-base font-semibold text-[#f4f6fa]">
                      {selectedMission.title}
                    </h2>
                    <p className="mt-0.5 truncate text-xs text-[#a0aab8]">
                      {selectedMission.subtitle}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => navigate("architecture")}
                      className="cursor-pointer whitespace-nowrap rounded-lg border border-[#293241] bg-[#191f2a] px-3.5 py-2 text-xs font-medium text-[#f4f6fa] hover:border-[#415068]"
                    >
                      Architecture Map
                    </button>
                    <button
                      type="button"
                      onClick={() => void openMission(selectedMission.missionId)}
                      className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#7c8cff] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                    >
                      Open Chamber
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Single-row 10-mission selector strip */}
                <div className="mt-3 flex items-center gap-1.5 overflow-x-auto border-t border-[#293241] pt-3">
                  {MISSIONS.map((m) => {
                    const active = m.missionId === selectedId;
                    const prog = progressById.get(m.missionId);
                    return (
                      <button
                        key={m.missionId}
                        type="button"
                        onClick={() => setSelectedId(m.missionId)}
                        className={`flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? "bg-[#7c8cff] text-white"
                            : "bg-[#191f2a] text-[#a0aab8] hover:text-[#f4f6fa]"
                        }`}
                      >
                        <span className="font-mono">{m.missionId}</span>
                        <span>{m.shortTitle}</span>
                        {prog?.status === "completed" ? (
                          <CheckCircle2 className="h-3 w-3 text-[#4be28c]" aria-hidden="true" />
                        ) : prog?.status === "locked" ? (
                          <Lock className="h-3 w-3 opacity-60" aria-hidden="true" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Accessible 2D Mission Grid Alternative */
        <section aria-label="2D Mission Map" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {MISSIONS.map((mission) => {
            const prog = progressById.get(mission.missionId);
            const status = prog?.status ?? "available";
            const active = mission.missionId === selectedId;
            const quizAssessed =
              prog !== undefined && prog.assessmentStatus !== "not_attempted";

            return (
              <div
                key={mission.missionId}
                className={`flex flex-col justify-between rounded-xl border p-5 transition-colors ${
                  active
                    ? "border-[var(--accent-primary)] bg-[var(--bg-elevated)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <span className="font-mono font-semibold text-[var(--accent-cyan)]">
                      {mission.missionId}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 ${
                        status === "completed" ? "font-semibold text-[var(--accent-green)]" : ""
                      }`}
                    >
                      {status === "completed" ? (
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      ) : status === "locked" ? (
                        <Lock className="h-3 w-3" aria-hidden="true" />
                      ) : null}
                      {STATUS_LABELS[status]}
                    </span>
                  </div>
                  <h2 className="mt-2.5 text-base font-semibold text-[var(--text-primary)]">
                    {mission.title}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {mission.description}
                  </p>
                </div>

                <div className="mt-5 border-t border-[var(--border-subtle)] pt-3">
                  <p className="font-mono text-[11px] text-[var(--text-muted)]">
                    {mission.tensorFlow.outputShape}
                  </p>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-xs text-[var(--text-muted)] tabular-nums">
                      {quizAssessed ? `Quiz: ${prog.mastery}%` : "Quiz: Optional"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(mission.missionId);
                        void openMission(mission.missionId);
                      }}
                      className="cursor-pointer whitespace-nowrap text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                    >
                      Open
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </main>
  );
}
