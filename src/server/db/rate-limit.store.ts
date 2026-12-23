
import {
  AUTH_RATE_LIMITS,
  getWindowStart,
  getRetryAfter
} from "../services/rate-limit";

import type {
  AuthOperation,
  RateLimitResult
} from "../services/rate-limit";

interface RateLimitRecord
  extends Record<string, SqlStorageValue> {

  window_start: number;
  request_count: number;
}

export class AuthRateLimitStore {

  private lastCleanup = 0;

  constructor(private sql: SqlStorage) {}

  consume(
    operation: AuthOperation,
    clientKey: string,
    now: number = Date.now()
  ): RateLimitResult {

    const config = AUTH_RATE_LIMITS[operation];

    const key = `${operation}:${clientKey}`;

    const windowStart = getWindowStart(
      now,
      config.windowMs
    );

    const retryAfter = getRetryAfter(
      now,
      windowStart,
      config.windowMs
    );

    this.cleanup(now);

    const rows = this.sql.exec<RateLimitRecord>(
      `SELECT window_start, request_count
       FROM auth_rate_limits
       WHERE key = ?
       LIMIT 1`,
      key
    ).toArray();

    const existing = rows[0];

    const currentCount =
      existing &&
      existing.window_start === windowStart
        ? existing.request_count
        : 0;

    if (currentCount >= config.maxRequests) {

      return {
        allowed: false,
        remaining: 0,
        retryAfter
      };
    }

    const nextCount = currentCount + 1;

    this.sql.exec(
      `INSERT INTO auth_rate_limits (
        key,
        window_start,
        request_count
      )
      VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET
        window_start = excluded.window_start,
        request_count = excluded.request_count`,
      key,
      windowStart,
      nextCount
    );

    return {
      allowed: true,
      remaining: config.maxRequests - nextCount,
      retryAfter: 0
    };
  }

  private cleanup(now: number): void {

    const cleanupInterval = 60_000;

    if (now - this.lastCleanup < cleanupInterval) {
      return;
    }

    const expiration = now - 120_000;

    this.sql.exec(
      `DELETE FROM auth_rate_limits
       WHERE window_start < ?`,
      expiration
    );

    this.lastCleanup = now;
  }
}
