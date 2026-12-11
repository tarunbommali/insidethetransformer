import {
  AppPreferences,
  DEFAULT_APP_PREFERENCES,
  LearningLevel,
} from "../shared/types";

const STORAGE_KEY = "inside_transformer_preferences_v1";

const VALID_SPEEDS: readonly AppPreferences["animationSpeed"][] = [0.5, 1, 1.5, 2];
const VALID_LEVELS: readonly LearningLevel[] = ["explorer", "investigator", "architect"];

function sanitizePreferences(raw: unknown): AppPreferences {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_APP_PREFERENCES };
  }
  const obj = raw as Record<string, unknown>;
  const theme = obj.theme === "light" || obj.theme === "dark" ? obj.theme : DEFAULT_APP_PREFERENCES.theme;
  const animationSpeed =
    typeof obj.animationSpeed === "number" &&
    (VALID_SPEEDS as readonly number[]).includes(obj.animationSpeed)
      ? (obj.animationSpeed as AppPreferences["animationSpeed"])
      : DEFAULT_APP_PREFERENCES.animationSpeed;
  const reducedMotion =
    typeof obj.reducedMotion === "boolean"
      ? obj.reducedMotion
      : DEFAULT_APP_PREFERENCES.reducedMotion;
  const soundEnabled =
    typeof obj.soundEnabled === "boolean"
      ? obj.soundEnabled
      : DEFAULT_APP_PREFERENCES.soundEnabled;
  const showTechnicalInspector =
    typeof obj.showTechnicalInspector === "boolean"
      ? obj.showTechnicalInspector
      : DEFAULT_APP_PREFERENCES.showTechnicalInspector;
  const prefer2DHub =
    typeof obj.prefer2DHub === "boolean" ? obj.prefer2DHub : DEFAULT_APP_PREFERENCES.prefer2DHub;
  const lastLearningLevel =
    typeof obj.lastLearningLevel === "string" &&
    (VALID_LEVELS as readonly string[]).includes(obj.lastLearningLevel)
      ? (obj.lastLearningLevel as LearningLevel)
      : DEFAULT_APP_PREFERENCES.lastLearningLevel;

  return {
    theme,
    animationSpeed,
    reducedMotion,
    soundEnabled,
    showTechnicalInspector,
    prefer2DHub,
    lastLearningLevel,
  };
}

export function loadPreferences(): AppPreferences {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return { ...DEFAULT_APP_PREFERENCES };
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const prefersReduced =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      return { ...DEFAULT_APP_PREFERENCES, reducedMotion: prefersReduced };
    }
    return sanitizePreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_APP_PREFERENCES };
  }
}

export function savePreferences(prefs: AppPreferences): boolean {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return false;
    }
    const clean = sanitizePreferences(prefs);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

export function resetPreferencesStorage(): AppPreferences {
  const defaults = { ...DEFAULT_APP_PREFERENCES };
  savePreferences(defaults);
  return defaults;
}
