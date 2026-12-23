
import { Hono } from "hono";
import { DurableObject } from "cloudflare:workers";

import auth from "./routes/auth";

export { UserObject } from "./objects/UserObject";

export class MatchObject extends DurableObject<Env> {
  async fetch(request: Request): Promise<Response> {
    return Response.json({
      service: "match",
      status: "ready"
    });
  }
}

const app = new Hono<{ Bindings: Env }>();

app.get("/api/health", (c) => {
  return c.json({ status: "ok" });
});

app.route("/api/auth", auth);

app.notFound((c) => {
  return c.json(
    { error: "Route not found" },
    404
  );
});

app.onError((error, c) => {
  console.error({
    event: "request_error",
    type: error.name
  });

  return c.json(
    { error: "Internal server error" },
    500
  );
});

export default app;
