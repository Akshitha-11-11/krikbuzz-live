
import { Hono } from "hono";

import {
  matchIdSchema,
  sinceSchema,
} from "../validation/match.schema";

const realtime = new Hono<{
  Bindings: Env;
}>();

realtime.get("/", async (c) => {
  const upgrade = c.req.header("Upgrade");

  if (upgrade?.toLowerCase() !== "websocket") {
    return c.json(
      { error: "WebSocket upgrade required" },
      426
    );
  }

  const matchId = matchIdSchema.safeParse(
    c.req.query("matchId")
  );

  if (!matchId.success) {
    return c.json(
      { error: "Match not found" },
      404
    );
  }

  const since = sinceSchema.safeParse(
    c.req.query("since") ?? "0"
  );

  if (!since.success) {
    return c.json(
      { error: "Invalid sequence number" },
      400
    );
  }

  const id = c.env.MATCH.idFromName(
    matchId.data
  );

  const stub = c.env.MATCH.get(id);

const url = new URL(
  "https://match.internal/ws"
);

url.searchParams.set(
  "since",
  String(since.data)
);

const replayMode =
  c.req.query("replay") ?? "full";

url.searchParams.set(
  "replay",
  replayMode
);

  return stub.fetch(
    new Request(url.toString(), {
      method: "GET",
      headers: c.req.raw.headers,
    })
  );
});

export default realtime;
