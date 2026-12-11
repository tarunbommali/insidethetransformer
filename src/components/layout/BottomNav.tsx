import { Compass, Cpu, Home, Settings, Trophy } from "lucide-react";
import { AppRoute } from "../../modules/shared/types";
import { useAppStore } from "../../modules/state/appStore";

const MOBILE_ITEMS: {
  route: AppRoute;
  label: string;
  Icon: typeof Home;
}[] = [
  { route: "landing", label: "Home", Icon: Home },
  { route: "hub", label: "Missions", Icon: Compass },
  { route: "architecture", label: "Architecture", Icon: Cpu },
  { route: "progress", label: "Progress", Icon: Trophy },
  { route: "settings", label: "Settings", Icon: Settings },
];

export function BottomNav() {
  const route = useAppStore((s) => s.route);
  const navigate = useAppStore((s) => s.navigate);

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 flex h-14 items-center justify-around border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 md:hidden"
    >
      {MOBILE_ITEMS.map(({ route: target, label, Icon }) => {
        const active = route === target || (target === "hub" && route === "lab");
        return (
          <button
            key={target}
            type="button"
            onClick={() => navigate(target)}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-[44px] min-w-[56px] cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
              active ? "text-[var(--accent-primary)]" : "text-[var(--text-secondary)]"
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            <span className="whitespace-nowrap">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
