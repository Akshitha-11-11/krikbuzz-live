import { apiRequest } from "./api";

import type {
  MatchState,
  StoredBallEvent
} from "@/types/cricket";

export const DEMO_MATCH_ID = "demo";

interface BallHistoryResponse {
  balls: StoredBallEvent[];
}

export function getMatches(
  signal?: AbortSignal
): Promise<MatchState[]> {
  return apiRequest<MatchState[]>(
    "/api/matches",
    { signal }
  );
}

export function getMatch(
  matchId = DEMO_MATCH_ID,
  signal?: AbortSignal
): Promise<MatchState> {
  return apiRequest<MatchState>(
    `/api/matches/${encodeURIComponent(matchId)}`,
    { signal }
  );
}

export async function getBalls(
  matchId: string,
  since: number,
  limit = 100,
  signal?: AbortSignal
): Promise<StoredBallEvent[]> {
  if (
    !Number.isSafeInteger(since) ||
    since < 0
  ) {
    throw new Error("Invalid replay sequence");
  }

  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 1000
  ) {
    throw new Error("Invalid replay limit");
  }

  const query = new URLSearchParams({
    since: String(since),
    limit: String(limit)
  });

  const response = await apiRequest<
    BallHistoryResponse | StoredBallEvent[]
  >(
    `/api/matches/${encodeURIComponent(matchId)}/balls?${query}`,
    { signal }
  );

  // Support the previous response format during
  // deployment transitions.

  if (Array.isArray(response)) {
    return response;
  }

  if (!Array.isArray(response.balls)) {
    throw new Error(
      "Invalid ball history response"
    );
  }

  return response.balls;
}

export function simulateDelivery(
  matchId: string,
  token: string
): Promise<StoredBallEvent> {
  return apiRequest<StoredBallEvent>(
    `/api/matches/${encodeURIComponent(matchId)}/simulate`,
    {
      method: "POST",
      token
    }
  );
}