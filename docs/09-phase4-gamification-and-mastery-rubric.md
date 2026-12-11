# Phase 4 — Gamification, Optional Knowledge Checks, Mastery Rubric & Persistence

**Applies to:** Inside the Transformer (Miniature GPT Decoder-Only Transformer: D=8, H=2, L=2, F=32, V=128, maxS=16, Seed=42, 4,064 untrained deterministic parameters)

---

## 1. Core Philosophy

**Reward understanding, not attendance.**

- Zero daily streaks, consecutive-day trackers, or daily login rewards.
- Zero mandatory quizzes, forced retakes, countdown timers, or negative XP.
- Zero progression gating by optional quizzes or interactive lab challenges: completing a mission's exploration experience unlocks the next mission (`M01 → M02 → … → M10`).
- Zero first-attempt or no-hint XP bonuses; hints are always free to use.
- **Explicit Separation of Exploration vs. Knowledge Mastery**:
  - **Exploration Achievements (`A01`–`A09`)** reward completing laboratory chambers without claiming technical mastery.
  - **Demonstrated Knowledge Mastery** is awarded exclusively through voluntary optional knowledge checks reaching **≥ 80% (`4 of 5` unique questions solved correctly)**.

---

## 2. Exploration Achievement Condition Mapping (`A01`–`A09`)

All 9 achievements are categorized as `"exploration"`, carry honest non-mastery titles/descriptions, unlock idempotently once, and award `+75 XP`.

| ID | Category | Title | Exact Unlock Condition | XP |
|---|---|---|---|---:|
| `A01` | Exploration | Token Explorer | Complete `M01` (Token Factory) exploration | +75 |
| `A02` | Exploration | Vector Discoverer | Complete `M02` (Embedding Universe) exploration | +75 |
| `A03` | Exploration | Position Explorer | Complete `M03` (Position Laboratory) exploration | +75 |
| `A04` | Exploration | Attention Investigator | Complete `M04` (Attention Arena) exploration | +75 |
| `A05` | Exploration | Mask Guardian | Complete `M05` (Causal Masking Chamber) exploration | +75 |
| `A06` | Exploration | Multi-Head Operator | Complete `M06` (Multi-Head Control Room) exploration | +75 |
| `A07` | Exploration | Transformer Block Explorer | Complete `M07` (Transformer Block Laboratory) exploration | +75 |
| `A08` | Exploration | Next-Token Predictor | Complete `M09` (Prediction Terminal) exploration | +75 |
| `A09` | Exploration | Generation Explorer | Complete `M10` (Generation Simulator) exploration | +75 |

*Note: `M08` (Feed-Forward Processing Room) intentionally has no dedicated badge in the 9-achievement catalog (`A01`–`A09`), while still awarding `+140 XP` for mission completion, `+100 XP` for `LAB_M08`, and `+100 XP` across its 5 optional quiz questions.*

---

## 3. XP Schedule, Idempotency Keys & Deterministic Level Curve

### Reward Schedule & Unique Idempotency Keys

Every reward event is guarded by a deterministic key (`buildRewardIdempotencyKey(kind, entityId)`) derived from persisted learner records (`extractAwardedRewardKeys`):

| Activity | XP Reward | Unique Idempotency Key | Backing Persisted Record |
|---|---:|---|---|
| Mission exploration completion (`M01`–`M10`) | `+100` to `+200 XP` | `mission:<missionId>` (e.g. `mission:M04`) | `mission_progress.status === "completed"` |
| Optional Knowledge Check question (`M01_Q1`–`M10_Q5`) | `+20 XP` each (`100 XP`/mission) | `quiz:<challengeId>` (e.g. `quiz:M04_Q2`) | `challenge_attempts` (`attemptKind: "quiz"`, `isCorrect: true`) |
| Trace-Validated Interactive Lab Challenge (`LAB_M01`–`LAB_M10`) | `+100 XP` per mission | `lab:LAB_<missionId>` (e.g. `lab:LAB_M04`) | `challenge_attempts` (`attemptKind: "lab"`, `isCorrect: true`) |
| Exploration Achievement (`A01`–`A09`) | `+75 XP` per achievement | `achievement:<achievementId>` (e.g. `achievement:A01`) | `achievements` primary key `achievementId` |

- Quiz retakes, lab re-verifications, mission revisits, and achievement re-evaluations always award `0 XP`.
- Resetting progress (`resetAllProgress()`) clears all 6 learning stores and re-enables fresh one-time earning from `0 XP`.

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

## 4. Concept Mastery Rubric (5 Equal-Weight Questions, Exact 80% Boundary)

Each mission contains **5 equal-weight optional knowledge check questions** (`50` questions total across `M01`–`M10`, `20 XP` each):

```ts
masteryPercent = Math.round((solvedUniqueCount / 5) * 100)
```

| Unique Correct (`of 5`) | `masteryPercent` | `assessmentStatus` | Mission Label | Tier |
|---:|---:|---|---|---|
| Unattempted (`0` attempts) | `0%` (displayed as `—`) | `not_attempted` | **Not Assessed** | Not Assessed |
| `0 / 5` (attempted) | `0%` | `attempted` | **Practiced** | Discovered |
| `1 / 5` | `20%` | `attempted` | **Practiced** | Discovered |
| `2 / 5` | `40%` | `attempted` | **Practiced** | Discovered |
| `3 / 5` | `60%` | `attempted` | **Practiced** | Practiced |
| **`4 / 5`** | **`80%`** | **`mastered`** | **Mastered** | **Mastered** |
| **`5 / 5`** | **`100%`** | **`mastered`** | **Mastered** | **Mastered** |

### Learning Dashboard 4-State Assessment Handling

| Learner State | Dashboard Badge | Behavior |
|---|---|---|
| No optional quiz attempted (`assessed === 0`) | **Not assessed** | Explicitly states unassessed concepts are neither weak nor mastered — never implies mastery. |
| At least one attempted question missed on latest try (`weakConcepts > 0`) | **Concepts to revisit (`N`)** | Lists missed concepts with explanations and zero-penalty **Retry Question** actions. |
| Some missions assessed (`> 0`) and `0` missed concepts remaining (not all 10 mastered) | **Assessment available** | Confirms no missed concepts among assessed missions while noting remaining optional quizzes are unassessed. |
| All 10 missions assessed & mastered (`>= 80%`) with `0` missed concepts | **Mastered** | Confirms full demonstrated knowledge mastery across all 10 missions. |

---

## 5. Trace-Validated Interactive Lab Challenges (`LAB_M01`–`LAB_M10`)

Static challenge definitions live in `src/modules/learning/engine/interactiveChallengeEngine.ts` (executable validator functions are never persisted to IndexedDB). Every validator filters `OperationTrace[]` strictly by `operationType`, `blockIndex`, and `stage` metadata — never by hardcoded array indices.

---

## 6. IndexedDB Persistence (`inside_transformer_db`, `DB_VERSION = 2`)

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
