
import type { MatchConfig } from "../../types/cricket";

export const DEMO_MATCH_ID = "demo";

export const T20_CONFIG: Readonly<MatchConfig> =
  Object.freeze({
    format: "T20",
    oversPerInnings: 20,
    ballsPerOver: 6,
    maxWickets: 10,
    deliveryIntervalMs: 2800,
  });

export const PLAYERS_PER_TEAM = 11;

export const PREDICTION_BUCKETS = [
  "0-5",
  "6-10",
  "11+",
] as const;

export const PREDICTION_POINTS = Object.freeze({
  correct: 10,
  adjacent: 3,
  incorrect: 0,
});
