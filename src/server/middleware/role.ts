import type { MiddlewareHandler } from "hono";

import type { AppEnv } from "../types/app";
import type { UserRole } from "../utils/jwt";

export function requireRole(
  ...allowedRoles: UserRole[]
): MiddlewareHandler<AppEnv> {

  return async (c, next) => {

    const user = c.get("user");

    if (!user) {
      return c.json(
        { error: "Authentication required" },
        401
      );
    }

    if (!allowedRoles.includes(user.role)) {
      return c.json(
        { error: "Insufficient permissions" },
        403
      );
    }

    await next();
  };
}