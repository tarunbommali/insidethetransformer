import { LearningLevel } from "../../modules/shared/types";
import { useAppStore } from "../../modules/state/appStore";

const LEVELS: { value: LearningLevel; label: string }[] = [
  { value: "explorer", label: "Explorer" },
  { value: "investigator", label: "Investigator" },
  { value: "architect", label: "Architect" },
];

interface LearningDepthSelectorProps {
  compact?: boolean;
}

export function LearningDepthSelector({ compact = false }: LearningDepthSelectorProps) {
  const learningLevel = useAppStore((s) => s.learningLevel);
  const setLearningLevel = useAppStore((s) => s.setLearningLevel);

  return (
    <div
      role="group"
      aria-label="Learning depth"
      className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1"
    >
      {LEVELS.map((item) => {
        const active = learningLevel === item.value;
        return (
          <button
            key={item.value}
            type="button"
            onClick={() => void setLearningLevel(item.value)}
            aria-pressed={active}
            className={`cursor-pointer whitespace-nowrap shrink-0 rounded-md font-medium transition-colors ${
              compact ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-xs"
            } ${
              active
                ? "bg-[var(--accent-primary)] text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
