
import { DurableObject } from "cloudflare:workers";
import {
  CommentaryRepository,
} from "../db/commentary.repository";
import {
  getReplayStrategy,
  WEBSOCKET_CATCHUP_LIMIT,
} from "../services/cricket/replay.config";

import { MATCH_SCHEMA } from "../db/match.schema";
import type {
  ServerMessage,
} from "../types/realtime";
import { MatchRepository } from "../db/match.repository";
import {
  sinceSchema,
} from "../validation/match.schema";
import { CHECKPOINT_INTERVAL } from "../db/checkpoint.config";
import {
  MAX_REPLAY_LIMIT,
} from "../db/match.repository";

import type {
  StoredBallEvent,
} from "../types/match-record";

import {
  createDemoMatch,
} from "../services/cricket/match";

import {
  DEMO_MATCH_ID,
} from "../services/cricket/constants";

import {
  generateDelivery,
} from "../services/simulation/engine";

import {
  processDelivery,
} from "../services/cricket/delivery-processor";

import type {
  MatchState,
} from "../types/cricket";
import {
  REPLAY_BUDGET_SCHEMA,
} from "../db/replay-budget.schema";

import {
  ReplayBudgetRepository,
} from "../db/replay-budget.repository";

import {
  replayLimitSchema,
} from "../validation/match.schema";

import {
  calculateReplayRange,
} from "../services/cricket/replay-range";

import type {
  ReplayBudgetResult,
} from "../types/replay-budget";

export class MatchObject extends DurableObject<Env> {
  private readonly repository: MatchRepository;
  private readonly commentaryRepository: CommentaryRepository;
  private readonly replayBudgetRepository:
  ReplayBudgetRepository;

  constructor(
    ctx: DurableObjectState,
    env: Env
  ) {
    super(ctx, env);

    const sql = ctx.storage.sql;

    sql.exec(MATCH_SCHEMA);
    sql.exec(REPLAY_BUDGET_SCHEMA);

    this.repository = new MatchRepository(
      sql,
      callback => ctx.storage.transactionSync(callback),
      CHECKPOINT_INTERVAL
    );

    this.commentaryRepository =
  new CommentaryRepository(
    sql,
    (callback) =>
      ctx.storage.transactionSync(callback)
  );
  this.replayBudgetRepository =
  new ReplayBudgetRepository(
    sql,
    callback =>
      ctx.storage.transactionSync(callback)
  );
  }

  private getOrCreateMatch(): MatchState {
    const existing =
      this.repository.getMatch(DEMO_MATCH_ID);

    if (existing) {
      return existing;
    }

    return this.repository.initializeMatch(
      createDemoMatch()
    );
  }


  private async ensureAlarm(
    match: MatchState
  ): Promise<void> {
    const existingAlarm =
      await this.ctx.storage.getAlarm();

    if (existingAlarm === null) {
      await this.ctx.storage.setAlarm(
        Date.now() +
          match.config.deliveryIntervalMs
      );
    }
  }

private simulateNextDelivery(): {
  event: StoredBallEvent;
  deliveryIntervalMs: number;
} {
    let match = this.getOrCreateMatch();

  // Automatically restart completed matches.

  if (match.status === "completed") {
    match =
      this.repository.restartCompletedMatch(
        match.id,
        Math.max(
          Date.now(),
          match.updatedAt
        )
      );
  }

  const outcome = generateDelivery(match);

  const { event, nextState } =
    processDelivery(
      match,
      outcome,
      Math.max(
        Date.now(),
        match.updatedAt
      )
    );

  const storedEvent =
    this.repository.persistDelivery(
      event,
      nextState
    );

  this.broadcast(storedEvent);

return {
  event: storedEvent,
  deliveryIntervalMs:
    nextState.config.deliveryIntervalMs,
};
}



async alarm(): Promise<void> {
  const startedAt = Date.now();

  try {
    const {
  event,
  deliveryIntervalMs,
} = this.simulateNextDelivery();

await this.ctx.storage.setAlarm(
  Math.max(
    Date.now() + 1,
    startedAt + deliveryIntervalMs
  )
);

    console.log({
      event: "ball_persisted",
      source: "automatic",
      matchId: event.matchId,
      cycle: event.cycle,
      seq: event.seq,
      innings: event.innings,
      over: event.over,
      ball: event.ball,
      runs: event.score.runs,
      wickets: event.score.wickets,
      overs: event.score.overs,
      matchCompleted: event.matchCompleted,
      durationMs: Date.now() - startedAt,
    });

  } catch (error) {
    console.error({
      event: "simulation_error",
      source: "automatic",
      error:
        error instanceof Error
          ? error.name
          : "UnknownError",
    });

    throw error;
  }
}
private createReplayBudgetResponse(
  budget: ReplayBudgetResult
): Response {
  return Response.json(
    {
      error: "Replay read budget exceeded",
      code: "REPLAY_BUDGET_EXCEEDED",
      requestedRows: budget.requestedRows,
      remainingRows: budget.remainingRows,
      resetAt: budget.resetAt,
      retryAfter: budget.retryAfter,
    },
    {
      status: 429,
      headers: {
        "Cache-Control": "no-store",
        "Retry-After": String(
          budget.retryAfter
        ),
      },
    }
  );
}


private createReplayResponse(
  since: number,
  limit?: number
): Response {
  const range = calculateReplayRange(
    since,
    this.repository.getLatestSequence(),
    limit
  );

  const budget =
    this.replayBudgetRepository.reserve(
      range.deliveryCount
    );

  if (!budget.allowed) {
    return this.createReplayBudgetResponse(
      budget
    );
  }

  const latestSequence = range.endSequence;

  const encoder = new TextEncoder();

  let cursor = since;
  let firstBall = true;
  let started = false;

  const stream = new ReadableStream<Uint8Array>({
    pull: (controller) => {
      try {
        if (!started) {
          controller.enqueue(
            encoder.encode("[")
          );

          started = true;
          return;
        }

        if (cursor >= latestSequence) {
          controller.enqueue(
            encoder.encode("]")
          );

          controller.close();
          return;
        }

        const batch =
          this.repository.getBallsSince(
            cursor,
            Math.min(
              MAX_REPLAY_LIMIT,
              latestSequence - cursor
            )
          );

        if (batch.length === 0) {
          throw new Error(
            "Replay history missing"
          );
        }

        const enrichedBatch =
          this.commentaryRepository
            .enrichDeliveries(batch);

        const chunks: string[] = [];

        for (const ball of enrichedBatch) {
          if (ball.seq !== cursor + 1) {
            throw new Error(
              "Replay sequence gap"
            );
          }

          if (ball.seq > latestSequence) {
            break;
          }

          chunks.push(
            (firstBall ? "" : ",") +
              JSON.stringify(ball)
          );

          firstBall = false;
          cursor = ball.seq;
        }

        controller.enqueue(
          encoder.encode(chunks.join(""))
        );

      } catch (error) {
        controller.error(error);
      }
    },
  });

  return new Response(stream, {
  headers: {
    "Content-Type":
      "application/json; charset=utf-8",

    "Cache-Control": "no-store",

    "X-Replay-Count":
      String(range.deliveryCount),

    "X-Replay-Next-Since":
      String(range.endSequence),

    "X-Replay-Has-More":
      String(range.hasMore),
  },
});
}

private sendMessage(
  socket: WebSocket,
  message: ServerMessage
): void {
  socket.send(JSON.stringify(message));
}

private broadcast(
  message: ServerMessage
): void {
  const payload = JSON.stringify(message);

  for (const socket of this.ctx.getWebSockets()) {
    try {
      socket.send(payload);
    } catch {
      try {
        socket.close(
          1011,
          "Delivery failed"
        );
      } catch {
        // Socket is already closed.
      }
    }
  }
}

private async connectWebSocket(
  request: Request
): Promise<Response> {
  const upgrade =
    request.headers.get("Upgrade");

  if (upgrade?.toLowerCase() !== "websocket") {
    return Response.json(
      { error: "WebSocket upgrade required" },
      { status: 426 }
    );
  }

  const url = new URL(request.url);


  const since = sinceSchema.safeParse(
    url.searchParams.get("since") ?? "0"
  );

  if (!since.success) {
    return Response.json(
      { error: "Invalid sequence number" },
      { status: 400 }
    );
  }

  await this.ensureAlarm(
    this.getOrCreateMatch()
  );

  // Reload state after the asynchronous
  // operation to capture the latest sequence.

  const match = this.getOrCreateMatch();

  if (since.data > match.sequence) {
    return Response.json(
      { error: "Sequence is ahead of match" },
      { status: 400 }
    );
  }

const replayMode =
  url.searchParams.get("replay") ?? "full";

if (
  replayMode !== "full" &&
  replayMode !== "optimized"
) {
  return Response.json(
    { error: "Invalid replay mode" },
    { status: 400 }
  );
}

if (
  replayMode === "optimized" &&
  getReplayStrategy(
    since.data,
    match.sequence
  ) === "rest"
) {
  return Response.json(
    {
      error: "REST catch-up required",
      code: "REPLAY_CATCHUP_REQUIRED",
      matchId: match.id,
      since: since.data,
      latestSequence: match.sequence,
      missingDeliveries:
        match.sequence - since.data,
      websocketCatchupLimit:
        WEBSOCKET_CATCHUP_LIMIT,
      replayUrl:
        `/api/matches/${match.id}/balls?since=${since.data}`,
    },
    {
      status: 409,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
const missingDeliveries =
  match.sequence - since.data;

if (missingDeliveries > 0) {
  const budget =
    this.replayBudgetRepository.reserve(
      missingDeliveries
    );

  if (!budget.allowed) {
    return this.createReplayBudgetResponse(
      budget
    );
  }
}


  const pair = new WebSocketPair();

  const client = pair[0];
  const server = pair[1];

  // Register the socket using Cloudflare's
  // WebSocket Hibernation API.

  this.ctx.acceptWebSocket(server);

  try {
    this.sendMessage(server, {
      type: "connected",
      matchId: match.id,
      cycle: match.cycle,
      latestSequence: match.sequence,
    });

    // Replay stored deliveries in order.

    let cursor = since.data;

    while (cursor < match.sequence) {
      const batch =
        this.repository.getBallsSince(
          cursor,
          MAX_REPLAY_LIMIT
        );

      if (batch.length === 0) {
        throw new Error("Replay history missing");
      }
      const enrichedBatch =
  this.commentaryRepository.enrichDeliveries(
    batch
  );

      for (const ball of enrichedBatch) {
  if (ball.seq !== cursor + 1) {
    throw new Error(
      "WebSocket replay sequence gap"
    );
  }

  if (ball.seq > match.sequence) {
    break;
  }

  this.sendMessage(server, ball);

  cursor = ball.seq;
}
    }

    this.sendMessage(server, {
      type: "replay_complete",
      matchId: match.id,
      latestSequence: match.sequence,
    });

  } catch {
    server.close(1011, "Replay failed");
  }

  return new Response(null, {
    status: 101,
    webSocket: client,
  });
}

webSocketMessage(
  socket: WebSocket,
  message: string | ArrayBuffer
): void {
  if (message === "ping") {
    this.sendMessage(socket, {
      type: "pong",
      timestamp: Date.now(),
    });
  }
}

webSocketClose(
  socket: WebSocket,
  code: number,
  reason: string,
  wasClean: boolean
): void {
  try {
    socket.close(code, reason);
  } catch {
    // Connection already closed.
  }
}

webSocketError(
  socket: WebSocket,
  error: unknown
): void {
  try {
    socket.close(1011, "Connection error");
  } catch {
    // Connection already closed.
  }
}


  async fetch(
    request: Request
  ): Promise<Response> {
    const url = new URL(request.url);

    if (
  request.method === "GET" &&
  url.pathname === "/ws"
) {
  return this.connectWebSocket(request);
}

   if (
  request.method === "GET" &&
  url.pathname === "/state"
) {
  const match = this.getOrCreateMatch();

  await this.ensureAlarm(match);

  return Response.json(match, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
if (
  request.method === "GET" &&
  url.pathname === "/balls"
) {
  const parsed = sinceSchema.safeParse(
    url.searchParams.get("since") ?? "0"
  );

  if (!parsed.success) {
    return Response.json(
      { error: "Invalid sequence number" },
      { status: 400 }
    );
  }

  const limit = replayLimitSchema.safeParse(
    url.searchParams.get("limit") ?? undefined
  );

  if (!limit.success) {
    return Response.json(
      { error: "Invalid replay limit" },
      { status: 400 }
    );
  }

  const match = this.getOrCreateMatch();

  await this.ensureAlarm(match);

  return this.createReplayResponse(
    parsed.data,
    limit.data
  );
}
if (
  request.method === "POST" &&
  url.pathname === "/simulate"
) {
  const { event } =
  this.simulateNextDelivery();

  await this.ensureAlarm(
    this.getOrCreateMatch()
  );

  console.log({
    event: "ball_persisted",
    source: "admin",
    matchId: event.matchId,
    cycle: event.cycle,
    seq: event.seq,
  });

  return Response.json(event, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

if (
  request.method === "POST" &&
  url.pathname === "/ensure-alarm"
) {
  const existingAlarm =
    await this.ctx.storage.getAlarm();

  if (existingAlarm !== null) {
    return Response.json({
      status: "healthy",
      recovered: false,
      scheduledAt: existingAlarm,
    });
  }

  const match = this.getOrCreateMatch();

  await this.ensureAlarm(match);

  const scheduledAt =
    await this.ctx.storage.getAlarm();

  if (scheduledAt === null) {
    throw new Error(
      "Unable to recover match alarm"
    );
  }

  console.log(
    JSON.stringify({
      event: "alarm_recovered",
      matchId: match.id,
      cycle: match.cycle,
      sequence: match.sequence,
      scheduledAt,
    })
  );

  return Response.json({
    status: "recovered",
    recovered: true,
    scheduledAt,
  });
}



    return Response.json(
      {
        error: "Not found",
      },
      {
        status: 404,
      }
    );
  }
}
