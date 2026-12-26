
import { Hono } from "hono";
import type { AppEnv } from "../types/app";

import {
  summaryCycleSchema,
} from "../validation/summary.schema";

import { requireAuth } from "../middleware/auth";
import {
  chatSchema,
} from "../validation/chat.schema";
import { requireRole } from "../middleware/role";
import {
  DEMO_MATCH_ID,
} from "../services/cricket/constants";

import { bodyLimit } from "hono/body-limit";
import { askSchema } from "../validation/ask.schema";
import {
  wrapBallHistoryResponse,
} from "../services/cricket/replay-response";

import {
  predictionSchema,
} from "../validation/prediction.schema";

import {
  getUserProfile,
} from "../services/user-profile";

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

  const response = await stub.fetch(
  url.toString()
);

return wrapBallHistoryResponse(response);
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

matches.post(
  "/:id/predictions",

  requireAuth,

  requireRole("fan"),

  bodyLimit({
    maxSize: 2048,
    onError: (c) =>
      c.json(
        { error: "Request body too large" },
        413
      ),
  }),

  async (c) => {
    const matchId = matchIdSchema.safeParse(
      c.req.param("id")
    );

    if (!matchId.success) {
      return c.json(
        { error: "Match not found" },
        404
      );
    }

    let body: unknown;

    try {
      body = await c.req.json();
    } catch {
      return c.json(
        { error: "Invalid JSON" },
        400
      );
    }

    const parsed =
      predictionSchema.safeParse(body);

    if (!parsed.success) {
      return c.json(
        { error: "Invalid prediction data" },
        400
      );
    }

    const user = c.get("user");

    const profile = await getUserProfile(
      c.env,
      user.id
    );

    if (!profile) {
      return c.json(
        { error: "User not found" },
        401
      );
    }

    if (profile.role !== "fan") {
      return c.json(
        { error: "Forbidden" },
        403
      );
    }

    const stub = getMatchStub(c.env);

    return stub.fetch(
      "https://match.internal/predictions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: profile.id,
          userName: profile.name,
          prediction: parsed.data,
        }),
      }
    );
  }
);

matches.get(
  "/:id/leaderboard",
  async (c) => {
    const matchId = matchIdSchema.safeParse(
      c.req.param("id")
    );

    if (!matchId.success) {
      return c.json(
        { error: "Match not found" },
        404
      );
    }

    const stub = getMatchStub(c.env);

    return stub.fetch(
      "https://match.internal/leaderboard"
    );
  }
);

matches.post(
  "/:id/chat",

  requireAuth,

  requireRole("fan", "admin"),

  bodyLimit({
    maxSize: 2048,
    onError: (c) =>
      c.json(
        { error: "Request body too large" },
        413
      ),
  }),

  async (c) => {
    const matchId = matchIdSchema.safeParse(
      c.req.param("id")
    );

    if (!matchId.success) {
      return c.json(
        { error: "Match not found" },
        404
      );
    }

    let body: unknown;

    try {
      body = await c.req.json();
    } catch {
      return c.json(
        { error: "Invalid JSON" },
        400
      );
    }

    const parsed = chatSchema.safeParse(body);

    if (!parsed.success) {
      return c.json(
        { error: "Invalid chat message" },
        400
      );
    }

    const user = c.get("user");

    const profile = await getUserProfile(
      c.env,
      user.id
    );

    if (!profile) {
      return c.json(
        { error: "User not found" },
        401
      );
    }

    const stub = getMatchStub(c.env);

    return stub.fetch(
      "https://match.internal/chat",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: profile.id,
          userName: profile.name,
          role: profile.role,
          text: parsed.data.text,
        }),
      }
    );
  }
);

matches.get(
  "/:id/chat",
  async (c) => {
    const matchId = matchIdSchema.safeParse(
      c.req.param("id")
    );

    if (!matchId.success) {
      return c.json(
        { error: "Match not found" },
        404
      );
    }

    const stub = getMatchStub(c.env);

    return stub.fetch(
      "https://match.internal/chat"
    );
  }
);

matches.post(
  "/:id/ask",

  requireAuth,

  requireRole("fan", "admin"),

  bodyLimit({
    maxSize: 2048,
    onError: (c) =>
      c.json(
        { error: "Request body too large" },
        413
      ),
  }),

  async (c) => {
    const matchId = matchIdSchema.safeParse(
      c.req.param("id")
    );

    if (!matchId.success) {
      return c.json(
        { error: "Match not found" },
        404
      );
    }

    let body: unknown;

    try {
      body = await c.req.json();
    } catch {
      return c.json(
        { error: "Invalid JSON" },
        400
      );
    }

    const parsed = askSchema.safeParse(body);

    if (!parsed.success) {
      return c.json(
        { error: "Invalid question" },
        400
      );
    }

    const stub = getMatchStub(c.env);

    return stub.fetch(
      "https://match.internal/ask",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
body: JSON.stringify({
  userId: c.get("user").id,
  question: parsed.data.question,
}),      }
    );
  }
);

matches.get(
  "/:id/summaries",

  async (c) => {
    const matchId =
      matchIdSchema.safeParse(
        c.req.param("id")
      );

    if (!matchId.success) {
      return c.json(
        { error: "Match not found" },
        404
      );
    }

    const cycle = c.req.query("cycle");

    const url = new URL(
      "https://match.internal/summaries"
    );

    if (cycle !== undefined) {
      const parsed =
        summaryCycleSchema.safeParse(cycle);

      if (!parsed.success) {
        return c.json(
          { error: "Invalid match cycle" },
          400
        );
      }

      url.searchParams.set(
        "cycle",
        String(parsed.data)
      );
    }

    const stub = getMatchStub(c.env);

    return stub.fetch(url.toString());
  }
);
matches.get(
  "/:id/predictions/me",

  requireAuth,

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
      "https://match.internal/predictions/me",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          userId: c.get("user").id
        })
      }
    );
  }
);




export default matches;
