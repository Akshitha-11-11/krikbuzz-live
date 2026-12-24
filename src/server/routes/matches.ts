
import { Hono } from "hono";
import type { AppEnv } from "../types/app";

import { requireAuth } from "../middleware/auth";

import { requireRole } from "../middleware/role";
import {
  DEMO_MATCH_ID,
} from "../services/cricket/constants";

import {
  matchIdSchema,
  sinceSchema,
  replayLimitSchema,
} from "../validation/match.schema";

import type {
  MatchState,
} from "../types/cricket";

const matches = new Hono<AppEnv>();

function getMatchStub(env: Env) {
  const id = env.MATCH.idFromName(
    DEMO_MATCH_ID
  );

  return env.MATCH.get(id);
}

// List available matches.

matches.get("/", async (c) => {
  const stub = getMatchStub(c.env);

  const response = await stub.fetch(
    "https://match.internal/state"
  );

  if (!response.ok) {
    return response;
  }

  const match =
    await response.json<MatchState>();

  c.header("Cache-Control", "no-store");

  return c.json([match]);
});

// Retrieve a single match.

matches.get("/:id", async (c) => {
  const parsed = matchIdSchema.safeParse(
    c.req.param("id")
  );

  if (!parsed.success) {
    return c.json(
      { error: "Match not found" },
      404
    );
  }

  const stub = getMatchStub(c.env);

  return stub.fetch(
    "https://match.internal/state"
  );
});

// Retrieve delivery history.

matches.get("/:id/balls", async (c) => {
  const matchId = matchIdSchema.safeParse(
    c.req.param("id")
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

  const limit = replayLimitSchema.safeParse(
    c.req.query("limit")
  );

  if (!limit.success) {
    return c.json(
      { error: "Invalid replay limit" },
      400
    );
  }

  const stub = getMatchStub(c.env);

  const url = new URL(
    "https://match.internal/balls"
  );

  url.searchParams.set(
    "since",
    String(since.data)
  );

  if (limit.data !== undefined) {
    url.searchParams.set(
      "limit",
      String(limit.data)
    );
  }

  return stub.fetch(url.toString());
});

matches.post(
  "/:id/simulate",

  requireAuth,

  requireRole("admin"),

  async (c) => {
    const parsed = matchIdSchema.safeParse(
      c.req.param("id")
    );

    if (!parsed.success) {
      return c.json(
        { error: "Match not found" },
        404
      );
    }

    const stub = getMatchStub(c.env);

    return stub.fetch(
      "https://match.internal/simulate",
      {
        method: "POST",
      }
    );
  }
);

export default matches;
