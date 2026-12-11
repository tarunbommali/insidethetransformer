import { create } from "zustand";
import { getChallengeById } from "../learning/data/challenges";
import { DEFAULT_SENTENCE, getMissionById, MISSIONS } from "../learning/data/missions";
import {
  buildRewardIdempotencyKey,
  ChallengeEvaluationResult,
  checkMissionPrerequisites,
  computeMissionMastery,
  evaluateChallengeAnswer,
  evaluateNewAchievements,
  extractAwardedRewardKeys,
  extractCompletedLabChallenges,
} from "../learning/engine/learningEngine";
import {
  Achievement,
  AchievementId,
  ActiveSession,
  AnimationStatus,
  AppPreferences,
  AppRoute,
  AttentionExperimentOverrides,
  ChallengeAttempt,
  ChallengeId,
  DEFAULT_APP_PREFERENCES,
  DEFAULT_ATTENTION_EXPERIMENT,
  DEFAULT_TRANSFORMER_CONFIG,
  LearnerProfile,
  LearningLevel,
  MissionId,
  MissionProgress,
  ModelMetadata,
  OperationId,
  SavedExperiment,
  TransformerConfig,
} from "../shared/types";
import { labAudio } from "../shared/audioEngine";
import { transformerWorkerClient } from "../worker/workerClient";
import { generateUniqueId } from "../shared/validation";
import { databaseService } from "../storage/database";
import {
  loadPreferences,
  resetPreferencesStorage,
  savePreferences,
} from "../storage/preferences";
import {
  achievementRepository,
  challengeRepository,
  experimentRepository,
  missionRepository,
  profileRepository,
  sessionRepository,
} from "../storage/repositories";

interface AppStoreState {
  // Boot & Storage
  initialized: boolean;
  storagePersistent: boolean;
  storageNotice: string | null;

  // Navigation
  route: AppRoute;
  currentMissionId: MissionId;

  // Learner Profile & Progression
  profile: LearnerProfile | null;
  learningLevel: LearningLevel;
  missions: MissionProgress[];
  achievements: Achievement[];
  challengeAttempts: ChallengeAttempt[];
  activeSessions: ActiveSession[];
  savedExperiments: SavedExperiment[];

  // Preferences (localStorage)
  preferences: AppPreferences;

  // Active Laboratory Context
  sentence: string;
  modelConfig: TransformerConfig;
  modelMetadata: ModelMetadata | null;
  workerReady: boolean;

  // Live Computation Engine State (Worker-backed, never duplicated in UI)
  computationRunId: number;
  computing: boolean;
  computationError: string | null;
  forwardPassCount: number;
  tokenizerOutput: import("../transformer/tokenizer/bpeTokenizer").DetailedTokenizerOutput | null;
  baselineForward: import("../transformer/engine").DetailedForwardPassOutput | null;
  activeForward: import("../transformer/engine").DetailedForwardPassOutput | null;
  experimentOverrides: import("../shared/types").AttentionExperimentOverrides;
  activeOperationInspection: import("../shared/types").OperationInspection | null;
  inspectingOperationId: import("../shared/types").OperationId | null;
  parameterSnapshot: import("../shared/types").ModelParameterSummary | null;
  generationOutput: import("../shared/types").GenerationOutput | null;
  generating: boolean;
  generationError: string | null;

  // Visualization & Animation Controls
  selectedTokenIndex: number | null;
  selectedBlockIndex: number;
  selectedHeadIndex: number;
  selectedKeyIndex: number;
  selectedArchitectureNodeId: string;
  animationStatus: AnimationStatus;
  currentStep: number;
  inspectorOpen: boolean;

  // Phase 4 & 5: Optional Knowledge Checks, Interactive Lab Challenges & Sensory Feedback
  activeQuizMissionId: MissionId | null;
  focusedChallengeId: ChallengeId | null;
  completedInteractiveChallenges: MissionId[];
  recentAchievementToast: AchievementId[];
  lastCompletionFeedback: {
    missionId: MissionId;
    xpAwarded: number;
    unlockedMissions: MissionId[];
    unlockedAchievements: AchievementId[];
    alreadyCompleted: boolean;
  } | null;

  // Actions
  bootstrap: (forceReload?: boolean) => Promise<void>;
  navigate: (route: AppRoute) => void;
  openMission: (missionId: MissionId) => Promise<void>;
  completeMission: (missionId: MissionId) => Promise<{
    xpAwarded: number;
    unlockedMissions: MissionId[];
    unlockedAchievements: AchievementId[];
    alreadyCompleted: boolean;
  }>;
  completeInteractiveChallenge: (
    missionId: MissionId,
    xpReward?: number
  ) => Promise<{ newlyCompleted: boolean; xpAwarded: number }>;
  dismissAchievementToast: () => void;
  openOptionalQuiz: (missionId: MissionId, challengeId?: ChallengeId | null) => Promise<void>;
  closeOptionalQuiz: () => void;
  clearCompletionFeedback: () => void;
  submitChallengeAttempt: (params: {
    missionId: MissionId;
    challengeId: ChallengeId;
    answer: unknown;
    hintsUsed?: number;
    timeTakenMs?: number;
  }) => Promise<{ evaluation: ChallengeEvaluationResult; xpNewlyAwarded: number } | null>;
  loadSavedExperiment: (experimentId: string) => Promise<boolean>;
  resumeActiveSession: (sessionId: string) => Promise<boolean>;
  setLearningLevel: (level: LearningLevel) => Promise<void>;
  completeOnboarding: (level: LearningLevel, sentence?: string) => Promise<void>;
  setSentence: (sentence: string) => void;
  runSentenceComputation: (overrideSentence?: string) => Promise<void>;
  updateExperiment: (
    patch: Partial<import("../shared/types").AttentionExperimentOverrides>
  ) => Promise<void>;
  resetExperimentToBaseline: () => Promise<void>;
  inspectTraceOperation: (operationId: import("../shared/types").OperationId) => Promise<void>;
  fetchParameterSnapshot: () => Promise<void>;
  runGeneration: (options: {
    maxNewTokens: number;
    strategy: "greedy" | "sampling";
    temperature: number;
    seed: number;
  }) => Promise<void>;
  updatePreferences: (patch: Partial<AppPreferences>) => void;
  resetPreferences: () => void;
  setSelectedTokenIndex: (index: number | null) => void;
  setSelectedBlockIndex: (blockIndex: number) => void;
  setSelectedHeadIndex: (head: number) => void;
  setSelectedKeyIndex: (keyIndex: number) => void;
  setSelectedArchitectureNodeId: (nodeId: string) => void;
  setAnimationStatus: (status: AnimationStatus) => void;
  setCurrentStep: (step: number) => void;
  toggleInspector: () => void;
  setModelMetadata: (metadata: ModelMetadata | null, workerReady: boolean) => void;
  saveExperimentSnapshot: (name: string, description?: string) => Promise<boolean>;
  deleteExperiment: (experimentId: string) => Promise<void>;
  clearSavedExperiments: () => Promise<void>;
  resetAllProgress: () => Promise<void>;
}

function applyDocumentPreferences(prefs: AppPreferences): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (prefs.theme === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
  if (prefs.reducedMotion) {
    root.classList.add("reduced-motion");
  } else {
    root.classList.remove("reduced-motion");
  }
  labAudio.setEnabled(prefs.soundEnabled);
}

let pendingSessionTimer: ReturnType<typeof setTimeout> | null = null;
function cancelPendingSessionSave(): void {
  if (pendingSessionTimer !== null) {
    clearTimeout(pendingSessionTimer);
    pendingSessionTimer = null;
  }
}

export const useAppStore = create<AppStoreState>((set, get) => ({
  initialized: false,
  storagePersistent: true,
  storageNotice: null,

  route: "landing",
  currentMissionId: "M01",

  profile: null,
  learningLevel: "explorer",
  missions: [],
  achievements: [],
  challengeAttempts: [],
  activeSessions: [],
  savedExperiments: [],

  preferences: { ...DEFAULT_APP_PREFERENCES },

  sentence: DEFAULT_SENTENCE,
  modelConfig: { ...DEFAULT_TRANSFORMER_CONFIG },
  modelMetadata: null,
  workerReady: false,

  computationRunId: 0,
  computing: false,
  computationError: null,
  forwardPassCount: 0,
  tokenizerOutput: null,
  baselineForward: null,
  activeForward: null,
  experimentOverrides: { ...DEFAULT_ATTENTION_EXPERIMENT },
  activeOperationInspection: null,
  inspectingOperationId: null,
  parameterSnapshot: null,
  generationOutput: null,
  generating: false,
  generationError: null,

  selectedTokenIndex: 1,
  selectedBlockIndex: 0,
  selectedHeadIndex: 0,
  selectedKeyIndex: 0,
  selectedArchitectureNodeId: "block_1",
  animationStatus: "idle",
  currentStep: 0,
  inspectorOpen: true,

  activeQuizMissionId: null,
  focusedChallengeId: null,
  completedInteractiveChallenges: [],
  recentAchievementToast: [],
  lastCompletionFeedback: null,

  bootstrap: async (forceReload = false) => {
    if (get().initialized && !forceReload) return;

    const prefs = loadPreferences();
    applyDocumentPreferences(prefs);

    const dbRes = await databaseService.initialize();
    const persistent = dbRes.success && databaseService.isPersistent();
    const notice = dbRes.success ? null : dbRes.error.message;

    const [profileRes, missionsRes, achievementsRes, attemptsRes, sessionsRes, experimentsRes] =
      await Promise.all([
        profileRepository.getOrCreateProfile(prefs.lastLearningLevel),
        missionRepository.getAllInitialized(prefs.lastLearningLevel),
        achievementRepository.getAll(),
        challengeRepository.getAll(),
        sessionRepository.getAll(),
        experimentRepository.getAll(),
      ]);

    const profile = profileRes.success ? profileRes.data : null;
    const learningLevel = profile?.learningLevel ?? prefs.lastLearningLevel;
    const attempts = attemptsRes.success ? attemptsRes.data : [];
    const hydratedLabs = extractCompletedLabChallenges(attempts);

    set({
      initialized: true,
      storagePersistent: persistent,
      storageNotice: notice,
      preferences: prefs,
      inspectorOpen: prefs.showTechnicalInspector,
      profile,
      learningLevel,
      missions: missionsRes.success ? missionsRes.data : [],
      achievements: achievementsRes.success ? achievementsRes.data : [],
      challengeAttempts: attempts,
      completedInteractiveChallenges: hydratedLabs,
      activeSessions: sessionsRes.success ? sessionsRes.data : [],
      savedExperiments: experimentsRes.success ? experimentsRes.data : [],
    });
  },

  navigate: (route) => {
    set({ route });
  },

  openMission: async (missionId) => {
    const state = get();
    const progress = state.missions.find((m) => m.missionId === missionId);
    const missionDef = getMissionById(missionId);
    const now = new Date().toISOString();

    let updatedMissions = state.missions;
    if (progress && progress.status === "available") {
      const nextProgress: MissionProgress = {
        ...progress,
        status: "in_progress",
        currentLearningLevel: state.learningLevel,
        startedAt: progress.startedAt ?? now,
        updatedAt: now,
      };
      await missionRepository.save(nextProgress);
      updatedMissions = state.missions.map((m) =>
        m.missionId === missionId ? nextProgress : m
      );
    }

    const existingSession = state.activeSessions.find(
      (s) => s.missionId === missionId && s.status !== "completed"
    );
    let activeSessions = state.activeSessions;
    if (!existingSession) {
      const newSession: ActiveSession = {
        sessionId: generateUniqueId("session"),
        missionId,
        status: "active",
        inputText: state.sentence,
        tokenIds: [],
        currentStep: 0,
        selectedTokenIndex: 0,
        learningLevel: state.learningLevel,
        modelConfig: { ...state.modelConfig },
        modelSeed: state.modelConfig.seed,
        generationStep: 0,
        currentSequence: [],
        createdAt: now,
        updatedAt: now,
      };
      await sessionRepository.save(newSession);
      activeSessions = [...state.activeSessions, newSession];
    }

    set({
      route: "lab",
      currentMissionId: missionDef.missionId,
      missions: updatedMissions,
      activeSessions,
      currentStep: 0,
      animationStatus: "idle",
      selectedTokenIndex: 0,
      activeQuizMissionId: null,
      focusedChallengeId: null,
      lastCompletionFeedback: null,
    });
  },

  completeMission: async (missionId) => {
    const state = get();
    const missionDef = getMissionById(missionId);
    const now = new Date().toISOString();

    // Ensure profile & missions exist even if called in isolated unit tests before bootstrap()
    let profile = state.profile;
    if (!profile) {
      const profRes = await profileRepository.getOrCreateProfile(state.learningLevel);
      profile = profRes.success ? profRes.data : null;
    }

    let missionsList = state.missions;
    if (missionsList.length === 0) {
      const mRes = await missionRepository.getAllInitialized(state.learningLevel);
      missionsList = mRes.success ? mRes.data : [];
    }

    const persistedAchRes = await achievementRepository.getAll();
    const knownAchievements =
      persistedAchRes.success && persistedAchRes.data.length > state.achievements.length
        ? persistedAchRes.data
        : state.achievements;
    const awardedKeys = extractAwardedRewardKeys({
      missions: missionsList,
      challengeAttempts: state.challengeAttempts,
      achievements: knownAchievements,
    });
    const missionKey = buildRewardIdempotencyKey("mission", missionId);
    const alreadyCompleted = awardedKeys.has(missionKey);
    let totalXPGained = 0;

    // 1. Mark target mission completed (independent of optional quiz attempts!)
    const updatedMissions: MissionProgress[] = [];
    for (const item of missionsList) {
      if (item.missionId === missionId) {
        const missionXP = alreadyCompleted ? 0 : missionDef.xpReward;
        totalXPGained += missionXP;
        const nextRec: MissionProgress = {
          ...item,
          status: "completed",
          xpEarned: item.xpEarned + missionXP,
          currentLearningLevel: state.learningLevel,
          startedAt: item.startedAt ?? now,
          completedAt: item.completedAt ?? now,
          updatedAt: now,
        };
        await missionRepository.save(nextRec);
        updatedMissions.push(nextRec);
      } else {
        updatedMissions.push(item);
      }
    }

    // 2. Unlock any downstream missions whose prerequisites are now satisfied (quiz never required)
    const unlockedMissions: MissionId[] = [];
    for (let i = 0; i < updatedMissions.length; i++) {
      const m = updatedMissions[i];
      if (m.status === "locked") {
        const pre = checkMissionPrerequisites(m.missionId, updatedMissions);
        if (pre.unlocked) {
          const unlockedRec: MissionProgress = {
            ...m,
            status: "available",
            updatedAt: now,
          };
          await missionRepository.save(unlockedRec);
          updatedMissions[i] = unlockedRec;
          unlockedMissions.push(m.missionId);
        }
      }
    }

    // 3. Evaluate & persist any newly qualified achievements (strictly idempotent via achievement:<id>)
    const newAchDefs = evaluateNewAchievements(updatedMissions, knownAchievements);
    const nextAchievements = [...knownAchievements];
    const unlockedAchievements: AchievementId[] = [];
    for (const achDef of newAchDefs) {
      const achKey = buildRewardIdempotencyKey("achievement", achDef.achievementId);
      if (awardedKeys.has(achKey)) continue;
      const unlockRes = await achievementRepository.unlock(
        achDef.achievementId,
        achDef.xpAwarded
      );
      if (unlockRes.success) {
        awardedKeys.add(achKey);
        nextAchievements.push(unlockRes.data);
        unlockedAchievements.push(achDef.achievementId);
        totalXPGained += achDef.xpAwarded;
      }
    }

    // 4. Mark any active session for this mission completed
    const nextSessions: ActiveSession[] = [];
    for (const sess of state.activeSessions) {
      if (sess.missionId === missionId && sess.status !== "completed") {
        const doneSess: ActiveSession = {
          ...sess,
          status: "completed",
          inputText: state.sentence,
          tokenIds: state.tokenizerOutput?.tokenIds ?? sess.tokenIds,
          updatedAt: now,
        };
        await sessionRepository.save(doneSess);
        nextSessions.push(doneSess);
      } else {
        nextSessions.push(sess);
      }
    }

    // 5. Persist updated XP total (never duplicated on revisit)
    let nextProfile = profile;
    if (nextProfile && totalXPGained > 0) {
      const profRes = await profileRepository.updateProfile({
        ...nextProfile,
        totalXP: nextProfile.totalXP + totalXPGained,
      });
      if (profRes.success) {
        nextProfile = profRes.data;
      }
    }

    const feedback = {
      missionId,
      xpAwarded: totalXPGained,
      unlockedMissions,
      unlockedAchievements,
      alreadyCompleted,
    };

    set({
      profile: nextProfile,
      missions: updatedMissions,
      achievements: nextAchievements,
      activeSessions: nextSessions,
      lastCompletionFeedback: feedback,
      recentAchievementToast:
        unlockedAchievements.length > 0
          ? unlockedAchievements
          : get().recentAchievementToast,
    });

    if (unlockedAchievements.length > 0) {
      labAudio.play("achievement");
    } else if (!alreadyCompleted) {
      labAudio.play("mission_complete");
    }

    return feedback;
  },

  completeInteractiveChallenge: async (missionId: MissionId, xpReward = 100) => {
    const state = get();
    const labChallengeId = `LAB_${missionId}`;
    const awardedKeys = extractAwardedRewardKeys({
      missions: state.missions,
      challengeAttempts: state.challengeAttempts,
      achievements: state.achievements,
    });
    const labKey = buildRewardIdempotencyKey("lab", labChallengeId);
    if (state.completedInteractiveChallenges.includes(missionId) || awardedKeys.has(labKey)) {
      labAudio.play("challenge_pass");
      return { newlyCompleted: false, xpAwarded: 0 };
    }

    const safeXP = Math.max(0, Math.round(xpReward));
    const labAttempt: ChallengeAttempt = {
      attemptId: generateUniqueId("lab_attempt"),
      missionId,
      challengeId: labChallengeId,
      attemptKind: "lab",
      answer: { traceVerified: true },
      isCorrect: true,
      score: safeXP,
      hintsUsed: 0,
      timeTakenMs: 0,
      attemptedAt: new Date().toISOString(),
    };
    await challengeRepository.createAttempt(labAttempt);

    let nextProfile = state.profile;
    if (!nextProfile) {
      const profRes = await profileRepository.getOrCreateProfile(state.learningLevel);
      nextProfile = profRes.success ? profRes.data : null;
    }
    if (nextProfile && safeXP > 0) {
      const profRes = await profileRepository.updateProfile({
        ...nextProfile,
        totalXP: nextProfile.totalXP + safeXP,
      });
      if (profRes.success) {
        nextProfile = profRes.data;
      }
    }

    const nextCompleted = [...state.completedInteractiveChallenges, missionId];
    set({
      profile: nextProfile,
      completedInteractiveChallenges: nextCompleted,
      challengeAttempts: [...state.challengeAttempts, labAttempt],
    });

    labAudio.play("challenge_pass");
    return { newlyCompleted: true, xpAwarded: safeXP };
  },

  dismissAchievementToast: () => set({ recentAchievementToast: [] }),

  openOptionalQuiz: async (missionId, challengeId = null) => {
    const state = get();
    if (state.currentMissionId !== missionId || state.route !== "lab") {
      await get().openMission(missionId);
    }
    set({
      route: "lab",
      currentMissionId: missionId,
      activeQuizMissionId: missionId,
      focusedChallengeId: challengeId ?? null,
    });
  },

  closeOptionalQuiz: () => {
    set({ activeQuizMissionId: null, focusedChallengeId: null });
  },

  clearCompletionFeedback: () => {
    set({ lastCompletionFeedback: null });
  },

  submitChallengeAttempt: async ({
    missionId,
    challengeId,
    answer,
    hintsUsed = 0,
    timeTakenMs = 0,
  }) => {
    const challenge = getChallengeById(challengeId);
    if (!challenge || challenge.missionId !== missionId) {
      return null;
    }

    const state = get();
    const evaluation = evaluateChallengeAnswer(challenge, answer, {
      tokenizerOutput: state.tokenizerOutput,
      activeForward: state.activeForward,
      modelConfig: state.modelConfig,
    });

    const awardedKeys = extractAwardedRewardKeys({
      missions: state.missions,
      challengeAttempts: state.challengeAttempts,
      achievements: state.achievements,
    });
    const quizKey = buildRewardIdempotencyKey("quiz", challengeId);
    const alreadySolved = awardedKeys.has(quizKey);

    const attempt: ChallengeAttempt = {
      attemptId: generateUniqueId("attempt"),
      missionId,
      challengeId,
      attemptKind: "quiz",
      answer,
      isCorrect: evaluation.isCorrect,
      score: evaluation.scoreAwarded,
      hintsUsed: Math.max(0, hintsUsed),
      timeTakenMs: Math.max(0, timeTakenMs),
      attemptedAt: new Date().toISOString(),
    };
    await challengeRepository.createAttempt(attempt);

    const updatedAttempts = [...state.challengeAttempts, attempt];

    // Zero negative XP; XP awarded strictly once on the FIRST correct solve of this challengeId
    const xpNewlyAwarded =
      evaluation.isCorrect && !alreadySolved ? challenge.maxScore : 0;

    // Recompute voluntary mastery without altering mission completion status
    const masterySummary = computeMissionMastery(missionId, updatedAttempts);
    let missionsList = state.missions;
    if (missionsList.length === 0) {
      const mRes = await missionRepository.getAllInitialized(state.learningLevel);
      missionsList = mRes.success ? mRes.data : [];
    }

    const updatedMissions: MissionProgress[] = [];
    for (const m of missionsList) {
      if (m.missionId === missionId) {
        const updatedRec: MissionProgress = {
          ...m,
          mastery: masterySummary.masteryPercent,
          completedChallenges: masterySummary.solvedUniqueCount,
          totalChallenges: masterySummary.totalChallenges,
          assessmentStatus: masterySummary.assessmentStatus,
          xpEarned: m.xpEarned + xpNewlyAwarded,
          updatedAt: new Date().toISOString(),
        };
        await missionRepository.save(updatedRec);
        updatedMissions.push(updatedRec);
      } else {
        updatedMissions.push(m);
      }
    }

    let nextProfile = state.profile;
    if (!nextProfile) {
      const profRes = await profileRepository.getOrCreateProfile(state.learningLevel);
      nextProfile = profRes.success ? profRes.data : null;
    }
    if (nextProfile && xpNewlyAwarded > 0) {
      const profRes = await profileRepository.updateProfile({
        ...nextProfile,
        totalXP: nextProfile.totalXP + xpNewlyAwarded,
      });
      if (profRes.success) {
        nextProfile = profRes.data;
      }
    }

    set({
      profile: nextProfile,
      missions: updatedMissions,
      challengeAttempts: updatedAttempts,
    });

    return { evaluation, xpNewlyAwarded };
  },

  loadSavedExperiment: async (experimentId) => {
    const state = get();
    const exp = state.savedExperiments.find((e) => e.experimentId === experimentId);
    if (!exp) return false;

    const sentenceFromExp =
      exp.inputData &&
      typeof exp.inputData === "object" &&
      "sentence" in (exp.inputData as Record<string, unknown>) &&
      typeof (exp.inputData as Record<string, unknown>).sentence === "string"
        ? ((exp.inputData as Record<string, unknown>).sentence as string)
        : state.sentence;

    const overridesRaw = exp.parameterOverrides as Partial<AttentionExperimentOverrides> | undefined;
    const restoredOverrides: AttentionExperimentOverrides = overridesRaw
      ? {
          ...DEFAULT_ATTENTION_EXPERIMENT,
          ...overridesRaw,
          enabled: Boolean(overridesRaw.enabled),
        }
      : { ...DEFAULT_ATTENTION_EXPERIMENT };

    const seedChanged = exp.modelConfig.seed !== state.modelConfig.seed;

    set({
      route: "lab",
      currentMissionId: exp.missionId,
      modelConfig: { ...exp.modelConfig },
      sentence: sentenceFromExp,
      experimentOverrides: restoredOverrides,
      selectedBlockIndex: restoredOverrides.blockIndex,
      activeQuizMissionId: null,
      focusedChallengeId: null,
      lastCompletionFeedback: null,
      ...(seedChanged ? { workerReady: false, parameterSnapshot: null } : {}),
    });

    await get().runSentenceComputation(sentenceFromExp);
    return true;
  },

  resumeActiveSession: async (sessionId) => {
    const state = get();
    const sess = state.activeSessions.find((s) => s.sessionId === sessionId);
    if (!sess) return false;

    const seedChanged = sess.modelConfig.seed !== state.modelConfig.seed;
    set({
      route: "lab",
      currentMissionId: sess.missionId,
      sentence: sess.inputText,
      modelConfig: { ...sess.modelConfig },
      learningLevel: sess.learningLevel,
      currentStep: sess.currentStep,
      selectedTokenIndex: sess.selectedTokenIndex ?? 0,
      animationStatus: "idle",
      activeQuizMissionId: null,
      focusedChallengeId: null,
      lastCompletionFeedback: null,
      ...(seedChanged ? { workerReady: false, parameterSnapshot: null } : {}),
    });

    await get().runSentenceComputation(sess.inputText);
    return true;
  },

  setLearningLevel: async (level) => {
    const state = get();
    const nextPrefs: AppPreferences = {
      ...state.preferences,
      lastLearningLevel: level,
    };
    savePreferences(nextPrefs);

    let nextProfile = state.profile;
    if (nextProfile) {
      const res = await profileRepository.updateProfile({
        ...nextProfile,
        learningLevel: level,
      });
      if (res.success) {
        nextProfile = res.data;
      }
    }

    set({
      learningLevel: level,
      preferences: nextPrefs,
      profile: nextProfile,
    });
  },

  completeOnboarding: async (level, sentence) => {
    const state = get();
    const nextPrefs: AppPreferences = {
      ...state.preferences,
      lastLearningLevel: level,
    };
    savePreferences(nextPrefs);

    let nextProfile = state.profile;
    if (nextProfile) {
      const res = await profileRepository.updateProfile({
        ...nextProfile,
        learningLevel: level,
        onboardingCompleted: true,
      });
      if (res.success) {
        nextProfile = res.data;
      }
    }

    set({
      learningLevel: level,
      preferences: nextPrefs,
      profile: nextProfile,
      sentence: sentence?.trim() ? sentence.trim() : state.sentence,
      route: "hub",
    });
  },

  setSentence: (sentence) => {
    set({ sentence, animationStatus: "idle" });
    void get().runSentenceComputation(sentence);
  },

  runSentenceComputation: async (overrideSentence) => {
    const state = get();
    const targetSentence = (overrideSentence ?? state.sentence).trim();
    const runId = state.computationRunId + 1;

    // Rotate worker session immediately so any older in-flight responses are rejected as stale
    transformerWorkerClient.rotateSession();

    set({
      computationRunId: runId,
      computing: true,
      computationError: null,
      animationStatus: "idle",
      activeOperationInspection: null,
      inspectingOperationId: null,
      generationOutput: null,
      generationError: null,
    });

    // Ensure model is initialized if worker wasn't ready yet
    if (!get().workerReady) {
      const initRes = await transformerWorkerClient.initializeModel(get().modelConfig);
      if (get().computationRunId !== runId) return;
      if (!initRes.success) {
        set({
          computing: false,
          computationError: initRes.error.message,
        });
        return;
      }
      set({ modelMetadata: initRes.data, workerReady: true });
    }

    // 1. Always compute untouched baseline first
    const resetRes = await transformerWorkerClient.resetExperiment();
    if (get().computationRunId !== runId) return;
    if (!resetRes.success) {
      set({ computing: false, computationError: resetRes.error.message });
      return;
    }

    const tokRes = await transformerWorkerClient.tokenize(targetSentence);
    if (get().computationRunId !== runId) return;
    if (!tokRes.success) {
      set({
        computing: false,
        computationError: tokRes.error.message,
        tokenizerOutput: null,
        baselineForward: null,
        activeForward: null,
      });
      return;
    }

    const baseFwdRes = await transformerWorkerClient.forward(tokRes.data.tokenIds, true);
    if (get().computationRunId !== runId) return;
    if (!baseFwdRes.success) {
      set({
        computing: false,
        computationError: baseFwdRes.error.message,
        tokenizerOutput: tokRes.data,
        baselineForward: null,
        activeForward: null,
      });
      return;
    }

    let activeFwd = baseFwdRes.data;
    let passesExecuted = 1;
    const overrides = get().experimentOverrides;

    // 2. If Experiment Mode is active, apply isolated overrides & run experimental forward pass
    if (overrides.enabled) {
      const applyRes = await transformerWorkerClient.applyAttentionExperiment(overrides);
      if (get().computationRunId !== runId) return;
      if (!applyRes.success) {
        set({ computing: false, computationError: applyRes.error.message });
        return;
      }
      const expFwdRes = await transformerWorkerClient.forward(tokRes.data.tokenIds, true);
      if (get().computationRunId !== runId) return;
      if (!expFwdRes.success) {
        set({ computing: false, computationError: expFwdRes.error.message });
        return;
      }
      activeFwd = expFwdRes.data;
      passesExecuted += 1;
    }

    const tokenCount = tokRes.data.tokenCount;
    const prevIdx = get().selectedTokenIndex ?? 0;
    const clampedTokenIdx = Math.min(Math.max(0, prevIdx), Math.max(0, tokenCount - 1));
    const prevKeyIdx = get().selectedKeyIndex;
    const clampedKeyIdx = Math.min(Math.max(0, prevKeyIdx), Math.max(0, tokenCount - 1));

    set((s) => ({
      computing: false,
      computationError: null,
      forwardPassCount: s.forwardPassCount + passesExecuted,
      tokenizerOutput: tokRes.data,
      baselineForward: baseFwdRes.data,
      activeForward: activeFwd,
      selectedTokenIndex: clampedTokenIdx,
      selectedKeyIndex: clampedKeyIdx,
    }));

    // Persist active session progress snapshot (input text, token IDs, seed) for reliable session recovery
    const postState = get();
    const activeSess = postState.activeSessions.find(
      (sess) => sess.missionId === postState.currentMissionId && sess.status !== "completed"
    );
    if (activeSess) {
      const updatedSess: ActiveSession = {
        ...activeSess,
        inputText: targetSentence,
        tokenIds: tokRes.data.tokenIds,
        currentStep: postState.currentStep,
        selectedTokenIndex: clampedTokenIdx,
        learningLevel: postState.learningLevel,
        modelConfig: { ...postState.modelConfig },
        modelSeed: postState.modelConfig.seed,
        updatedAt: new Date().toISOString(),
      };
      await sessionRepository.save(updatedSess);
      set((s) => ({
        activeSessions: s.activeSessions.map((item) =>
          item.sessionId === updatedSess.sessionId ? updatedSess : item
        ),
      }));
    }
  },

  updateExperiment: async (patch: Partial<AttentionExperimentOverrides>) => {
    const state = get();
    const nextOverrides: AttentionExperimentOverrides = {
      ...state.experimentOverrides,
      ...patch,
      enabled: patch.enabled !== undefined ? patch.enabled : true,
    };

    const runId = state.computationRunId + 1;
    transformerWorkerClient.rotateSession();

    set({
      experimentOverrides: nextOverrides,
      computationRunId: runId,
      computing: true,
      computationError: null,
      activeOperationInspection: null,
      inspectingOperationId: null,
    });

    const tok = get().tokenizerOutput;
    if (!tok || !get().baselineForward) {
      await get().runSentenceComputation();
      return;
    }

    const applyRes = await transformerWorkerClient.applyAttentionExperiment(nextOverrides);
    if (get().computationRunId !== runId) return;
    if (!applyRes.success) {
      set({ computing: false, computationError: applyRes.error.message });
      return;
    }

    const expFwdRes = await transformerWorkerClient.forward(tok.tokenIds, true);
    if (get().computationRunId !== runId) return;
    if (!expFwdRes.success) {
      set({ computing: false, computationError: expFwdRes.error.message });
      return;
    }

    // Update ONLY activeForward; baselineForward stays untouched!
    set((s) => ({
      computing: false,
      computationError: null,
      forwardPassCount: s.forwardPassCount + 1,
      activeForward: expFwdRes.data,
    }));
  },

  resetExperimentToBaseline: async () => {
    const state = get();
    const runId = state.computationRunId + 1;
    transformerWorkerClient.rotateSession();

    const resetDefaults: AttentionExperimentOverrides = {
      ...DEFAULT_ATTENTION_EXPERIMENT,
      blockIndex: state.selectedBlockIndex,
    };

    set({
      experimentOverrides: resetDefaults,
      computationRunId: runId,
      computing: true,
      computationError: null,
      activeOperationInspection: null,
      inspectingOperationId: null,
    });

    const resetRes = await transformerWorkerClient.resetExperiment();
    if (get().computationRunId !== runId) return;
    if (!resetRes.success) {
      set({ computing: false, computationError: resetRes.error.message });
      return;
    }

    // Re-run baseline forward so worker traceRegistry holds fresh baseline traces for INSPECT_OPERATION
    const tok = get().tokenizerOutput;
    if (tok) {
      const fwdRes = await transformerWorkerClient.forward(tok.tokenIds, true);
      if (get().computationRunId !== runId) return;
      if (fwdRes.success) {
        set((s) => ({
          computing: false,
          computationError: null,
          forwardPassCount: s.forwardPassCount + 1,
          baselineForward: fwdRes.data,
          activeForward: fwdRes.data,
        }));
        return;
      }
    }

    set((s) => ({
      computing: false,
      activeForward: s.baselineForward,
    }));
  },

  inspectTraceOperation: async (operationId: OperationId) => {
    const runId = get().computationRunId;
    set({ inspectingOperationId: operationId });
    const res = await transformerWorkerClient.inspectOperation(operationId);
    if (get().computationRunId !== runId) return;
    if (res.success) {
      set({ activeOperationInspection: res.data });
    } else {
      set({ activeOperationInspection: null });
    }
  },

  fetchParameterSnapshot: async () => {
    if (!get().workerReady) {
      const initRes = await transformerWorkerClient.initializeModel(get().modelConfig);
      if (!initRes.success) return;
      set({ modelMetadata: initRes.data, workerReady: true });
    }
    const res = await transformerWorkerClient.getParameterSnapshot();
    if (res.success) {
      set({ parameterSnapshot: res.data });
    }
  },

  runGeneration: async (options) => {
    const state = get();
    const tok = state.tokenizerOutput;
    if (!tok || tok.tokenIds.length === 0) {
      await get().runSentenceComputation();
    }
    const latest = get();
    const inputTokenIds = latest.tokenizerOutput?.tokenIds;
    if (!inputTokenIds || inputTokenIds.length === 0) {
      set({ generationError: "Tokenize a valid sentence before running generation." });
      return;
    }

    const runId = latest.computationRunId + 1;
    transformerWorkerClient.rotateSession();
    set({
      computationRunId: runId,
      generating: true,
      generationError: null,
      animationStatus: "idle",
      currentStep: 0,
    });

    const res = await transformerWorkerClient.generate({
      inputTokenIds,
      maxNewTokens: options.maxNewTokens,
      strategy: options.strategy,
      temperature: options.temperature,
      seed: options.seed,
    });

    if (get().computationRunId !== runId) return;

    if (!res.success) {
      set({
        generating: false,
        generationError: res.error.message,
        generationOutput: null,
      });
      return;
    }

    set((s) => ({
      generating: false,
      generationError: null,
      generationOutput: res.data,
      forwardPassCount: s.forwardPassCount + res.data.steps.length,
    }));
  },

  updatePreferences: (patch) => {
    const next: AppPreferences = {
      ...get().preferences,
      ...patch,
    };
    savePreferences(next);
    applyDocumentPreferences(next);
    set({
      preferences: next,
      inspectorOpen:
        patch.showTechnicalInspector !== undefined
          ? patch.showTechnicalInspector
          : get().inspectorOpen,
    });
  },

  resetPreferences: () => {
    const defaults = resetPreferencesStorage();
    applyDocumentPreferences(defaults);
    set({
      preferences: defaults,
      inspectorOpen: defaults.showTechnicalInspector,
    });
  },

  setSelectedTokenIndex: (index) => {
    set({ selectedTokenIndex: index });
    cancelPendingSessionSave();
    pendingSessionTimer = setTimeout(() => {
      pendingSessionTimer = null;
      const st = get();
      const activeSess = st.activeSessions.find(
        (sess) => sess.missionId === st.currentMissionId && sess.status !== "completed"
      );
      if (activeSess) {
        const updatedSess: ActiveSession = {
          ...activeSess,
          selectedTokenIndex: st.selectedTokenIndex,
          currentStep: st.currentStep,
          updatedAt: new Date().toISOString(),
        };
        void sessionRepository.save(updatedSess);
      }
    }, 300);
  },
  setSelectedBlockIndex: (blockIndex) =>
    set((s) => ({
      selectedBlockIndex: blockIndex,
      experimentOverrides: { ...s.experimentOverrides, blockIndex },
    })),
  setSelectedHeadIndex: (head) => set({ selectedHeadIndex: head }),
  setSelectedKeyIndex: (keyIndex) => set({ selectedKeyIndex: keyIndex }),
  setSelectedArchitectureNodeId: (nodeId) => set({ selectedArchitectureNodeId: nodeId }),
  setAnimationStatus: (status) => set({ animationStatus: status }),
  setCurrentStep: (step) => {
    const safeStep = Math.max(0, step);
    set({ currentStep: safeStep });
    cancelPendingSessionSave();
    pendingSessionTimer = setTimeout(() => {
      pendingSessionTimer = null;
      const st = get();
      const activeSess = st.activeSessions.find(
        (sess) => sess.missionId === st.currentMissionId && sess.status !== "completed"
      );
      if (activeSess) {
        const updatedSess: ActiveSession = {
          ...activeSess,
          currentStep: st.currentStep,
          selectedTokenIndex: st.selectedTokenIndex,
          updatedAt: new Date().toISOString(),
        };
        void sessionRepository.save(updatedSess);
      }
    }, 300);
  },
  toggleInspector: () => set((s) => ({ inspectorOpen: !s.inspectorOpen })),

  setModelMetadata: (metadata, workerReady) =>
    set({ modelMetadata: metadata, workerReady }),

  saveExperimentSnapshot: async (name, description) => {
    const state = get();
    const now = new Date().toISOString();
    const exp: SavedExperiment = {
      experimentId: generateUniqueId("exp"),
      missionId: state.currentMissionId,
      experimentName: name,
      description,
      experimentType:
        state.currentMissionId === "M02"
          ? "embedding"
          : state.currentMissionId === "M03"
            ? "position"
            : state.currentMissionId === "M04" ||
                state.currentMissionId === "M05" ||
                state.currentMissionId === "M06"
              ? "attention"
              : state.currentMissionId === "M09" || state.currentMissionId === "M10"
                ? "prediction"
                : "transformer",
      modelConfig: { ...state.modelConfig },
      parameterOverrides: state.experimentOverrides.enabled
        ? ({ ...state.experimentOverrides } as unknown as Record<string, unknown>)
        : undefined,
      inputData: { sentence: state.sentence },
      createdAt: now,
      updatedAt: now,
    };
    const res = await experimentRepository.save(exp);
    if (res.success) {
      set({ savedExperiments: [...state.savedExperiments, res.data] });
      return true;
    }
    return false;
  },

  deleteExperiment: async (experimentId) => {
    await experimentRepository.delete(experimentId);
    set((s) => ({
      savedExperiments: s.savedExperiments.filter((e) => e.experimentId !== experimentId),
    }));
  },

  clearSavedExperiments: async () => {
    await experimentRepository.clearAll();
    set({ savedExperiments: [] });
  },

  resetAllProgress: async () => {
    cancelPendingSessionSave();
    await databaseService.clearLearningData();
    await transformerWorkerClient.resetExperiment();
    const prevSeed = get().modelConfig.seed;
    const defaultConfig: TransformerConfig = { ...DEFAULT_TRANSFORMER_CONFIG };
    const seedChanged = prevSeed !== defaultConfig.seed;
    const level = get().preferences.lastLearningLevel;
    const profileRes = await profileRepository.getOrCreateProfile(level);
    const missionsRes = await missionRepository.getAllInitialized(level);
    set({
      profile: profileRes.success ? profileRes.data : null,
      missions: missionsRes.success
        ? missionsRes.data
        : MISSIONS.map((m) => ({
            missionId: m.missionId,
            status: m.order === 1 ? "available" : "locked",
            mastery: 0,
            xpEarned: 0,
            completedChallenges: 0,
            totalChallenges: m.totalChallenges,
            currentLearningLevel: level,
            assessmentStatus: "not_attempted",
            updatedAt: new Date().toISOString(),
          })),
      achievements: [],
      challengeAttempts: [],
      activeSessions: [],
      savedExperiments: [],
      sentence: DEFAULT_SENTENCE,
      modelConfig: defaultConfig,
      ...(seedChanged ? { workerReady: false, parameterSnapshot: null } : {}),
      currentMissionId: "M01",
      experimentOverrides: { ...DEFAULT_ATTENTION_EXPERIMENT },
      activeQuizMissionId: null,
      focusedChallengeId: null,
      completedInteractiveChallenges: [],
      recentAchievementToast: [],
      lastCompletionFeedback: null,
    });
  },
}));
