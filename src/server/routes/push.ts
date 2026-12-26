import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";

import type { AppEnv } from "../types/app";
import { requireAuth } from "../middleware/auth";

import {
  getVapidKeys
} from "../services/push/push.config";

import {
  pushSubscriptionSchema
} from "../validation/push.schema";

const push = new Hono<AppEnv>();

function getPushStub(env: Env) {
  return env.PUSH.get(
    env.PUSH.idFromName("global-push-manager")
  );
}

push.get("/public-key", (c) => {
  const keys = getVapidKeys(c.env);

  c.header("Cache-Control", "no-store");

  if (!keys) {
    return c.json(
      { error: "Push notifications unavailable" },
      503
    );
  }

  return c.json({
    publicKey: keys.publicKey
  });
});

push.post(
  "/subscribe",
  requireAuth,
  bodyLimit({
    maxSize: 8192
  }),
  async (c) => {
    const body = await c.req.json()
      .catch(() => null);

    const parsed =
      pushSubscriptionSchema.safeParse(body);

    if (!parsed.success) {
      return c.json(
        { error: "Invalid subscription" },
        400
      );
    }

    return getPushStub(c.env).fetch(
      "https://push.internal/subscribe",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          userId: c.get("user").id,
          subscription: parsed.data
        })
      }
    );
  }
);

push.delete(
  "/subscribe",
  requireAuth,
  async (c) => {
    return getPushStub(c.env).fetch(
      "https://push.internal/unsubscribe",
      {
        method: "POST",
        body: JSON.stringify({
          userId: c.get("user").id
        })
      }
    );
  }
);

push.get(
  "/status",
  requireAuth,
  async (c) => {
    c.header("Cache-Control", "no-store");

    return getPushStub(c.env).fetch(
      "https://push.internal/status",
      {
        method: "POST",
        body: JSON.stringify({
          userId: c.get("user").id
        })
      }
    );
  }
);

export default push;