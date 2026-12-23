
import type { MiddlewareHandler } from "hono";

import type {
  AuthOperation,
  RateLimitResult
} from "../services/rate-limit";

type RateLimitEnv = {
  Bindings: Env;
};

export function authRateLimit(
  operation: AuthOperation
): MiddlewareHandler<RateLimitEnv> {

  return async (c, next) => {

    const clientIP =
      c.req.header("CF-Connecting-IP")
      || "unknown-client";

    const encodedIP =
      new TextEncoder().encode(clientIP);

    const digest = await crypto.subtle.digest(
      "SHA-256",
      encodedIP
    );

    const clientKey = Array.from(
      new Uint8Array(digest)
    )
      .map(byte =>
        byte.toString(16).padStart(2, "0")
      )
      .join("");

    const objectId =
      c.env.USERS.idFromName("users");

    const userObject =
      c.env.USERS.get(objectId);

    let result: RateLimitResult;

    try {

      const response = await userObject.fetch(
        "https://users.internal/rate-limit",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            operation,
            clientKey
          })
        }
      );

      if (!response.ok) {
        return c.json(
          { error: "Authentication temporarily unavailable" },
          503
        );
      }

      result =
        await response.json<RateLimitResult>();

    } catch {

      return c.json(
        { error: "Authentication temporarily unavailable" },
        503
      );
    }

    c.header("Cache-Control", "no-store");

    c.header(
      "X-RateLimit-Remaining",
      String(result.remaining)
    );

    if (!result.allowed) {

      c.header(
        "Retry-After",
        String(result.retryAfter)
      );

      return c.json(
        {
          error: "Too many requests",
          retryAfter: result.retryAfter
        },
        429
      );
    }

await next();

c.header("Cache-Control", "no-store");

c.header(
  "X-RateLimit-Remaining",
  String(result.remaining)
);
  };
}
