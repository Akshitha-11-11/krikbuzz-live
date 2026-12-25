
import {
  CloudflareAIProvider,
} from "../../src/server/services/ai/providers/cloudflare.provider";

import {
  CommentaryService,
} from "../../src/server/services/ai/commentary/commentary.service";

import {
  extractCommentaryBatchFacts,
} from "../../src/server/services/ai/commentary/commentary-facts";

import {
  createDemoMatch,
} from "../../src/server/services/cricket/match";

import {
  processDelivery,
} from "../../src/server/services/cricket/delivery-processor";

import type {
  BallEvent,
  DeliveryOutcome,
} from "../../src/server/types/cricket";

import type {
  CommentaryGenerationResult,
} from "../../src/server/services/ai/commentary/commentary-service.types";

const deliveries: DeliveryOutcome[] = [
  {
    type: "normal",
    batterRuns: 0,
    extraRuns: 0,
    wicket: null,
  },
  {
    type: "normal",
    batterRuns: 4,
    extraRuns: 0,
    wicket: null,
  },
  {
    type: "normal",
    batterRuns: 1,
    extraRuns: 0,
    wicket: null,
  },
  {
    type: "wide",
    batterRuns: 0,
    extraRuns: 1,
    wicket: null,
  },
  {
    type: "normal",
    batterRuns: 6,
    extraRuns: 0,
    wicket: null,
  },
  {
    type: "no-ball",
    batterRuns: 2,
    extraRuns: 1,
    wicket: null,
  },
  {
    type: "normal",
    batterRuns: 2,
    extraRuns: 0,
    wicket: null,
  },
  {
    type: "normal",
    batterRuns: 0,
    extraRuns: 0,
    wicket: {
      playerId: "hyh-02",
      type: "bowled",
      creditedToBowler: true,
    },
  },
];

function createBenchmarkEvents(): BallEvent[] {
  let match = createDemoMatch({
    now: 1700000000000,
  });

  const events: BallEvent[] = [];

  for (const delivery of deliveries) {
    // Resolve the actual striker for wickets.
    const outcome = delivery.wicket
      ? {
          ...delivery,
          wicket: {
            ...delivery.wicket,
            playerId:
              match.innings[
                match.currentInnings - 1
              ].strikerId,
          },
        }
      : delivery;

    const result = processDelivery(
      match,
      outcome,
      match.updatedAt + 2800
    );

    events.push(result.event);

    match = result.nextState;
  }

  return events;
}

function summarizeResult(
  result: CommentaryGenerationResult
) {
  const dailyDeliveries = 86400 / 2.8;

  const dailyBatches = Math.ceil(
    dailyDeliveries / 8
  );

  const neurons =
    result.usage?.neurons ?? null;

  const projectedDailyNeurons =
    neurons === null
      ? null
      : Number(
          (neurons * dailyBatches)
            .toFixed(2)
        );

  return {
    mode: result.mode,

    model: result.model,
    provider: result.provider,

    durationMs: result.durationMs,

    readyCount: result.readyCount,
    fallbackCount: result.fallbackCount,

    acceptanceRate:
      result.readyCount /
      result.entries.length * 100,

    usage: result.usage,

    projectedDailyBatches: dailyBatches,
    projectedDailyNeurons,

    errorCode: result.errorCode,

    entries: result.entries,
  };
}

let benchmarkStarted = false;

export default {
  async fetch(
    request: Request,
    env: Env
  ): Promise<Response> {
    const url = new URL(request.url);

    if (
      url.pathname !== "/benchmark" ||
      request.method !== "POST"
    ) {
      return Response.json(
        { error: "Not found" },
        { status: 404 }
      );
    }

    // Prevent accidental repeated AI requests
    // during the same Worker instance lifetime.
    if (benchmarkStarted) {
      return Response.json(
        {
          error: "Benchmark already executed",
        },
        { status: 429 }
      );
    }

    benchmarkStarted = true;

    try {
      const events = createBenchmarkEvents();

      const facts =
        extractCommentaryBatchFacts(events);

      const provider =
        new CloudflareAIProvider(env.AI);

      const service =
        new CommentaryService(provider);

      const generation =
        await service.generate(
          facts,
          { mode: "generation" }
        );

      const selection =
        await service.generate(
          facts,
          { mode: "selection" }
        );

      return Response.json({
        benchmark: "commentary-comparison",

        deliveryCount: facts.length,

        facts,

        generation:
          summarizeResult(generation),

        selection:
          summarizeResult(selection),
      }, {
        headers: {
          "Cache-Control": "no-store",
        },
      });
    } catch (error) {
      return Response.json(
        {
          error: "Benchmark failed",
          message:
            error instanceof Error
              ? error.message
              : "Unknown error",
        },
        { status: 500 }
      );
    }
  },
};
