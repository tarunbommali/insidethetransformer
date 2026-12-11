import { isValidAchievementId } from "../learning/data/achievements";
import { MISSIONS } from "../learning/data/missions";
import {
  Achievement,
  AchievementId,
  ActiveSession,
  ChallengeAttempt,
  LearnerProfile,
  LearningLevel,
  MissionId,
  MissionProgress,
  Result,
  SavedExperiment,
} from "../shared/types";
import {
  err,
  generateUniqueId,
  isValidMissionId,
  ok,
  validateTransformerConfig,
} from "../shared/validation";
import { databaseService, runRequest, STORES, StoreName } from "./database";

async function putRecord<T extends Record<string, unknown>>(
  storeName: StoreName,
  key: string,
  value: T
): Promise<Result<T>> {
  databaseService.getMemoryStore(storeName).set(key, value);
  const db = databaseService.getRawDB();
  if (!db) {
    return ok(value);
  }
  try {
    const tx = db.transaction(storeName, "readwrite");
    await runRequest(tx.objectStore(storeName).put(value));
    return ok(value);
  } catch (error) {
    const isQuota =
      error instanceof DOMException &&
      (error.name === "QuotaExceededError" || error.code === 22);
    return err(
      isQuota ? "STORAGE_QUOTA_EXCEEDED" : "STORAGE_UNAVAILABLE",
      "storage",
      isQuota
        ? "Browser storage quota exceeded. Your current progress remains in memory."
        : "Unable to persist record to IndexedDB. Your session remains active in memory."
    );
  }
}

async function getAllRecords<T>(storeName: StoreName): Promise<Result<T[]>> {
  const db = databaseService.getRawDB();
  if (!db) {
    return ok(Array.from(databaseService.getMemoryStore(storeName).values()) as T[]);
  }
  try {
    const tx = db.transaction(storeName, "readonly");
    const items = await runRequest<T[]>(tx.objectStore(storeName).getAll());
    return ok(items);
  } catch {
    return ok(Array.from(databaseService.getMemoryStore(storeName).values()) as T[]);
  }
}

async function deleteRecord(storeName: StoreName, key: string): Promise<Result<void>> {
  databaseService.getMemoryStore(storeName).delete(key);
  const db = databaseService.getRawDB();
  if (!db) {
    return ok(undefined);
  }
  try {
    const tx = db.transaction(storeName, "readwrite");
    await runRequest(tx.objectStore(storeName).delete(key));
    return ok(undefined);
  } catch {
    return err("STORAGE_UNAVAILABLE", "storage", "Failed to delete record from IndexedDB.");
  }
}

export const profileRepository = {
  async getOrCreateProfile(defaultLevel: LearningLevel = "explorer"): Promise<Result<LearnerProfile>> {
    const all = await getAllRecords<LearnerProfile>(STORES.LEARNER_PROFILE);
    if (all.success && all.data.length > 0) {
      const existing = all.data[0];
      return ok({
        ...existing,
        totalXP: Math.max(0, existing.totalXP ?? 0),
        onboardingCompleted: Boolean(existing.onboardingCompleted),
      });
    }
    const now = new Date().toISOString();
    const profile: LearnerProfile = {
      learnerId: generateUniqueId("local_learner"),
      learningLevel: defaultLevel,
      totalXP: 0,
      onboardingCompleted: false,
      createdAt: now,
      updatedAt: now,
    };
    return putRecord(STORES.LEARNER_PROFILE, profile.learnerId, profile as unknown as Record<string, unknown>) as Promise<Result<LearnerProfile>>;
  },

  async updateProfile(profile: LearnerProfile): Promise<Result<LearnerProfile>> {
    const updated: LearnerProfile = {
      ...profile,
      totalXP: Math.max(0, profile.totalXP),
      updatedAt: new Date().toISOString(),
    };
    return putRecord(STORES.LEARNER_PROFILE, updated.learnerId, updated as unknown as Record<string, unknown>) as Promise<Result<LearnerProfile>>;
  },
};

export const missionRepository = {
  async getAllInitialized(level: LearningLevel = "explorer"): Promise<Result<MissionProgress[]>> {
    const stored = await getAllRecords<MissionProgress>(STORES.MISSION_PROGRESS);
    const byId = new Map<MissionId, MissionProgress>();
    if (stored.success) {
      for (const rec of stored.data) {
        if (isValidMissionId(rec.missionId)) {
          byId.set(rec.missionId, rec);
        }
      }
    }

    const now = new Date().toISOString();
    const result: MissionProgress[] = [];

    for (const mission of MISSIONS) {
      const existing = byId.get(mission.missionId);
      if (existing) {
        result.push({
          ...existing,
          mastery: Math.min(100, Math.max(0, existing.mastery)),
          xpEarned: Math.max(0, existing.xpEarned),
          totalChallenges: mission.totalChallenges,
          assessmentStatus: existing.assessmentStatus ?? "not_attempted",
        });
      } else {
        const initial: MissionProgress = {
          missionId: mission.missionId,
          status: mission.order === 1 ? "available" : "locked",
          mastery: 0,
          xpEarned: 0,
          completedChallenges: 0,
          totalChallenges: mission.totalChallenges,
          currentLearningLevel: level,
          assessmentStatus: "not_attempted",
          updatedAt: now,
        };
        await putRecord(
          STORES.MISSION_PROGRESS,
          initial.missionId,
          initial as unknown as Record<string, unknown>
        );
        result.push(initial);
      }
    }

    return ok(result);
  },

  async save(progress: MissionProgress): Promise<Result<MissionProgress>> {
    if (!isValidMissionId(progress.missionId)) {
      return err("INVALID_INPUT", "storage", `Unknown mission ID: ${progress.missionId}`);
    }
    const clean: MissionProgress = {
      ...progress,
      mastery: Math.min(100, Math.max(0, progress.mastery)),
      xpEarned: Math.max(0, progress.xpEarned),
      updatedAt: new Date().toISOString(),
    };
    return putRecord(STORES.MISSION_PROGRESS, clean.missionId, clean as unknown as Record<string, unknown>) as Promise<Result<MissionProgress>>;
  },
};

export const challengeRepository = {
  async getAll(): Promise<Result<ChallengeAttempt[]>> {
    return getAllRecords<ChallengeAttempt>(STORES.CHALLENGE_ATTEMPTS);
  },

  async createAttempt(attempt: ChallengeAttempt): Promise<Result<ChallengeAttempt>> {
    if (!isValidMissionId(attempt.missionId)) {
      return err("INVALID_INPUT", "storage", `Unknown mission ID: ${attempt.missionId}`);
    }
    const clean: ChallengeAttempt = {
      ...attempt,
      hintsUsed: Math.max(0, attempt.hintsUsed),
      timeTakenMs: Math.max(0, attempt.timeTakenMs),
      score: Math.max(0, attempt.score),
    };
    return putRecord(STORES.CHALLENGE_ATTEMPTS, clean.attemptId, clean as unknown as Record<string, unknown>) as Promise<Result<ChallengeAttempt>>;
  },
};

export const achievementRepository = {
  async getAll(): Promise<Result<Achievement[]>> {
    return getAllRecords<Achievement>(STORES.ACHIEVEMENTS);
  },

  async unlock(achievementId: AchievementId, xpAwarded: number): Promise<Result<Achievement>> {
    if (!isValidAchievementId(achievementId)) {
      return err("INVALID_INPUT", "storage", `Unknown achievement ID: ${achievementId}`);
    }
    const existing = await this.getAll();
    if (existing.success) {
      const found = existing.data.find((a) => a.achievementId === achievementId);
      if (found) {
        return ok(found);
      }
    }
    const record: Achievement = {
      achievementId,
      unlockedAt: new Date().toISOString(),
      status: "unlocked",
      xpAwarded: Math.max(0, xpAwarded),
    };
    return putRecord(STORES.ACHIEVEMENTS, record.achievementId, record as unknown as Record<string, unknown>) as Promise<Result<Achievement>>;
  },
};

export const sessionRepository = {
  async getAll(): Promise<Result<ActiveSession[]>> {
    return getAllRecords<ActiveSession>(STORES.ACTIVE_SESSIONS);
  },

  async save(session: ActiveSession): Promise<Result<ActiveSession>> {
    if (!isValidMissionId(session.missionId)) {
      return err("INVALID_INPUT", "storage", `Unknown mission ID: ${session.missionId}`);
    }
    const cfgCheck = validateTransformerConfig(session.modelConfig);
    if (!cfgCheck.success) {
      return err("INVALID_CONFIG", "storage", cfgCheck.error.message);
    }
    const clean: ActiveSession = {
      ...session,
      updatedAt: new Date().toISOString(),
    };
    return putRecord(STORES.ACTIVE_SESSIONS, clean.sessionId, clean as unknown as Record<string, unknown>) as Promise<Result<ActiveSession>>;
  },

  async delete(sessionId: string): Promise<Result<void>> {
    return deleteRecord(STORES.ACTIVE_SESSIONS, sessionId);
  },
};

export const experimentRepository = {
  async getAll(): Promise<Result<SavedExperiment[]>> {
    return getAllRecords<SavedExperiment>(STORES.SAVED_EXPERIMENTS);
  },

  async save(experiment: SavedExperiment): Promise<Result<SavedExperiment>> {
    if (!isValidMissionId(experiment.missionId)) {
      return err("INVALID_INPUT", "storage", `Unknown mission ID: ${experiment.missionId}`);
    }
    if (!experiment.experimentName.trim()) {
      return err("INVALID_INPUT", "storage", "Experiment name must not be empty.");
    }
    const cfgCheck = validateTransformerConfig(experiment.modelConfig);
    if (!cfgCheck.success) {
      return err("INVALID_CONFIG", "storage", cfgCheck.error.message);
    }
    const clean: SavedExperiment = {
      ...experiment,
      experimentName: experiment.experimentName.trim(),
      updatedAt: new Date().toISOString(),
    };
    return putRecord(STORES.SAVED_EXPERIMENTS, clean.experimentId, clean as unknown as Record<string, unknown>) as Promise<Result<SavedExperiment>>;
  },

  async delete(experimentId: string): Promise<Result<void>> {
    return deleteRecord(STORES.SAVED_EXPERIMENTS, experimentId);
  },

  async clearAll(): Promise<Result<void>> {
    const all = await this.getAll();
    if (all.success) {
      for (const exp of all.data) {
        await deleteRecord(STORES.SAVED_EXPERIMENTS, exp.experimentId);
      }
    }
    return ok(undefined);
  },
};
