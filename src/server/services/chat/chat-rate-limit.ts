
import type {
  ChatRateLimitResult,
} from "../../types/chat";

export const CHAT_RATE_LIMIT = {
  maxMessages: 5,
  windowMs: 10_000,
} as const;

export function evaluateChatRateLimit(
  timestamps: number[],
  now: number
): ChatRateLimitResult & {
  timestamps: number[];
} {
  const active = timestamps
    .filter(
      timestamp =>
        timestamp > now - CHAT_RATE_LIMIT.windowMs
    )
    .sort((a, b) => a - b);

  if (
    active.length >=
    CHAT_RATE_LIMIT.maxMessages
  ) {
    return {
      allowed: false,
      remaining: 0,
      retryAfter: Math.max(
        1,
        Math.ceil(
          (
            active[0] +
            CHAT_RATE_LIMIT.windowMs -
            now
          ) / 1000
        )
      ),
      timestamps: active,
    };
  }

  active.push(now);

  return {
    allowed: true,
    remaining:
      CHAT_RATE_LIMIT.maxMessages -
      active.length,
    retryAfter: 0,
    timestamps: active,
  };
}
