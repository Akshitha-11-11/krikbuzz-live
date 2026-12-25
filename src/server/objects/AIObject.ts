
import {
  DurableObject,
} from "cloudflare:workers";
import {
  runSummaryJob,
} from "../services/ai/summary/summary-job";

import {
  AI_BUDGET_SCHEMA,
} from "../db/ai-budget.schema";

import {
  AIBudgetRepository,
} from "../db/ai-budget.repository";

import {
  runCommentaryJob,
  COMMENTARY_JOB_INTERVAL_MS,
} from "../services/ai/commentary/commentary-job";

import {
  CloudflareAIProvider,
} from "../services/ai/providers/cloudflare.provider";

import {
  BudgetedAIProvider,
} from "../services/ai/providers/budgeted.provider";

import {
  aiRequestSchema,
} from "../validation/ai.schema";

import {
  createAIErrorResponse,
} from "../services/ai/ai-http";

export class AIObject extends DurableObject<Env> {
  private readonly budget:
    AIBudgetRepository;

  private readonly provider:
    BudgetedAIProvider;
private backgroundJobRunning = false;
  constructor(
    ctx: DurableObjectState,
    env: Env
  ) {
    super(ctx, env);

    const sql = ctx.storage.sql;

    sql.exec(AI_BUDGET_SCHEMA);

    this.budget = new AIBudgetRepository(
      sql,
      (callback) =>
        ctx.storage.transactionSync(
          callback
        )
    );

    const cloudflareProvider =
      new CloudflareAIProvider(env.AI);

    this.provider =
      new BudgetedAIProvider(
        cloudflareProvider,
        this.budget
      );
  }

  private async generate(
    request: Request
  ): Promise<Response> {
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        {
          error: "Invalid JSON",
          code: "INVALID_REQUEST",
          retryable: false,
        },
        {
          status: 400,
          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    }


    const parsed =
      aiRequestSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json(
        {
          error: "Invalid AI request",
          code: "INVALID_REQUEST",
          retryable: false,
        },
        {
          status: 400,
          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    }

    try {
      const result =
        await this.provider.generate(
          parsed.data
        );

      console.log(
        JSON.stringify({
          event: "ai_request_completed",
          task: parsed.data.task,
          model: result.model,
          durationMs: result.durationMs,
          neurons: result.usage.neurons,
          inputTokens:
            result.usage.inputTokens,
          outputTokens:
            result.usage.outputTokens,
        })
      );

      return Response.json(result, {
        headers: {
          "Cache-Control": "no-store",
        },
      });
    } catch (error) {
      const response =
        createAIErrorResponse(error);

      console.warn(
        JSON.stringify({
          event: "ai_request_failed",
          task: parsed.data.task,
          status: response.status,
        })
      );

      return response;
    }
  }

  async fetch(
    request: Request
  ): Promise<Response> {
    const url = new URL(request.url);

    if (
      request.method === "POST" &&
      url.pathname === "/generate"
    ) {
      return this.generate(request);
    }

    if (
      request.method === "GET" &&
      url.pathname === "/budget"
    ) {
      return Response.json(
        this.budget.getSnapshot(),
        {
          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    }
    if (
  request.method === "POST" &&
  url.pathname === "/ensure-alarm"
) {
  await this.ensureCommentaryAlarm();

  return Response.json({
    status: "scheduled",
  });
}

    return Response.json(
      { error: "Not found" },
      { status: 404 }
    );
  }

private async ensureCommentaryAlarm():

  Promise<void> {
  const existing =
    await this.ctx.storage.getAlarm();
    if (this.backgroundJobRunning) {
  return;
}

  if (existing === null) {
    await this.ctx.storage.setAlarm(
      Date.now() + 1000
    );
  }
}


async alarm(): Promise<void> {
  if (this.backgroundJobRunning) {
    return;
  }

  this.backgroundJobRunning = true;

  const startedAt = Date.now();

  try {
    // Commentary has higher priority because
    // it supports the live match experience.

    try {
      await runCommentaryJob(
        this.env,
        this.provider
      );
    } catch {
      console.error(JSON.stringify({
        event: "commentary_job_failed",
      }));
    }

    // Summary failures must not prevent
    // subsequent commentary processing.

    try {
      await runSummaryJob(
        this.env,
        this.provider
      );
    } catch {
      console.error(JSON.stringify({
        event: "summary_job_failed",
      }));
    }

  } finally {
    try {
      await this.ctx.storage.setAlarm(
        Math.max(
          Date.now() + 1000,
          startedAt +
            COMMENTARY_JOB_INTERVAL_MS
        )
      );
    } finally {
      this.backgroundJobRunning = false;
    }
  }
}


}
