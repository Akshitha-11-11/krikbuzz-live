import { Hono } from "hono";

import auth from "./routes/auth";
import matches from "./routes/matches";
import realtime from "./routes/realtime";
import push from "./routes/push";

import {
  DEMO_MATCH_ID
} from "./services/cricket/constants";

import {
  getVapidKeys
} from "./services/push/push.config";

export { UserObject } from "./objects/UserObject";
export { MatchObject } from "./objects/MatchObject";
export { AIObject } from "./objects/AIObject";
export { PushObject } from "./objects/PushObject";

const app = new Hono<{ Bindings: Env }>();

app.get("/api/health", (c) => {
  return c.json({ status: "ok" });
});

app.route("/api/auth", auth);
app.route("/api/matches", matches);
app.route("/api/push", push);
app.route("/ws", realtime);

app.notFound((c) => {
  return c.json(
    { error: "Not found" },
    404
  );
});

app.onError((error, c) => {
  console.error({
    event: "request_error",
    type: error.name,
  });

  return c.json(
    { error: "Internal server error" },
    500
  );
});

export default {
  fetch: app.fetch,

  async scheduled(
    controller: ScheduledController,
    env: Env,
    ctx: ExecutionContext
  ): Promise<void> {


    // 1. Match simulation watchdog

    try {
      const id =
        env.MATCH.idFromName(DEMO_MATCH_ID);

      const stub = env.MATCH.get(id);

      const response = await stub.fetch(
        "https://match.internal/ensure-alarm",
        { method: "POST" }
      );

      if (!response.ok) {
        throw new Error(
          `Watchdog failed: ${response.status}`
        );
      }

      const result = await response.json();

      console.log(JSON.stringify({
        event: "watchdog_check",
        scheduledTime: controller.scheduledTime,
        result,
      }));

    } catch (error) {
      console.error(JSON.stringify({
        event: "watchdog_error",
        message:
          error instanceof Error
            ? error.message
            : "Unknown error",
      }));
    }

    // 2. Independent AI watchdog

    try {
      const aiManager = env.AI_MANAGER.get(
        env.AI_MANAGER.idFromName(
          "global-ai-manager"
        )
      );

      const response = await aiManager.fetch(
        "https://ai.internal/ensure-alarm",
        { method: "POST" }
      );

      if (!response.ok) {
        throw new Error(
          `AI watchdog failed: ${response.status}`
        );
      }

      console.log(JSON.stringify({
        event: "ai_watchdog_check",
        status: response.status,
      }));

    } catch (error) {
      console.error(JSON.stringify({
        event: "ai_watchdog_error",
        message:
          error instanceof Error
            ? error.message
            : "Unknown error",
      }));
    }

    // 3. Independent wicket notification processor

    try {
      if (getVapidKeys(env)) {
        const manager = env.PUSH.get(
          env.PUSH.idFromName(
            "global-push-manager"
          )
        );

        const response = await manager.fetch(
          "https://push.internal/tick",
          { method: "POST" }
        );

        if (!response.ok) {
          throw new Error(
            `Push watchdog failed: ${response.status}`
          );
        }

        const result = await response.json();

        console.log(JSON.stringify({
          event: "push_watchdog_check",
          status: response.status,
          result,
        }));
      }
    } catch (error) {
      console.error(JSON.stringify({
        event: "push_watchdog_error",
        message:
          error instanceof Error
            ? error.message
            : "Unknown error",
      }));
    }
  },
} satisfies ExportedHandler<Env>;