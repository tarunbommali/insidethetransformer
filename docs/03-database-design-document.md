# DATABASE DESIGN DOCUMENT (DBD)

# Inside the Transformer

**Version:** 1.0  
**Status:** Proposed  
**Based on:** Approved PRD and System Design Document  
**Database:** IndexedDB  
**Storage Architecture:** Client-side persistence  
**Backend:** Not required for MVP

---

# 1. Introduction

## 1.1 Purpose

This document defines the database architecture and data storage strategy for Inside the Transformer.

It describes how the application stores and manages:

- Learner preferences.
- Learning progress.
- Mission completion.
- Challenge attempts.
- Achievements.
- Saved experiments.
- Active learning sessions.
- Model configurations.

## 1.2 Database Objectives

The database must:

1. Work entirely inside the browser.
2. Support anonymous learning without registration.
3. Preserve learning progress across browser sessions.
4. Support resuming incomplete missions.
5. Store experiment configurations.
6. Avoid unnecessarily storing large numerical tensors.
7. Support database versioning and migrations.
8. Allow users to reset their learning data.

## 1.3 Database Philosophy

The database stores learning-related information, not the complete internal state of every Transformer computation.

The actual model parameters and numerical operations belong to the computation engine.

Lesson definitions, challenge definitions, and architecture metadata are static application content and do not need database storage.

---

# 2. Database Technology Selection

## 2.1 IndexedDB

IndexedDB is selected as the primary database.

Reasons:

- Browser-native database.
- Supports structured objects.
- Supports indexes.
- Supports transactions.
- Supports asynchronous operations.
- Supports larger storage requirements than localStorage.
- Does not require an external server.

## 2.2 localStorage

Use localStorage only for lightweight settings.

Examples:

- Theme.
- Last selected learning mode.
- Animation preferences.
- Basic application preferences.

Do not use localStorage for:

- Computation traces.
- Large model parameters.
- Challenge history.
- Learning sessions.
- Large experiment data.

## 2.3 Why Not PostgreSQL or MongoDB?

The first version does not require:

- Multiple users sharing data.
- Server-side persistence.
- Authentication.
- Cloud synchronization.
- Collaborative experiments.

Adding a backend database would increase complexity without providing meaningful MVP benefits.

---

# 3. Database Architecture

The database contains seven logical object stores.

1. learner_profile
2. app_settings
3. mission_progress
4. challenge_attempts
5. achievements
6. active_sessions
7. saved_experiments

## 3.1 Database Architecture Diagram

```mermaid
flowchart TD
    APP[Inside the Transformer Application]

    subgraph DB[IndexedDB: inside_transformer_db]
        PROFILE[learner_profile]
        SETTINGS[app_settings]
        MISSION[mission_progress]
        ATTEMPTS[challenge_attempts]
        ACHIEVEMENTS[achievements]
        SESSIONS[active_sessions]
        EXPERIMENTS[saved_experiments]
    end

    APP --> PROFILE
    APP --> SETTINGS
    APP --> MISSION
    APP --> ATTEMPTS
    APP --> ACHIEVEMENTS
    APP --> SESSIONS
    APP --> EXPERIMENTS
```

## 3.2 Database Ownership

All records belong to the local browser installation.

There is no server-side user ID.

A local learner ID is generated when the user first starts learning.

Example:

`local_learner_001`

The ID must be generated uniquely rather than hardcoded.

---

# 4. Entity Relationship Design

## 4.1 Logical ER Diagram

```mermaid
erDiagram
    LEARNER_PROFILE ||--o{ MISSION_PROGRESS : tracks
    LEARNER_PROFILE ||--o{ CHALLENGE_ATTEMPTS : makes
    LEARNER_PROFILE ||--o{ ACHIEVEMENTS : earns
    LEARNER_PROFILE ||--o{ ACTIVE_SESSIONS : owns
    LEARNER_PROFILE ||--o{ SAVED_EXPERIMENTS : creates

    MISSION_PROGRESS ||--o{ CHALLENGE_ATTEMPTS : contains
    MISSION_PROGRESS ||--o{ ACTIVE_SESSIONS : resumes
    MISSION_PROGRESS ||--o{ SAVED_EXPERIMENTS : associated_with

    LEARNER_PROFILE {
        string learnerId PK
        string learningLevel
        datetime createdAt
        datetime updatedAt
    }

    MISSION_PROGRESS {
        string missionId PK
        string status
        number mastery
        number xpEarned
        datetime completedAt
        datetime updatedAt
    }

    CHALLENGE_ATTEMPTS {
        string attemptId PK
        string missionId FK
        string challengeId
        boolean isCorrect
        number score
        datetime attemptedAt
    }

    ACHIEVEMENTS {
        string achievementId PK
        datetime unlockedAt
        string status
    }

    ACTIVE_SESSIONS {
        string sessionId PK
        string missionId FK
        string status
        string inputText
        number currentStep
        datetime updatedAt
    }

    SAVED_EXPERIMENTS {
        string experimentId PK
        string missionId FK
        string experimentName
        object configuration
        datetime createdAt
    }
```

Note: IndexedDB does not enforce SQL-style foreign keys. Relationships are maintained through application-level validation.

---

# 5. Object Store Specifications

# 5.1 learner_profile

## Purpose

Stores the local learner's basic profile and learning preferences.

### Primary Key

`learnerId`

### Schema

```ts
interface LearnerProfile {
  learnerId: string;

  learningLevel:
    | "explorer"
    | "investigator"
    | "architect";

  totalXP: number;

  createdAt: string;
  updatedAt: string;
}
```

### Example Record

```json
{
  "learnerId": "local_learner_001",
  "learningLevel": "explorer",
  "totalXP": 250,
  "createdAt": "2026-12-11T10:00:00.000Z",
  "updatedAt": "2026-12-11T11:00:00.000Z"
}
```

### Business Rules

- Only one active local learner profile is needed for the MVP.
- The learner ID is generated automatically.
- Learning level defaults to Explorer.
- XP must never be negative.
- Updated timestamps must be maintained.

---

# 5.2 app_settings

## Purpose

Stores user preferences that should persist across sessions.

### Primary Key

`key`

### Schema

```ts
interface AppSetting {
  key: string;
  value: unknown;
  updatedAt: string;
}
```

### Example Records

```json
[
  {
    "key": "theme",
    "value": "dark"
  },
  {
    "key": "animationSpeed",
    "value": 1
  },
  {
    "key": "reducedMotion",
    "value": false
  },
  {
    "key": "showTechnicalInspector",
    "value": true
  }
]
```

### Business Rules

- Settings must have validated values.
- Default settings are supplied by the application.
- Invalid settings must fall back to defaults.
- Settings can be reset independently of learning progress.

---

# 5.3 mission_progress

## Purpose

Tracks the learner's progress through the ten Transformer missions.

### Primary Key

`missionId`

### Indexes

- status
- updatedAt
- completedAt

### Schema

```ts
type MissionStatus =
  | "locked"
  | "available"
  | "in_progress"
  | "completed";

interface MissionProgress {
  missionId: string;

  status: MissionStatus;

  mastery: number;

  xpEarned: number;

  completedChallenges: number;
  totalChallenges: number;

  currentLearningLevel:
    | "explorer"
    | "investigator"
    | "architect";

  startedAt?: string;
  completedAt?: string;

  updatedAt: string;
}
```

### Mission IDs

| ID | Mission |
|---|---|
| M01 | Token Factory |
| M02 | Embedding Universe |
| M03 | Position Laboratory |
| M04 | Attention Arena |
| M05 | Causal Masking Chamber |
| M06 | Multi-Head Control Room |
| M07 | Transformer Block Laboratory |
| M08 | Feed-Forward Processing Room |
| M09 | Prediction Terminal |
| M10 | Generation Simulator |

### Example Record

```json
{
  "missionId": "M04",
  "status": "in_progress",
  "mastery": 65,
  "xpEarned": 120,
  "completedChallenges": 3,
  "totalChallenges": 5,
  "currentLearningLevel": "investigator",
  "startedAt": "2026-12-11T10:00:00.000Z",
  "updatedAt": "2026-12-11T11:00:00.000Z"
}
```

### Business Rules

- Mastery must be between 0 and 100.
- XP must not be negative.
- A locked mission cannot be started.
- Completed missions remain accessible.
- Replaying a completed mission must not automatically award duplicate completion XP.
- Mission completion is based on defined acceptance criteria.

---

# 5.4 challenge_attempts

## Purpose

Stores the learner's challenge history.

This allows the platform to show previous attempts, calculate performance, and identify concepts requiring revision.

### Primary Key

`attemptId`

### Indexes

- missionId
- challengeId
- attemptedAt
- isCorrect

### Schema

```ts
interface ChallengeAttempt {
  attemptId: string;

  missionId: string;
  challengeId: string;

  answer: unknown;

  isCorrect: boolean;

  score: number;

  hintsUsed: number;

  timeTakenMs: number;

  attemptedAt: string;
}
```

### Example Record

```json
{
  "attemptId": "attempt_001",
  "missionId": "M04",
  "challengeId": "ATT_Q01",
  "answer": "Query identifies the information being requested",
  "isCorrect": true,
  "score": 100,
  "hintsUsed": 0,
  "timeTakenMs": 45000,
  "attemptedAt": "2026-12-11T10:30:00.000Z"
}
```

### Business Rules

- Every submitted attempt receives a unique ID.
- Incorrect answers must also be recorded.
- Hints used must be non-negative.
- Time taken must be non-negative.
- Challenge definitions remain in static lesson content.
- Attempt history must not contain unnecessary personal information.

---

# 5.5 achievements

## Purpose

Stores achievements unlocked by the learner.

### Primary Key

`achievementId`

### Indexes

- unlockedAt
- status

### Achievement IDs

| ID | Achievement |
|---|---|
| A01 | Token Explorer |
| A02 | Vector Discoverer |
| A03 | Position Master |
| A04 | Attention Investigator |
| A05 | Mask Guardian |
| A06 | Multi-Head Operator |
| A07 | Transformer Architect |
| A08 | Next-Token Predictor |
| A09 | Generation Master |

### Schema

```ts
interface Achievement {
  achievementId: string;

  unlockedAt: string;

  status: "unlocked";

  xpAwarded: number;
}
```

### Business Rules

- An achievement can be unlocked only once.
- Achievement conditions are defined in static application content.
- Achievement records are created after successful validation.
- XP is awarded transactionally with the achievement.
- Replaying a mission does not duplicate achievement rewards.

---

# 5.6 active_sessions

## Purpose

Stores incomplete learning sessions so the user can resume where they stopped.

### Primary Key

`sessionId`

### Indexes

- missionId
- status
- updatedAt

### Schema

```ts
interface ActiveSession {
  sessionId: string;

  missionId: string;

  status:
    | "active"
    | "paused"
    | "completed";

  inputText: string;

  tokenIds: number[];

  currentStep: number;

  selectedTokenIndex: number | null;

  learningLevel:
    | "explorer"
    | "investigator"
    | "architect";

  modelConfig: TransformerConfig;

  modelSeed: number;

  generationStep: number;

  currentSequence: number[];

  createdAt: string;
  updatedAt: string;
}
```

### Example Record

```json
{
  "sessionId": "session_001",
  "missionId": "M04",
  "status": "paused",
  "inputText": "The pizza is delicious.",
  "tokenIds": [1, 14, 22, 36],
  "currentStep": 3,
  "selectedTokenIndex": 2,
  "learningLevel": "investigator",
  "modelConfig": {
    "vocabSize": 128,
    "embeddingDimension": 8,
    "numberOfHeads": 2,
    "numberOfLayers": 2,
    "feedForwardDimension": 32,
    "maximumSequenceLength": 16,
    "normalizationEpsilon": 0.00001,
    "seed": 42
  },
  "modelSeed": 42,
  "generationStep": 0,
  "currentSequence": [1, 14, 22, 36],
  "createdAt": "2026-12-11T10:00:00.000Z",
  "updatedAt": "2026-12-11T10:30:00.000Z"
}
```

### Business Rules

- Only the latest active session per mission needs to be retained by default.
- The user can explicitly restart a mission.
- Session state must be validated before restoration.
- Large tensor values and full computation traces must not be stored here.
- The engine must reconstruct deterministic model parameters using the saved configuration and seed.
- Input text remains local to the browser.
- The user can delete a session without deleting mission progress.

---

# 5.7 saved_experiments

## Purpose

Allows learners to save their own experiments and revisit them.

Examples:

- Modified attention weights.
- Different model dimensions.
- Alternative input sentences.
- Temperature experiments.
- Custom numerical examples.

### Primary Key

`experimentId`

### Indexes

- missionId
- createdAt
- updatedAt

### Schema

```ts
interface SavedExperiment {
  experimentId: string;

  missionId: string;

  experimentName: string;

  description?: string;

  experimentType:
    | "attention"
    | "embedding"
    | "position"
    | "prediction"
    | "transformer";

  modelConfig: TransformerConfig;

  parameterOverrides?: Record<string, unknown>;

  inputData?: unknown;

  createdAt: string;
  updatedAt: string;
}
```

### Example Record

```json
{
  "experimentId": "exp_001",
  "missionId": "M04",
  "experimentName": "Attention Score Experiment",
  "description": "Testing different query and key values.",
  "experimentType": "attention",
  "modelConfig": {
    "vocabSize": 128,
    "embeddingDimension": 8,
    "numberOfHeads": 2,
    "numberOfLayers": 2,
    "feedForwardDimension": 32,
    "maximumSequenceLength": 16,
    "normalizationEpsilon": 0.00001,
    "seed": 42
  },
  "createdAt": "2026-12-11T10:00:00.000Z",
  "updatedAt": "2026-12-11T10:30:00.000Z"
}
```

### Business Rules

- Experiments must be isolated from baseline model parameters.
- Every experiment must identify its associated mission.
- Model configuration must be validated before loading.
- Experiment names must be non-empty.
- Saved experiments must not contain executable code.
- Large computation traces should not be stored.

---

# 6. Static Data Versus Database Data

Not everything belongs in IndexedDB.

This distinction is important.

## 6.1 Static Application Data

Stored in application source files or static assets.

Examples:

- Mission definitions.
- Lesson content.
- Learning objectives.
- Challenge definitions.
- Achievement definitions.
- Tokenizer vocabulary.
- Educational examples.
- Mathematical formulas.
- Model initialization rules.
- Architecture metadata.

## 6.2 Dynamic User Data

Stored in IndexedDB.

Examples:

- Selected learning level.
- Mission progress.
- Challenge attempts.
- Achievements.
- Active sessions.
- Saved experiments.

## 6.3 Computed Runtime Data

Held in memory or the computation engine.

Examples:

- Embedding matrices.
- Query matrices.
- Key matrices.
- Value matrices.
- Attention scores.
- Attention weights.
- Transformer hidden states.
- Logits.
- Softmax outputs.
- Computation traces.

These should not be persisted automatically.

---

# 7. Database Index Strategy

Indexes improve record retrieval.

| Object Store | Index | Purpose |
|---|---|---|
| learner_profile | None required | Single local learner |
| app_settings | None required | Key-based lookup |
| mission_progress | status | Find available/completed missions |
| mission_progress | updatedAt | Recently updated missions |
| mission_progress | completedAt | Completion history |
| challenge_attempts | missionId | Attempts by mission |
| challenge_attempts | challengeId | Attempts by challenge |
| challenge_attempts | attemptedAt | Recent attempts |
| challenge_attempts | isCorrect | Performance analysis |
| achievements | unlockedAt | Achievement history |
| active_sessions | missionId | Resume mission |
| active_sessions | status | Active and paused sessions |
| active_sessions | updatedAt | Most recent session |
| saved_experiments | missionId | Experiments by mission |
| saved_experiments | updatedAt | Recent experiments |

No unnecessary indexes should be created.

---

# 8. Database Relationships and Data Integrity

## 8.1 Mission Relationships

A mission can have multiple challenge attempts.

A mission can have multiple saved experiments.

A mission can have active or paused sessions.

## 8.2 Referential Integrity

Since IndexedDB does not provide foreign-key enforcement:

- Validate mission IDs before inserting dependent records.
- Validate challenge IDs against static challenge definitions.
- Validate achievement IDs against static achievement definitions.
- Reject records referring to unknown missions.
- Remove or reconcile dependent records during reset operations.

## 8.3 Transaction Management

Related updates must be performed inside IndexedDB transactions.

Example:

When a mission is completed:

1. Update mission progress.
2. Calculate XP earned.
3. Update learner profile XP.
4. Create any newly unlocked achievement records.
5. Mark the active session completed.

These changes must be committed together.

If the transaction fails, the database must not contain a partially completed state.

---

# 9. Data Lifecycle

## 9.1 First Visit

1. Check whether a local learner profile exists.
2. If absent, generate a unique learner ID.
3. Create default learner preferences.
4. Initialize mission progress.
5. Start onboarding.

## 9.2 Starting a Mission

1. Validate mission availability.
2. Create or restore the active session.
3. Initialize model configuration.
4. Save the initial session state.
5. Begin the mission.

## 9.3 Completing a Challenge

1. Validate the submitted answer.
2. Create challenge attempt record.
3. Update mission progress.
4. Calculate mastery.
5. Award XP if eligible.
6. Check achievement conditions.
7. Save all related changes transactionally.

## 9.4 Completing a Mission

1. Verify completion requirements.
2. Mark mission as completed.
3. Update progression.
4. Unlock the next mission.
5. Award completion rewards.
6. Mark the session completed.
7. Update the progress screen.

## 9.5 Resuming a Session

1. Retrieve the most recent valid session.
2. Validate its mission and configuration.
3. Reconstruct the model from the saved seed.
4. Re-tokenize the saved input when necessary.
5. Reconstruct the required computation state.
6. Restore the current learning step.
7. Resume the mission.

---

# 10. Data Retention and Storage Management

## 10.1 Data Retention

| Data | Retention |
|---|---|
| Learner profile | Until reset |
| App settings | Until reset |
| Mission progress | Until reset |
| Challenge attempts | Until reset or user clears history |
| Achievements | Until reset |
| Active sessions | Until completed, deleted or reset |
| Saved experiments | Until deleted or reset |
| Computation traces | Runtime only |

## 10.2 Storage Optimization

- Avoid storing large numerical matrices.
- Store model seeds instead of complete initialized parameters when deterministic reconstruction is possible.
- Store token IDs where useful.
- Limit historical active sessions.
- Avoid duplicating static learning content.
- Allow users to delete individual experiments.

## 10.3 Storage Failure

If browser storage becomes unavailable or full:

- Display a clear message.
- Continue the current learning session in memory.
- Avoid claiming that progress has been saved.
- Allow retrying persistence.
- Never silently discard the current in-memory work.

---

# 11. Edge Cases

| ID | Scenario | Expected behavior |
|---|---|---|
| DB-01 | First application visit | Initialize database |
| DB-02 | Existing profile | Load learner preferences |
| DB-03 | IndexedDB unavailable | Continue in session-only mode |
| DB-04 | Database upgrade | Execute version migration |
| DB-05 | Invalid stored record | Reject or repair safely |
| DB-06 | Missing mission record | Initialize default progress |
| DB-07 | Unknown mission ID | Reject dependent record |
| DB-08 | Duplicate achievement | Prevent duplicate reward |
| DB-09 | Multiple session records | Resume latest valid session |
| DB-10 | Interrupted transaction | Roll back related updates |
| DB-11 | Storage quota exceeded | Notify user and preserve memory state |
| DB-12 | Corrupted session | Offer safe restart |
| DB-13 | User resets progress | Delete learning records after confirmation |
| DB-14 | User deletes one experiment | Preserve other learning data |
| DB-15 | Invalid model configuration | Reject session restoration |
| DB-16 | Stale session update | Reject outdated write |
| DB-17 | Browser refresh during lesson | Restore last saved state |
| DB-18 | Same challenge submitted repeatedly | Record attempts without duplicate completion rewards |

---

# 12. Database Versioning and Migration

## 12.1 Initial Version

Database name:

`inside_transformer_db`

Initial version:

`1`

## 12.2 Migration Strategy

IndexedDB schema changes must be performed through database upgrade transactions.

Example:

```ts
const request = indexedDB.open(
  "inside_transformer_db",
  1
);
```

During initial creation, create all seven object stores and their indexes.

## 12.3 Future Versions

Potential additions:

- Version 2: Learning analytics.
- Version 3: Multiple local learner profiles.
- Version 4: Export/import learning data.
- Version 5: Cloud synchronization metadata.

These are future possibilities, not MVP requirements.

Existing records must be migrated without losing valid learning progress.

---

# 13. Privacy and Security

The MVP is local-first.

Requirements:

- No account is required.
- No learner information is transmitted to a backend.
- User-entered sentences remain in the browser.
- No external AI API is required.
- Do not store passwords or authentication credentials.
- Validate stored data before using it.
- Restrict experiment configuration sizes.
- Do not allow saved experiments to execute arbitrary code.
- Provide clear data reset and deletion controls.

IndexedDB is not an encrypted vault. The application must not store secrets or highly sensitive information.

---

# 14. Future Database Architecture

If the product later introduces authentication and cloud synchronization, the database can evolve.

Potential future technology:

PostgreSQL.

Potential future tables:

- users
- user_preferences
- mission_progress
- challenge_attempts
- achievements
- saved_experiments
- learning_sessions

Cloud synchronization would require:

- Authentication.
- Ownership validation.
- Conflict resolution.
- Data versioning.
- Synchronization timestamps.
- Secure API endpoints.

The future backend must not be introduced merely to support the existing MVP.

---

# 15. Database Acceptance Criteria

The database implementation is complete when:

1. IndexedDB initializes successfully.
2. All seven object stores are created.
3. Primary keys and indexes work correctly.
4. A local learner profile is generated.
5. Learning preferences persist.
6. Mission progress persists.
7. Challenge attempts are recorded.
8. Achievements cannot be duplicated.
9. Active sessions can be restored.
10. Saved experiments can be created, loaded and deleted.
11. Related updates are transactional.
12. Invalid records are rejected safely.
13. Database migrations preserve existing data.
14. Users can reset learning data.
15. The application continues working when persistent storage is unavailable.
16. No large computation tensors are unnecessarily persisted.

---

# 16. Final Database Design Summary

Inside the Transformer uses a browser-native IndexedDB database for learner-related persistence.

The database is intentionally small and focused.

It stores seven categories of information:

1. Learner profile.
2. Application preferences.
3. Mission progress.
4. Challenge attempts.
5. Achievements.
6. Active sessions.
7. Saved experiments.

Static learning content remains in the application.

Numerical Transformer operations remain in the computation engine.

Visualization data remains in runtime memory.

This separation ensures that the application remains lightweight, testable, private, and extensible.

**Core database principle: Persist learning progress and user experiments, not every intermediate computation.**
