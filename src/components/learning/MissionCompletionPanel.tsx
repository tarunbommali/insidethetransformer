import { ArrowRight, Award, CheckCircle2, ClipboardCheck } from "lucide-react";
import { ACHIEVEMENTS } from "../../modules/learning/data/achievements";
import { getMissionById } from "../../modules/learning/data/missions";
import { AchievementId, MissionDefinition, MissionId } from "../../modules/shared/types";

export interface MissionCompletionPanelProps {
  mission: MissionDefinition;
  nextMission: MissionDefinition | null;
  xpAwarded: number;
  alreadyCompleted: boolean;
  unlockedMissions: MissionId[];
  unlockedAchievements: AchievementId[];
  onContinueNext: () => void;
  onStartOptionalQuiz: () => void;
  onDismiss: () => void;
}

/**
 * Shown when a learner marks a mission completed.
 * Offers two strictly independent paths: Continue Exploring (no assessment required)
 * OR Check Your Understanding (Optional). Never forces or auto-opens a quiz.
 */
export function MissionCompletionPanel({
  mission,
  nextMission,
  xpAwarded,
  alreadyCompleted,
  unlockedMissions,
  unlockedAchievements,
  onContinueNext,
  onStartOptionalQuiz,
  onDismiss,
}: MissionCompletionPanelProps) {
  const unlockedAchievementDefs = ACHIEVEMENTS.filter((a) =>
    unlockedAchievements.includes(a.achievementId)
  );

  return (
    <section
      aria-label="Mission completed"
      className="rounded-xl border border-[var(--accent-green)]/45 bg-[var(--bg-surface)] p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[var(--accent-green)]">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Mission completed · {mission.missionId}
          </p>
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            You&apos;ve completed {mission.title}!
          </h2>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {mission.description}
          </p>
        </div>

        <div className="flex flex-col items-end gap-1 font-mono text-xs tabular-nums">
          {xpAwarded > 0 ? (
            <span className="font-semibold text-[var(--accent-green)]">+{xpAwarded} XP earned</span>
          ) : (
            <span className="text-[var(--text-muted)]">
              {alreadyCompleted ? "Revisited · Already completed" : "Completed"}
            </span>
          )}
          {unlockedMissions.length > 0 && (
            <span className="text-[var(--accent-cyan)]">
              Unlocked: {unlockedMissions.map((id) => getMissionById(id).shortTitle).join(", ")}
            </span>
          )}
        </div>
      </div>

      {unlockedAchievementDefs.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-[var(--accent-amber)]/35 bg-[var(--accent-amber)]/8 px-4 py-2.5 text-xs">
          <Award className="h-4 w-4 shrink-0 text-[var(--accent-amber)]" aria-hidden="true" />
          <div className="text-[var(--text-primary)]">
            <span className="font-semibold">Achievement Unlocked: </span>
            {unlockedAchievementDefs.map((a) => `${a.title} (+${a.xpAwarded} XP)`).join(" · ")}
          </div>
        </div>
      )}

      {/* Two strictly independent choices: Explore vs Optional Assessment */}
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div className="flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Continue exploring
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              {nextMission
                ? `Move directly to ${nextMission.missionId} (${nextMission.title}). No assessment required.`
                : "You have explored all ten Transformer missions. Review your progress or revisit any chamber anytime."}
            </p>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={onContinueNext}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              {nextMission ? `Continue to ${nextMission.missionId}` : "View Learning Progress"}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="cursor-pointer rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Stay in Room
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Check your understanding
              </h3>
              <span className="font-mono text-[11px] text-[var(--accent-cyan)]">Optional</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              Take a short 4-question knowledge check to verify your understanding of{" "}
              {mission.title}. Skipping never blocks progression or reduces XP.
            </p>
          </div>
          <div className="mt-4">
            <button
              type="button"
              onClick={onStartOptionalQuiz}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--accent-cyan)]/55 bg-[var(--accent-cyan)]/12 px-4 py-2 text-xs font-semibold text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/20"
            >
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Take optional quiz
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
