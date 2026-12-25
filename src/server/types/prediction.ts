
import type {
  InningsNumber,
} from "./cricket";

import {
  PREDICTION_BUCKETS,
} from "../services/cricket/constants";

export type PredictionBucket =
  typeof PREDICTION_BUCKETS[number];

export type PredictionStatus =
  | "pending"
  | "settled"
  | "void";

export interface PredictionInput {
  innings: InningsNumber;
  over: number;
  bucket: PredictionBucket;
}

export interface Prediction {
  id: string;
  matchId: string;
  cycle: number;
  userId: string;
  innings: InningsNumber;
  over: number;
  bucket: PredictionBucket;
  status: PredictionStatus;
  actualRuns: number | null;
  points: number | null;
  createdAt: number;
  settledAt: number | null;
}

export interface LeaderboardEntry {
  userId: string;
  name: string;
  points: number;
  totalPredictions: number;
  correctPredictions: number;
  rank: number;
}

export interface PredictionRecord
  extends Record<string, SqlStorageValue> {
  id: string;
  match_id: string;
  cycle: number;
  user_id: string;
  user_name: string;
  innings: InningsNumber;
  over_number: number;
  bucket: PredictionBucket;
  status: PredictionStatus;
  actual_runs: number | null;
  points: number | null;
  created_at: number;
  settled_at: number | null;
}
