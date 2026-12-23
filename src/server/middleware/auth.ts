import type { MiddlewareHandler } from "hono";
import { verifyToken } from "../utils/jwt";
import type { AppEnv } from "../types/app";


export const requireAuth: MiddlewareHandler<AppEnv> =
  async (c, next) => {

    const authorization =
      c.req.header("Authorization");

    if (!authorization) {
      return c.json(
        { error: "Authentication required" },
        401
      );
    }

    const match =
      /^Bearer\s+(\S+)$/i.exec(authorization);

    if (!match) {
      return c.json(
        { error: "Invalid authorization header" },
        401
      );
    }

    const token = match[1];

    if (!c.env.JWT_SECRET ||
        c.env.JWT_SECRET.length < 32) {
      return c.json(
        { error: "Authentication unavailable" },
        503
      );
    }

    const user = await verifyToken(
      token,
      c.env.JWT_SECRET
    );

    if (!user) {
      return c.json(
        { error: "Invalid or expired token" },
        401
      );
    }

    c.set("user", user);

    await next();
  };