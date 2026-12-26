
import { DurableObject } from "cloudflare:workers";
import {
  CommentaryRepository,
} from "../db/commentary.repository";
import {
  getReplayStrategy,
  WEBSOCKET_CATCHUP_LIMIT,
} from "../services/cricket/replay.config";
import { askSchema } from "../validation/ask.schema";

import {
  buildAskContext,
  MAX_ASK_RECENT_DELIVERIES,
} from "../services/ai/ask/ask-context";

import {
  PUSH_CONFIG,
  type PushWicket
} from "../services/push/push.config";

import {
  HYDERABAD_HAWKS,
  MUMBAI_TITANS
} from "../services/cricket/teams";
import {
  AskService,
} from "../services/ai/ask/ask.service";
import {
  PREDICTION_SCHEMA,
} from "../db/prediction.schema";

import {
  PredictionRepository,
  PredictionError,
} from "../db/prediction.repository";

import { CHAT_SCHEMA } from "../db/chat.schema";

import {
  ChatRepository,
} from "../db/chat.repository";

import {
  chatSchema,
} from "../validation/chat.schema";

import {
  ModerationService,
} from "../services/ai/moderation/moderation.service";

import {
  DurableObjectAIProvider,
} from "../services/ai/providers/durable-object.provider";

import {
  predictionSchema,
} from "../validation/prediction.schema";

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
  COMMENTARY_RECOVERY_SCHEMA,
} from "../db/commentary-recovery.schema";

import {
  CommentaryRecoveryRepository,
} from "../db/commentary-recovery.repository";

import {
  calculateRecoveryCutoff,
} from "../services/ai/commentary/commentary-recovery.config";

import {
  COMMENTARY_BATCH_SIZE,
  MAX_COMMENTARY_WAIT_MS,
} from "../db/commentary.config";

import {
  commentaryBatchSchema,
} from "../validation/commentary.schema";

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
import {
  SUMMARY_SCHEMA,
} from "../db/summary.schema";

import {
  SummaryRepository,
} from "../db/summary.repository";

import {
  buildSummaryFacts,
} from "../services/ai/summary/summary-facts";

import {
  buildSummaryCandidates,
} from "../services/ai/summary/summary-prompt";

import {
  summaryCompletionSchema,
  summaryCycleSchema,
} from "../validation/summary.schema";

export class MatchObject extends DurableObject<Env> {
  private readonly repository: MatchRepository;
  private readonly commentaryRepository: CommentaryRepository;
  private readonly replayBudgetRepository:
  ReplayBudgetRepository;
  private readonly commentaryRecovery:
  CommentaryRecoveryRepository;
  private readonly chatRepository: ChatRepository;
  private readonly askService: AskService;

private readonly moderationService: ModerationService;
private readonly summaryRepository: SummaryRepository;

private readonly predictionRepository:
  PredictionRepository;

private async saveCommentaryBatch(
  request: Request
): Promise<Response> {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON" },
      { status: 400 }
    );
  }

  const parsed =
    commentaryBatchSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      { error: "Invalid commentary batch" },
      { status: 400 }
    );
  }

  const batch = parsed.data;

  try {
    const saved =
      this.commentaryRepository
        .saveBatch(batch);

    if (saved) {
      this.broadcast({
        type: "commentary",
        matchId: "demo",
        entries: batch.entries,
      });
    }

    return Response.json({
      saved,
      lastSequence: batch.lastSeq,
    });
  } catch (error) {
  console.error({
    event: "commentary_save_failed",
    message:
      error instanceof Error
        ? error.message
        : "Unknown error",
  });

  return Response.json(
    {
      error:
        "Commentary batch conflicts with stored state",
    },
    { status: 409 }
  );
}
}


private getPendingCommentaryBatch(): Response {
  const latest =
    this.repository.getLatestSequence();

  this.commentaryRecovery.initialize(latest);

  const processed =
    this.commentaryRepository
      .getProcessedCommentarySequence();

  const cutoff =
    calculateRecoveryCutoff(
      latest,
      processed
    );

  if (cutoff > processed) {
    this.commentaryRecovery
      .advanceFallbackThrough(
        cutoff,
        latest
      );
  }

  const deliveries =
    this.commentaryRepository
      .getPendingDeliveries();

  if (deliveries.length === 0) {
    return Response.json([]);
  }

  const oldestAge =
    Date.now() - deliveries[0].timestamp;

  const last =
    deliveries[deliveries.length - 1];

  const batchComplete =
    last.seq % COMMENTARY_BATCH_SIZE === 0;

  if (
    !batchComplete &&
    oldestAge < MAX_COMMENTARY_WAIT_MS &&
    !last.inningsCompleted &&
    !last.matchCompleted
  ) {
    return Response.json([]);
  }

  return Response.json(deliveries, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}


  constructor(
    ctx: DurableObjectState,
    env: Env
  ) {
    super(ctx, env);

    const sql = ctx.storage.sql;

    sql.exec(MATCH_SCHEMA);
    sql.exec(PREDICTION_SCHEMA);
    sql.exec(CHAT_SCHEMA);
    sql.exec(SUMMARY_SCHEMA);
    this.askService = new AskService(
  new DurableObjectAIProvider(env.AI_MANAGER)
);

this.chatRepository = new ChatRepository(
  sql,
  callback =>
    ctx.storage.transactionSync(callback)
);

this.moderationService = new ModerationService(
  new DurableObjectAIProvider(env.AI_MANAGER)
);

this.predictionRepository =
  new PredictionRepository(sql);
    sql.exec(REPLAY_BUDGET_SCHEMA);
    this.summaryRepository =
  new SummaryRepository(
    sql,
    callback =>
      ctx.storage.transactionSync(callback)
  );

    this.repository = new MatchRepository(
      sql,
      callback => ctx.storage.transactionSync(callback),
      CHECKPOINT_INTERVAL
    );
    sql.exec(COMMENTARY_RECOVERY_SCHEMA);

this.commentaryRecovery =
  new CommentaryRecoveryRepository(
    sql,
    (callback) =>
      ctx.storage.transactionSync(callback)
  );

    this.commentaryRepository =
  new CommentaryRepository(
    sql,
    (callback) =>
      ctx.storage.transactionSync(callback),
    this.commentaryRecovery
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
  private getPushWindow(
  latestOnly: boolean
): Response {
  const latest =
    this.repository.getLatestSequence();

  if (latestOnly) {
    return Response.json({
      latest,
      wickets: []
    });
  }

  const now = Date.now();

  const records = this.ctx.storage.sql
    .exec<{ seq: number }>(
      `SELECT seq
       FROM ball_events
       WHERE seq > ?
         AND is_wicket = 1
         AND timestamp >= ?
         AND timestamp <= ?
       ORDER BY seq ASC`,
      Math.max(
        0,
        latest - PUSH_CONFIG.recentDeliveryLimit
      ),
      now - PUSH_CONFIG.maxWicketAgeMs,
      now
    ).toArray();

  const players = [
    ...HYDERABAD_HAWKS.players,
    ...MUMBAI_TITANS.players
  ];

  const wickets: PushWicket[] = [];

  for (const record of records) {
    const event =
      this.repository.getBall(record.seq);

    if (!event?.outcome.wicket) continue;

    const player = players.find(
      item =>
        item.id ===
        event.outcome.wicket?.playerId
    );

    wickets.push({
      seq: event.seq,
      cycle: event.cycle,
      innings: event.innings,
      player: player?.name ?? "A batter",
      score:
        `${event.score.runs}/${event.score.wickets}`
    });
  }

  return Response.json({
    latest,
    wickets
  });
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

  let settledPredictions = 0;

const storedEvent =
  this.repository.persistDelivery(
    event,
    nextState,
    (persistedEvent) => {
      const overCompleted =
        persistedEvent.isLegal &&
        persistedEvent.score.legalBalls %
          nextState.config.ballsPerOver === 0;

      if (
        overCompleted ||
        persistedEvent.inningsCompleted
      ) {
        settledPredictions =
          this.predictionRepository.settleOver(
            persistedEvent
          );
      }

      if (persistedEvent.inningsCompleted) {
        this.predictionRepository
          .voidUnplayedOvers(persistedEvent);
      }
      if (event.inningsCompleted) {
  const facts = buildSummaryFacts(
    nextState,
    event.innings
  );

  this.summaryRepository.enqueue(
    facts,
    event.timestamp
  );
}
    }
  );

  this.broadcast(storedEvent);
  if (settledPredictions > 0) {
  this.broadcast({
    type: "leaderboard_updated",
    matchId: storedEvent.matchId,
    cycle: storedEvent.cycle,
    innings: storedEvent.innings,
    over: storedEvent.over,
  });
}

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
private async getPersonalPredictions(
  request: Request
): Promise<Response> {
  const body: unknown =
    await request.json().catch(() => null);

  if (
    typeof body !== "object" ||
    body === null ||
    !("userId" in body) ||
    typeof body.userId !== "string" ||
    !body.userId
  ) {
    return Response.json(
      { error: "Invalid user" },
      { status: 400 }
    );
  }

  const predictions =
    this.predictionRepository
      .getPersonalHistory(
        DEMO_MATCH_ID,
        body.userId
      );

  return Response.json(
    predictions,
    {
      headers: {
        "Cache-Control": "no-store"
      }
    }
  );
}

private async submitPrediction(
  request: Request
): Promise<Response> {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON" },
      { status: 400 }
    );
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("userId" in body) ||
    typeof body.userId !== "string" ||
    !("userName" in body) ||
    typeof body.userName !== "string" ||
    !("prediction" in body)
  ) {
    return Response.json(
      { error: "Invalid prediction request" },
      { status: 400 }
    );
  }

  const parsed = predictionSchema.safeParse(
    body.prediction
  );

  if (!parsed.success) {
    return Response.json(
      { error: "Invalid prediction data" },
      { status: 400 }
    );
  }

  const userId = body.userId;
  const userName = body.userName;

  try {
    const prediction =
      this.ctx.storage.transactionSync(() => {
        const match = this.getOrCreateMatch();

        return this.predictionRepository
          .createPrediction(
            match,
            userId,
            userName,
            parsed.data
          );
      });

    return Response.json(prediction, {
      status: 201,
      headers: {
        "Cache-Control": "no-store",
      },
    });

  } catch (error) {
    if (error instanceof PredictionError) {
      return Response.json(
        { error: error.message },
        { status: error.status }
      );
    }

    throw error;
  }
}

private async submitChat(
  request: Request
): Promise<Response> {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON" },
      { status: 400 }
    );
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("userId" in body) ||
    typeof body.userId !== "string" ||
    !("userName" in body) ||
    typeof body.userName !== "string" ||
    !("role" in body) ||
    (body.role !== "fan" &&
      body.role !== "admin") ||
    !("text" in body)
  ) {
    return Response.json(
      { error: "Invalid chat request" },
      { status: 400 }
    );
  }

  const parsed = chatSchema.safeParse({
    text: body.text,
  });

  if (!parsed.success) {
    return Response.json(
      { error: "Invalid chat message" },
      { status: 400 }
    );
  }

  const rateLimit =
    this.chatRepository.consumeRateLimit(
      body.userId
    );

  if (!rateLimit.allowed) {
    return Response.json(
      {
        error: "Too many messages",
        code: "CHAT_RATE_LIMITED",
        retryAfter: rateLimit.retryAfter,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(
            rateLimit.retryAfter
          ),
          "Cache-Control": "no-store",
        },
      }
    );
  }

  const match = this.getOrCreateMatch();

  const moderation =
    await this.moderationService.moderate(
      parsed.data.text
    );

  if (!moderation.allowed) {
    if (moderation.reason === "abusive") {
      return Response.json(
        {
          error: "Message violates chat guidelines",
          code: "CHAT_ABUSIVE",
        },
        { status: 422 }
      );
    }

    return Response.json(
      {
        error: "Chat moderation temporarily unavailable",
        code: "MODERATION_UNAVAILABLE",
      },
      { status: 503 }
    );
  }

  const message =
    this.chatRepository.saveMessage({
      matchId: match.id,
      cycle: match.cycle,
      userId: body.userId,
      name: body.userName,
      role: body.role,
      text: parsed.data.text,
    });

  this.broadcast({
    type: "chat",
    matchId: match.id,
    message,
  });

  return Response.json(message, {
    status: 201,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

private async answerQuestion(
  request: Request
): Promise<Response> {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON" },
      { status: 400 }
    );
  }

if (
  typeof body !== "object" ||
  body === null ||
  !("userId" in body) ||
  typeof body.userId !== "string" ||
  !("question" in body)
) {
  return Response.json(
    { error: "Invalid question request" },
    { status: 400 }
  );
}

const userId = body.userId;

const parsed = askSchema.safeParse({
  question: body.question,
});
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid question" },
      { status: 400 }
    );
  }
  const rateLimit =
  this.chatRepository.consumeRateLimit(
    `ask:${userId}`
  );

if (!rateLimit.allowed) {
  return Response.json(
    {
      error: "Too many questions",
      code: "ASK_RATE_LIMITED",
      retryAfter: rateLimit.retryAfter,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(
          rateLimit.retryAfter
        ),
        "Cache-Control": "no-store",
      },
    }
  );
}

  const match = this.getOrCreateMatch();

  const deliveries =
    this.repository.getLatestBalls(
      MAX_ASK_RECENT_DELIVERIES
    );

  const context = buildAskContext(
    match,
    deliveries
  );

  const answer = await this.askService.answer(
    parsed.data.question,
    context
  );

  return Response.json(answer, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

private getPendingSummary(): Response {
  const summary =
    this.summaryRepository.getNextPending();

  return Response.json(summary, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

private async completeSummary(
  request: Request
): Promise<Response> {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON" },
      { status: 400 }
    );
  }

  const parsed =
    summaryCompletionSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      { error: "Invalid summary completion" },
      { status: 400 }
    );
  }

  const data = parsed.data;

  const existing =
    this.summaryRepository.getSummary(
      data.matchId,
      data.cycle,
      data.innings
    );

  if (!existing) {
    return Response.json(
      { error: "Summary job not found" },
      { status: 404 }
    );
  }

  if (existing.status !== "pending") {
    return Response.json({
      saved: false,
      summary: existing,
    });
  }

  // Verify all submitted highlights against
  // the original persisted statistical facts.

  const candidates =
    buildSummaryCandidates(existing.facts);

  const valid = data.highlights.every(
    highlight =>
      candidates.some(
        candidate =>
          candidate.category ===
            highlight.category &&
          candidate.text === highlight.text
      )
  );

  if (!valid) {
    return Response.json(
      { error: "Unsupported summary facts" },
      { status: 422 }
    );
  }

  const categories = new Set(
    data.highlights.map(
      item => item.category
    )
  );

  if (categories.size !== 3) {
    return Response.json(
      { error: "Repeated highlight categories" },
      { status: 422 }
    );
  }

  if (
    existing.facts.result &&
    !data.highlights.some(
      item =>
        item.category === "result" &&
        item.text === existing.facts.result
    )
  ) {
    return Response.json(
      { error: "Missing final match result" },
      { status: 422 }
    );
  }

  const saved =
    this.summaryRepository.complete(
      data.matchId,
      data.cycle,
      data.innings,
      data.highlights,
      data.status,
      data.model
    );

  const summary =
    this.summaryRepository.getSummary(
      data.matchId,
      data.cycle,
      data.innings
    );

  if (!summary) {
    throw new Error(
      "Completed summary missing"
    );
  }

  if (saved) {
    this.broadcast({
      type: "innings_summary",
      matchId: data.matchId,
      summary,
    });

    console.log(JSON.stringify({
      event: "innings_summary_completed",
      matchId: data.matchId,
      cycle: data.cycle,
      innings: data.innings,
      status: data.status,
    }));
  }

  return Response.json(
    { saved, summary },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}

private getSummaries(url: URL): Response {
  const match = this.getOrCreateMatch();

  const parsed =
    summaryCycleSchema.safeParse(
      url.searchParams.get("cycle") ??
      String(match.cycle)
    );

  if (!parsed.success) {
    return Response.json(
      { error: "Invalid match cycle" },
      { status: 400 }
    );
  }

  const cycle = parsed.data;

  if (cycle > match.cycle) {
    return Response.json(
      { error: "Match cycle not found" },
      { status: 404 }
    );
  }

  const summaries =
    this.summaryRepository.getCycleSummaries(
      match.id,
      cycle
    );

  return Response.json(summaries, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}






  async fetch(
  request: Request
): Promise<Response> {
  const url = new URL(request.url);

  // Internal wicket notification route
  if (
    request.method === "GET" &&
    url.pathname === "/push/window"
  ) {
    return this.getPushWindow(
      url.searchParams.get("latest") === "1"
    );
  }

  // Keep all existing route conditions below.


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
if (
  request.method === "GET" &&
  url.pathname === "/commentary/pending"
) {
  return this.getPendingCommentaryBatch();
}

if (
  request.method === "POST" &&
  url.pathname === "/commentary/save"
) {
  return this.saveCommentaryBatch(request);
}
if (
  request.method === "GET" &&
  url.pathname === "/commentary/batch"
) {
  const firstSeq = Number(
    url.searchParams.get("firstSeq")
  );

  if (
    !Number.isSafeInteger(firstSeq) ||
    firstSeq < 1 ||
    (firstSeq - 1) %
      COMMENTARY_BATCH_SIZE !== 0
  ) {
    return Response.json(
      { error: "Invalid batch sequence" },
      { status: 400 }
    );
  }

  const batch =
    this.commentaryRepository
      .getBatch(firstSeq);


  if (!batch) {
    return Response.json(
      { error: "Batch not found" },
      { status: 404 }
    );
  }

  return Response.json(batch.entries);
}


if (
  request.method === "POST" &&
  url.pathname === "/predictions"
) {
  return this.submitPrediction(request);
}
if (
  request.method === "POST" &&
  url.pathname === "/predictions/me"
) {
  return this.getPersonalPredictions(request);
}
if (
  request.method === "GET" &&
  url.pathname === "/leaderboard"
) {
  const leaderboard =
    this.predictionRepository
      .getLeaderboard(DEMO_MATCH_ID);

  return Response.json(leaderboard, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

if (
  request.method === "POST" &&
  url.pathname === "/chat"
) {
  return this.submitChat(request);
}

if (
  request.method === "GET" &&
  url.pathname === "/chat"
) {
  const messages =
    this.chatRepository.getRecentMessages(
      DEMO_MATCH_ID
    );

  return Response.json(messages, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
if (
  request.method === "POST" &&
  url.pathname === "/ask"
) {
  return this.answerQuestion(request);
}
if (
  request.method === "GET" &&
  url.pathname === "/summary/pending"
) {
  return this.getPendingSummary();
}

if (
  request.method === "POST" &&
  url.pathname === "/summary/complete"
) {
  return this.completeSummary(request);
}

if (
  request.method === "GET" &&
  url.pathname === "/summaries"
) {
  return this.getSummaries(url);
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
