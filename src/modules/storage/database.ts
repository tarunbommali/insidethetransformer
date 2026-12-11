import { Result } from "../shared/types";
import { err, ok } from "../shared/validation";

export const DB_NAME = "inside_transformer_db";
export const DB_VERSION = 2;

/**
 * Six IndexedDB object stores per API-D §18.7 (consolidating app_settings into localStorage).
 */
export const STORES = {
  LEARNER_PROFILE: "learner_profile",
  MISSION_PROGRESS: "mission_progress",
  CHALLENGE_ATTEMPTS: "challenge_attempts",
  ACHIEVEMENTS: "achievements",
  ACTIVE_SESSIONS: "active_sessions",
  SAVED_EXPERIMENTS: "saved_experiments",
} as const;

export type StoreName = (typeof STORES)[keyof typeof STORES];

export interface DatabaseState {
  available: boolean;
  db: IDBDatabase | null;
  memoryFallback: Record<StoreName, Map<string, unknown>>;
}

function createMemoryFallback(): Record<StoreName, Map<string, unknown>> {
  return {
    learner_profile: new Map(),
    mission_progress: new Map(),
    challenge_attempts: new Map(),
    achievements: new Map(),
    active_sessions: new Map(),
    saved_experiments: new Map(),
  };
}

class IndexedDatabaseService {
  private state: DatabaseState = {
    available: false,
    db: null,
    memoryFallback: createMemoryFallback(),
  };

  private initPromise: Promise<Result<void>> | null = null;

  public isPersistent(): boolean {
    return this.state.available && this.state.db !== null;
  }

  public getMemoryStore(store: StoreName): Map<string, unknown> {
    return this.state.memoryFallback[store];
  }

  public getRawDB(): IDBDatabase | null {
    return this.state.db;
  }

  public initialize(): Promise<Result<void>> {
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = new Promise<Result<void>>((resolve) => {
      if (typeof indexedDB === "undefined") {
        this.state.available = false;
        this.state.db = null;
        resolve(
          err(
            "STORAGE_UNAVAILABLE",
            "storage",
            "IndexedDB is unavailable in this browser. Running in session-only memory mode."
          )
        );
        return;
      }

      try {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
          const db = request.result;
          const tx = request.transaction;
          const oldVersion = event.oldVersion ?? 0;
          this.applyMigrations(db, tx, oldVersion);
        };

        request.onsuccess = () => {
          this.state.db = request.result;
          this.state.available = true;
          this.state.db.onversionchange = () => {
            this.state.db?.close();
            this.state.db = null;
            this.state.available = false;
          };
          resolve(ok(undefined));
        };

        request.onerror = () => {
          this.state.available = false;
          this.state.db = null;
          resolve(
            err(
              "STORAGE_UNAVAILABLE",
              "storage",
              "Unable to open local learning database. Continuing in session-only mode."
            )
          );
        };

        request.onblocked = () => {
          this.state.available = false;
          resolve(
            err(
              "STORAGE_UNAVAILABLE",
              "storage",
              "Database upgrade was blocked by another tab. Continuing in session-only mode."
            )
          );
        };
      } catch {
        this.state.available = false;
        this.state.db = null;
        resolve(
          err(
            "STORAGE_UNAVAILABLE",
            "storage",
            "Browser storage could not be initialized. Continuing in session-only mode."
          )
        );
      }
    });

    return this.initPromise;
  }

  /**
   * Non-destructive versioned schema migrations preserving all existing learner records.
   * v0 -> v1: Creates all 6 stores and base indexes.
   * v1 -> v2: Adds `attemptKind` index on `challenge_attempts` and backfills missing `attemptKind`
   *           values ("quiz" vs "lab") without ever deleting existing learner data.
   */
  private applyMigrations(
    db: IDBDatabase,
    tx: IDBTransaction | null,
    oldVersion: number
  ): void {
    if (oldVersion < 1) {
      // 1. learner_profile (PK: learnerId)
      if (!db.objectStoreNames.contains(STORES.LEARNER_PROFILE)) {
        db.createObjectStore(STORES.LEARNER_PROFILE, { keyPath: "learnerId" });
      }

      // 2. mission_progress (PK: missionId; indexes: status, updatedAt, completedAt)
      if (!db.objectStoreNames.contains(STORES.MISSION_PROGRESS)) {
        const store = db.createObjectStore(STORES.MISSION_PROGRESS, { keyPath: "missionId" });
        store.createIndex("status", "status", { unique: false });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
        store.createIndex("completedAt", "completedAt", { unique: false });
      }

      // 3. challenge_attempts (PK: attemptId; indexes: missionId, challengeId, attemptedAt, isCorrect)
      if (!db.objectStoreNames.contains(STORES.CHALLENGE_ATTEMPTS)) {
        const store = db.createObjectStore(STORES.CHALLENGE_ATTEMPTS, { keyPath: "attemptId" });
        store.createIndex("missionId", "missionId", { unique: false });
        store.createIndex("challengeId", "challengeId", { unique: false });
        store.createIndex("attemptedAt", "attemptedAt", { unique: false });
        store.createIndex("isCorrect", "isCorrect", { unique: false });
      }

      // 4. achievements (PK: achievementId; indexes: unlockedAt, status)
      if (!db.objectStoreNames.contains(STORES.ACHIEVEMENTS)) {
        const store = db.createObjectStore(STORES.ACHIEVEMENTS, { keyPath: "achievementId" });
        store.createIndex("unlockedAt", "unlockedAt", { unique: false });
        store.createIndex("status", "status", { unique: false });
      }

      // 5. active_sessions (PK: sessionId; indexes: missionId, status, updatedAt)
      if (!db.objectStoreNames.contains(STORES.ACTIVE_SESSIONS)) {
        const store = db.createObjectStore(STORES.ACTIVE_SESSIONS, { keyPath: "sessionId" });
        store.createIndex("missionId", "missionId", { unique: false });
        store.createIndex("status", "status", { unique: false });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
      }

      // 6. saved_experiments (PK: experimentId; indexes: missionId, createdAt, updatedAt)
      if (!db.objectStoreNames.contains(STORES.SAVED_EXPERIMENTS)) {
        const store = db.createObjectStore(STORES.SAVED_EXPERIMENTS, { keyPath: "experimentId" });
        store.createIndex("missionId", "missionId", { unique: false });
        store.createIndex("createdAt", "createdAt", { unique: false });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
      }
    }

    if (oldVersion < 2 && tx && db.objectStoreNames.contains(STORES.CHALLENGE_ATTEMPTS)) {
      const attemptStore = tx.objectStore(STORES.CHALLENGE_ATTEMPTS);
      if (!attemptStore.indexNames.contains("attemptKind")) {
        attemptStore.createIndex("attemptKind", "attemptKind", { unique: false });
      }
      // Non-destructively backfill attemptKind on existing v1 records
      const cursorReq = attemptStore.openCursor();
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (!cursor) return;
        const val = cursor.value as Record<string, unknown>;
        if (!val.attemptKind) {
          const chId = String(val.challengeId ?? "");
          val.attemptKind = chId.startsWith("LAB_") ? "lab" : "quiz";
          cursor.update(val);
        }
        cursor.continue();
      };
    }
  }

  public async clearLearningData(): Promise<Result<void>> {
    Object.values(this.state.memoryFallback).forEach((map) => map.clear());
    const db = this.state.db;
    if (!db) {
      return ok(undefined);
    }

    return new Promise<Result<void>>((resolve) => {
      try {
        const storeNames = Object.values(STORES);
        const tx = db.transaction(storeNames, "readwrite");
        for (const name of storeNames) {
          tx.objectStore(name).clear();
        }
        tx.oncomplete = () => resolve(ok(undefined));
        tx.onerror = () =>
          resolve(
            err("STORAGE_UNAVAILABLE", "storage", "Failed to clear IndexedDB learning records.")
          );
      } catch {
        resolve(err("STORAGE_UNAVAILABLE", "storage", "Error clearing IndexedDB records."));
      }
    });
  }

  public close(clearMemoryFallback = false): void {
    this.state.db?.close();
    this.state.db = null;
    this.state.available = false;
    this.initPromise = null;
    if (clearMemoryFallback) {
      Object.values(this.state.memoryFallback).forEach((map) => map.clear());
    }
  }
}

export const databaseService = new IndexedDatabaseService();

export function runRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
