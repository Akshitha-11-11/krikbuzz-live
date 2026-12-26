
import { apiRequest } from "@/services/api";

import type {
  Prediction,
  PredictionInput,
  LeaderboardEntry
} from "@/types/prediction";

export function submitPrediction(
  matchId: string,
  input: PredictionInput,
  token: string
): Promise<Prediction> {
  return apiRequest<Prediction>(
    `/api/matches/${encodeURIComponent(matchId)}/predictions`,
    {
      method: "POST",
      token,
      body: JSON.stringify(input)
    }
  );
}

export function getLeaderboard(
  matchId: string,
  signal?: AbortSignal
): Promise<LeaderboardEntry[]> {
  return apiRequest<LeaderboardEntry[]>(
    `/api/matches/${encodeURIComponent(matchId)}/leaderboard`,
    { signal }
  );
}
export function getPersonalPredictions(
  matchId: string,
  token: string,
  signal?: AbortSignal
): Promise<Prediction[]> {
  return apiRequest<Prediction[]>(
    `/api/matches/${encodeURIComponent(matchId)}/predictions/me`,
    {
      token,
      signal
    }
  );
}