
import { Hono } from "hono";

import auth from "./routes/auth";
import matches from "./routes/matches";
import realtime from "./routes/realtime";
import { DEMO_MATCH_ID } from "./services/cricket/constants";

export { UserObject } from "./objects/UserObject";
export { MatchObject } from "./objects/MatchObject";

const app = new Hono<{ Bindings: Env }>();

app.get("/api/health", (c) => {
  return c.json({ status: "ok" });
});

app.route("/api/auth", auth);
app.route("/api/matches", matches);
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
    try {
      const id =
        env.MATCH.idFromName(DEMO_MATCH_ID);

      const stub = env.MATCH.get(id);

      const response = await stub.fetch(
        "https://match.internal/ensure-alarm",
        {
          method: "POST",
        }
      );

      if (!response.ok) {
        throw new Error(
          `Watchdog failed: ${response.status}`
        );
      }

      const result = await response.json();

      console.log(
        JSON.stringify({
          event: "watchdog_check",
          scheduledTime: controller.scheduledTime,
          result,
        })
      );
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "watchdog_error",
          error:
            error instanceof Error
              ? error.name
              : "UnknownError",
        })
      );

      throw error;
    }
  },
} satisfies ExportedHandler<Env>;
