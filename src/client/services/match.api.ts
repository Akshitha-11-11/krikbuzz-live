
import { apiRequest } from "./api";

import type {
  MatchState,
  StoredBallEvent
} from "@/types/cricket";

export const DEMO_MATCH_ID = "demo";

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

export function getBalls(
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

  return apiRequest<StoredBallEvent[]>(
    `/api/matches/${encodeURIComponent(matchId)}/balls?${query}`,
    { signal }
  );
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
