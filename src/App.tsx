import { useEffect } from "react";
import { AchievementToastBanner } from "./components/feedback/AchievementToastBanner";
import { AppHeader } from "./components/layout/AppHeader";
import { BottomNav } from "./components/layout/BottomNav";
import { useAppStore } from "./modules/state/appStore";
import { transformerWorkerClient } from "./modules/worker/workerClient";
import { ArchitectureExplorerScreen } from "./screens/ArchitectureExplorerScreen";
import { LaboratoryScreen } from "./screens/LaboratoryScreen";
import { LandingScreen } from "./screens/LandingScreen";
import { MissionHubScreen } from "./screens/MissionHubScreen";
import { OnboardingScreen } from "./screens/OnboardingScreen";
import { ProgressScreen } from "./screens/ProgressScreen";
import { SettingsScreen } from "./screens/SettingsScreen";

export default function App() {
  const route = useAppStore((s) => s.route);
  const initialized = useAppStore((s) => s.initialized);
  const storageNotice = useAppStore((s) => s.storageNotice);
  const modelConfig = useAppStore((s) => s.modelConfig);
  const preferences = useAppStore((s) => s.preferences);
  const recentAchievementToast = useAppStore((s) => s.recentAchievementToast);
  const bootstrap = useAppStore((s) => s.bootstrap);
  const setModelMetadata = useAppStore((s) => s.setModelMetadata);
  const runSentenceComputation = useAppStore((s) => s.runSentenceComputation);
  const dismissAchievementToast = useAppStore((s) => s.dismissAchievementToast);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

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
        <>
          {route === "landing" && <LandingScreen />}
          {route === "onboarding" && <OnboardingScreen />}
          {route === "hub" && <MissionHubScreen />}
          {route === "lab" && <LaboratoryScreen />}
          {route === "architecture" && <ArchitectureExplorerScreen />}
          {route === "progress" && <ProgressScreen />}
          {route === "settings" && <SettingsScreen />}
        </>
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
