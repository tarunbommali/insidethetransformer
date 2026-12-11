import { Award, X } from "lucide-react";
import { motion } from "motion/react";
import { useEffect } from "react";
import { ACHIEVEMENTS } from "../../modules/learning/data/achievements";
import { AchievementId } from "../../modules/shared/types";

export interface AchievementToastBannerProps {
  achievementIds: AchievementId[];
  reducedMotion: boolean;
  onDismiss: () => void;
}

/**
 * Meaningful milestone unlock toast notification.
 * Respects reduced-motion settings, animates compositor-only properties, and auto-dismisses cleanly.
 */
export function AchievementToastBanner({
  achievementIds,
  reducedMotion,
  onDismiss,
}: AchievementToastBannerProps) {
  const defs = ACHIEVEMENTS.filter((a) => achievementIds.includes(a.achievementId));

  useEffect(() => {
    if (defs.length === 0) return;
    const timer = window.setTimeout(onDismiss, 6500);
    return () => window.clearTimeout(timer);
  }, [defs.length, onDismiss]);

  if (defs.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 right-5 z-50 flex max-w-sm flex-col gap-2 md:bottom-6"
    >
      {defs.map((ach) => (
        <motion.div
          key={ach.achievementId}
          initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={
            reducedMotion
              ? { duration: 0.01 }
              : { type: "spring", stiffness: 360, damping: 28 }
          }
          className="pointer-events-auto flex items-start gap-3 rounded-xl border border-[var(--accent-amber)]/55 bg-[var(--bg-surface)] p-4 shadow-lg"
        >
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--accent-amber)]/40 bg-[var(--accent-amber)]/15 text-[var(--accent-amber)]">
            <Award className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[11px] font-semibold text-[var(--accent-amber)]">
              Achievement Unlocked · +{ach.xpAwarded} XP
            </p>
            <p className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">{ach.title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              {ach.description}
            </p>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss achievement notification"
            className="cursor-pointer rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </motion.div>
      ))}
    </div>
  );
}
