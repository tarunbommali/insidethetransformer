import { Award } from "lucide-react";
import { ACHIEVEMENTS } from "../../modules/learning/data/achievements";
import { MISSIONS } from "../../modules/learning/data/missions";
import { computeLearnerLevel } from "../../modules/learning/engine/learningEngine";
import { AppRoute } from "../../modules/shared/types";
import { useAppStore } from "../../modules/state/appStore";

const NAV_ITEMS: { route: AppRoute; label: string }[] = [
  { route: "landing", label: "Home" },
  { route: "hub", label: "Missions" },
  { route: "architecture", label: "Architecture" },
  { route: "progress", label: "Progress" },
  { route: "settings", label: "Settings" },
];

export interface AppHeaderViewProps {
  route: AppRoute;
  totalXP: number;
  completedCount: number;
  achievementsCount: number;
  onNavigate: (route: AppRoute) => void;
  onPrimaryAction: () => void;
}

export function AppHeaderView({
  route,
  totalXP,
  completedCount,
  achievementsCount,
  onNavigate,
  onPrimaryAction,
}: AppHeaderViewProps) {
  const levelInfo = computeLearnerLevel(totalXP);

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-6 px-6">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onNavigate("landing")}
          className="cursor-pointer whitespace-nowrap shrink-0 text-left text-base font-semibold tracking-tight text-[var(--text-primary)] transition-colors hover:text-[var(--accent-primary)]"
        >
          Inside the Transformer
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              route === item.route || (item.route === "hub" && route === "lab");
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                aria-current={active ? "page" : undefined}
                className={`relative cursor-pointer whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors ${
                  active
                    ? "text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-[var(--accent-primary)]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Compact Learner HUD + Primary Action */}
        <div className="flex shrink-0 items-center gap-4">
          <button
            type="button"
            onClick={() => onNavigate("progress")}
            aria-label={`Learner progress: Level ${levelInfo.level}, ${totalXP} XP, ${completedCount} of ${MISSIONS.length} missions completed, ${achievementsCount} of ${ACHIEVEMENTS.length} achievements`}
            className="hidden cursor-pointer items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] lg:inline-flex"
          >
            <span className="font-semibold text-[var(--accent-cyan)] tabular-nums">
              {`Lv.${levelInfo.level}`}
            </span>
            <span className="tabular-nums text-[var(--text-primary)]">
              {`${totalXP} XP`}
            </span>
            <span aria-hidden="true" className="text-[var(--border-strong)]">
              |
            </span>
            <span className="tabular-nums">
              {`${completedCount}/${MISSIONS.length}`}
            </span>
            <span aria-hidden="true" className="text-[var(--border-strong)]">
              |
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums text-[var(--accent-amber)]">
              <Award className="h-3.5 w-3.5" aria-hidden="true" />
              {`${achievementsCount}/${ACHIEVEMENTS.length}`}
            </span>
          </button>

          <button
            type="button"
            onClick={onPrimaryAction}
            className="cursor-pointer whitespace-nowrap shrink-0 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
          >
            {route === "lab" ? "Mission Hub" : "Enter Lab"}
          </button>
        </div>
      </div>
    </header>
  );
}

export function AppHeader() {
  const route = useAppStore((s) => s.route);
  const navigate = useAppStore((s) => s.navigate);
  const profile = useAppStore((s) => s.profile);
  const missions = useAppStore((s) => s.missions);
  const achievements = useAppStore((s) => s.achievements);
  const currentMissionId = useAppStore((s) => s.currentMissionId);
  const openMission = useAppStore((s) => s.openMission);

  const totalXP = profile?.totalXP ?? 0;
  const completedCount = missions.filter((m) => m.status === "completed").length;

  const handlePrimaryAction = () => {
    if (route === "lab") {
      navigate("hub");
      return;
    }
    if (profile && !profile.onboardingCompleted && route === "landing") {
      navigate("onboarding");
      return;
    }
    void openMission(currentMissionId);
  };

  return (
    <AppHeaderView
      route={route}
      totalXP={totalXP}
      completedCount={completedCount}
      achievementsCount={achievements.length}
      onNavigate={navigate}
      onPrimaryAction={handlePrimaryAction}
    />
  );
}
