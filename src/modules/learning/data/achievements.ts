import { AchievementDefinition, AchievementId } from "../../shared/types";

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    achievementId: "A01",
    title: "Token Explorer",
    description: "Complete the Token Factory and master subword vocabulary lookup.",
    missionId: "M01",
    xpAwarded: 75,
  },
  {
    achievementId: "A02",
    title: "Vector Discoverer",
    description: "Complete the Embedding Universe and inspect 8D token vectors.",
    missionId: "M02",
    xpAwarded: 75,
  },
  {
    achievementId: "A03",
    title: "Position Master",
    description: "Complete the Position Laboratory and verify positional addition.",
    missionId: "M03",
    xpAwarded: 75,
  },
  {
    achievementId: "A04",
    title: "Attention Investigator",
    description: "Complete the Attention Arena and trace Q, K, V calculations.",
    missionId: "M04",
    xpAwarded: 75,
  },
  {
    achievementId: "A05",
    title: "Mask Guardian",
    description: "Complete the Causal Masking Chamber with zero future-token leakage.",
    missionId: "M05",
    xpAwarded: 75,
  },
  {
    achievementId: "A06",
    title: "Multi-Head Operator",
    description: "Complete the Multi-Head Control Room across parallel 4D heads.",
    missionId: "M06",
    xpAwarded: 75,
  },
  {
    achievementId: "A07",
    title: "Transformer Architect",
    description: "Complete the Transformer Block Laboratory and trace Pre-LayerNorm residuals.",
    missionId: "M07",
    xpAwarded: 75,
  },
  {
    achievementId: "A08",
    title: "Next-Token Predictor",
    description: "Complete the Prediction Terminal and distinguish logits from probabilities.",
    missionId: "M09",
    xpAwarded: 75,
  },
  {
    achievementId: "A09",
    title: "Generation Master",
    description: "Complete the Generation Simulator through autoregressive decoding.",
    missionId: "M10",
    xpAwarded: 75,
  },
];

export function isValidAchievementId(id: string): id is AchievementId {
  return ACHIEVEMENTS.some((a) => a.achievementId === id);
}
