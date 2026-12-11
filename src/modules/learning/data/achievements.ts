import { AchievementDefinition, AchievementId } from "../../shared/types";

/**
 * Exploration Achievements (A01–A09).
 *
 * Explicitly separated from Demonstrated Knowledge Mastery (which is earned solely
 * through optional knowledge checks at >= 80% accuracy). Exploration achievements
 * reward completing each Transformer laboratory chamber without claiming mastery.
 */
export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    achievementId: "A01",
    category: "exploration",
    title: "Token Explorer",
    description: "Complete the Token Factory and explore subword vocabulary lookup.",
    unlockCondition: "Complete M01 (Token Factory) exploration",
    missionId: "M01",
    xpAwarded: 75,
  },
  {
    achievementId: "A02",
    category: "exploration",
    title: "Vector Discoverer",
    description: "Complete the Embedding Universe and inspect 8D token vectors.",
    unlockCondition: "Complete M02 (Embedding Universe) exploration",
    missionId: "M02",
    xpAwarded: 75,
  },
  {
    achievementId: "A03",
    category: "exploration",
    title: "Position Explorer",
    description: "Complete the Position Laboratory and inspect positional addition.",
    unlockCondition: "Complete M03 (Position Laboratory) exploration",
    missionId: "M03",
    xpAwarded: 75,
  },
  {
    achievementId: "A04",
    category: "exploration",
    title: "Attention Investigator",
    description: "Complete the Attention Arena and trace Q, K, V calculations.",
    unlockCondition: "Complete M04 (Attention Arena) exploration",
    missionId: "M04",
    xpAwarded: 75,
  },
  {
    achievementId: "A05",
    category: "exploration",
    title: "Mask Guardian",
    description: "Complete the Causal Masking Chamber and inspect future-token masking.",
    unlockCondition: "Complete M05 (Causal Masking Chamber) exploration",
    missionId: "M05",
    xpAwarded: 75,
  },
  {
    achievementId: "A06",
    category: "exploration",
    title: "Multi-Head Operator",
    description: "Complete the Multi-Head Control Room across parallel 4D heads.",
    unlockCondition: "Complete M06 (Multi-Head Control Room) exploration",
    missionId: "M06",
    xpAwarded: 75,
  },
  {
    achievementId: "A07",
    category: "exploration",
    title: "Transformer Block Explorer",
    description: "Complete the Transformer Block Laboratory and trace Pre-LayerNorm residuals.",
    unlockCondition: "Complete M07 (Transformer Block Laboratory) exploration",
    missionId: "M07",
    xpAwarded: 75,
  },
  {
    achievementId: "A08",
    category: "exploration",
    title: "Next-Token Predictor",
    description: "Complete the Prediction Terminal and compare raw logits with softmax probabilities.",
    unlockCondition: "Complete M09 (Prediction Terminal) exploration",
    missionId: "M09",
    xpAwarded: 75,
  },
  {
    achievementId: "A09",
    category: "exploration",
    title: "Generation Explorer",
    description: "Complete the Generation Simulator and trace autoregressive decoding.",
    unlockCondition: "Complete M10 (Generation Simulator) exploration",
    missionId: "M10",
    xpAwarded: 75,
  },
];

export function isValidAchievementId(id: string): id is AchievementId {
  return ACHIEVEMENTS.some((a) => a.achievementId === id);
}
