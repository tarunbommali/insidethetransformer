import { lazy, Suspense, useEffect, useState } from "react";
import { AchievementToastBanner } from "./components/feedback/AchievementToastBanner";
import { AppHeader } from "./components/layout/AppHeader";
import { BottomNav } from "./components/layout/BottomNav";
import { formatHashRoute, parseHashRoute } from "./modules/shared/hashRoute";
import { useAppStore } from "./modules/state/appStore";
import { transformerWorkerClient } from "./modules/worker/workerClient";
import { LandingScreen } from "./screens/LandingScreen";
import { OnboardingScreen } from "./screens/OnboardingScreen";

const MissionHubScreen = lazy(() =>
  import("./screens/MissionHubScreen").then((m) => ({ default: m.MissionHubScreen }))
);
const LaboratoryScreen = lazy(() =>
  import("./screens/LaboratoryScreen").then((m) => ({ default: m.LaboratoryScreen }))
);
const ArchitectureExplorerScreen = lazy(() =>
  import("./screens/ArchitectureExplorerScreen").then((m) => ({
    default: m.ArchitectureExplorerScreen,
  }))
);
const ProgressScreen = lazy(() =>
  import("./screens/ProgressScreen").then((m) => ({ default: m.ProgressScreen }))
);
const SettingsScreen = lazy(() =>
  import("./screens/SettingsScreen").then((m) => ({ default: m.SettingsScreen }))
);

function ScreenLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[55vh] items-center justify-center text-sm text-[var(--text-muted)]"
    >
      Loading laboratory module…
    </div>
  );
}

export default function App() {
  const route = useAppStore((s) => s.route);
  const currentMissionId = useAppStore((s) => s.currentMissionId);
  const initialized = useAppStore((s) => s.initialized);
  const storageNotice = useAppStore((s) => s.storageNotice);
  const modelConfig = useAppStore((s) => s.modelConfig);
  const preferences = useAppStore((s) => s.preferences);
  const recentAchievementToast = useAppStore((s) => s.recentAchievementToast);
  const bootstrap = useAppStore((s) => s.bootstrap);
  const navigate = useAppStore((s) => s.navigate);
  const openMission = useAppStore((s) => s.openMission);
  const setModelMetadata = useAppStore((s) => s.setModelMetadata);
  const runSentenceComputation = useAppStore((s) => s.runSentenceComputation);
  const dismissAchievementToast = useAppStore((s) => s.dismissAchievementToast);
  const [hashHydrated, setHashHydrated] = useState(false);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  // Restore direct-navigated / refreshed route from URL hash and listen for Back/Forward
  useEffect(() => {
    if (!initialized || typeof window === "undefined") return;
    let cancelled = false;

    const applyHash = async () => {
      const parsed = parseHashRoute(window.location.hash);
      if (parsed) {
        if (parsed.route === "lab" && parsed.missionId) {
          await openMission(parsed.missionId);
        } else {
          navigate(parsed.route);
        }
      }
      if (!cancelled) {
        setHashHydrated(true);
      }
    };

    void applyHash();
    const onHashChange = () => {
      void applyHash();
    };
    window.addEventListener("hashchange", onHashChange);
    return () => {
      cancelled = true;
      window.removeEventListener("hashchange", onHashChange);
    };
  }, [initialized, navigate, openMission]);

  // Keep URL hash synced with current route & active mission so page refresh stays in place
  useEffect(() => {
    if (!initialized || !hashHydrated || typeof window === "undefined") return;
    const nextHash = formatHashRoute(route, currentMissionId);
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, "", nextHash);
    }
  }, [initialized, hashHydrated, route, currentMissionId]);

  useEffect(() => {
    let active = true;
    void transformerWorkerClient.initializeModel(modelConfig).then((res) => {
      if (!active) return;
      if (res.success) {
        setModelMetadata(res.data, true);
        void runSentenceComputation();
      } else {
        setModelMetadata(null, false);
      }
    });
    return () => {
      active = false;
    };
  }, [modelConfig, setModelMetadata, runSentenceComputation]);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <AppHeader />

      {storageNotice && (
        <div
          role="status"
          className="border-b border-[var(--accent-amber)]/40 bg-[var(--bg-surface)] px-6 py-2 text-center text-xs text-[var(--accent-amber)]"
        >
          {storageNotice}
        </div>
      )}

      {!initialized ? (
        <div className="flex min-h-[60vh] items-center justify-center text-sm text-[var(--text-muted)]">
          Initializing local laboratory workspace…
        </div>
      ) : (
        <Suspense fallback={<ScreenLoadingFallback />}>
          {route === "landing" && <LandingScreen />}
          {route === "onboarding" && <OnboardingScreen />}
          {route === "hub" && <MissionHubScreen />}
          {route === "lab" && <LaboratoryScreen />}
          {route === "architecture" && <ArchitectureExplorerScreen />}
          {route === "progress" && <ProgressScreen />}
          {route === "settings" && <SettingsScreen />}
        </Suspense>
      )}

      <AchievementToastBanner
        achievementIds={recentAchievementToast}
        reducedMotion={preferences.reducedMotion}
        onDismiss={dismissAchievementToast}
      />

      <BottomNav />
    </div>
  );
}
