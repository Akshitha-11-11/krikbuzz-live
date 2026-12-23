export const AUTH_RATE_LIMITS = {
  login: {
    maxRequests: 10,
    windowMs: 60_000
  },

  "login-account": {
    maxRequests: 20,
    windowMs: 60_000
  },

  signup: {
    maxRequests: 5,
    windowMs: 60_000
  },

  "provision-admin": {
    maxRequests: 3,
    windowMs: 60_000
  }
} as const;

export type AuthOperation =
  keyof typeof AUTH_RATE_LIMITS;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfter: number;
}

export function getWindowStart(
  now: number,
  windowMs: number
): number {

  return Math.floor(now / windowMs) * windowMs;
}

export function getRetryAfter(
  now: number,
  windowStart: number,
  windowMs: number
): number {

  return Math.max(
    0,
    Math.ceil(
      (windowStart + windowMs - now) / 1000
    )
  );
}