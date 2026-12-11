# Phase 4 — Gamification, Optional Knowledge Checks, Mastery Rubric & Persistence

**Applies to:** Inside the Transformer (Miniature GPT Decoder-Only Transformer: D=8, H=2, L=2, F=32, V=128, maxS=16, Seed=42, 4,064 untrained deterministic parameters)

---

## 1. Core Philosophy

**Reward understanding, not attendance.**

- Zero daily streaks, consecutive-day trackers, or daily login rewards.
- Zero mandatory quizzes, forced retakes, countdown timers, or negative XP.
- Zero progression gating by optional quizzes or interactive lab challenges: completing a mission's exploration experience unlocks the next mission (`M01 → M02 → … → M10`).
- Zero first-attempt or no-hint XP bonuses; hints are always free to use.

---

## 2. XP & Deterministic Level Curve

### Reward Schedule (Idempotent — Awarded Strictly Once)

| Activity | XP Reward | Idempotency Rule |
|---|---|---|
| Mission exploration completion (`M01`–`M10`) | Mission reward (`+100` to `+200 XP`) | Awarded once on first completion |
| Optional Knowledge Check question (`M01_Q1`–`M10_Q4`) | `+25 XP` per unique question | Awarded once on first correct solve |
| Trace-Validated Interactive Lab Challenge (`LAB_M01`–`LAB_M10`) | `+100 XP` per mission | Awarded once on first verified pass |
| Milestone Achievement Unlock (`A01`–`A09`) | `+75 XP` per achievement | Awarded once on unlock |

### Level Curve Formula

```ts
level = Math.floor(Math.sqrt(Math.max(0, Math.floor(totalXP)) / 100)) + 1
minXP = (level - 1) ** 2 * 100
nextLevelXP = level ** 2 * 100
```

| Level | Title | Min XP | Next Level XP |
|---:|---|---:|---:|
| 1 | Token Initiate | 0 | 100 |
| 2 | Embedding Explorer | 100 | 400 |
| 3 | Attention Investigator | 400 | 900 |
| 4 | Mask Guardian | 900 | 1,600 |
| 5 | Block Engineer | 1,600 | 2,500 |
| 6 | Transformer Architect | 2,500 | 3,600 |
| 7+ | Decoder Master | 3,600+ | `level² × 100` |

---

## 3. Concept Mastery Rubric (Decoupled from Exploration Status)

Mission exploration status (`Locked`, `Available`, `In Progress`, `Completed`) and voluntary knowledge assessment status are stored and presented independently:

| Assessment Status (`assessmentStatus`) | Learner-Facing Label | Scoring Criteria |
|---|---|---|
| `not_attempted` | **Not Assessed** | 0 voluntary quiz attempts. Never treated as failed or weak understanding. |
| `attempted` | **Practiced** | ≥ 1 voluntary quiz attempt with best unique-question mastery `< 80%` (0–2 of 4 solved). |
| `mastered` | **Mastered** | Best unique-question mastery `>= 80%` (≥ 3 of 4 unique quiz questions solved correctly). |

- Unlimited retakes are supported with zero penalties.
- Weak Concepts tracks **only** voluntarily attempted quiz questions whose most recent attempt was incorrect and clears immediately once solved correctly.

---

## 4. Trace-Validated Interactive Lab Challenges (`LAB_M01`–`LAB_M10`)

Static challenge definitions live in `src/modules/learning/engine/interactiveChallengeEngine.ts` (executable validator functions are never persisted to IndexedDB). Every validator filters `OperationTrace[]` strictly by `operationType`, `blockIndex`, and `stage` metadata — never by hardcoded array indices.

---

## 5. IndexedDB Persistence (`inside_transformer_db`, `DB_VERSION = 2`)

Six object stores (no duplicate stores created):

1. `learner_profile` (`keyPath: "learnerId"`)
2. `mission_progress` (`keyPath: "missionId"`)
3. `challenge_attempts` (`keyPath: "attemptId"`, stores both `attemptKind: "quiz"` and `attemptKind: "lab"` records)
4. `achievements` (`keyPath: "achievementId"`)
5. `active_sessions` (`keyPath: "sessionId"`)
6. `saved_experiments` (`keyPath: "experimentId"`)

### Version Migrations
- `v0 → v1`: Creates all 6 object stores and base indexes.
- `v1 → v2`: Adds the `attemptKind` index on `challenge_attempts` and non-destructively backfills `"quiz"` / `"lab"` on existing v1 records without deleting any learner data.

UI preferences (`theme`, `reducedMotion`, `soundEnabled`, `animationSpeed`, `showTechnicalInspector`, `prefer2DHub`, `lastLearningLevel`) remain in `localStorage` and are preserved when resetting learning progress.
