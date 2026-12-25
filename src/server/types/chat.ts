
export interface ChatMessage {
  id: string;
  matchId: string;
  cycle: number;
  userId: string;
  name: string;
  role: "fan" | "admin";
  text: string;
  timestamp: number;
}

export interface ChatRecord
  extends Record<string, SqlStorageValue> {
  id: string;
  match_id: string;
  cycle: number;
  user_id: string;
  user_name: string;
  role: "fan" | "admin";
  text: string;
  timestamp: number;
}

export interface ChatRateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfter: number;
}

export interface ModerationResult {
  allowed: boolean;
  reason:
    | "safe"
    | "abusive"
    | "unavailable";
}
